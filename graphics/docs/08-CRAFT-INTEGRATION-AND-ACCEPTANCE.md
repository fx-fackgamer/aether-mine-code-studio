# CRAFT Integration and Architecture Acceptance — V1.0

## 1. Existing repository baseline

The inspected source archive already contains:
- `index.html`
- `c-compiler.worker.js`
- `cpp-compiler.worker.js`
- `sw.js`
- `.github/workflows/deploy.yml`
- `publisher-worker.js`
- `apk-builder/`
- `lua-runtime/` and Lua reference files
- existing account and publishing components

The existing C and C++ workers are Console Compiler workers. They are not Graphics workers.

## 2. Integration principles

1. Preserve existing Console Compiler behavior.
2. Add Graphics-specific workers under `graphics/compiler/`.
3. Do not rename or repurpose the existing console workers.
4. Keep browser runtime separate from Console Output.
5. Keep Native packaging separate from Browser WASM build.
6. Add graphics assets to the service worker cache only when runtime files are implemented and tested.
7. Update Pages deployment only when new runtime files require it; do not add a speculative build step to the existing deployment workflow.
8. Do not change account, publisher, APK or AAB behavior as part of Architecture Step 2.

## 3. Integration sequence

- Architecture and API contract
- Folder structure and documentation
- Compiler build environment
- Minimal C WebGL 2 smoke game
- Minimal C++ WebGL 2 smoke game
- Runtime page
- 2D engine
- 3D engine
- editor integration
- native targets
- publishing

## 4. Step 2 acceptance checklist

- [x] Architecture specification
- [x] Folder and file structure
- [x] Engine module design
- [x] Initial Graphics API contract and C/C++ headers
- [x] Compiler and runtime design
- [x] Dependency, version and license review
- [x] Security and performance design
- [x] CRAFT integration constraints
- [x] Documentation index and status notes

## 5. Validation performed for this architecture pack

The API headers are intended to be syntax-checked as C and C++. Documentation structure and archive integrity should be checked when the pack is generated.

Not performed in Step 2:
- Emscripten installation
- raylib compilation
- browser game build
- WebGL 2 runtime test
- native Android/Desktop build
- APK/AAB/PWA publishing test

Those are later implementation gates.

## 6. Step completion definition

Step 2 is complete when all listed design artifacts exist, header contracts pass C/C++ syntax checks, the updated project archive opens correctly, and no existing project file has been unintentionally changed.
