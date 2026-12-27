# Step 5 — Engine Systems and Browser Game Runner

## Implemented in this update

1. 2D camera handle creation, update, activation and destruction.
2. 2D primitives plus texture drawing (`amDrawTexture`, `amDrawTexturePro`).
3. Keyboard, mouse and touch pressed/down/released queries.
4. 3D camera creation, update, activation and destruction; cube, sphere, cylinder,
   plane and model drawing.
5. Project-relative texture/model/sound/music asset loading and unload.
6. Sound play/stop; music play/pause/resume/stop/update; master audio volume.
7. Object create/destroy, name, position, velocity, rotation, scale, visibility and active state.
8. Scene create, add/remove object, update, render, save and load.
9. Emscripten pause/resume exports for the browser runtime.
10. Browser runtime controls and an integration bridge for the existing Studio
    `#gameRunner` iframe.
11. C and C++ smoke projects now include a small PNG texture and WAV audio asset.

## C/C++ API examples

<!-- {% raw %} -->
```c
AMCamera2D camera = {{0, 0}, {0, 0}, 0.0f, 1.0f};
AMHandle camera2d = AM_INVALID_HANDLE;
amCreateCamera2D(&camera, &camera2d);
amSetActiveCamera2D(camera2d);

AMHandle texture = AM_INVALID_HANDLE;
amLoadAsset("assets/checker.png", AM_ASSET_TEXTURE, &texture);
amBeginDrawing();
amDrawTexture(texture, (AMVector2){20, 20}, (AMColor){255,255,255,255});
amEndDrawing();

AMHandle scene = AM_INVALID_HANDLE, object = AM_INVALID_HANDLE;
amCreateScene("Level 1", &scene);
amCreateObject("Cube", &object);
amSetObjectPosition(object, (AMVector3){0, 1, 0});
amSetObjectVelocity(object, (AMVector3){0, 0, 0});
amAddSceneObject(scene, object);
amSaveScene(scene, "/level-1.scene");
```
<!-- {% endraw %} -->

For browser audio, call `amLoadSound`/`amPlaySound` in response to a user action
(e.g. a key press or touch). For streaming music, call `amUpdateMusic(music)`
once per frame while the stream is playing.

## Build and acceptance checks

1. Upload the changed files and run `Actions → AETHER MINE Graphics WASM Build`.
2. Both `c-smoke` and `cpp-smoke` must report success.
3. Each output should contain `game.js`, `game.wasm`, `game.data`, the manifest,
   runtime files, and three object files.
4. Manifest API version should be `1.2-step5-runtime`.
5. Deploy each output directory together over HTTPS.
6. In Browser, verify the 2D texture, moving input marker, 3D scene cube,
   Pause/Resume, Restart and Fullscreen.
7. Press Space in the game to trigger the short WAV test; browsers may require
   an explicit user gesture before audio playback.

## Scope notes

This is the next implementation milestone, not a claim of complete production
parity. The generic scene renderer currently draws scene objects as cubes and
uses position/scale/visibility/active state; stored object rotation is not yet
applied by that generic renderer. Texture drawing is supported, but texture
assignment to scene objects/materials is not yet implemented. Music update is
explicit. Advanced model animation, font system, editor build-job UX, native
Android/Desktop backend, and automated real-device browser testing remain future work.
