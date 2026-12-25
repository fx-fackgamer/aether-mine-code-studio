# Step 4 — Graphics Engine Foundation

## Goal
Use one stable AETHER MINE C ABI from both C11 and C++17 projects, with raylib as the first backend.

## Implemented in this update
1. Window lifecycle and frame loop.
2. 2D drawing primitives and Camera2D handles.
3. Keyboard, mouse and touch input queries.
4. Camera3D, 3D primitives and model load/draw/unload.
5. Texture, sound and music resource loading/unloading.
6. Basic object records and scene membership.
7. Compiler integration: `build.py` compiles the shared C backend for both project languages.
8. C and C++ smoke entry points now call the AETHER MINE API instead of calling raylib directly.

## Build
Push the changed files, then run:
`Actions → AETHER MINE Graphics WASM Build → Run workflow`.

Both `c-smoke` and `cpp-smoke` must succeed. Each resulting `obj/` directory should now contain two project translation units plus the shared backend object (`unit-2.o`).

## Acceptance checks
- Both jobs report success.
- Both manifests list `game.js`, `game.wasm`, and the optional `game.data`.
- Both builds include three object files.
- Download each artifact and serve it over HTTPS or localhost.
- Confirm the runtime displays the 2D labels and 3D cube on a WebGL 2-capable browser/device.

## Deliberate limitations
This is the first implementation milestone, not full Step 4 completion. Scene serialization, scene rendering, object transform rendering, font drawing, texture drawing, full asset lifecycle, music stream updates, advanced 3D materials/animation, native Android/Desktop backends, and editor integration remain future work. `amLoadScene` and `amSaveScene` currently return `AM_ERROR_UNSUPPORTED`.
