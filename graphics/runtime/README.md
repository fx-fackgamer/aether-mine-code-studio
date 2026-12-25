# AETHER MINE Graphics Browser Runtime

`game-runtime.html` is the isolated browser entry page for a WebAssembly build.

Required files in the same deployment directory:
- `index.html` (copy of `game-runtime.html`)
- `game-runtime.css`
- `game-runtime.js`
- `game.js`
- `game.wasm`
- `game.data` when assets were preloaded

The runtime checks WebAssembly and WebGL 2 support, creates a canvas, loads Emscripten output and provides a fullscreen control. Serve over HTTPS or localhost; do not run from `file://`.

This runtime is a separate game page and must not be embedded into the privileged editor DOM. Production integration should use a sandboxed iframe and a restrictive Content Security Policy. This first runtime shell is not yet an account/editor integration.
