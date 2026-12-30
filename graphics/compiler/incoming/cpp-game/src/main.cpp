#include "aether_mine.h"
#include "game_scene.hpp"
#include "player.hpp"
#include "world.hpp"

int main() {
    const AMWindowConfig config = {960, 540, "AETHER MINE C++ Graphics", 60, 0};
    if (amInitWindow(&config) != AM_SUCCESS) return 1;
    (void)(AMCppPlayerDemoOffset() + AMCppWorldDemoOffset());

    AMCamera3D camera = {{5, 5, 5}, {0, 1, 0}, {0, 1, 0}, 45.0f};
    AMHandle cameraHandle = AM_INVALID_HANDLE;
    if (amCreateCamera3D(&camera, &cameraHandle) == AM_SUCCESS) {
        amSetActiveCamera3D(cameraHandle);
    }

    AMHandle texture = AM_INVALID_HANDLE;
    (void)amLoadAsset("assets/checker.png", AM_ASSET_TEXTURE, &texture);

    AMHandle model = AM_INVALID_HANDLE;
    (void)amLoadModel("assets/aether-crystal.obj", &model);

    AMHandle sound = AM_INVALID_HANDLE;
    bool soundAttempted = false;
    float movement = 0.0f;

    const AMMaterial3D material = {{110, 205, 255, 255}, {8, 16, 28, 255}, 0.72f, 0.28f};
    const AMDirectionalLight3D sun = {{-0.5f, -1.0f, -0.35f}, {255, 245, 225, 255}, 0.75f};
    const AMPointLight3D accent = {{2.5f, 3.0f, 1.5f}, {90, 170, 255, 255}, 0.45f, 10.0f};

    (void)amSetAmbientLight3D({150, 175, 210, 255}, 0.32f);
    (void)amSetDirectionalLight3D(&sun);
    (void)amSetPointLight3D(&accent);

    AMTransform3D crystal = {{0, 0.9f, 0}, {0, 0, 0}, {1.35f, 1.35f, 1.35f}};
    AMAnimation3D animation = {{8.0f, 32.0f, 5.0f}, {0, 0, 0}, 0.0f};

    while (!amWindowShouldClose()) {
        const float dt = amGetFrameTime();
        if (amIsKeyDown(AM_KEY_LEFT)) movement -= 2.0f;
        if (amIsKeyDown(AM_KEY_RIGHT)) movement += 2.0f;

        if (cameraHandle != AM_INVALID_HANDLE) {
            amUpdateCamera3DControls(cameraHandle, dt);
        }
        amUpdateAnimation3D(&animation, dt, &crystal);

        if (amIsKeyPressed(AM_KEY_SPACE) && !soundAttempted) {
            soundAttempted = true;
            if (amLoadSound("assets/short-tone.wav", &sound) == AM_SUCCESS) {
                amPlaySound(sound);
            }
        }

        amBeginDrawing();
        amClearBackground({7, 24, 43, 255});
        DrawGameScene();
        amDrawText("AETHER MINE C++ GAME", 320, 24, 26, {245, 248, 255, 255});
        amDrawText("C++17 | raylib | WebAssembly | Multiple Source Files",
                   245, 60, 17, {90, 190, 255, 255});

        if (texture != AM_INVALID_HANDLE) {
            amDrawTexture(texture, {24, 100}, {255, 255, 255, 255});
        }
        amDrawText("WASD / Touch: Camera | Arrows: Move | SPACE: Play Sound",
                   24, 155, 16, {220, 230, 245, 255});
        amDrawCircle(static_cast<int>(480 + movement), 230, 18, {255, 190, 60, 255});

        if (cameraHandle != AM_INVALID_HANDLE) {
            amBeginMode3D(cameraHandle);
            amDrawGrid3D(16, 1.0f);
            if (model != AM_INVALID_HANDLE) {
                amDrawModelMaterialEx(model, crystal, &material);
                AMTransform3D left = {{-3.0f, 0.8f, 0.0f},
                                      {0, crystal.rotation_degrees.y * 0.7f, 0},
                                      {0.75f, 0.75f, 0.75f}};
                AMTransform3D right = {{3.0f, 0.8f, 0.0f},
                                       {0, -crystal.rotation_degrees.y * 0.8f, 0},
                                       {0.95f, 0.95f, 0.95f}};
                amDrawModelTransformed(model, left, {255, 155, 100, 255});
                amDrawModelTransformed(model, right, {150, 255, 185, 255});
            } else {
                amDrawCube({0, 1, 0}, 2, 2, 2, {255, 190, 60, 255});
            }
            amEndMode3D();
        }

        amEndDrawing();
    }

    if (model != AM_INVALID_HANDLE) amUnloadModel(model);
    if (sound != AM_INVALID_HANDLE) amUnloadAudioAsset(sound);
    if (texture != AM_INVALID_HANDLE) amUnloadAsset(texture);
    if (cameraHandle != AM_INVALID_HANDLE) amDestroyCamera3D(cameraHandle);
    amCloseWindow();
    return 0;
}
