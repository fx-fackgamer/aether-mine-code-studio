#include "raylib.h"
#include "game_scene.h"

int main(void) {
    SetConfigFlags(FLAG_MSAA_4X_HINT);
    InitWindow(960, 540, "AETHER MINE C Graphics");
    SetTargetFPS(60);
    while (!WindowShouldClose()) {
        BeginDrawing();
        ClearBackground((Color){7, 24, 43, 255});
        DrawGameScene();
        EndDrawing();
    }
    CloseWindow();
    return 0;
}
