/* AETHER MINE CRAFT — Secure Game Build Control & Live CI Integration
 * Browser contains only the user's short-lived account session. GitHub credentials stay in Worker secrets.
 */
(function (w, d) {
  'use strict';
  const API = 'https://aether-mine-pwa-publisher.fx-fackgamer.workers.dev';
  const $ = id => d.getElementById(id);
  const active = { c: null, cpp: null };
  const latestReady = { c: null, cpp: null };
  const timers = { c: null, cpp: null };
  const labels = { c: 'C STUDIO', cpp: 'C++ STUDIO' };
  const runIds = { c: 'cRunPage', cpp: 'cppRunPage' };

  function token() {
    try { return w.sessionStorage.getItem('aether_publisher_session') || ''; }
    catch (_) { return ''; }
  }
  async function api(path, body) {
    const session = token();
    if (!session) throw new Error('প্রথমে Verified AETHER MINE Account-এ Login করো।');
    const response = await fetch(new URL(path, API), {
      method: body ? 'POST' : 'GET', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + session },
      body: body ? JSON.stringify(body) : undefined
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || !result.ok) throw new Error(result.error || ('Cloud Build API error ' + response.status));
    return result;
  }
  function setText(node, value) { if (node) node.textContent = String(value == null ? '' : value); }
  function buildId() {
    const random = w.crypto && w.crypto.getRandomValues ? Array.from(w.crypto.getRandomValues(new Uint32Array(2)), n => n.toString(36)).join('') : Math.random().toString(36).slice(2);
    return ('cb_' + Date.now().toString(36) + random).slice(0, 22);
  }
  function filePayload(project, language) {
    const entries = [], sourceExt = language === 'c' ? /\.c$/i : /\.(cpp|cc|cxx)$/i;
    Object.keys(project.files || {}).sort().forEach(path => {
      const value = project.files[path];
      if (typeof value !== 'string') throw new Error('ফাইলের Content সঠিক নয়: ' + path);
      if (/^assets\//i.test(path)) {
        const match = /^data:[^;,]+(?:;[^,]*)?;base64,([A-Za-z0-9+/=\s]+)$/i.exec(value);
        if (!match) throw new Error('Asset Base64 Data URL সঠিক নয়: ' + path);
        entries.push({ path, encoding: 'base64', content: match[1].replace(/\s/g, '') });
      } else if (sourceExt.test(path) || /\.(h|hh|hpp|hxx)$/i.test(path)) {
        entries.push({ path, encoding: 'utf-8', content: value });
      } else {
        throw new Error('Unsupported CRAFT Game Build file: ' + path);
      }
    });
    return entries;
  }
  function panel(lang) { return $('craftCloudPanel-' + lang); }
  function setRunButton(lang, enabled) {
    const root = panel(lang);
    const button = root && root.querySelector('[data-run-game]');
    if (button) button.disabled = !enabled;
  }
  function storeReady(lang, id) {
    if (!/^cb_[a-z0-9]{8,20}$/.test(String(id || ''))) return;
    latestReady[lang] = id;
    try { w.sessionStorage.setItem('aether_craft_ready_' + lang, id); } catch (_) {}
    setRunButton(lang, true);
    const root = panel(lang);
    setText(root && root.querySelector('[data-run-game-status]'), 'সফল Build প্রস্তুত — ' + id);
  }
  function setProgress(lang, result) {
    const root = panel(lang); if (!root) return;
    const percent = Math.max(0, Math.min(100, Number(result.progress) || 0));
    const fill = root.querySelector('[data-progress-fill]');
    const bar = root.querySelector('[data-progress-bar]');
    setText(root.querySelector('[data-percent]'), percent + '%');
    if (fill) fill.style.width = percent + '%';
    if (bar) bar.setAttribute('aria-valuenow', String(percent));
    setText(root.querySelector('[data-stage]'), String(result.stage || result.status || 'queued').toUpperCase());
    setText(root.querySelector('[data-message]'), result.message || 'GitHub Actions status অপেক্ষা করছে।');
    setText(root.querySelector('[data-build-id]'), result.buildId || active[lang] || '—');
    const link = root.querySelector('[data-run-link]');
    if (link) {
      if (result.runUrl) { link.href = result.runUrl; link.hidden = false; }
      else { link.removeAttribute('href'); link.hidden = true; }
    }
    const cancel = root.querySelector('[data-cancel]');
    if (cancel) cancel.disabled = ['ready', 'failed', 'cancelled'].includes(result.status) || result.status === 'cancel_requested';
    const stepBox = root.querySelector('[data-steps]');
    if (stepBox && Array.isArray(result.steps)) {
      stepBox.replaceChildren();
      result.steps.forEach(step => {
        const row = d.createElement('span');
        row.className = 'craft-cloud-step ' + (step.conclusion || step.status || 'queued');
        row.textContent = (step.conclusion === 'success' ? '✓ ' : step.status === 'in_progress' ? '◉ ' : step.conclusion === 'failure' ? '✕ ' : '· ') + step.name;
        stepBox.appendChild(row);
      });
    }
    if (result.failedStep) setText(root.querySelector('[data-error]'), 'Failed step: ' + result.failedStep + '. বিস্তারিত Compiler Log দেখতে GitHub Actions খুলুন।');
    else if (result.status === 'failed') setText(root.querySelector('[data-error]'), 'Build ব্যর্থ হয়েছে। GitHub Actions Log খুলে Compiler Output পরীক্ষা করো।');
    else if (result.status === 'cancelled') setText(root.querySelector('[data-error]'), 'Build বাতিল হয়েছে।');
    else setText(root.querySelector('[data-error]'), '');
    if (w.craftSetBuildProgress) w.craftSetBuildProgress(lang, percent, result.stage || result.status, result.message || '');
  }
  function stopPolling(lang) {
    if (timers[lang]) clearTimeout(timers[lang]);
    timers[lang] = null;
  }
  async function poll(lang) {
    if (!active[lang]) return;
    try {
      const id = active[lang];
      const result = await api('/craft/build/status?buildId=' + encodeURIComponent(id));
      setProgress(lang, result);
      if (['ready', 'failed', 'cancelled'].includes(result.status)) {
        stopPolling(lang);
        active[lang] = null;
        try { w.sessionStorage.removeItem('aether_craft_cloud_' + lang); } catch (_) {}
        if (result.status === 'ready') {
          storeReady(lang, result.buildId || id);
          w.AetherMineCraftBridge?.toast(labels[lang] + ' Cloud Game Build সফল হয়েছে। এখন ▶ RUN GAME চাপো।');
        } else {
          w.AetherMineCraftBridge?.toast(labels[lang] + ' Cloud Build: ' + result.status);
        }
        return;
      }
    } catch (error) {
      const root = panel(lang);
      setText(root && root.querySelector('[data-error]'), error.message);
    }
    timers[lang] = setTimeout(() => poll(lang), 5000);
  }
  async function runGame(lang) {
    const id = latestReady[lang];
    if (!id) throw new Error('এই Studio-তে সফল Cloud Build পাওয়া যায়নি। আগে Build সম্পন্ন করো।');
    if (!w.AetherCraftWasmRuntime || typeof w.AetherCraftWasmRuntime.load !== 'function') {
      throw new Error('WebAssembly Runtime Loader পাওয়া যায়নি। craft-wasm-runtime.js লোড হয়েছে কি না পরীক্ষা করো।');
    }
    const root = panel(lang);
    const button = root && root.querySelector('[data-run-game]');
    if (button) button.disabled = true;
    setText(root && root.querySelector('[data-run-game-status]'), 'Worker থেকে WASM Artifact লোড হচ্ছে…');
    try {
      await w.AetherCraftWasmRuntime.load(lang, id);
      setText(root && root.querySelector('[data-run-game-status]'), 'Game চলছে — Build ID: ' + id);
      w.AetherMineCraftBridge?.toast(labels[lang] + ' Game Runtime চালু হয়েছে।');
    } catch (error) {
      setText(root && root.querySelector('[data-run-game-status]'), 'Runtime Error: ' + error.message);
      if (root) setText(root.querySelector('[data-error]'), error.message);
      throw error;
    } finally {
      if (button) button.disabled = false;
    }
  }
  async function start(lang) {
    if (active[lang]) throw new Error('এই Studio-তে একটি Cloud Build চলছে। আগে সেটি শেষ বা Cancel করো।');
    const bridge = w.AetherMineCraftBridge, explorer = w.AetherCraftFileExplorer;
    if (!bridge || !explorer) throw new Error('CRAFT Project Editor প্রস্তুত নয়।');
    if (!token()) throw new Error('Cloud Game Build-এর জন্য Verified AETHER MINE Account Login প্রয়োজন।');
    explorer.saveAll(lang);
    const project = bridge.project(lang);
    if (!project) throw new Error('আগে একটি CRAFT Project Open করো।');
    const cfg = project.buildConfig || {};
    if (cfg.target !== 'web-game' || cfg.graphicsBackend !== 'raylib')
      throw new Error('Build Config-এ Web Game এবং raylib নির্বাচন করে Save Configuration করো।');
    const files = filePayload(project, lang);
    const sources = files.filter(file => lang === 'c' ? /\.c$/i.test(file.path) : /\.(cpp|cc|cxx)$/i.test(file.path));
    const mainSource = cfg.mainSource || project.mainFile;
    if (!sources.some(file => file.path === mainSource)) throw new Error('Build Config-এর Main Source file পাওয়া যায়নি।');
    const id = buildId(); active[lang] = id; stopPolling(lang);
    try { w.sessionStorage.setItem('aether_craft_cloud_' + lang, id); } catch (_) {}
    setProgress(lang, { buildId: id, status: 'preparing', stage: 'uploading', progress: 2, message: 'Project নিরাপদে Cloud Build Worker-এ পাঠানো হচ্ছে…' });
    let result;
    try {
      result = await api('/craft/build', {
        buildId: id, projectId: project.id, projectName: project.name, language: lang,
        standard: project.standard, optimization: cfg.optimization || 'O2',
        mainSource, includeDirs: cfg.includeDirs || [], defines: cfg.defines || [],
        outputName: cfg.outputName || project.name, files
      });
    } catch (error) {
      active[lang] = null;
      try { w.sessionStorage.removeItem('aether_craft_cloud_' + lang); } catch (_) {}
      throw error;
    }
    setProgress(lang, { ...result, buildId: result.buildId || id, progress: 5, stage: 'queued', message: result.message });
    poll(lang);
  }
  async function cancel(lang) {
    if (!active[lang]) return;
    const button = panel(lang)?.querySelector('[data-cancel]');
    if (button) button.disabled = true;
    try {
      const result = await api('/craft/build/cancel', { buildId: active[lang] });
      setProgress(lang, { ...result, progress: 90, stage: 'cancel_requested' });
      poll(lang);
    } catch (error) {
      if (button) button.disabled = false;
      setText(panel(lang)?.querySelector('[data-error]'), error.message);
    }
  }
  function mount(lang) {
    const editor = $(lang === 'c' ? 'cEditorPanel' : 'cppEditorPanel');
    const run = $(runIds[lang]);
    const actions = run && run.querySelector('.cpp-run-actions');
    if (!editor || !actions || panel(lang)) return;
    const editorToolbar = editor.querySelector('.cpp-toolbar');
    if (editorToolbar && !editorToolbar.querySelector('[data-craft-cloud="' + lang + '"]')) {
      const cloud = d.createElement('button');
      cloud.type = 'button'; cloud.className = 'cpp-tool';
      cloud.dataset.craftCloud = lang; cloud.textContent = '☁ Cloud Game Build';
      cloud.addEventListener('click', () => {
        const openRun = $(lang === 'c' ? 'cCompileBtn' : 'cppCompileBtn');
        if (openRun) openRun.click();
        start(lang).catch(error => w.AetherMineCraftBridge?.toast('Cloud Build হয়নি: ' + error.message));
      });
      editorToolbar.appendChild(cloud);
    }
    if (!actions.querySelector('[data-cloud-start="' + lang + '"]')) {
      const cloud = d.createElement('button');
      cloud.type = 'button'; cloud.className = 'cpp-tool run';
      cloud.dataset.cloudStart = lang; cloud.textContent = '☁ Secure Cloud Build';
      cloud.addEventListener('click', () => start(lang).catch(error => w.AetherMineCraftBridge?.toast('Cloud Build হয়নি: ' + error.message)));
      actions.appendChild(cloud);
    }
    const box = d.createElement('section');
    box.id = 'craftCloudPanel-' + lang; box.className = 'craft-cloud-panel';
    box.setAttribute('aria-live', 'polite');
    box.innerHTML = '<header><strong>SECURE CLOUD GAME BUILD</strong><span data-percent>0%</span></header>' +
      '<div class="craft-cloud-track" data-progress-bar role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><span data-progress-fill></span></div>' +
      '<div class="craft-cloud-meta"><strong data-stage>READY</strong><span data-message>Verified Account দিয়ে Cloud Build শুরু করো।</span></div>' +
      '<div class="craft-cloud-steps" data-steps></div>' +
      '<div class="craft-cloud-foot"><span>Build ID: <code data-build-id>—</code></span><div><a data-run-link target="_blank" rel="noopener noreferrer" hidden>GitHub Actions Details ↗</a><button type="button" data-cancel>■ Cancel Cloud Build</button></div></div>' +
      '<div class="craft-cloud-run"><button type="button" class="cpp-tool run" data-run-game disabled>▶ RUN GAME</button><span data-run-game-status>সফল Build হলে RUN GAME চালু হবে।</span></div>' +
      '<p class="craft-cloud-error" data-error></p>';
    actions.insertAdjacentElement('afterend', box);
    box.querySelector('[data-cancel]').disabled = true;
    box.querySelector('[data-cancel]').addEventListener('click', () => cancel(lang));
    box.querySelector('[data-run-game]').addEventListener('click', () => {
      runGame(lang).catch(error => w.AetherMineCraftBridge?.toast('Game চালু হয়নি: ' + error.message));
    });
    try {
      const ready = w.sessionStorage.getItem('aether_craft_ready_' + lang) || '';
      if (/^cb_[a-z0-9]{8,20}$/.test(ready)) storeReady(lang, ready);
    } catch (_) {}
    let saved = '';
    try { saved = w.sessionStorage.getItem('aether_craft_cloud_' + lang) || ''; } catch (_) {}
    if (/^cb_[a-z0-9]{8,20}$/.test(saved)) {
      active[lang] = saved;
      setProgress(lang, { buildId: saved, status: 'queued', progress: 5, stage: 'restoring', message: 'আগের Cloud Build-এর Status পুনরুদ্ধার হচ্ছে…' });
      poll(lang);
    }
  }
  function init() { mount('c'); mount('cpp'); }
  if (d.readyState === 'loading') d.addEventListener('DOMContentLoaded', init, { once: true }); else init();
  if (w.MutationObserver && d.body) new MutationObserver(init).observe(d.body, { childList: true, subtree: true });
  w.AetherCraftCloudBuild = Object.freeze({ start, cancel, poll, runGame });
})(window, document);
