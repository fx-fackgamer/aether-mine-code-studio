#ifndef AETHER_MINE_AM_CORE_H
#define AETHER_MINE_AM_CORE_H

#include "am_types.h"

#ifdef __cplusplus
extern "C" {
#endif

/* Contract only: implementations are added in later engine steps. */
AMResult amInitWindow(const AMWindowConfig *config);
void amCloseWindow(void);
int amWindowShouldClose(void);
AMResult amSetWindowSize(int width, int height);
AMResult amSetWindowTitle(const char *title);
AMResult amSetTargetFPS(int fps);
int amGetFPS(void);
float amGetFrameTime(void);
void amBeginDrawing(void);
void amEndDrawing(void);
AMResult amClearBackground(AMColor color);

#ifdef __cplusplus
}
#endif

#endif
