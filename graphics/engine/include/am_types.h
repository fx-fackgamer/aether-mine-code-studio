#ifndef AETHER_MINE_AM_TYPES_H
#define AETHER_MINE_AM_TYPES_H

#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

typedef enum AMResult {
    AM_SUCCESS = 0,
    AM_ERROR_INVALID_ARGUMENT = 1,
    AM_ERROR_NOT_INITIALIZED = 2,
    AM_ERROR_ALREADY_INITIALIZED = 3,
    AM_ERROR_INVALID_HANDLE = 4,
    AM_ERROR_RESOURCE_NOT_FOUND = 5,
    AM_ERROR_UNSUPPORTED = 6,
    AM_ERROR_OUT_OF_MEMORY = 7,
    AM_ERROR_BACKEND_FAILURE = 8,
    AM_ERROR_IO = 9,
    AM_ERROR_INTERNAL = 10
} AMResult;

typedef uint32_t AMHandle;

#define AM_INVALID_HANDLE ((AMHandle)0)

typedef struct AMVector2 {
    float x;
    float y;
} AMVector2;

typedef struct AMVector3 {
    float x;
    float y;
    float z;
} AMVector3;

typedef struct AMColor {
    uint8_t r;
    uint8_t g;
    uint8_t b;
    uint8_t a;
} AMColor;

/* Step 4.2: portable material and light descriptors. */
typedef struct AMMaterial3D {
    AMColor albedo;
    AMColor emissive;
    float metallic; /* 0..1 material metadata; backend uses a stable tint approximation */
    float roughness; /* 0..1 material metadata */
} AMMaterial3D;

typedef struct AMDirectionalLight3D {
    AMVector3 direction;
    AMColor color;
    float intensity;
} AMDirectionalLight3D;

typedef struct AMPointLight3D {
    AMVector3 position;
    AMColor color;
    float intensity;
    float range;
} AMPointLight3D;

typedef struct AMTransform3D {
    AMVector3 position;
    AMVector3 rotation_degrees;
    AMVector3 scale;
} AMTransform3D;

typedef struct AMAnimation3D {
    AMVector3 rotation_speed_degrees;
    AMVector3 movement_speed;
    float elapsed_seconds;
} AMAnimation3D;

typedef struct AMRectangle {
    float x;
    float y;
    float width;
    float height;
} AMRectangle;

typedef struct AMWindowConfig {
    int width;
    int height;
    const char *title;
    int target_fps;
    int resizable;
} AMWindowConfig;

typedef struct AMCamera2D {
    AMVector2 offset;
    AMVector2 target;
    float rotation_degrees;
    float zoom;
} AMCamera2D;

typedef struct AMCamera3D {
    AMVector3 position;
    AMVector3 target;
    AMVector3 up;
    float field_of_view_degrees;
} AMCamera3D;

#ifdef __cplusplus
}
#endif

#endif
