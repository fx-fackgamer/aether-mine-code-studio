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
AMResult amDestroyCamera3D(AMHandle camera);
void amBeginMode3D(AMHandle camera);
void amEndMode3D(void);
void amDrawCube(AMVector3 position, float width, float height, float length, AMColor color);
void amDrawSphere(AMVector3 position, float radius, AMColor color);
void amDrawCylinder(AMVector3 position, float radius_top, float radius_bottom, float height, AMColor color);
void amDrawPlane(AMVector3 center, AMVector2 size, AMColor color);
AMResult amLoadModel(const char *relative_path, AMHandle *out_model);
AMResult amDrawModel(AMHandle model, AMVector3 position, float scale, AMColor tint);
AMResult amUnloadModel(AMHandle model);
AMResult amSetPosition3D(AMHandle object, AMVector3 position);
AMResult amSetRotation3D(AMHandle object, AMVector3 rotation_degrees);
AMResult amSetScale3D(AMHandle object, AMVector3 scale);

#ifdef __cplusplus
}
#endif

#endif
