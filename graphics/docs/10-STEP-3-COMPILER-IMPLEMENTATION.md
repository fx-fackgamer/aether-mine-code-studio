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
