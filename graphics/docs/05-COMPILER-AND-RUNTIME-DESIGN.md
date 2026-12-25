# Graphics Compiler and Runtime Design — V1.0

## 1. Build target model

A build request explicitly selects one target:
- `web-wasm`
- `android-native` (later)
- `desktop-native` (later)

Target selection determines compiler, backend, flags, libraries, artifact format and validation. A web artifact must never be passed to native publishing as though it were a native binary.

## 2. Browser build pipeline

```text
Project manifest
  -> validate files and limits
  -> resolve source/header/include paths
  -> select C or C++ driver
  -> compile translation units
  -> link AETHER MINE + raylib Web libraries
  -> link with Emscripten
  -> package assets
  -> emit artifacts + build manifest
  -> validate outputs
```

Initial source language modes:
- C: `-std=c11` or `-std=c17`
- C++: `-std=c++17`, `-std=c++20`, or `-std=c++23`

The chosen standard is recorded in build metadata. The first milestone should compile one main source plus additional source files and headers. C/C++ mixed-language linking is not assumed until separately specified.

## 3. Proposed output files

| File | Required | Purpose |
|---|---:|---|
| `game.js` | yes | loader/runtime glue |
| `game.wasm` | yes | compiled module |
| `game.data` | optional | preloaded asset package |
| `build-manifest.json` | yes | reproducibility and artifact metadata |
| `build.log` | yes | diagnostic output |

## 4. Compiler worker responsibilities

Graphics worker:
- receive a structured build request
- validate request schema
- enforce source and asset limits
- create isolated build workspace
- invoke the build service/toolchain
- stream progress and diagnostics
- support cancellation
- enforce timeout
- return artifact metadata, not arbitrary filesystem paths

A browser-side Worker is a coordinator, not a substitute for a trusted compiler toolchain. The actual Emscripten compilation must occur in a controlled build environment such as CI/remote build service or a supported local toolchain. Do not assume a browser page can execute an installed native `emcc` binary directly.

## 5. Browser runtime

Runtime files (future):
- `game-runtime.html`
- `game-runtime.js`
- `game-runtime.css`
- `runtime-worker.js` (only if the chosen canvas/runtime design needs it)

Responsibilities:
- verify build manifest and expected artifact names
- initialize canvas and WebGL 2
- load Emscripten JS glue and WASM
- preload or fetch approved asset package
- initialize game lifecycle
- forward input and resize events
- show loading/build/runtime errors
- support pause/resume/restart/stop where supported
- release canvas, listeners, audio and runtime resources on stop

The runtime must not execute arbitrary generated HTML from the project as part of the privileged editor origin. Game execution should be isolated from account/editor UI, preferably in a dedicated sandboxed origin or appropriately sandboxed iframe. Exact iframe permissions are to be reviewed during implementation.

## 6. WebGL 2 settings

For a strict WebGL 2 target, the linker configuration should request:
`-sMIN_WEBGL_VERSION=2 -sMAX_WEBGL_VERSION=2`

The build must detect context creation failure and display a useful compatibility message. No automatic WebGL 1 fallback is promised in V1.

## 7. Asset packaging

Use Emscripten's virtual file system for conventional C/C++ file APIs. Assets may be preloaded into MEMFS or embedded; choose per project size and loading requirements. Build manifest records asset path, byte size, content hash and package strategy.

MEMFS is in-memory and does not provide permanent persistence by itself. Project saving remains the responsibility of the host application/project storage system.

## 8. Runtime cancellation and timeout

- Build cancellation terminates or cancels the build job through a server-supported cancellation mechanism.
- Runtime stop must tear down the game instance and release resources.
- A hard runtime limit may require terminating the isolated iframe/worker; cooperative game-loop checks alone cannot stop every infinite loop.
- A terminated runtime must not leave editor state or account session corrupted.

## 9. Native build separation

Native build uses native compiler and platform-specific raylib configuration. It has its own toolchain, output, signing, permissions and validation. Browser `.wasm` output is never used as the APK/AAB payload.
