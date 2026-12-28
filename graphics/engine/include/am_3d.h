#ifndef AETHER_MINE_AM_3D_H
#define AETHER_MINE_AM_3D_H

#include "am_types.h"

#ifdef __cplusplus
extern "C" {
#endif

/* Model handles are opaque and backend-independent. */
AMResult amCreateCamera3D(const AMCamera3D *camera, AMHandle *out_camera);
AMResult amSetActiveCamera3D(AMHandle camera);
AMResult amUpdateCamera3D(AMHandle camera, const AMCamera3D *state);
/* Orbit around the camera target; pitch is clamped to avoid pole flips. */
AMResult amOrbitCamera3D(AMHandle camera, float yaw_delta_degrees,
                         float pitch_delta_degrees, float zoom_delta);
/* Sample keyboard, mouse drag/wheel and touch drag/pinch input each frame.
   dt is the frame duration in seconds. */
AMResult amUpdateCamera3DControls(AMHandle camera, float dt);
AMResult amDestroyCamera3D(AMHandle camera);
void amBeginMode3D(AMHandle camera);
void amEndMode3D(void);
void amDrawCube(AMVector3 position, float width, float height, float length, AMColor color);
void amDrawSphere(AMVector3 position, float radius, AMColor color);
void amDrawCylinder(AMVector3 position, float radius_top, float radius_bottom, float height, AMColor color);
void amDrawPlane(AMVector3 center, AMVector2 size, AMColor color);
AMResult amLoadModel(const char *relative_path, AMHandle *out_model);
AMResult amDrawModel(AMHandle model, AMVector3 position, float scale, AMColor tint);
AMResult amDrawModelEx(AMHandle model, AMVector3 position,
                       AMVector3 rotation_axis, float rotation_degrees,
                       AMVector3 scale, AMColor tint);
void amDrawGrid3D(int slices, float spacing);

/* Step 4.2 lighting/material controls. Light contribution is evaluated by
   the portable raylib backend and applied as a per-object color approximation. */
AMResult amSetAmbientLight3D(AMColor color, float intensity);
AMResult amSetDirectionalLight3D(const AMDirectionalLight3D *light);
AMResult amSetPointLight3D(const AMPointLight3D *light);
AMResult amDrawModelMaterialEx(AMHandle model, AMTransform3D transform,
                               const AMMaterial3D *material);
AMResult amDrawModelTransformed(AMHandle model, AMTransform3D transform,
                                AMColor tint);
void amUpdateAnimation3D(AMAnimation3D *animation, float delta_seconds,
                         AMTransform3D *transform);
AMResult amUnloadModel(AMHandle model);
AMResult amSetPosition3D(AMHandle object, AMVector3 position);
AMResult amSetRotation3D(AMHandle object, AMVector3 rotation_degrees);
AMResult amSetScale3D(AMHandle object, AMVector3 scale);

#ifdef __cplusplus
}
#endif

#endif
