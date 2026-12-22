AETHER MINE LUA NOVA — Browser Lua Runtime

Runtime source: Official Lua 5.4.9 (provided lua-5.4.9.tar.gz)
Target: WebAssembly via Emscripten; GitHub Pages browser execution.

The deploy.yml workflow compiles the source into lua54.js and lua54.wasm during Pages deployment. The generated artifacts are included in the Pages upload, not committed into the repository.

Browser sandbox removes io, os, package, debug, dofile and loadfile. Each Run creates a fresh Lua state. Execution is limited by an instruction budget and console output is capped at 32 KB.

This phase provides Lua language execution and print output. The Android JNI game API, 2D rendering, 3D model loading and animation are retained as native reference material and are not yet exposed by the browser runtime.
