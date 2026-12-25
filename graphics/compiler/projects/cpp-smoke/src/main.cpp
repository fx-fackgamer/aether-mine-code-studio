#include "aether_mine.h"

int main() {
    const AMWindowConfig config{960, 540, "AETHER MINE C++ Engine", 60, 0};
    if (amInitWindow(&config) != AM_SUCCESS) return 1;

    const AMCamera3D camera{
        {5.0f, 5.0f, 5.0f}, {0.0f, 1.0f, 0.0f},
        {0.0f, 1.0f, 0.0f}, 45.0f
    };
    AMHandle cameraHandle = AM_INVALID_HANDLE;
    if (amCreateCamera3D(&camera, &cameraHandle) == AM_SUCCESS)
        amSetActiveCamera3D(cameraHandle);

    while (!amWindowShouldClose()) {
        amBeginDrawing();
        amClearBackground({7, 24, 43, 255});
        amDrawText("AETHER MINE SHARED GRAPHICS ENGINE", 190, 35, 25,
                   {245, 248, 255, 255});
        amDrawText("C++17 API + raylib backend + WebAssembly", 230, 75, 18,
                   {90, 190, 255, 255});
        if (cameraHandle != AM_INVALID_HANDLE) {
            amBeginMode3D(cameraHandle);
            amDrawCube({0, 1, 0}, 2, 2, 2, {255, 190, 60, 255});
            amEndMode3D();
        }
        amEndDrawing();
    }
    amCloseWindow();
    return 0;
}
