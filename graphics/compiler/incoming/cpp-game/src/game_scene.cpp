#include "raylib.h"
#include "game_scene.hpp"

static_assert(AM_CPP_HEADER_LINKING_VERSION == 204, "Unexpected CRAFT header-linking version");

void DrawGameScene() {
    DrawText("AETHER MINE GRAPHICS ENGINE", 230, 190, 30, RAYWHITE);
    DrawText("C++17 + raylib + WebAssembly", 285, 245, 20, SKYBLUE);
    DrawRectangleRounded({430, 320, 100, 58}, 0.25f, 8, GOLD);
}
