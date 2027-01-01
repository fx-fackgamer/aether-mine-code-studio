/* AETHER MINE CRAFT — Phase C / Step 3.2: WebAssembly Runtime Loader
 *
 * Loads a completed CRAFT Emscripten build into the existing C/C++ preview
 * canvas. A runtimeBaseUrl must point to a directory containing:
 *   build-manifest.json, game.js, game.wasm, and (when used) game.data.
 *
 * The current Cloud Build API stores source packages and reports build status;
 * it does not yet expose a browser-download URL for completed output artifacts.
 * Step 3.3 will connect RUN/build completion to this loader.
 */
(function (window, document) {
  'use strict';

  var active = {
    c: { module: null, script: null, state: 'idle', baseUrl: '' },
    cpp: { module: null, script: null, state: 'idle', baseUrl: '' }
  };

  function preview(language) {
    var id = language === 'cpp' ? 'cpp' : 'c';
    return {
      id: id,
      canvas: document.getElementById(id + 'GamePreviewCanvas'),
      root: document.getElementById(id + 'GamePreview')
    };
  }

  function setState(language, state, message) {
    active[language].state = state;
    var label = state === 'loading' ? 'Loading WebAssembly' :
      state === 'running' ? 'Game Runtime Ready' :
      state === 'error' ? 'Runtime Error' :
      state === 'paused' ? 'Game Paused' : 'Runtime Ready';
    if (window.AetherCraftGamePreview) {
      window.AetherCraftGamePreview.setStatus(language, label, message || '', state);
    }
  }

  function normalizeBaseUrl(value) {
    var url;
    try { url = new URL(String(value || ''), document.baseURI); }
    catch (_) { throw new Error('Runtime URL সঠিক নয়।'); }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') {
      throw new Error('Runtime URL অবশ্যই HTTP বা HTTPS হতে হবে।');
    }
    url.hash = '';
    url.search = '';
    if (!url.pathname.endsWith('/')) url.pathname += '/';
    return url;
  }

  async function readManifest(baseUrl, language) {
    var response = await fetch(new URL('build-manifest.json', baseUrl).href, {
      method: 'GET', cache: 'no-store', credentials: 'omit'
    });
    if (!response.ok) throw new Error('Build manifest পাওয়া যায়নি (HTTP ' + response.status + ')।');
    var manifest = await response.json();
    if (!manifest || manifest.language !== language) {
      throw new Error('Build manifest-এর C/C++ Language Preview-এর সঙ্গে মিলছে না।');
    }
    var names = (Array.isArray(manifest.artifacts) ? manifest.artifacts : [])
      .map(function (item) { return item && item.name; });
    if (names.indexOf('game.js') < 0 || names.indexOf('game.wasm') < 0) {
      throw new Error('Build package-এ game.js অথবা game.wasm নেই।');
    }
    return manifest;
  }

  function removeScript(language) {
    var old = active[language].script;
    if (old && old.parentNode) old.parentNode.removeChild(old);
    active[language].script = null;
  }

  async function load(language, runtimeUrl) {
    if (language !== 'c' && language !== 'cpp') throw new Error('Language অবশ্যই c অথবা cpp হতে হবে।');
    var target = preview(language);
    if (!target.canvas) throw new Error(language.toUpperCase() + ' Game Preview Canvas পাওয়া যায়নি।');
    if (!window.WebAssembly) throw new Error('এই Browser-এ WebAssembly সমর্থিত নয়।');

    var baseUrl = normalizeBaseUrl(runtimeUrl);
    setState(language, 'loading', 'Build manifest পরীক্ষা করা হচ্ছে…');
    removeScript(language);
    active[language].module = null;

    try {
      await readManifest(baseUrl, language);
      // Check WebGL2 availability on a separate probe canvas. Never acquire a
      // 2D context on the real preview canvas before Emscripten initializes it.
      var probe = document.createElement('canvas');
      var gl = probe.getContext('webgl2', { alpha: false, antialias: true });
      if (!gl) throw new Error('WebGL 2 পাওয়া যায়নি। এই Device/Browser-এ WebGL 2 চালু থাকতে হবে।');
      var lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();

      target.canvas.width = 960;
      target.canvas.height = 540;
      // Avoid accidentally reusing a factory left by a previous runtime load.
      try { delete window.createAetherGame; } catch (_) { window.createAetherGame = undefined; }
      var script = document.createElement('script');
      script.async = true;
      script.src = new URL('game.js', baseUrl).href;
      active[language].script = script;
      active[language].baseUrl = baseUrl.href;

      await new Promise(function (resolve, reject) {
        script.onload = resolve;
        script.onerror = function () { reject(new Error('game.js লোড করা যায়নি। game.js ও game.wasm একই Build Directory-তে আছে কি না পরীক্ষা করো।')); };
        document.head.appendChild(script);
      });

      if (typeof window.createAetherGame !== 'function') {
        throw new Error('Emscripten createAetherGame() Factory পাওয়া যায়নি।');
      }

      var moduleConfig = {
        canvas: target.canvas,
        print: function (line) { console.log('[AETHER CRAFT ' + language.toUpperCase() + ']', line); },
        printErr: function (line) { console.error('[AETHER CRAFT ' + language.toUpperCase() + ']', line); },
        setStatus: function (line) {
          if (active[language].state === 'loading' && line) setState(language, 'loading', line);
        },
        monitorRunDependencies: function (left) {
          if (left) setState(language, 'loading', 'Runtime resources লোড হচ্ছে (' + left + ')…');
        },
        locateFile: function (path) { return new URL(path, baseUrl).href; },
        onAbort: function (reason) { setState(language, 'error', 'WebAssembly Abort: ' + String(reason || 'unknown')); }
      };

      var module = await window.createAetherGame(moduleConfig);
      active[language].module = module;
      if (!module || typeof module !== 'object') throw new Error('Emscripten Runtime Module তৈরি হয়নি।');
      setState(language, 'running', 'WebAssembly Game Runtime চালু হয়েছে।');
      return { ok: true, language: language, module: module };
    } catch (error) {
      setState(language, 'error', error && error.message ? error.message : String(error));
      throw error;
    }
  }

  function pause(language) {
    var module = active[language] && active[language].module;
    if (!module) throw new Error('প্রথমে Game Runtime চালু করো।');
    if (typeof module._amRuntimePause !== 'function') {
      throw new Error('Pause export পাওয়া যায়নি।');
    }
    module._amRuntimePause();
    setState(language, 'paused', 'Game Pause করা হয়েছে।');
    return true;
  }

  function resume(language) {
    var module = active[language] && active[language].module;
    if (!module) throw new Error('প্রথমে Game Runtime চালু করো।');
    if (typeof module._amRuntimeResume !== 'function') {
      throw new Error('Resume export পাওয়া যায়নি।');
    }
    module._amRuntimeResume();
    setState(language, 'running', 'Game Runtime চলছে।');
    return true;
  }

  function getState(language) {
    if (language !== 'c' && language !== 'cpp') return null;
    return { state: active[language].state, baseUrl: active[language].baseUrl };
  }

  window.AetherCraftWasmRuntime = Object.freeze({
    load: load,
    pause: pause,
    resume: resume,
    getState: getState,
    version: '3.2.0'
  });
})(window, document);
