(function () {
  "use strict";
  const canvas = document.getElementById("canvas");
  const state = document.getElementById("runtime-state");
  const errorBox = document.getElementById("runtime-error");
  const showError = (message) => {
    errorBox.hidden = false;
    errorBox.textContent = String(message || "Unknown runtime error");
    state.textContent = "Runtime error";
  };

  if (!window.WebAssembly) {
    showError("This browser does not support WebAssembly.");
    return;
  }

  const probe = document.createElement("canvas");
  const gl = probe.getContext("webgl2", { alpha: false, antialias: true });
  if (!gl) {
    showError("WebGL 2 is unavailable. Please use a browser/device with WebGL 2 support.");
    return;
  }
  gl.getExtension("WEBGL_lose_context")?.loseContext();
  canvas.width = 960;
  canvas.height = 540;

  window.Module = {
    canvas,
    print: (text) => console.log("[AETHER GAME]", text),
    printErr: (text) => console.error("[AETHER GAME]", text),
    setStatus: (message) => { state.textContent = message || "Running"; },
    monitorRunDependencies: (left) => {
      state.textContent = left ? `Loading resources (${left})…` : "Starting game…";
    },
    onRuntimeInitialized: () => { state.textContent = "Game ready"; },
    onAbort: (reason) => showError(`WebAssembly startup failed: ${reason}`),
    locateFile: (path) => new URL(path, document.currentScript?.src || location.href).href
  };

  window.addEventListener("error", (event) => {
    if (event.message) showError(event.message);
  });
  document.getElementById("fullscreen-button").addEventListener("click", () => {
    const target = document.querySelector(".game-stage");
    if (document.fullscreenElement) document.exitFullscreen?.();
    else target.requestFullscreen?.();
  });

  const script = document.createElement("script");
  script.src = "./game.js";
  script.async = false;
  script.onerror = () => showError("Could not load game.js. Make sure the WASM build files are deployed together.");
  document.body.appendChild(script);
})();
