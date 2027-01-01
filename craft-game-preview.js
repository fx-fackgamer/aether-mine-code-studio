/* AETHER MINE CRAFT — Phase C / Step 3.1: Game Preview Canvas
 * Creates the preview surface only. WebAssembly loading and game controls
 * are intentionally reserved for the following Phase C steps.
 */
(function (window, document) {
  'use strict';

  function paintCanvas(canvas, language) {
    if (!canvas || canvas.dataset.previewInitialized === '1') return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var width = canvas.width;
    var height = canvas.height;
    var gradient = ctx.createLinearGradient(0, 0, width, height);
    gradient.addColorStop(0, '#0b2136');
    gradient.addColorStop(1, '#050d18');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    ctx.strokeStyle = 'rgba(75, 133, 165, 0.13)';
    ctx.lineWidth = 1;
    for (var x = 0; x <= width; x += 48) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
    }
    for (var y = 0; y <= height; y += 48) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
    }

    ctx.strokeStyle = 'rgba(88, 176, 205, 0.24)';
    ctx.setLineDash([7, 8]);
    ctx.strokeRect(18, 18, width - 36, height - 36);
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(111, 192, 220, 0.72)';
    ctx.font = '600 15px Arial, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(language + ' STUDIO', 34, 48);

    ctx.fillStyle = 'rgba(157, 190, 213, 0.58)';
    ctx.font = '12px Arial, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('PREVIEW SURFACE · 16:9', width - 34, 48);

    canvas.dataset.previewInitialized = '1';
  }

  function init() {
    paintCanvas(document.getElementById('cGamePreviewCanvas'), 'C');
    paintCanvas(document.getElementById('cppGamePreviewCanvas'), 'C++');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }

  window.AetherCraftGamePreview = Object.freeze({
    init: init,
    version: '3.1.0'
  });
})(window, document);
