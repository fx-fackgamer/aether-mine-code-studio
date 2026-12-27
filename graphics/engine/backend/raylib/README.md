# raylib backend

This backend implements the public `aether_mine.h` C ABI for both C11 and
C++17 programs. It is compiled as C by `graphics/compiler/build.py`.

The backend covers window/frame control, Camera2D/Camera3D, 2D primitives,
texture drawing, keyboard/mouse/touch input, 3D primitives/model drawing,
project-relative assets, sound/music operations, objects, and scene
serialization/rendering.

Browser builds expose `amRuntimePause()` and `amRuntimeResume()` through
Emscripten. The browser runtime uses these exports for its Pause/Resume
controls. Audio should be initialized from a user gesture. Call
`amUpdateMusic(handle)` every frame while a streaming music resource is active.

Current constraints: generic scene objects render as cubes; object rotation is
stored but not yet applied by generic scene rendering. Texture assignment to
scene objects/materials, animation, fonts, and native platform backends are not
implemented in this milestone.
