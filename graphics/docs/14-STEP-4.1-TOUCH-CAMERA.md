# AETHER MINE GRAPHICS — Step 4.1: Keyboard + Touch Camera

## Controls

### Desktop
- Right mouse button + drag: look around (yaw and pitch).
- Mouse wheel: zoom in / out.
- A / D: look left / right.
- W / S: look up / down.
- Arrow Up / Down: move forward / backward.
- Arrow Left / Right: strafe left / right.
- Q / E: move down / up.

### Touch devices
- One finger drag: look left / right and up / down.
- Two finger pinch: zoom in / out.
- Two finger drag: pan the view target around the current camera orbit.

## Engine API
`amUpdateCamera3DControls(camera, dt)` samples keyboard, mouse and touch
input once per frame. The caller should pass `amGetFrameTime()`.

`amOrbitCamera3D()` remains available for direct programmatic orbit and zoom.

## Build identity
Engine API version: `1.4-step4.1-touch-camera`

## Validation
A successful CI compile confirms the C and C++ projects compile and link.
It does not by itself confirm touch behavior on a physical mobile device.
After deployment, verify drag, pinch, keyboard movement, and mouse wheel
on their respective devices.
