# AETHER MINE Graphics Engine

Public C ABI headers are in `include/`. Step 4 adds the first raylib implementation in `backend/raylib/am_raylib_backend.c`.

Both C11 and C++17 applications use the same `aether_mine.h` API. The build driver compiles the backend as C and links it into either project.

See `backend/raylib/README.md` for implemented APIs and known limitations. This is a foundation release, not yet a complete production engine.
