/* AETHER MINE CRAFT — Phase C / Step 3.3: Secure Worker WASM Artifact Runtime
 * Authenticated artifact requests are made to the Cloudflare Worker. GitHub storage
 * credentials never enter the browser; the Worker enforces verified-session ownership.
 */
(function (window, document) {
  'use strict';

  var API = 'https://aether-mine-pwa-publisher.fx-fackgamer.workers.dev';
  var active = {
    c: { module: null, scriptUrl: '', assetUrls: [], state: 'idle', buildId: '' },
    cpp: { module: null, scriptUrl: '', assetUrls: [], state: 'idle', buildId: '' }
  };

  function sessionToken() {
    try { return window.sessionStorage.getItem('aether_publisher_session') || ''; }
    catch (_) { return ''; }
  }
  function artifactUrl(buildId, fileName) {
    if (!/^cb_[a-z0-9]{8,20}$/.test(String(buildId || ''))) throw new Error('Build ID সঠিক নয়।');
    if (!/^(game\.js|game\.wasm|game\.data|game-runtime\.js|game-runtime\.css|build-manifest\.json|asset-manifest\.json)$/.test(fileName)) {
      throw new Error('অনুমোদিত নয় এমন Artifact ফাইল।');
    }
    return API + '/craft/build/artifact/' + encodeURIComponent(buildId) + '/' + encodeURIComponent(fileName);
  }
  async function fetchArtifact(buildId, fileName, token) {
    var response = await fetch(artifactUrl(buildId, fileName), {
      method: 'GET', cache: 'no-store', credentials: 'omit',
      headers: { Authorization: 'Bearer ' + token }
    });
    if (!response.ok) {
      var detail = '';
      try { var body = await response.json(); detail = body && body.error || ''; } catch (_) {}
      throw new Error(detail || ('Artifact download ব্যর্থ (HTTP ' + response.status + '): ' + fileName));
    }
    return response;
  }
  function preview(language) {
    var prefix = language === 'cpp' ? 'cpp' : 'c';
    return {
      canvas: document.getElementById(prefix + 'GamePreviewCanvas'),
      root: document.getElementById(prefix + 'GamePreview')
    };
  }
  function setState(language, state, message) {
    active[language].state = state;
    var title = state === 'loading' ? 'Loading WebAssembly' :
      state === 'running' ? 'Game Runtime Ready' :
      state === 'paused' ? 'Game Paused' :
      state === 'error' ? 'Runtime Error' : 'Runtime Ready';
    if (window.AetherCraftGamePreview &&
        typeof window.AetherCraftGamePreview.setStatus === 'function') {
      window.AetherCraftGamePreview.setStatus(language, title, message || '', state);
    }
  }
  function release(language) {
    var item = active[language];
    if (item.module && typeof item.module._amRuntimePause === 'function') {
      try { item.module._amRuntimePause(); } catch (_) {}
    }
    if (item.scriptUrl) {
      var script = document.querySelector('script[data-aether-craft-runtime="' + language + '"]');
      if (script && script.parentNode) script.parentNode.removeChild(script);
      URL.revokeObjectURL(item.scriptUrl);
    }
    item.assetUrls.forEach(function (url) { try { URL.revokeObjectURL(url); } catch (_) {} });
    item.module = null;
    item.scriptUrl = '';
    item.assetUrls = [];
  }
  function blobUrl(blob, language) {
    var url = URL.createObjectURL(blob);
    active[language].assetUrls.push(url);
    return url;
  }
  async function load(language, buildId) {
    if (language !== 'c' && language !== 'cpp') throw new Error('Language অবশ্যই c অথবা cpp হতে হবে।');
    var target = preview(language);
    if (!target.canvas) throw new Error(language.toUpperCase() + ' Game Preview Canvas পাওয়া যায়নি।');
    if (!window.WebAssembly) throw new Error('এই Browser-এ WebAssembly সমর্থিত নয়।');
    var token = sessionToken();
    if (!token) throw new Error('Verified AETHER MINE Account-এ Login করো।');
    if (!/^cb_[a-z0-9]{8,20}$/.test(String(buildId || ''))) throw new Error('সফল Build-এর Build ID পাওয়া যায়নি।');

    setState(language, 'loading', 'Worker থেকে নিরাপদে Build Manifest আনা হচ্ছে…');
    release(language);
    active[language].buildId = buildId;

    try {
      var manifestResponse = await fetchArtifact(buildId, 'build-manifest.json', token);
      var manifest = await manifestResponse.json();
      if (!manifest || manifest.language !== language) {
        throw new Error('Build Manifest-এর C/C++ Language মেলেনি।');
      }
      var artifactNames = (Array.isArray(manifest.artifacts) ? manifest.artifacts : [])
        .map(function (entry) { return entry && entry.name; });
      if (artifactNames.indexOf('game.js') === -1 || artifactNames.indexOf('game.wasm') === -1) {
        throw new Error('Build Artifact-এ game.js অথবা game.wasm নেই।');
      }

      // Fetch every executable/data artifact with the short-lived account session.
      // Blob URLs prevent unauthenticated direct requests to the private storage repo.
      var required = ['game.js', 'game.wasm'];
      if (artifactNames.indexOf('game.data') !== -1) required.push('game.data');
      if (artifactNames.indexOf('game-runtime.css') !== -1) required.push('game-runtime.css');
      var blobs = {};
      for (var i = 0; i < required.length; i++) {
        var name = required[i];
        var response = await fetchArtifact(buildId, name, token);
        blobs[name] = await response.blob();
      }

      var probe = document.createElement('canvas');
      var gl = probe.getContext('webgl2', { alpha: false, antialias: true });
      if (!gl) throw new Error('এই Browser/Device-এ WebGL 2 চালু নেই।');
      var lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();

      target.canvas.width = 960;
      target.canvas.height = 540;
      var wasmUrl = blobUrl(blobs['game.wasm'], language);
      var dataUrl = blobs['game.data'] ? blobUrl(blobs['game.data'], language) : '';
      if (blobs['game-runtime.css']) {
        var style = document.createElement('style');
        style.setAttribute('data-aether-craft-style', language);
        style.textContent = await blobs['game-runtime.css'].text();
        var previousStyle = document.querySelector('style[data-aether-craft-style="' + language + '"]');
        if (previousStyle) previousStyle.remove();
        document.head.appendChild(style);
      }

      var scriptUrl = blobUrl(blobs['game.js'], language);
      active[language].scriptUrl = scriptUrl;
      var script = document.createElement('script');
      script.async = true;
      script.src = scriptUrl;
      script.setAttribute('data-aether-craft-runtime', language);
      await new Promise(function (resolve, reject) {
        script.onload = resolve;
        script.onerror = function () { reject(new Error('Emscripten game.js চালু করা যায়নি।')); };
        document.head.appendChild(script);
      });
      if (typeof window.createAetherGame !== 'function') {
        throw new Error('Emscripten createAetherGame() Factory পাওয়া যায়নি।');
      }

      var moduleConfig = {
        canvas: target.canvas,
        print: function (line) { console.log('[AETHER CRAFT ' + language.toUpperCase() + ']', line); },
        printErr: function (line) { console.error('[AETHER CRAFT ' + language.toUpperCase() + ']', line); },
        locateFile: function (path) {
          if (/\.wasm(?:$|\?)/i.test(path)) return wasmUrl;
          if (/\.data(?:$|\?)/i.test(path) && dataUrl) return dataUrl;
          return path;
        },
        setStatus: function (message) {
          if (active[language].state === 'loading' && message) setState(language, 'loading', message);
        },
        monitorRunDependencies: function (left) {
          if (left) setState(language, 'loading', 'WebAssembly resource লোড হচ্ছে (' + left + ')…');
        },
        onAbort: function (reason) { setState(language, 'error', 'WebAssembly Abort: ' + String(reason || 'unknown')); }
      };
      var module = await window.createAetherGame(moduleConfig);
      if (!module || typeof module !== 'object') throw new Error('Emscripten Runtime Module তৈরি হয়নি।');
      active[language].module = module;
      setState(language, 'running', 'Private Worker Artifact থেকে WebAssembly Game চালু হয়েছে।');
      return { ok: true, language: language, buildId: buildId };
    } catch (error) {
      release(language);
      setState(language, 'error', error && error.message ? error.message : String(error));
      throw error;
    }
  }
  function pause(language) {
    var module = active[language] && active[language].module;
    if (!module) throw new Error('প্রথমে Game Runtime চালু করো।');
    if (typeof module._amRuntimePause !== 'function') throw new Error('Pause export পাওয়া যায়নি।');
    module._amRuntimePause();
    setState(language, 'paused', 'Game Pause করা হয়েছে।');
    return true;
  }
  function resume(language) {
    var module = active[language] && active[language].module;
    if (!module) throw new Error('প্রথমে Game Runtime চালু করো।');
    if (typeof module._amRuntimeResume !== 'function') throw new Error('Resume export পাওয়া যায়নি।');
    module._amRuntimeResume();
    setState(language, 'running', 'Game Runtime চলছে।');
    return true;
  }
  function stop(language) {
    if (language !== 'c' && language !== 'cpp') throw new Error('Language অবশ্যই c অথবা cpp হতে হবে।');
    release(language);
    setState(language, 'idle', 'Runtime resource release করা হয়েছে।');
    return true;
  }
  function getState(language) {
    if (language !== 'c' && language !== 'cpp') return null;
    return { state: active[language].state, buildId: active[language].buildId };
  }
  window.AetherCraftWasmRuntime = Object.freeze({
    load: load, pause: pause, resume: resume, stop: stop, getState: getState,
    version: '3.3.0'
  });
})(window, document);
