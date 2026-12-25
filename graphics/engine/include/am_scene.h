#ifndef AETHER_MINE_AM_SCENE_H
#define AETHER_MINE_AM_SCENE_H

#include "am_types.h"

#ifdef __cplusplus
extern "C" {
#endif

AMResult amCreateScene(const char *name, AMHandle *out_scene);
AMResult amLoadScene(const char *relative_path, AMHandle *out_scene);
AMResult amSaveScene(AMHandle scene, const char *relative_path);
AMResult amUnloadScene(AMHandle scene);
AMResult amSetActiveScene(AMHandle scene);
AMResult amAddSceneObject(AMHandle scene, AMHandle object);
AMResult amRemoveSceneObject(AMHandle scene, AMHandle object);
AMResult amUpdateScene(AMHandle scene, float delta_time);
AMResult amRenderScene(AMHandle scene);

#ifdef __cplusplus
}
#endif

#endif
