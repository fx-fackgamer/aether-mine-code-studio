(function () {
  "use strict";

  const canvas = document.getElementById("canvas");
  const state = document.getElementById("runtime-state");
  const errorBox = document.getElementById("runtime-error");
  const pauseButton = document.getElementById("pause-button");
  let gameModule = null;
  let paused = false;

  const setPaused = (next) => {
    if (!gameModule) return;
    const fn = next ? gameModule._amRuntimePause : gameModule._amRuntimeResume;
    if (typeof fn !== "function") {
      showError("Pause/Resume exports are missing. Rebuild with the Step 5 compiler.");
      return;
    }
    fn();
    paused = next;
    pauseButton.textContent = paused ? "Resume" : "Pause";
    state.textContent = paused ? "Game paused" : "Game running";
  };

  window.addEventListener("message", (event) => {
    if (event.source !== window.parent || !event.data || event.data.__aetherGraphics !== true) return;
    if (event.data.type === "pause") setPaused(true);
    if (event.data.type === "resume") setPaused(false);
    if (event.data.type === "restart") window.location.reload();
  });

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

  const script = document.createElement("script");
  script.src = new URL("./game.js", document.baseURI).href;
  script.async = false;

  const moduleConfig = {
    canvas,
    print: (text) => console.log("[AETHER GAME]", text),
    printErr: (text) => console.error("[AETHER GAME]", text),
    setStatus: (message) => {
      state.textContent = message || "Running";
    },
    monitorRunDependencies: (left) => {
      state.textContent = left ? `Loading resources (${left})…` : "Starting game…";
    },
    onRuntimeInitialized: () => {
      state.textContent = "Game ready";
    },
    onAbort: (reason) => {
      showError(`WebAssembly startup failed: ${reason}`);
    },
    locateFile: (path) => new URL(path, script.src).href
  };

  window.addEventListener("error", (event) => {
    if (event.message) showError(event.message);
  });

  pauseButton.addEventListener("click", () => setPaused(!paused));
  document.getElementById("restart-button").addEventListener("click", () => window.location.reload());

  document.getElementById("fullscreen-button").addEventListener("click", () => {
    const target = document.querySelector(".game-stage");
    if (document.fullscreenElement) {
      document.exitFullscreen?.();
    } else {
      target.requestFullscreen?.();
    }
  });

  script.onload = () => {
    const factory = window.createAetherGame;
    if (typeof factory !== "function") {
      showError("The WebAssembly loader did not expose createAetherGame().");
      return;
    }

    try {
      Promise.resolve(factory(moduleConfig)).then((module) => {
        gameModule = module;
        window.__aetherGraphicsModule = module;
        state.textContent = "Game running";
        if (window.parent !== window) {
          window.parent.postMessage({ __aetherGraphics: true, type: "ready" }, "*");
        }
      }).catch((error) => {
        showError(error && error.message ? error.message : error);
      });
    } catch (error) {
      showError(error && error.message ? error.message : error);
    }
  };

  script.onerror = () => {
    showError("Could not load game.js. Make sure the WASM build files are deployed together.");
  };

  document.body.appendChild(script);
})();
