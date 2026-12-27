# AETHER MINE Graphics Browser Runtime

Required files in one HTTPS deployment directory:
- `index.html` (copy of `game-runtime.html`)
- `game-runtime.css`, `game-runtime.js`
- `game.js`, `game.wasm`
- `game.data` when the project contains preloaded assets

The runtime checks WebAssembly and WebGL 2, loads the Emscripten module, and
provides Pause/Resume, Restart and Fullscreen controls. Pause/Resume calls the
exported `amRuntimePause` / `amRuntimeResume` functions. Restart reloads the
isolated runtime document.

The existing Studio `#gameRunner` can launch a deployed build through
`window.AetherGraphicsRunner.launch(url, name, returnTo)`. Deploy the complete Actions artifact directory first; the workflow currently uploads an artifact and does not automatically publish it to GitHub Pages. Its graphics-only
Pause/Resume/Restart controls communicate with the iframe using a validated
postMessage message shape. Keep the iframe sandboxed and serve builds over
HTTPS or localhost; `file://` is not supported.

A successful CI link is not a browser runtime test. Verify WebGL 2, asset fetches,
audio after a user gesture, and touch/keyboard input on an actual supported
browser/device.
