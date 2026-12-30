# Step 3 — Graphics Compiler Implementation V1

## Delivered

- A dedicated GitHub Actions workflow: `.github/workflows/graphics-wasm-build.yml`, using `graphics/compiler/build.py` as the single project build driver.
- Emscripten SDK installed by the GitHub Actions toolchain setup.
- raylib 6.2 Web backend build from its upstream `6.2` release tag.
- `graphics/compiler/build.py` build driver.
- C11 and C++17 multi-translation-unit smoke projects.
- Asset preloading into Emscripten MEMFS at `/assets`.
- WebGL 2 runtime shell and build manifest generation.

## Build from GitHub

1. Push the update to the repository's default branch.
2. Open GitHub → Actions.
3. Select **AETHER MINE Graphics WASM Build**.
4. Choose `c-smoke` or `cpp-smoke`.
5. Run the workflow and wait for the job.
6. Download the matching `AETHER-MINE-GRAPHICS-c-smoke-WASM` or `AETHER-MINE-GRAPHICS-cpp-smoke-WASM` artifact.
7. Serve the extracted files over HTTPS or localhost and open `index.html`.

A push touching `graphics/**` also runs the default C smoke build.

## Project format

Each project has a `project.json` file:

```json
{
  "projectId": "my-game",
  "language": "cpp",
  "standard": "c++17",
  "sources": ["src/main.cpp", "src/player.cpp"],
  "includeDirs": ["include"],
  "assetsDir": "assets"
}
```

All source files must match the selected language. Header files are reached through include directives and configured include directories. The GitHub Actions workflow invokes the build driver. It compiles each translation unit to an object file and links all objects in one final Emscripten link step.

## Output

- `game.js` — Emscripten JavaScript loader.
- `game.wasm` — WebAssembly binary.
- `game.data` — optional preloaded asset archive.
- `build-manifest.json` — compiler, target, source language, flags, artifact sizes and SHA-256 hashes.
- `build.log` — build summary; detailed compiler diagnostics remain in the Actions job log.
- `index.html`, `game-runtime.js`, `game-runtime.css` — isolated browser runtime shell.

## Important boundaries

1. The workflow is the trusted compilation environment. A browser Worker cannot directly run the host's native Emscripten compiler.
2. This workflow currently builds the included smoke projects from the repository. A later editor integration needs an authenticated build-job API to transfer user project files into an isolated CI/remote build workspace. Do not put GitHub tokens in browser JavaScript.
3. `game-runtime.html` is a standalone runtime shell, not yet wired into the existing Code Editor or Game Runner.
4. Step 2 engine headers are declarations only. The smoke projects call raylib directly; they do not imply that all AETHER MINE engine APIs are implemented.
5. WebAssembly output is not a native APK/AAB payload.
6. The runtime requires HTTPS/localhost and WebGL 2. Production deployment still needs sandboxed iframe/CSP review.

## Validation checklist

- [ ] GitHub Actions installs Emscripten 7.0.5 successfully.
- [ ] raylib 6.2 Web library builds successfully.
- [ ] C11 smoke project produces `game.js` and `game.wasm`.
- [ ] C++17 smoke project produces `game.js` and `game.wasm`.
- [ ] Multi-file symbols link across translation units.
- [ ] Asset file is accessible at `/assets/...` in MEMFS.
- [ ] `build-manifest.json` hashes match generated files.
- [ ] Browser launches the output with WebGL 2.
- [ ] Fullscreen and runtime error display work.

The code is prepared for CI validation. The workflow and source files pass static checks, but the Emscripten build and browser runtime still require a successful GitHub Actions run and real-browser test. This milestone is not yet production-validated.

## Phase B — CRAFT Game Build Pipeline (Steps 2.5–2.7)

### Step 2.5 — Asset Preloading

C and C++ project configurations explicitly set:

```json
"assetPreload": {
  "enabled": true,
  "mountPoint": "/assets"
}
```

The compiler validates the configured asset directory, rejects symlinks, limits the package to 512 files and 64 MiB total, and preloads the project asset directory into Emscripten MEMFS at `/assets`. The existing engine-facing project paths such as `assets/checker.png` continue to resolve from the virtual root. Builds emit `asset-manifest.json`; `build-manifest.json` records preload strategy, mount point, file count, total bytes and per-file hashes.

### Step 2.6 — Compiler Error Panel Data

The build driver streams compiler output and extracts Clang-style error, warning and note records into `diagnostics.json`. The workflow's diagnostics step publishes a readable GitHub Actions job summary and native `::error` / `::warning` annotations. Diagnostic artifacts are uploaded even when compilation fails. This provides the backend data and CI presentation for the future in-editor Compiler Error Panel; it does not claim that the current browser editor already has a live panel.

### Step 2.7 — Build Progress and Cancellation

The build driver emits structured `@@AETHER_PROGRESS@@` JSON events for validation, compilation, linking, completion and cancellation. It handles SIGTERM/SIGINT by terminating the active compiler subprocess and records a cancelled diagnostic status when the runner allows cleanup. GitHub Actions also uses `timeout-minutes: 30` and `concurrency.cancel-in-progress: true`, so a newer run in the same workflow/ref cancels the older run. A manual Actions Cancel workflow run remains the user-facing cancellation control at this stage. An in-editor Cancel button requires a future authenticated build-job API and is not implemented by CI-only workflows.
