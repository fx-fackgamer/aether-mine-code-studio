/*
 * AETHER MINE Graphics Engine — raylib backend (Step 4 foundation)
 * C ABI shared by C11 and C++17 projects.
 */
#include "aether_mine.h"
#include "raylib.h"
#include <stdlib.h>
#include <string.h>

#define AM_MAX_HANDLES 512
#define AM_MAX_OBJECTS 256
#define AM_MAX_SCENES 32
#define AM_MAX_SCENE_OBJECTS 256

typedef enum { H_NONE=0, H_CAMERA2D, H_CAMERA3D, H_TEXTURE, H_MODEL, H_SOUND, H_MUSIC, H_OBJECT, H_SCENE } HType;
typedef struct {
    HType type; int used;
    union { Camera2D c2; Camera3D c3; Texture2D texture; Model model; Sound sound; Music music; } v;
} HSlot;
typedef struct { int used, visible, active; char name[96]; AMVector3 pos, rot, scale; } Object;
typedef struct { int used; char name[96]; AMHandle objects[AM_MAX_SCENE_OBJECTS]; int count; } Scene;

static HSlot g_handles[AM_MAX_HANDLES];
static Object g_objects[AM_MAX_OBJECTS];
static Scene g_scenes[AM_MAX_SCENES];
static int g_initialized=0, g_audio=0;
static AMHandle g_camera2d=0, g_camera3d=0;
static int g_drawing=0;

static Color rc(AMColor c){ return (Color){c.r,c.g,c.b,c.a}; }
static Vector2 rv2(AMVector2 v){ return (Vector2){v.x,v.y}; }
static Vector3 rv3(AMVector3 v){ return (Vector3){v.x,v.y,v.z}; }
static AMVector2 av2(Vector2 v){ return (AMVector2){v.x,v.y}; }
static AMResult require_window(void){ return g_initialized?AM_SUCCESS:AM_ERROR_NOT_INITIALIZED; }
static AMHandle alloc_handle(HType type){
    for(AMHandle i=1;i<AM_MAX_HANDLES;i++) if(!g_handles[i].used){ memset(&g_handles[i],0,sizeof(g_handles[i])); g_handles[i].used=1; g_handles[i].type=type; return i; }
    return AM_INVALID_HANDLE;
}
static HSlot *slot(AMHandle h,HType t){ if(!h||h>=AM_MAX_HANDLES||!g_handles[h].used||g_handles[h].type!=t)return NULL; return &g_handles[h]; }
static void free_slot(AMHandle h){ if(h&&h<AM_MAX_HANDLES) memset(&g_handles[h],0,sizeof(g_handles[h])); }
static void begin2d(void){ HSlot*s=slot(g_camera2d,H_CAMERA2D); if(s) BeginMode2D(s->v.c2); }
static void end2d(void){ HSlot*s=slot(g_camera2d,H_CAMERA2D); if(s) EndMode2D(); }

AMResult amInitWindow(const AMWindowConfig*c){
 if(!c||c->width<=0||c->height<=0)return AM_ERROR_INVALID_ARGUMENT;
 if(g_initialized)return AM_ERROR_ALREADY_INITIALIZED;
 if(c->resizable) SetConfigFlags(FLAG_WINDOW_RESIZABLE);
 InitWindow(c->width,c->height,c->title?c->title:"AETHER MINE");
 if(!IsWindowReady())return AM_ERROR_BACKEND_FAILURE;
 g_initialized=1; SetTargetFPS(c->target_fps>0?c->target_fps:60); return AM_SUCCESS;
}
void amCloseWindow(void){ if(g_initialized){ CloseWindow(); g_initialized=0; g_drawing=0; g_camera2d=0; g_camera3d=0; } }
int amWindowShouldClose(void){ return !g_initialized || WindowShouldClose(); }
AMResult amSetWindowSize(int w,int h){ if(require_window()!=AM_SUCCESS)return AM_ERROR_NOT_INITIALIZED; if(w<=0||h<=0)return AM_ERROR_INVALID_ARGUMENT; SetWindowSize(w,h); return AM_SUCCESS; }
AMResult amSetWindowTitle(const char*t){ if(require_window()!=AM_SUCCESS)return AM_ERROR_NOT_INITIALIZED; if(!t)return AM_ERROR_INVALID_ARGUMENT; SetWindowTitle(t); return AM_SUCCESS; }
AMResult amSetTargetFPS(int fps){ if(require_window()!=AM_SUCCESS)return AM_ERROR_NOT_INITIALIZED; if(fps<=0)return AM_ERROR_INVALID_ARGUMENT; SetTargetFPS(fps); return AM_SUCCESS; }
int amGetFPS(void){ return g_initialized?GetFPS():0; }
float amGetFrameTime(void){ return g_initialized?GetFrameTime():0.0f; }
void amBeginDrawing(void){ if(g_initialized&&!g_drawing){ BeginDrawing(); g_drawing=1; } }
void amEndDrawing(void){ if(g_initialized&&g_drawing){ EndDrawing(); g_drawing=0; } }
AMResult amClearBackground(AMColor c){ if(!g_drawing)return AM_ERROR_NOT_INITIALIZED; ClearBackground(rc(c)); return AM_SUCCESS; }

void amDrawPixel(int x,int y,AMColor c){ if(g_drawing){begin2d();DrawPixel(x,y,rc(c));end2d();} }
void amDrawLine(int x1,int y1,int x2,int y2,AMColor c){ if(g_drawing){begin2d();DrawLine(x1,y1,x2,y2,rc(c));end2d();} }
void amDrawCircle(int x,int y,float r,AMColor c){ if(g_drawing&&r>=0){begin2d();DrawCircle(x,y,r,rc(c));end2d();} }
void amDrawCircleLines(int x,int y,float r,AMColor c){ if(g_drawing&&r>=0){begin2d();DrawCircleLines(x,y,r,rc(c));end2d();} }
void amDrawRectangle(AMRectangle a,AMColor c){ if(g_drawing){begin2d();DrawRectangleRec((Rectangle){a.x,a.y,a.width,a.height},rc(c));end2d();} }
void amDrawRectangleLines(AMRectangle a,float t,AMColor c){ if(g_drawing&&t>0){begin2d();DrawRectangleLinesEx((Rectangle){a.x,a.y,a.width,a.height},t,rc(c));end2d();} }
void amDrawTriangle(AMVector2 a,AMVector2 b,AMVector2 c,AMColor col){ if(g_drawing){begin2d();DrawTriangle(rv2(a),rv2(b),rv2(c),rc(col));end2d();} }
void amDrawText(const char*t,int x,int y,int s,AMColor c){ if(g_drawing&&t&&s>0){begin2d();DrawText(t,x,y,s,rc(c));end2d();} }
AMResult amCreateCamera2D(const AMCamera2D*c,AMHandle*out){ if(!c||!out)return AM_ERROR_INVALID_ARGUMENT; AMHandle h=alloc_handle(H_CAMERA2D); if(!h)return AM_ERROR_OUT_OF_MEMORY; g_handles[h].v.c2=(Camera2D){rv2(c->offset),rv2(c->target),c->rotation_degrees,c->zoom>0?c->zoom:1}; *out=h; return AM_SUCCESS; }
AMResult amSetActiveCamera2D(AMHandle h){ if(!slot(h,H_CAMERA2D))return AM_ERROR_INVALID_HANDLE; g_camera2d=h; return AM_SUCCESS; }
AMResult amUpdateCamera2D(AMHandle h,const AMCamera2D*c){ HSlot*s=slot(h,H_CAMERA2D); if(!s||!c)return AM_ERROR_INVALID_ARGUMENT; s->v.c2=(Camera2D){rv2(c->offset),rv2(c->target),c->rotation_degrees,c->zoom>0?c->zoom:1}; return AM_SUCCESS; }
AMResult amDestroyCamera2D(AMHandle h){ if(!slot(h,H_CAMERA2D))return AM_ERROR_INVALID_HANDLE; if(g_camera2d==h)g_camera2d=0; free_slot(h); return AM_SUCCESS; }

static int keycode(AMKey k){ switch(k){case AM_KEY_LEFT:return KEY_LEFT;case AM_KEY_RIGHT:return KEY_RIGHT;case AM_KEY_UP:return KEY_UP;case AM_KEY_DOWN:return KEY_DOWN;case AM_KEY_SPACE:return KEY_SPACE;case AM_KEY_ENTER:return KEY_ENTER;case AM_KEY_ESCAPE:return KEY_ESCAPE;case AM_KEY_A:return KEY_A;case AM_KEY_D:return KEY_D;case AM_KEY_S:return KEY_S;case AM_KEY_W:return KEY_W;default:return 0;} }
int amIsKeyPressed(AMKey k){return g_initialized&&keycode(k)&&IsKeyPressed(keycode(k));}
int amIsKeyDown(AMKey k){return g_initialized&&keycode(k)&&IsKeyDown(keycode(k));}
int amIsKeyReleased(AMKey k){return g_initialized&&keycode(k)&&IsKeyReleased(keycode(k));}
int amIsMousePressed(AMMouseButton b){return g_initialized&&IsMouseButtonPressed((int)b);}
AMVector2 amGetMousePosition(void){return g_initialized?av2(GetMousePosition()):(AMVector2){0,0};}
int amIsTouchPressed(void){return g_initialized&&GetTouchPointCount()>0;}
AMVector2 amGetTouchPosition(void){return g_initialized?av2(GetTouchPosition(0)):(AMVector2){0,0};}

AMResult amCreateCamera3D(const AMCamera3D*c,AMHandle*out){ if(!c||!out)return AM_ERROR_INVALID_ARGUMENT; AMHandle h=alloc_handle(H_CAMERA3D); if(!h)return AM_ERROR_OUT_OF_MEMORY; g_handles[h].v.c3=(Camera3D){rv3(c->position),rv3(c->target),rv3(c->up),c->field_of_view_degrees>0?c->field_of_view_degrees:45,CAMERA_PERSPECTIVE}; *out=h; return AM_SUCCESS; }
AMResult amSetActiveCamera3D(AMHandle h){if(!slot(h,H_CAMERA3D))return AM_ERROR_INVALID_HANDLE;g_camera3d=h;return AM_SUCCESS;}
AMResult amUpdateCamera3D(AMHandle h,const AMCamera3D*c){HSlot*s=slot(h,H_CAMERA3D);if(!s||!c)return AM_ERROR_INVALID_ARGUMENT;s->v.c3=(Camera3D){rv3(c->position),rv3(c->target),rv3(c->up),c->field_of_view_degrees>0?c->field_of_view_degrees:45,CAMERA_PERSPECTIVE};return AM_SUCCESS;}
void amBeginMode3D(AMHandle h){if(!h)h=g_camera3d;HSlot*s=slot(h,H_CAMERA3D);if(g_drawing&&s)BeginMode3D(s->v.c3);}
void amEndMode3D(void){if(g_drawing)EndMode3D();}
void amDrawCube(AMVector3 p,float w,float h,float l,AMColor c){if(g_drawing)DrawCube(rv3(p),w,h,l,rc(c));}
void amDrawSphere(AMVector3 p,float r,AMColor c){if(g_drawing)DrawSphere(rv3(p),r,rc(c));}
void amDrawCylinder(AMVector3 p,float rt,float rb,float h,AMColor c){if(g_drawing)DrawCylinder(rv3(p),rt,rb,h,16,rc(c));}
void amDrawPlane(AMVector3 p,AMVector2 s,AMColor c){if(g_drawing)DrawPlane(rv3(p),rv2(s),rc(c));}
AMResult amLoadModel(const char*p,AMHandle*out){if(!p||!out)return AM_ERROR_INVALID_ARGUMENT;if(require_window()!=AM_SUCCESS)return AM_ERROR_NOT_INITIALIZED;Model m=LoadModel(p);if(m.meshCount<=0)return AM_ERROR_RESOURCE_NOT_FOUND;AMHandle h=alloc_handle(H_MODEL);if(!h){UnloadModel(m);return AM_ERROR_OUT_OF_MEMORY;}g_handles[h].v.model=m;*out=h;return AM_SUCCESS;}
AMResult amDrawModel(AMHandle h,AMVector3 p,float s,AMColor tint){HSlot*x=slot(h,H_MODEL);if(!x)return AM_ERROR_INVALID_HANDLE;if(!g_drawing)return AM_ERROR_NOT_INITIALIZED;DrawModel(x->v.model,rv3(p),s,rc(tint));return AM_SUCCESS;}
AMResult amUnloadModel(AMHandle h){HSlot*s=slot(h,H_MODEL);if(!s)return AM_ERROR_INVALID_HANDLE;UnloadModel(s->v.model);free_slot(h);return AM_SUCCESS;}
AMResult amSetPosition3D(AMHandle h,AMVector3 p){return amSetObjectPosition(h,p);}
AMResult amSetRotation3D(AMHandle h,AMVector3 p){return amSetObjectRotation(h,p);}
AMResult amSetScale3D(AMHandle h,AMVector3 p){return amSetObjectScale(h,p);}

AMResult amLoadAsset(const char*p,AMAssetType t,AMHandle*out){if(!p||!out)return AM_ERROR_INVALID_ARGUMENT;AMHandle h=0;
 if(t==AM_ASSET_TEXTURE){if(require_window()!=AM_SUCCESS)return AM_ERROR_NOT_INITIALIZED;Texture2D v=LoadTexture(p);if(!v.id)return AM_ERROR_RESOURCE_NOT_FOUND;h=alloc_handle(H_TEXTURE);if(!h){UnloadTexture(v);return AM_ERROR_OUT_OF_MEMORY;}g_handles[h].v.texture=v;}
 else if(t==AM_ASSET_MODEL){return amLoadModel(p,out);}
 else if(t==AM_ASSET_SOUND){if(!g_audio){AMResult r=amInitAudio();if(r!=AM_SUCCESS)return r;}Sound v=LoadSound(p);if(!IsSoundValid(v))return AM_ERROR_RESOURCE_NOT_FOUND;h=alloc_handle(H_SOUND);if(!h){UnloadSound(v);return AM_ERROR_OUT_OF_MEMORY;}g_handles[h].v.sound=v;}
 else if(t==AM_ASSET_MUSIC){if(!g_audio){AMResult r=amInitAudio();if(r!=AM_SUCCESS)return r;}Music v=LoadMusicStream(p);if(!IsMusicValid(v))return AM_ERROR_RESOURCE_NOT_FOUND;h=alloc_handle(H_MUSIC);if(!h){UnloadMusicStream(v);return AM_ERROR_OUT_OF_MEMORY;}g_handles[h].v.music=v;}
 else return AM_ERROR_UNSUPPORTED;*out=h;return AM_SUCCESS;}
AMResult amUnloadAsset(AMHandle h){if(!h||h>=AM_MAX_HANDLES||!g_handles[h].used)return AM_ERROR_INVALID_HANDLE;HSlot*s=&g_handles[h];switch(s->type){case H_TEXTURE:UnloadTexture(s->v.texture);break;case H_MODEL:UnloadModel(s->v.model);break;case H_SOUND:UnloadSound(s->v.sound);break;case H_MUSIC:UnloadMusicStream(s->v.music);break;default:return AM_ERROR_INVALID_HANDLE;}free_slot(h);return AM_SUCCESS;}
AMResult amValidateAsset(const char*p,AMAssetType t){if(!p||!*p)return AM_ERROR_INVALID_ARGUMENT;return FileExists(p)?AM_SUCCESS:AM_ERROR_RESOURCE_NOT_FOUND;}
AMResult amGetAssetType(AMHandle h,AMAssetType*out){if(!out||!h||h>=AM_MAX_HANDLES||!g_handles[h].used)return AM_ERROR_INVALID_HANDLE;switch(g_handles[h].type){case H_TEXTURE:*out=AM_ASSET_TEXTURE;break;case H_MODEL:*out=AM_ASSET_MODEL;break;case H_SOUND:*out=AM_ASSET_SOUND;break;case H_MUSIC:*out=AM_ASSET_MUSIC;break;default:return AM_ERROR_INVALID_HANDLE;}return AM_SUCCESS;}
AMResult amInitAudio(void){if(g_audio)return AM_ERROR_ALREADY_INITIALIZED;InitAudioDevice();if(!IsAudioDeviceReady())return AM_ERROR_BACKEND_FAILURE;g_audio=1;return AM_SUCCESS;}
AMResult amLoadSound(const char*p,AMHandle*out){return amLoadAsset(p,AM_ASSET_SOUND,out);}
AMResult amPlaySound(AMHandle h){HSlot*s=slot(h,H_SOUND);if(!s)return AM_ERROR_INVALID_HANDLE;PlaySound(s->v.sound);return AM_SUCCESS;}
AMResult amStopSound(AMHandle h){HSlot*s=slot(h,H_SOUND);if(!s)return AM_ERROR_INVALID_HANDLE;StopSound(s->v.sound);return AM_SUCCESS;}
AMResult amLoadMusic(const char*p,AMHandle*out){return amLoadAsset(p,AM_ASSET_MUSIC,out);}
AMResult amPlayMusic(AMHandle h){HSlot*s=slot(h,H_MUSIC);if(!s)return AM_ERROR_INVALID_HANDLE;PlayMusicStream(s->v.music);return AM_SUCCESS;}
AMResult amPauseMusic(AMHandle h){HSlot*s=slot(h,H_MUSIC);if(!s)return AM_ERROR_INVALID_HANDLE;PauseMusicStream(s->v.music);return AM_SUCCESS;}
AMResult amSetMasterVolume(float v){if(v<0||v>1)return AM_ERROR_INVALID_ARGUMENT;SetMasterVolume(v);return AM_SUCCESS;}
AMResult amUnloadAudioAsset(AMHandle h){HSlot*s=slot(h,H_SOUND);if(s)return amUnloadAsset(h);s=slot(h,H_MUSIC);if(s)return amUnloadAsset(h);return AM_ERROR_INVALID_HANDLE;}
void amCloseAudio(void){if(g_audio){CloseAudioDevice();g_audio=0;}}

AMResult amCreateObject(const char*n,AMHandle*out){if(!out)return AM_ERROR_INVALID_ARGUMENT;for(AMHandle i=1;i<AM_MAX_OBJECTS;i++)if(!g_objects[i].used){Object*o=&g_objects[i];memset(o,0,sizeof(*o));o->used=o->visible=o->active=1;o->scale=(AMVector3){1,1,1};if(n)strncpy(o->name,n,sizeof(o->name)-1);*out=i;return AM_SUCCESS;}return AM_ERROR_OUT_OF_MEMORY;}
AMResult amDestroyObject(AMHandle h){if(!h||h>=AM_MAX_OBJECTS||!g_objects[h].used)return AM_ERROR_INVALID_HANDLE;memset(&g_objects[h],0,sizeof(Object));return AM_SUCCESS;}
AMResult amSetObjectName(AMHandle h,const char*n){if(!h||h>=AM_MAX_OBJECTS||!g_objects[h].used||!n)return AM_ERROR_INVALID_ARGUMENT;strncpy(g_objects[h].name,n,sizeof(g_objects[h].name)-1);return AM_SUCCESS;}
AMResult amSetObjectPosition(AMHandle h,AMVector3 p){if(!h||h>=AM_MAX_OBJECTS||!g_objects[h].used)return AM_ERROR_INVALID_HANDLE;g_objects[h].pos=p;return AM_SUCCESS;}
AMResult amSetObjectRotation(AMHandle h,AMVector3 p){if(!h||h>=AM_MAX_OBJECTS||!g_objects[h].used)return AM_ERROR_INVALID_HANDLE;g_objects[h].rot=p;return AM_SUCCESS;}
AMResult amSetObjectScale(AMHandle h,AMVector3 p){if(!h||h>=AM_MAX_OBJECTS||!g_objects[h].used)return AM_ERROR_INVALID_HANDLE;g_objects[h].scale=p;return AM_SUCCESS;}
AMResult amSetObjectVisible(AMHandle h,int v){if(!h||h>=AM_MAX_OBJECTS||!g_objects[h].used)return AM_ERROR_INVALID_HANDLE;g_objects[h].visible=!!v;return AM_SUCCESS;}
AMResult amSetObjectActive(AMHandle h,int v){if(!h||h>=AM_MAX_OBJECTS||!g_objects[h].used)return AM_ERROR_INVALID_HANDLE;g_objects[h].active=!!v;return AM_SUCCESS;}
AMResult amGetObjectPosition(AMHandle h,AMVector3*out){if(!out||!h||h>=AM_MAX_OBJECTS||!g_objects[h].used)return AM_ERROR_INVALID_HANDLE;*out=g_objects[h].pos;return AM_SUCCESS;}
AMResult amCreateScene(const char*n,AMHandle*out){if(!out)return AM_ERROR_INVALID_ARGUMENT;for(AMHandle i=1;i<AM_MAX_SCENES;i++)if(!g_scenes[i].used){Scene*s=&g_scenes[i];memset(s,0,sizeof(*s));s->used=1;if(n)strncpy(s->name,n,sizeof(s->name)-1);*out=i;return AM_SUCCESS;}return AM_ERROR_OUT_OF_MEMORY;}
AMResult amLoadScene(const char*p,AMHandle*out){(void)p;(void)out;return AM_ERROR_UNSUPPORTED;}
AMResult amSaveScene(AMHandle h,const char*p){(void)h;(void)p;return AM_ERROR_UNSUPPORTED;}
AMResult amUnloadScene(AMHandle h){if(!h||h>=AM_MAX_SCENES||!g_scenes[h].used)return AM_ERROR_INVALID_HANDLE;memset(&g_scenes[h],0,sizeof(Scene));return AM_SUCCESS;}
AMResult amSetActiveScene(AMHandle h){return (!h||h>=AM_MAX_SCENES||!g_scenes[h].used)?AM_ERROR_INVALID_HANDLE:AM_SUCCESS;}
AMResult amAddSceneObject(AMHandle sh,AMHandle oh){if(!sh||sh>=AM_MAX_SCENES||!g_scenes[sh].used||!oh||oh>=AM_MAX_OBJECTS||!g_objects[oh].used)return AM_ERROR_INVALID_HANDLE;Scene*s=&g_scenes[sh];if(s->count>=AM_MAX_SCENE_OBJECTS)return AM_ERROR_OUT_OF_MEMORY;s->objects[s->count++]=oh;return AM_SUCCESS;}
AMResult amRemoveSceneObject(AMHandle sh,AMHandle oh){if(!sh||sh>=AM_MAX_SCENES||!g_scenes[sh].used)return AM_ERROR_INVALID_HANDLE;Scene*s=&g_scenes[sh];for(int i=0;i<s->count;i++)if(s->objects[i]==oh){memmove(&s->objects[i],&s->objects[i+1],(size_t)(s->count-i-1)*sizeof(AMHandle));s->count--;return AM_SUCCESS;}return AM_ERROR_INVALID_HANDLE;}
AMResult amUpdateScene(AMHandle h,float dt){(void)dt;return (!h||h>=AM_MAX_SCENES||!g_scenes[h].used)?AM_ERROR_INVALID_HANDLE:AM_SUCCESS;}
AMResult amRenderScene(AMHandle h){if(!h||h>=AM_MAX_SCENES||!g_scenes[h].used)return AM_ERROR_INVALID_HANDLE;return AM_ERROR_UNSUPPORTED;}
