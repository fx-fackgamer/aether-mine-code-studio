# Step 4 — 3D Model Rendering and Camera System

## Added APIs

- `amOrbitCamera3D`: orbit around the current camera target; pitch and distance are clamped.
- `amDrawModelEx`: draw a loaded model with position, axis-angle rotation, scale and tint.
- `amDrawGrid3D`: draw a navigation grid while inside `amBeginMode3D` / `amEndMode3D`.
- Existing `amDrawModel` and camera lifecycle APIs remain compatible.

Scene objects now apply X/Y/Z Euler rotation during generic cube rendering.

## Smoke projects

Both C11 and C++17 samples preload `assets/aether-crystal.obj` and render it with a rotating Y axis. Camera controls:
- A/D: yaw orbit
- W/S: pitch
- Left/Right: move the 2D marker
- Space: audio test after user interaction

## Build contract

Engine API version: `1.3-step4-model-camera`.

The Graphics WASM workflow verifies the version from `build-manifest.json`. Run both matrix jobs and check the generated artifacts before publishing.

## Scope

This step adds OBJ model rendering. It does not claim glTF/GLB material support, skeletal animation, collision, or native Android/Desktop parity. Browser execution still requires a fresh published build and manual runtime verification.
