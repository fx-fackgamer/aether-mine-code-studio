# AETHER MINE raylib Backend — Step 4 Foundation

This directory contains the first C implementation of the public AETHER MINE API on raylib.

- The public API is declared in `graphics/engine/include/`.
- `am_raylib_backend.c` implements the shared C ABI.
- The compiler driver compiles this C backend for both C11 and C++17 projects.
- C++ projects call the same API through the `extern "C"` declarations.

Implemented foundation:
- Window lifecycle, frame timing and drawing lifecycle.
- 2D primitive drawing and Camera2D handles.
- Keyboard, mouse and touch input queries.
- Camera3D and basic 3D primitives/model loading.
- Texture/model/sound/music loading and resource release.
- Basic object records and scene membership records.

Not yet production-complete:
- Scene file serialization/loading and scene rendering.
- Font resource implementation and texture drawing API.
- Object transform rendering/parent-child hierarchy.
- Animated model/mesh/material systems and texture filtering.
- Streaming music update integration and audio lifecycle edge cases.
- Backend abstraction beyond raylib; native Android/Desktop targets.
- Automated browser interaction tests and device compatibility tests.

The API returns `AM_ERROR_UNSUPPORTED` for scene file load/save until the serialization format is implemented. This is intentional; callers must check `AMResult`.
