#include "raylib.h"
#include "game_scene.h"

void DrawGameScene(void) {
    DrawText("AETHER MINE GRAPHICS ENGINE", 230, 190, 30, RAYWHITE);
    DrawText("C11 + raylib + WebAssembly", 310, 245, 20, SKYBLUE);
    DrawCircle(480, 350, 28, GOLD);
}
