# AETHER MINE Graphics System

AETHER MINE Graphics Engine is organized around a shared C/C++ API contract, raylib backend, dedicated Emscripten compiler, and isolated WebAssembly runtime.

## Milestones

- **Step 2 — Architecture:** design documents, public API headers, folder structure and dependency review.
- **Step 3 — Graphics Compiler V1:** Emscripten CI setup, C/C++ multi-translation-unit builds, raylib Web linking, asset preloading, build manifest and browser runtime shell.
- **Future:** engine API implementations, editor build-job integration, cancellation/progress service, native Android/Desktop builds, and publishing integration.

## Key paths

- `compiler/build.py` — CI-side build driver.
- `compiler/projects/c-smoke/` — C11 multi-file example.
- `compiler/projects/cpp-smoke/` — C++17 multi-file example.
- `runtime/` — isolated WebAssembly runtime.
- `engine/include/` — public API declarations from Step 2.
- `docs/10-STEP-3-COMPILER-IMPLEMENTATION.md` — setup and validation notes.

The Step 3 smoke examples use raylib directly. The AETHER MINE public headers are still API declarations; engine implementations are not claimed to exist yet.
