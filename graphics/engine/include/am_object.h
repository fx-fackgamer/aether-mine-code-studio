#ifndef AETHER_MINE_AM_OBJECT_H
#define AETHER_MINE_AM_OBJECT_H

#include "am_types.h"

#ifdef __cplusplus
extern "C" {
#endif

AMResult amCreateObject(const char *name, AMHandle *out_object);
AMResult amDestroyObject(AMHandle object);
AMResult amSetObjectName(AMHandle object, const char *name);
AMResult amSetObjectPosition(AMHandle object, AMVector3 position);
AMResult amSetObjectVelocity(AMHandle object, AMVector3 velocity);
AMResult amSetObjectRotation(AMHandle object, AMVector3 rotation_degrees);
AMResult amSetObjectScale(AMHandle object, AMVector3 scale);
AMResult amSetObjectVisible(AMHandle object, int visible);
AMResult amSetObjectActive(AMHandle object, int active);
AMResult amGetObjectPosition(AMHandle object, AMVector3 *out_position);

#ifdef __cplusplus
}
#endif

#endif
