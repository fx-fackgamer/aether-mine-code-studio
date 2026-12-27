# AETHER MINE Graphics Engine

The public C ABI is declared in `include/`; the raylib implementation is in
`backend/raylib/am_raylib_backend.c`. C11 and C++17 projects compile their own
translation units and link the same C backend.

Step 5 adds:
- 2D Camera2D transforms and 2D drawing.
- Keyboard, mouse and touch query APIs.
- Camera3D and 3D primitives.
- Texture draw APIs and project-relative asset loading.
- Sound playback and explicit music-stream update/stop calls.
- Object records, scene membership, scene rendering, and text scene save/load.
- Emscripten pause/resume exports used by the browser runtime.
- A sandboxed bridge from the existing Studio Game Runner to a hosted graphics build.

Scene objects currently render as cubes. Rotation is stored but not yet applied by
the generic scene renderer; advanced materials, animation, font management, and
native Android/Desktop backends remain later milestones. Audio initialization
should be triggered from a user gesture in browser builds.
