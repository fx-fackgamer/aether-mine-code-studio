#ifndef AETHER_MINE_AM_2D_H
#define AETHER_MINE_AM_2D_H

#include "am_types.h"

#ifdef __cplusplus
extern "C" {
#endif

/* Contract only: drawing calls require an initialized graphics context. */
void amDrawPixel(int x, int y, AMColor color);
void amDrawLine(int start_x, int start_y, int end_x, int end_y, AMColor color);
void amDrawCircle(int center_x, int center_y, float radius, AMColor color);
void amDrawCircleLines(int center_x, int center_y, float radius, AMColor color);
void amDrawRectangle(AMRectangle rectangle, AMColor color);
void amDrawRectangleLines(AMRectangle rectangle, float line_thickness, AMColor color);
void amDrawTriangle(AMVector2 a, AMVector2 b, AMVector2 c, AMColor color);
void amDrawText(const char *text, int x, int y, int font_size, AMColor color);
AMResult amCreateCamera2D(const AMCamera2D *camera, AMHandle *out_camera);
AMResult amSetActiveCamera2D(AMHandle camera);
AMResult amUpdateCamera2D(AMHandle camera, const AMCamera2D *state);
AMResult amDestroyCamera2D(AMHandle camera);

#ifdef __cplusplus
}
#endif

#endif
