#ifndef AETHER_MINE_AM_ASSET_H
#define AETHER_MINE_AM_ASSET_H

#include "am_types.h"

#ifdef __cplusplus
extern "C" {
#endif

typedef enum AMAssetType {
    AM_ASSET_UNKNOWN = 0,
    AM_ASSET_TEXTURE,
    AM_ASSET_MODEL,
    AM_ASSET_SOUND,
    AM_ASSET_MUSIC,
    AM_ASSET_FONT
} AMAssetType;

/* Paths are project-relative virtual filesystem paths, never host absolute paths. */
AMResult amLoadAsset(const char *relative_path, AMAssetType type, AMHandle *out_asset);
AMResult amUnloadAsset(AMHandle asset);
AMResult amValidateAsset(const char *relative_path, AMAssetType expected_type);
AMResult amGetAssetType(AMHandle asset, AMAssetType *out_type);

#ifdef __cplusplus
}
#endif

#endif
