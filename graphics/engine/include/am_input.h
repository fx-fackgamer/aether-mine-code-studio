#ifndef AETHER_MINE_AM_INPUT_H
#define AETHER_MINE_AM_INPUT_H

#include "am_types.h"

#ifdef __cplusplus
extern "C" {
#endif

typedef enum AMKey {
    AM_KEY_UNKNOWN = 0,
    AM_KEY_LEFT,
    AM_KEY_RIGHT,
    AM_KEY_UP,
    AM_KEY_DOWN,
    AM_KEY_SPACE,
    AM_KEY_ENTER,
    AM_KEY_ESCAPE,
    AM_KEY_A,
    AM_KEY_D,
    AM_KEY_S,
    AM_KEY_W,
    AM_KEY_Q,
    AM_KEY_E
} AMKey;

typedef enum AMMouseButton {
    AM_MOUSE_LEFT = 0,
    AM_MOUSE_RIGHT = 1,
    AM_MOUSE_MIDDLE = 2
} AMMouseButton;

/* Input state is sampled on the runtime/game thread. */
int amIsKeyPressed(AMKey key);
int amIsKeyDown(AMKey key);
int amIsKeyReleased(AMKey key);
int amIsMousePressed(AMMouseButton button);
int amIsMouseDown(AMMouseButton button);
int amIsMouseReleased(AMMouseButton button);
int amIsMouseDown(AMMouseButton button);
int amIsMouseReleased(AMMouseButton button);
AMVector2 amGetMousePosition(void);
int amIsTouchPressed(void);
int amIsTouchDown(void);
int amIsTouchReleased(void);
int amIsTouchDown(void);
int amIsTouchReleased(void);
AMVector2 amGetTouchPosition(void);

#ifdef __cplusplus
}
#endif

#endif
