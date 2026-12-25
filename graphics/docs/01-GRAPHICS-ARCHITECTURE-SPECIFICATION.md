# AETHER MINE GRAPHICS ENGINE
## Graphics Architecture Specification V1.0

- Product: AETHER MINE GRAPHICS ENGINE
- Parent platform: AETHER MINE CRAFT
- Purpose: C/C++ 2D and 3D game development
- Document status: Architecture baseline
- Prepared: 25 December 2026

## 1. Goals

1. Build and run C and C++ games in supported browsers.
2. Provide 2D and 3D graphics through raylib as the initial backend.
3. expose a stable AETHER MINE API layer above raylib.
4. Keep the existing C/C++ Console Compiler and Output pages independent.
5. Design a later Native Runtime for Android and Desktop.
6. Support project export and later APK, PWA, AAB and ZIP publishing.

## 2. Non-goals for this architecture step

- No existing editor or worker code is replaced.
- No engine implementation is claimed.
- No APK/AAB is generated from a browser WASM build.
- No promise is made that every proposed API is available before implementation.
- No native toolchain is bundled in this architecture pack.

## 3. Selected technology

| Area | Baseline |
|---|---|
| C | C11, C17 |
| C++ | C++17, C++20, C++23 |
| Initial graphics backend | raylib 6.2 candidate |
| Browser compiler | Emscripten SDK 7.0.5 candidate |
| Browser output | `.wasm` + JavaScript loader + optional asset data |
| Browser graphics | WebGL 2 |
| Browser runtime | HTML Canvas + JavaScript + WebAssembly |
| Native graphics | raylib native backend |
| Native targets | Android, Windows/Linux initially |
| Publishing | APK, PWA, AAB, ZIP |

Versions are candidates selected from upstream release information checked on 25 December 2026. The exact pair must pass the first clean CI smoke build before being treated as locked production versions.

## 4. System boundaries

### Existing systems (preserve)
- `c-compiler.worker.js`
- `cpp-compiler.worker.js`
- Existing C/C++ Console Output views
- Account, PWA, publisher and existing APK/AAB workflows

### New Graphics system
- Graphics project model
- Graphics-specific C and C++ build workers
- Emscripten build toolchain
- raylib Web build
- AETHER MINE Engine API and backend adapters
- Browser Game Runtime
- Later native build targets

The Graphics system must not import or mutate the Console Compiler's internal runtime state. Shared editor utilities may be reused only through explicit, tested interfaces.

## 5. High-level architecture

```text
AETHER MINE CRAFT
  +-- C STUDIO
  |    +-- 2D GAME STUDIO
  |    +-- 3D GAME STUDIO
  +-- C++ STUDIO
       +-- 2D GAME STUDIO
       +-- 3D GAME STUDIO

Graphics Project
  -> Graphics Build Orchestrator
  -> C or C++ Graphics Build Worker
  -> Emscripten + raylib Web libraries
  -> game.js + game.wasm + optional game.data
  -> Browser Runtime
  -> Canvas + WebGL 2
```

Native path:

```text
Same logical Game Project
  -> Native Build Configuration
  -> Platform Native Compiler + raylib native backend
  -> Android package OR Desktop executable
  -> platform-specific validation and signing
```

Browser and Native are separate build targets. A `.wasm` file is not an Android APK or an AAB.

## 6. Layer responsibilities

1. **Editor layer:** editing, project navigation, diagnostics and build controls.
2. **Project layer:** source/header/assets/configuration and project identity.
3. **Build orchestration:** validates project, chooses target, schedules worker, collects artifacts.
4. **Compiler layer:** compiles and links C/C++ sources using target-specific toolchain.
5. **AETHER MINE API layer:** stable public functions and types.
6. **Backend layer:** maps AETHER MINE API calls to raylib/platform services.
7. **Runtime layer:** loads artifacts, creates canvas/context, forwards lifecycle and reports errors.
8. **Publishing layer:** packages a target-specific artifact with metadata and validation.

## 7. Engine/backend separation

```text
Game Source
  -> AETHER MINE public headers
  -> Engine modules
  -> Backend adapter
  -> raylib
  -> Browser or Native platform
```

Game code should not depend directly on raylib types unless an explicitly named escape hatch is introduced later. Public `AM*` types are owned by AETHER MINE. Backend-specific types remain private.

## 8. Browser target

- Use Emscripten to compile and link C/C++ into WebAssembly.
- Use a raylib build configured for the HTML5/WebAssembly target.
- Generate a JavaScript loader and WASM binary; package assets separately or embed them.
- Request WebGL 2 using Emscripten settings `-sMIN_WEBGL_VERSION=2 -sMAX_WEBGL_VERSION=2` for the strict WebGL 2 target.
- Provide a clear unsupported-device message if WebGL 2 context creation fails.
- First release is single-threaded. Pthreads are deferred until hosting headers and deployment behavior are verified.
- Browser assets are made available through Emscripten's virtual file system; they are not arbitrary host filesystem access.

## 9. Native target

Native builds use native toolchains and native raylib backend configurations. Platform-specific input, window, audio, filesystem, permissions, packaging and signing are handled in native adapters. Browser artifacts are never repackaged as native binaries.

## 10. Portability rules

- Public headers must compile as both C and C++.
- Use `extern "C"` guards around C ABI declarations.
- Avoid exposing `Texture2D`, `Camera3D`, `Vector3` or other raylib structs in public headers.
- Use fixed-width integer types where ABI stability matters.
- Use opaque handles for engine-owned resources.
- Keep browser-only and native-only APIs behind documented capability checks.

## 11. Build artifact contract

A successful browser build should produce:
- `game.js` — Emscripten loader/runtime glue
- `game.wasm` — compiled game module
- `game.data` — optional preloaded asset package
- `build-manifest.json` — project/build metadata and hashes
- `build.log` — diagnostic record

The `.data` artifact is optional if assets are embedded or loaded through a different approved mechanism.

## 12. Error model

Build errors and runtime errors are distinct:
- validation error
- compile error
- link error
- artifact packaging error
- runtime initialization error
- WebGL/context error
- asset loading error
- game-reported error
- timeout or resource-limit termination

Every error should carry a stable code, human-readable message, phase, and optional source location.

## 13. Compatibility policy

The first browser release targets current supported browsers with WebAssembly and WebGL 2. A formal browser support matrix will be written after real device testing. No minimum device or FPS promise is made before measurements.

## 14. Architecture decisions

| ID | Decision |
|---|---|
| ADR-001 | Preserve existing Console Compiler unchanged |
| ADR-002 | Separate Graphics build workers |
| ADR-003 | raylib is the initial graphics backend |
| ADR-004 | AETHER MINE owns the public wrapper API |
| ADR-005 | Browser output is WASM + JS loader + optional data |
| ADR-006 | WebGL 2 is the initial browser graphics target |
| ADR-007 | First browser build is single-threaded |
| ADR-008 | Native builds use separate native toolchains |
| ADR-009 | Public headers must be C/C++ compatible |
| ADR-010 | Dependency versions are pinned after smoke-build verification |

## 15. Acceptance

Architecture is accepted when all documents in this pack agree on system boundaries, public API ownership, browser/native separation, artifact contract, dependency review, security requirements and integration constraints. Implementation acceptance is handled in later steps.
