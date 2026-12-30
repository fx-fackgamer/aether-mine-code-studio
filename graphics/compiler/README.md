# AETHER MINE Graphics Compiler — V1

The dedicated WebAssembly build pipeline is separate from the existing console C/C++ compiler workers.

## Pipeline

1. Select a project folder containing `project.json`.
2. Validate language, standard, source files, include directories and assets.
3. Build raylib 6.2 for the Emscripten Web target.
4. Compile each C/C++ translation unit independently.
5. Link all object files with raylib and Emscripten.
6. Preload the optional `assets/` directory into `/assets`.
7. Emit `game.js`, `game.wasm`, optional `game.data`, `build-manifest.json`, and `build.log`.

## Project manifest

```json
{
  "projectId": "my-graphics-game",
  "language": "c",
  "standard": "c11",
  "sources": ["src/main.c", "src/player.c"],
  "includeDirs": ["include"],
  "assetsDir": "assets"
}
```

For C++ use `"language": "cpp"` and a supported standard such as `"c++17"`; every translation unit must be `.cc`, `.cpp`, or `.cxx`. C and C++ translation units cannot be mixed in this first milestone.

## Run in CI

Use **Actions → AETHER MINE Graphics WASM Build → Run workflow**, then select `c-smoke` or `cpp-smoke`. The workflow uploads the browser runtime and compiler artifacts together.

The CI workflow installs Emscripten SDK 7.0.5, builds raylib 6.2 from its `6.2` release tag with `emmake`, then invokes the build driver. The driver can also use an existing `libraylib.web.a`; its CMake fallback requires `emcmake`, CMake, and Python 3. See `graphics/docs/10-STEP-3-COMPILER-IMPLEMENTATION.md`.

## Limits and safety

- Maximum 128 translation units.
- Maximum 2 MiB per source/header input checked by the driver.
- Maximum 64 MiB total assets.
- Project paths must remain inside the project directory; symlink assets are rejected.
- CI is the trusted compilation environment. The browser Worker must not attempt to execute native `emcc` binaries.
- Build artifacts are Web targets only; they are not APK/AAB or native desktop binaries.

## Status

Compiler orchestration, CI workflow, C/C++ multi-file smoke projects, asset preloading and browser runtime shell are implemented. A successful Emscripten CI run and browser WebGL 2 test are still required before calling the toolchain production-validated.


## Compiler diagnostics and build progress

The C and C++ browser studios use `craft-build.worker.js` for console compile/run.
The Run & Output page displays staged progress (compiler loading, project
preparation, per-source compilation, linking, WebAssembly validation, and run),
a percentage bar, structured Clang/linker diagnostics, and a Cancel Build action.
Cancel terminates the dedicated compiler Web Worker, so a long-running compile or
program cannot continue in the background.

The Emscripten game build driver emits machine-readable progress lines prefixed
with `@@AETHER_PROGRESS@@` and persists the event history to
`build-progress.json`. GitHub Actions workflows use `concurrency.cancel-in-progress`
and a job timeout; cancelling a workflow sends a termination signal to the build
driver, which terminates its active compiler subprocess group. Diagnostics are
stored in `diagnostics.json`; the GitHub Actions step summary includes both the
structured diagnostic list and the recorded build-stage timeline.
