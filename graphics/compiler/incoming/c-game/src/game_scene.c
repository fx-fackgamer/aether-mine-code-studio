#include "raylib.h"
#include "game_scene.h"

#if AM_C_HEADER_LINKING_VERSION != 204
#error "Unexpected CRAFT header-linking version"
#endif

void DrawGameScene(void) {
    DrawText("AETHER MINE GRAPHICS ENGINE", 230, 190, 30, RAYWHITE);
    DrawText("C11 + raylib + WebAssembly", 310, 245, 20, SKYBLUE);
    DrawCircle(480, 350, 28, GOLD);
}
