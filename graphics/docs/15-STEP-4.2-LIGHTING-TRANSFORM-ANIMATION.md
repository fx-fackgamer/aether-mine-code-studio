# AETHER MINE GRAPHICS — STEP 4.2

## Feature integration

This update builds on Step 4 and Step 4.1 without removing camera, model loading,
keyboard controls, touch drag, pinch zoom, or the existing runtime.

### Lighting and materials
- Ambient light color and intensity.
- Directional light direction, color, and intensity.
- Point light position, color, intensity, and range.
- Per-model albedo and emissive colors, metallic and roughness parameters.

**Rendering scope:** the current portable raylib backend uses a per-object lighting
approximation to calculate model tint. Metallic and roughness are material
parameters used by that approximation; this is not a physically based per-pixel
(PBR) lighting pipeline. Normal-based shader lighting and texture material maps
remain future work.

### 3D transformations
`AMTransform3D` contains position, Euler rotation in degrees, and scale.
`amDrawModelTransformed` and `amDrawModelMaterialEx` apply X/Y/Z transforms.

### 3D animation
`AMAnimation3D` provides frame-time-based rotation and movement updates through
`amUpdateAnimation3D`.

### Multiple objects and assets
The C11 and C++17 smoke projects draw three independently transformed instances
of the loaded crystal model with different tints. The model is loaded once and
reused, then unloaded once.

## New API
- `amSetAmbientLight3D`
- `amSetDirectionalLight3D`
- `amSetPointLight3D`
- `amDrawModelMaterialEx`
- `amDrawModelTransformed`
- `amUpdateAnimation3D`

## Validation
Build both `c-smoke` and `cpp-smoke` with the Graphics WASM workflow.
Then test model visibility, distinct object positions/colors, continuous
animation, and Step 4.1 camera controls in the browser. A successful compile
does not by itself verify visual lighting quality or touch behavior.
