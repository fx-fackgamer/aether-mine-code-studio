# Engine Module Design — V1.0

## 1. Module dependency direction

```text
Public API
   |
Core Types + Core Lifecycle
   |
+-- Input
+-- Asset
+-- 2D Renderer
+-- 3D Renderer
+-- Audio
+-- Object
+-- Scene
   |
Backend Adapter Interface
   |
raylib Backend / later platform backend
```

Rules:
- Core Types must not depend on raylib.
- Public modules must not include raylib headers.
- Scene and Object modules may depend on Core, Transform, Asset and Renderer interfaces.
- Backend code is the only layer that directly includes raylib headers.
- Avoid circular dependencies; modules communicate through declared interfaces.

## 2. Module responsibility

| Module | Owns | Does not own |
|---|---|---|
| Core | lifecycle, window, timing, result codes | project UI |
| 2D | shapes, sprites, 2D camera | asset file picker |
| 3D | camera, primitives, model draw calls | native packaging |
| Input | keyboard, mouse, touch, gamepad state | UI toolbar |
| Asset | asset handles, load/unload/metadata | editor upload UI |
| Audio | sound/music handles and playback | audio file editing |
| Object | object IDs, transforms, visibility and activation | scene persistence format |
| Scene | scene lifecycle, object membership and update order | editor navigation |
| Backend | raylib/platform mapping | public API naming |

## 3. Resource lifecycle

Every engine-owned resource follows:
1. Create or load.
2. Validate returned handle.
3. Use while engine/runtime is active.
4. Release exactly once.
5. Reject or safely report use-after-release.

Handles are opaque IDs. A zero handle is invalid. Resource APIs return `AMResult` and write handles through output parameters.

## 4. Frame lifecycle

The runtime owns the outer browser/native frame scheduler. Engine update/render functions are invoked from that scheduler.

Conceptual frame:
1. poll input
2. compute bounded delta time
3. update game
4. update scene/object state
5. update animation/physics (when implemented)
6. begin render
7. render scene
8. end render
9. publish timing and diagnostics

No blocking infinite loop should be used in the browser `main()` path. The web build must use the Emscripten-compatible main-loop integration supplied by the selected raylib port or runtime adapter.

## 5. Module implementation order

1. `am_types` and `am_core`
2. `am_input`
3. `am_2d`
4. `am_asset`
5. `am_audio`
6. `am_3d`
7. `am_object`
8. `am_scene`

The exact order may be adjusted only when a dependency or test demonstrates a reason.

## 6. Testing contract

Each module requires:
- C header compile test
- C++ header compile test
- unit test for validation/error cases
- backend integration test
- browser runtime test for browser-enabled functionality
- native test before declaring native support

A declared API without a passing implementation test remains `planned`, not supported.
