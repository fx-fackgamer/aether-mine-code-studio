# AETHER MINE Graphics API Contract — V1.0

**Status:** Initial public contract; declarations are not implementations.

## 1. ABI and naming rules

- C ABI, compatible with C11 and C++17+.
- All public declarations use `extern "C"` guards.
- Public symbols begin with `am`.
- AETHER MINE-owned structs and enums use `AM` prefix.
- Do not expose raylib structs or pointers in the public API.
- Return `AMResult` for fallible operations.
- Resource creation writes an opaque handle to an output parameter.
- Invalid handles use value `0`.
- Strings are UTF-8, null-terminated, and borrowed for the duration documented by each function.
- Unless stated otherwise, functions are called on the game/runtime thread.

## 2. Initial types

| Type | Meaning |
|---|---|
| `AMResult` | operation result |
| `AMHandle` | opaque resource handle |
| `AMVector2` | 2D vector |
| `AMVector3` | 3D vector |
| `AMColor` | RGBA color |
| `AMRectangle` | 2D rectangle |
| `AMCamera2D` | AETHER MINE 2D camera |
| `AMCamera3D` | AETHER MINE 3D camera |
| `AMWindowConfig` | initial window settings |

## 3. Initial function groups

### Core and window
`amInitWindow`, `amCloseWindow`, `amWindowShouldClose`, `amSetWindowSize`, `amSetWindowTitle`, `amSetTargetFPS`, `amGetFPS`, `amGetFrameTime`, `amBeginDrawing`, `amEndDrawing`, `amClearBackground`.

### 2D
`amDrawPixel`, `amDrawLine`, `amDrawCircle`, `amDrawCircleLines`, `amDrawRectangle`, `amDrawRectangleLines`, `amDrawTriangle`, `amDrawText`, `amDrawTexture`, `amDrawSprite`, `amCreateCamera2D`, `amUpdateCamera2D`.

### 3D
`amBeginMode3D`, `amEndMode3D`, `amCreateCamera3D`, `amCreateCube`, `amCreateSphere`, `amCreateCylinder`, `amCreatePlane`, `amLoadModel`, `amDrawModel`, `amUnloadModel`, `amSetPosition3D`, `amSetRotation3D`, `amSetScale3D`.

### Input
`amIsKeyPressed`, `amIsKeyDown`, `amIsKeyReleased`, `amIsMousePressed`, `amGetMousePosition`, `amIsTouchPressed`, `amGetTouchPosition`.

### Asset and audio
`amLoadAsset`, `amUnloadAsset`, `amValidateAsset`, `amLoadSound`, `amPlaySound`, `amStopSound`, `amLoadMusic`, `amPlayMusic`, `amPauseMusic`, `amSetMasterVolume`.

### Object and scene
`amCreateObject`, `amDestroyObject`, `amSetObjectPosition`, `amSetObjectRotation`, `amSetObjectScale`, `amSetObjectVisible`, `amCreateScene`, `amLoadScene`, `amSaveScene`, `amSetActiveScene`, `amAddSceneObject`, `amRemoveSceneObject`.

This list is a planned API surface. The declarations in the initial headers intentionally cover the foundation only; later APIs are added with types, ownership rules and tests rather than guessed placeholder signatures.

## 4. Error codes

- `AM_SUCCESS`
- `AM_ERROR_INVALID_ARGUMENT`
- `AM_ERROR_NOT_INITIALIZED`
- `AM_ERROR_ALREADY_INITIALIZED`
- `AM_ERROR_INVALID_HANDLE`
- `AM_ERROR_RESOURCE_NOT_FOUND`
- `AM_ERROR_UNSUPPORTED`
- `AM_ERROR_OUT_OF_MEMORY`
- `AM_ERROR_BACKEND_FAILURE`
- `AM_ERROR_IO`
- `AM_ERROR_INTERNAL`

## 5. Threading and lifecycle

The initial browser API is single-thread-affine. Callers must not call rendering APIs from arbitrary workers. Resource loading may later gain asynchronous APIs with explicit completion callbacks. Pthreads are not part of the first release contract.

## 6. Header ownership

`aether_mine.h` is the umbrella header. Individual headers are independently includable and include `am_types.h` as needed. The engine owns all public type definitions. Backend headers remain private.
