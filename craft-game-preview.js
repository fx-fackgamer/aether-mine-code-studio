/* AETHER MINE CRAFT — Phase C / Step 3.1-3.2: Game Preview + WASM surface */
(function (window, document) {
  'use strict';

  function prepareCanvas(canvas) {
    if (!canvas) return;
    // Do not call getContext("2d") here. Emscripten/raylib must be able to
    // create a WebGL context on this same canvas during the WASM load.
    canvas.width = 960;
    canvas.height = 540;
    canvas.dataset.previewInitialized = '1';
  }

  function init() {
    prepareCanvas(document.getElementById('cGamePreviewCanvas'));
    prepareCanvas(document.getElementById('cppGamePreviewCanvas'));
  }

  function setStatus(language, label, message, state) {
    var prefix = language === 'cpp' ? 'cpp' : 'c';
    var status = document.getElementById(prefix + 'GamePreviewState');
    var detail = document.getElementById(prefix + 'GamePreviewMessage');
    var overlay = document.getElementById(prefix + 'GamePreviewOverlay');
    var root = document.getElementById(prefix + 'GamePreview');
    if (status) status.textContent = label;
    if (detail) detail.textContent = message || '';
    if (root) {
      root.dataset.runtimeState = state || 'idle';
      root.classList.toggle('is-runtime-error', state === 'error');
      root.classList.toggle('is-runtime-loading', state === 'loading');
    }
    if (overlay) {
      overlay.hidden = state === 'running';
      var note = overlay.querySelector('.craft-game-preview-note');
      if (note && state) note.textContent = state === 'error' ? 'RUNTIME ERROR' :
        state === 'loading' ? 'LOADING WEBASSEMBLY' : 'WAITING FOR GAME RUNTIME';
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }

  window.AetherCraftGamePreview = Object.freeze({
    init: init,
    setStatus: setStatus,
    version: '3.2.0'
  });
})(window, document);
