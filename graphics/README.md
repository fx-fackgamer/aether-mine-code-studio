# AETHER MINE Graphics System

AETHER MINE Graphics Engine is organized around a shared C/C++ API contract, raylib backend, dedicated Emscripten compiler, and isolated WebAssembly runtime.

## Milestones

- **Step 2 — Architecture:** design documents, public API headers, folder structure and dependency review.
- **Step 3 — Graphics Compiler V1:** Emscripten CI setup, C/C++ multi-translation-unit builds, raylib Web linking, asset preloading, build manifest and browser runtime shell.
- **Phase B — CRAFT Game Build Pipeline:** explicit asset preloading and manifests (Step 2.5), structured compiler diagnostics with GitHub error annotations (Step 2.6), and CI build progress plus workflow cancellation handling (Step 2.7).
- **Future:** live in-editor Error Panel and Cancel button through an authenticated build-job API, engine API implementation coverage, native Android/Desktop builds, and publishing integration.

## Key paths

- `compiler/build.py` — CI-side build driver.
- `compiler/projects/c-smoke/` — C11 multi-file example.
- `compiler/projects/cpp-smoke/` — C++17 multi-file example.
- `runtime/` — isolated WebAssembly runtime.
- `engine/include/` — public API declarations from Step 2.
- `docs/10-STEP-3-COMPILER-IMPLEMENTATION.md` — compiler setup, Phase B build pipeline and validation notes.
- `compiler/tests/asset_preload_checks.py` — C/C++ preload package checks.
- `compiler/tests/diagnostics_report.py` — GitHub compiler diagnostic summary and annotations.

The Step 3 smoke examples use raylib directly. The AETHER MINE public headers are still API declarations; engine implementations are not claimed to exist yet.
