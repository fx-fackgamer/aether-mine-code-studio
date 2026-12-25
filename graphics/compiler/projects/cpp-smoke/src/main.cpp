#include "raylib.h"
#include "game_scene.hpp"

int main() {
    InitWindow(960, 540, "AETHER MINE C++ Graphics");
    SetTargetFPS(60);
    while (!WindowShouldClose()) {
        BeginDrawing();
        ClearBackground({7, 24, 43, 255});
        DrawGameScene();
        EndDrawing();
    }
    CloseWindow();
    return 0;
}
