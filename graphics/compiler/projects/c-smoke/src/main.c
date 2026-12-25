#include "aether_mine.h"

int main(void) {
    const AMWindowConfig config = {960, 540, "AETHER MINE C Engine", 60, 0};
    if (amInitWindow(&config) != AM_SUCCESS) return 1;

    AMCamera3D camera = {
        {5.0f, 5.0f, 5.0f}, {0.0f, 1.0f, 0.0f},
        {0.0f, 1.0f, 0.0f}, 45.0f
    };
    AMHandle camera_handle = AM_INVALID_HANDLE;
    if (amCreateCamera3D(&camera, &camera_handle) == AM_SUCCESS)
        amSetActiveCamera3D(camera_handle);

    while (!amWindowShouldClose()) {
        amBeginDrawing();
        amClearBackground((AMColor){7, 24, 43, 255});
        amDrawText("AETHER MINE SHARED GRAPHICS ENGINE", 190, 35, 25,
                   (AMColor){245, 248, 255, 255});
        amDrawText("C11 API + raylib backend + WebAssembly", 245, 75, 18,
                   (AMColor){90, 190, 255, 255});
        if (camera_handle != AM_INVALID_HANDLE) {
            amBeginMode3D(camera_handle);
            amDrawCube((AMVector3){0, 1, 0}, 2, 2, 2,
                       (AMColor){255, 190, 60, 255});
            amEndMode3D();
        }
        amEndDrawing();
    }
    if (camera_handle != AM_INVALID_HANDLE) {
        /* Camera handles are released by the engine shutdown in this foundation. */
    }
    amCloseWindow();
    return 0;
}
