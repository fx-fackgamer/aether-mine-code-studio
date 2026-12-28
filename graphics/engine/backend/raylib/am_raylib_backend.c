/*
 * AETHER MINE Graphics Engine — raylib backend
 * Shared C ABI for C11 and C++17 projects.
 */
#include "aether_mine.h"
#include "raylib.h"
#include "raymath.h"
#include "rlgl.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#ifdef __EMSCRIPTEN__
#include <emscripten/emscripten.h>
#endif

#define AM_MAX_HANDLES 512
#define AM_MAX_OBJECTS 256
#define AM_MAX_SCENES 32
#define AM_MAX_SCENE_OBJECTS 256

typedef enum { H_NONE=0, H_CAMERA2D, H_CAMERA3D, H_TEXTURE, H_MODEL, H_SOUND, H_MUSIC } HType;
typedef struct {
    HType type;
    int used;
    union { Camera2D c2; Camera3D c3; Texture2D texture; Model model; Sound sound; Music music; } v;
} HSlot;
typedef struct {
    int used, visible, active;
    char name[96];
    AMVector3 pos, rot, scale, velocity;
} Object;
typedef struct {
    int used;
    char name[96];
    AMHandle objects[AM_MAX_SCENE_OBJECTS];
    int count;
} Scene;

static HSlot g_handles[AM_MAX_HANDLES];
static Object g_objects[AM_MAX_OBJECTS];
static Scene g_scenes[AM_MAX_SCENES];
static int g_initialized=0, g_audio=0, g_drawing=0, g_mode3d=0;
static AMHandle g_camera2d=0, g_camera3d=0, g_active_scene=0;
static Vector2 g_touch_prev0={0}, g_touch_prev1={0};
static int g_touch_prev_count=0;
static AMColor g_ambient_color={255,255,255,255};
static float g_ambient_intensity=0.28f;
static AMDirectionalLight3D g_directional_light={{-0.4f,-1.0f,-0.3f},{255,255,255,255},0.72f};
static AMPointLight3D g_point_light={{2.0f,3.0f,2.0f},{120,180,255,255},0.35f,12.0f};
static int g_has_directional_light=1, g_has_point_light=1;


static Color rc(AMColor c){ return (Color){c.r,c.g,c.b,c.a}; }
static Vector2 rv2(AMVector2 v){ return (Vector2){v.x,v.y}; }
static Vector3 rv3(AMVector3 v){ return (Vector3){v.x,v.y,v.z}; }
static AMVector2 av2(Vector2 v){ return (AMVector2){v.x,v.y}; }
static AMResult require_window(void){ return g_initialized?AM_SUCCESS:AM_ERROR_NOT_INITIALIZED; }
static HSlot *slot(AMHandle h,HType t){
    if(!h || h>=AM_MAX_HANDLES || !g_handles[h].used || g_handles[h].type!=t) return NULL;
    return &g_handles[h];
}
static AMHandle alloc_handle(HType type){
    for(AMHandle i=1;i<AM_MAX_HANDLES;i++) if(!g_handles[i].used){
        memset(&g_handles[i],0,sizeof(g_handles[i]));
        g_handles[i].used=1; g_handles[i].type=type; return i;
    }
    return AM_INVALID_HANDLE;
}
static void release_handle(AMHandle h){
    HSlot *s=(h<AM_MAX_HANDLES)?&g_handles[h]:NULL;
    if(!s || !s->used) return;
    switch(s->type){
        case H_TEXTURE: UnloadTexture(s->v.texture); break;
        case H_MODEL: UnloadModel(s->v.model); break;
        case H_SOUND: UnloadSound(s->v.sound); break;
        case H_MUSIC: UnloadMusicStream(s->v.music); break;
        default: break;
    }
    memset(s,0,sizeof(*s));
}
static void begin2d(void){ HSlot *s=slot(g_camera2d,H_CAMERA2D); if(s) BeginMode2D(s->v.c2); }
static void end2d(void){ if(slot(g_camera2d,H_CAMERA2D)) EndMode2D(); }
static int valid_object(AMHandle h){ return h>0 && h<AM_MAX_OBJECTS && g_objects[h].used; }
static int valid_scene(AMHandle h){ return h>0 && h<AM_MAX_SCENES && g_scenes[h].used; }

AMResult amInitWindow(const AMWindowConfig *c){
    if(!c || c->width<=0 || c->height<=0) return AM_ERROR_INVALID_ARGUMENT;
    if(g_initialized) return AM_ERROR_ALREADY_INITIALIZED;
    if(c->resizable) SetConfigFlags(FLAG_WINDOW_RESIZABLE);
    InitWindow(c->width,c->height,c->title?c->title:"AETHER MINE");
    if(!IsWindowReady()) return AM_ERROR_BACKEND_FAILURE;
    g_initialized=1;
    SetTargetFPS(c->target_fps>0?c->target_fps:60);
    return AM_SUCCESS;
}
void amCloseWindow(void){
    if(!g_initialized) return;
    for(AMHandle i=1;i<AM_MAX_HANDLES;i++) if(g_handles[i].used) {
        if(g_handles[i].type==H_TEXTURE || g_handles[i].type==H_MODEL ||
           g_handles[i].type==H_SOUND || g_handles[i].type==H_MUSIC) release_handle(i);
        else memset(&g_handles[i],0,sizeof(g_handles[i]));
    }
    if(g_audio) amCloseAudio();
    memset(g_objects,0,sizeof(g_objects));
    memset(g_scenes,0,sizeof(g_scenes));
    g_camera2d=g_camera3d=g_active_scene=0;
    g_ambient_intensity=0.28f;g_has_directional_light=1;g_has_point_light=1;
    g_drawing=0;g_mode3d=0;
    CloseWindow();
    g_initialized=0;
}
int amWindowShouldClose(void){ return !g_initialized || WindowShouldClose(); }
AMResult amSetWindowSize(int w,int h){ if(require_window()!=AM_SUCCESS)return AM_ERROR_NOT_INITIALIZED;if(w<=0||h<=0)return AM_ERROR_INVALID_ARGUMENT;SetWindowSize(w,h);return AM_SUCCESS; }
AMResult amSetWindowTitle(const char *t){ if(require_window()!=AM_SUCCESS)return AM_ERROR_NOT_INITIALIZED;if(!t)return AM_ERROR_INVALID_ARGUMENT;SetWindowTitle(t);return AM_SUCCESS; }
AMResult amSetTargetFPS(int fps){ if(require_window()!=AM_SUCCESS)return AM_ERROR_NOT_INITIALIZED;if(fps<=0)return AM_ERROR_INVALID_ARGUMENT;SetTargetFPS(fps);return AM_SUCCESS; }
int amGetFPS(void){ return g_initialized?GetFPS():0; }
float amGetFrameTime(void){ return g_initialized?GetFrameTime():0.0f; }
void amBeginDrawing(void){ if(g_initialized&&!g_drawing){ BeginDrawing();g_drawing=1; } }
void amEndDrawing(void){ if(g_initialized&&g_drawing){ EndDrawing();g_drawing=0; } }
AMResult amClearBackground(AMColor c){ if(!g_drawing)return AM_ERROR_NOT_INITIALIZED;ClearBackground(rc(c));return AM_SUCCESS; }
void amRuntimePause(void){
#ifdef __EMSCRIPTEN__
    emscripten_pause_main_loop();
#endif
}
void amRuntimeResume(void){
#ifdef __EMSCRIPTEN__
    emscripten_resume_main_loop();
#endif
}

void amDrawPixel(int x,int y,AMColor c){if(g_drawing){begin2d();DrawPixel(x,y,rc(c));end2d();}}
void amDrawLine(int x1,int y1,int x2,int y2,AMColor c){if(g_drawing){begin2d();DrawLine(x1,y1,x2,y2,rc(c));end2d();}}
void amDrawCircle(int x,int y,float r,AMColor c){if(g_drawing&&r>=0){begin2d();DrawCircle(x,y,r,rc(c));end2d();}}
void amDrawCircleLines(int x,int y,float r,AMColor c){if(g_drawing&&r>=0){begin2d();DrawCircleLines(x,y,r,rc(c));end2d();}}
void amDrawRectangle(AMRectangle a,AMColor c){if(g_drawing){begin2d();DrawRectangleRec((Rectangle){a.x,a.y,a.width,a.height},rc(c));end2d();}}
void amDrawRectangleLines(AMRectangle a,float t,AMColor c){if(g_drawing&&t>0){begin2d();DrawRectangleLinesEx((Rectangle){a.x,a.y,a.width,a.height},t,rc(c));end2d();}}
void amDrawTriangle(AMVector2 a,AMVector2 b,AMVector2 c,AMColor col){if(g_drawing){begin2d();DrawTriangle(rv2(a),rv2(b),rv2(c),rc(col));end2d();}}
void amDrawText(const char *t,int x,int y,int size,AMColor c){if(g_drawing&&t&&size>0){begin2d();DrawText(t,x,y,size,rc(c));end2d();}}
AMResult amDrawTexture(AMHandle h,AMVector2 p,AMColor tint){
    HSlot *s=slot(h,H_TEXTURE); if(!s)return AM_ERROR_INVALID_HANDLE;
    if(!g_drawing)return AM_ERROR_NOT_INITIALIZED;
    begin2d(); DrawTextureV(s->v.texture,rv2(p),rc(tint)); end2d(); return AM_SUCCESS;
}
AMResult amDrawTexturePro(AMHandle h,AMRectangle src,AMRectangle dst,AMVector2 origin,float rotation,AMColor tint){
    HSlot *s=slot(h,H_TEXTURE); if(!s)return AM_ERROR_INVALID_HANDLE;
    if(!g_drawing)return AM_ERROR_NOT_INITIALIZED;
    begin2d();
    DrawTexturePro(s->v.texture,(Rectangle){src.x,src.y,src.width,src.height},
        (Rectangle){dst.x,dst.y,dst.width,dst.height},rv2(origin),rotation,rc(tint));
    end2d(); return AM_SUCCESS;
}

AMResult amCreateCamera2D(const AMCamera2D *c,AMHandle *out){
    if(!c||!out)return AM_ERROR_INVALID_ARGUMENT;
    AMHandle h=alloc_handle(H_CAMERA2D);if(!h)return AM_ERROR_OUT_OF_MEMORY;
    g_handles[h].v.c2=(Camera2D){rv2(c->offset),rv2(c->target),c->rotation_degrees,c->zoom>0?c->zoom:1};
    *out=h;return AM_SUCCESS;
}
AMResult amSetActiveCamera2D(AMHandle h){if(!slot(h,H_CAMERA2D))return AM_ERROR_INVALID_HANDLE;g_camera2d=h;return AM_SUCCESS;}
AMResult amUpdateCamera2D(AMHandle h,const AMCamera2D *c){HSlot*s=slot(h,H_CAMERA2D);if(!s||!c)return AM_ERROR_INVALID_ARGUMENT;s->v.c2=(Camera2D){rv2(c->offset),rv2(c->target),c->rotation_degrees,c->zoom>0?c->zoom:1};return AM_SUCCESS;}
AMResult amDestroyCamera2D(AMHandle h){if(!slot(h,H_CAMERA2D))return AM_ERROR_INVALID_HANDLE;if(g_camera2d==h)g_camera2d=0;memset(&g_handles[h],0,sizeof(g_handles[h]));return AM_SUCCESS;}

static int keycode(AMKey k){
    switch(k){case AM_KEY_LEFT:return KEY_LEFT;case AM_KEY_RIGHT:return KEY_RIGHT;case AM_KEY_UP:return KEY_UP;
    case AM_KEY_DOWN:return KEY_DOWN;case AM_KEY_SPACE:return KEY_SPACE;case AM_KEY_ENTER:return KEY_ENTER;
    case AM_KEY_ESCAPE:return KEY_ESCAPE;case AM_KEY_A:return KEY_A;case AM_KEY_D:return KEY_D;
    case AM_KEY_S:return KEY_S;case AM_KEY_W:return KEY_W;case AM_KEY_Q:return KEY_Q;case AM_KEY_E:return KEY_E;default:return 0;}
}
int amIsKeyPressed(AMKey k){return g_initialized&&keycode(k)&&IsKeyPressed(keycode(k));}
int amIsKeyDown(AMKey k){return g_initialized&&keycode(k)&&IsKeyDown(keycode(k));}
int amIsKeyReleased(AMKey k){return g_initialized&&keycode(k)&&IsKeyReleased(keycode(k));}
int amIsMousePressed(AMMouseButton b){return g_initialized&&IsMouseButtonPressed((int)b);}
int amIsMouseDown(AMMouseButton b){return g_initialized&&IsMouseButtonDown((int)b);}
int amIsMouseReleased(AMMouseButton b){return g_initialized&&IsMouseButtonReleased((int)b);}
AMVector2 amGetMousePosition(void){return g_initialized?av2(GetMousePosition()):(AMVector2){0,0};}
int amIsTouchPressed(void){return g_initialized&&GetTouchPointCount()>0&&IsMouseButtonPressed(MOUSE_BUTTON_LEFT);}
int amIsTouchDown(void){return g_initialized&&GetTouchPointCount()>0;}
int amIsTouchReleased(void){return g_initialized&&GetTouchPointCount()==0&&IsMouseButtonReleased(MOUSE_BUTTON_LEFT);}
AMVector2 amGetTouchPosition(void){return g_initialized&&GetTouchPointCount()>0?av2(GetTouchPosition(0)):amGetMousePosition();}

AMResult amCreateCamera3D(const AMCamera3D *c,AMHandle *out){
    if(!c||!out)return AM_ERROR_INVALID_ARGUMENT;
    AMHandle h=alloc_handle(H_CAMERA3D);if(!h)return AM_ERROR_OUT_OF_MEMORY;
    g_handles[h].v.c3=(Camera3D){rv3(c->position),rv3(c->target),rv3(c->up),c->field_of_view_degrees>0?c->field_of_view_degrees:45,CAMERA_PERSPECTIVE};
    *out=h;return AM_SUCCESS;
}
AMResult amSetActiveCamera3D(AMHandle h){if(!slot(h,H_CAMERA3D))return AM_ERROR_INVALID_HANDLE;g_camera3d=h;return AM_SUCCESS;}
AMResult amUpdateCamera3D(AMHandle h,const AMCamera3D *c){HSlot*s=slot(h,H_CAMERA3D);if(!s||!c)return AM_ERROR_INVALID_ARGUMENT;s->v.c3=(Camera3D){rv3(c->position),rv3(c->target),rv3(c->up),c->field_of_view_degrees>0?c->field_of_view_degrees:45,CAMERA_PERSPECTIVE};return AM_SUCCESS;}
AMResult amDestroyCamera3D(AMHandle h){if(!slot(h,H_CAMERA3D))return AM_ERROR_INVALID_HANDLE;if(g_camera3d==h)g_camera3d=0;memset(&g_handles[h],0,sizeof(g_handles[h]));return AM_SUCCESS;}
AMResult amOrbitCamera3D(AMHandle h,float yaw_delta,float pitch_delta,float zoom_delta){
    HSlot *s=slot(h,H_CAMERA3D);
    if(!s)return AM_ERROR_INVALID_HANDLE;
    if(!isfinite(yaw_delta)||!isfinite(pitch_delta)||!isfinite(zoom_delta))return AM_ERROR_INVALID_ARGUMENT;
    Camera3D *c=&s->v.c3;
    Vector3 offset=Vector3Subtract(c->position,c->target);
    float distance=Vector3Length(offset);
    if(distance<0.05f)distance=0.05f;
    float yaw=atan2f(offset.x,offset.z)+yaw_delta*DEG2RAD;
    float pitch=asinf(Clamp(offset.y/distance,-1.0f,1.0f))+pitch_delta*DEG2RAD;
    pitch=Clamp(pitch,-1.48f,1.48f);
    distance=Clamp(distance-zoom_delta,1.0f,250.0f);
    float horizontal=cosf(pitch)*distance;
    c->position=(Vector3){c->target.x+sinf(yaw)*horizontal,
                          c->target.y+sinf(pitch)*distance,
                          c->target.z+cosf(yaw)*horizontal};
    return AM_SUCCESS;
}
AMResult amUpdateCamera3DControls(AMHandle h,float dt){
    HSlot *s=slot(h,H_CAMERA3D);
    if(!s)return AM_ERROR_INVALID_HANDLE;
    if(!isfinite(dt)||dt<0.0f)return AM_ERROR_INVALID_ARGUMENT;
    Camera3D *c=&s->v.c3;

    /* Desktop: right-mouse drag looks around; wheel zooms. */
    if(IsMouseButtonDown(MOUSE_BUTTON_RIGHT)){
        Vector2 md=GetMouseDelta();
        amOrbitCamera3D(h,-md.x*0.22f,-md.y*0.22f,0.0f);
    }
    float wheel=GetMouseWheelMove();
    if(fabsf(wheel)>0.001f)amOrbitCamera3D(h,0.0f,0.0f,wheel*1.35f);

    /* Touch: one finger rotates; two fingers pinch to zoom. */
    int touch_count=GetTouchPointCount();
    if(touch_count>2)touch_count=2;
    if(touch_count==1){
        Vector2 p=GetTouchPosition(0);
        if(g_touch_prev_count==1){
            Vector2 delta=Vector2Subtract(p,g_touch_prev0);
            amOrbitCamera3D(h,-delta.x*0.22f,-delta.y*0.22f,0.0f);
        }
        g_touch_prev0=p;
    }else if(touch_count>=2){
        Vector2 p0=GetTouchPosition(0),p1=GetTouchPosition(1);
        if(g_touch_prev_count>=2){
            float old_distance=Vector2Distance(g_touch_prev0,g_touch_prev1);
            float new_distance=Vector2Distance(p0,p1);
            if(old_distance>1.0f)amOrbitCamera3D(h,0.0f,0.0f,(new_distance-old_distance)*0.035f);
            Vector2 old_mid=Vector2Scale(Vector2Add(g_touch_prev0,g_touch_prev1),0.5f);
            Vector2 new_mid=Vector2Scale(Vector2Add(p0,p1),0.5f);
            Vector2 delta=Vector2Subtract(new_mid,old_mid);
            amOrbitCamera3D(h,-delta.x*0.10f,-delta.y*0.10f,0.0f);
        }
        g_touch_prev0=p0;g_touch_prev1=p1;
    }
    g_touch_prev_count=touch_count;
    if(touch_count==0)g_touch_prev_count=0;

    /* Keyboard: A/D yaw, W/S pitch, arrows move, Q/E move vertically. */
    float turn=75.0f*dt;
    if(IsKeyDown(KEY_A))amOrbitCamera3D(h,-turn,0.0f,0.0f);
    if(IsKeyDown(KEY_D))amOrbitCamera3D(h, turn,0.0f,0.0f);
    if(IsKeyDown(KEY_W))amOrbitCamera3D(h,0.0f, turn*0.75f,0.0f);
    if(IsKeyDown(KEY_S))amOrbitCamera3D(h,0.0f,-turn*0.75f,0.0f);

    Vector3 forward=Vector3Normalize(Vector3Subtract(c->target,c->position));
    Vector3 world_up=(Vector3){0,1,0};
    Vector3 right=Vector3Normalize(Vector3CrossProduct(forward,world_up));
    Vector3 movement=(Vector3){0,0,0};
    float speed=5.0f*dt;
    if(IsKeyDown(KEY_UP))movement=Vector3Add(movement,Vector3Scale(forward,speed));
    if(IsKeyDown(KEY_DOWN))movement=Vector3Subtract(movement,Vector3Scale(forward,speed));
    if(IsKeyDown(KEY_LEFT))movement=Vector3Subtract(movement,Vector3Scale(right,speed));
    if(IsKeyDown(KEY_RIGHT))movement=Vector3Add(movement,Vector3Scale(right,speed));
    if(IsKeyDown(KEY_Q))movement.y-=speed;
    if(IsKeyDown(KEY_E))movement.y+=speed;
    c->position=Vector3Add(c->position,movement);
    c->target=Vector3Add(c->target,movement);
    return AM_SUCCESS;
}
void amBeginMode3D(AMHandle h){if(!h)h=g_camera3d;HSlot*s=slot(h,H_CAMERA3D);if(g_drawing&&s&&!g_mode3d){BeginMode3D(s->v.c3);g_mode3d=1;}}
void amEndMode3D(void){if(g_drawing&&g_mode3d){EndMode3D();g_mode3d=0;}}
void amDrawCube(AMVector3 p,float w,float h,float l,AMColor c){if(g_drawing)DrawCube(rv3(p),w,h,l,rc(c));}
void amDrawSphere(AMVector3 p,float r,AMColor c){if(g_drawing)DrawSphere(rv3(p),r,rc(c));}
void amDrawCylinder(AMVector3 p,float rt,float rb,float h,AMColor c){if(g_drawing)DrawCylinder(rv3(p),rt,rb,h,16,rc(c));}
void amDrawPlane(AMVector3 p,AMVector2 s,AMColor c){if(g_drawing)DrawPlane(rv3(p),rv2(s),rc(c));}
AMResult amLoadModel(const char *p,AMHandle *out){
    if(!p||!out)return AM_ERROR_INVALID_ARGUMENT;if(require_window()!=AM_SUCCESS)return AM_ERROR_NOT_INITIALIZED;
    Model m=LoadModel(p);if(m.meshCount<=0)return AM_ERROR_RESOURCE_NOT_FOUND;
    AMHandle h=alloc_handle(H_MODEL);if(!h){UnloadModel(m);return AM_ERROR_OUT_OF_MEMORY;}
    g_handles[h].v.model=m;*out=h;return AM_SUCCESS;
}
AMResult amDrawModel(AMHandle h,AMVector3 p,float scale,AMColor tint){
    HSlot*s=slot(h,H_MODEL);if(!s)return AM_ERROR_INVALID_HANDLE;if(!g_drawing)return AM_ERROR_NOT_INITIALIZED;
    DrawModel(s->v.model,rv3(p),scale,rc(tint));return AM_SUCCESS;
}
AMResult amDrawModelEx(AMHandle h,AMVector3 p,AMVector3 axis,float angle,AMVector3 scale,AMColor tint){
    HSlot*s=slot(h,H_MODEL);if(!s)return AM_ERROR_INVALID_HANDLE;
    if(!g_drawing||!g_mode3d)return AM_ERROR_NOT_INITIALIZED;
    if(!isfinite(angle)||scale.x<0||scale.y<0||scale.z<0)return AM_ERROR_INVALID_ARGUMENT;
    DrawModelEx(s->v.model,rv3(p),rv3(axis),angle,rv3(scale),rc(tint));
    return AM_SUCCESS;
}

static float clamp01(float value){ return value<0.0f?0.0f:(value>1.0f?1.0f:value); }
static AMColor material_lit_tint(AMVector3 position,const AMMaterial3D *material){
    float ambient=g_ambient_intensity;
    float diffuse=0.0f;
    if(g_has_directional_light){
        Vector3 normal=Vector3Normalize(Vector3Negate(rv3(g_directional_light.direction)));
        float lambert=fmaxf(0.0f,Vector3DotProduct(normal,(Vector3){0,1,0}));
        diffuse+=lambert*clamp01(g_directional_light.intensity);
    }
    if(g_has_point_light && g_point_light.range>0.0f){
        float distance=Vector3Distance(rv3(position),rv3(g_point_light.position));
        float attenuation=clamp01(1.0f-distance/g_point_light.range);
        diffuse+=attenuation*clamp01(g_point_light.intensity);
    }
    float metallic=clamp01(material->metallic);
    float roughness=clamp01(material->roughness);
    float strength=clamp01(ambient+diffuse*(0.72f+0.18f*metallic)*(1.0f-0.12f*roughness));
    float emissive=(material->emissive.r+material->emissive.g+material->emissive.b)/765.0f;
    strength=clamp01(strength+emissive*0.35f);
    AMColor out={
        (uint8_t)fminf(255.0f,material->albedo.r*strength*(0.55f+0.45f*g_ambient_color.r/255.0f)),
        (uint8_t)fminf(255.0f,material->albedo.g*strength*(0.55f+0.45f*g_ambient_color.g/255.0f)),
        (uint8_t)fminf(255.0f,material->albedo.b*strength*(0.55f+0.45f*g_ambient_color.b/255.0f)),
        material->albedo.a
    };
    return out;
}
AMResult amSetAmbientLight3D(AMColor color,float intensity){
    if(!isfinite(intensity)||intensity<0.0f||intensity>1.0f)return AM_ERROR_INVALID_ARGUMENT;
    g_ambient_color=color;g_ambient_intensity=intensity;return AM_SUCCESS;
}
AMResult amSetDirectionalLight3D(const AMDirectionalLight3D *light){
    if(!light||!isfinite(light->intensity)||light->intensity<0.0f||light->intensity>1.0f)return AM_ERROR_INVALID_ARGUMENT;
    if(Vector3Length(rv3(light->direction))<0.0001f)return AM_ERROR_INVALID_ARGUMENT;
    g_directional_light=*light;g_has_directional_light=1;return AM_SUCCESS;
}
AMResult amSetPointLight3D(const AMPointLight3D *light){
    if(!light||!isfinite(light->intensity)||!isfinite(light->range)||
       light->intensity<0.0f||light->intensity>1.0f||light->range<=0.0f)return AM_ERROR_INVALID_ARGUMENT;
    g_point_light=*light;g_has_point_light=1;return AM_SUCCESS;
}
AMResult amDrawModelMaterialEx(AMHandle model,AMTransform3D transform,const AMMaterial3D *material){
    HSlot *s=slot(model,H_MODEL);
    if(!s)return AM_ERROR_INVALID_HANDLE;
    if(!material)return AM_ERROR_INVALID_ARGUMENT;
    if(!g_drawing||!g_mode3d)return AM_ERROR_NOT_INITIALIZED;
    if(!isfinite(material->metallic)||!isfinite(material->roughness)||
       material->metallic<0.0f||material->metallic>1.0f||
       material->roughness<0.0f||material->roughness>1.0f||
       transform.scale.x<0.0f||transform.scale.y<0.0f||transform.scale.z<0.0f)
        return AM_ERROR_INVALID_ARGUMENT;
    AMColor lit=material_lit_tint(transform.position,material);
    rlPushMatrix();
    rlTranslatef(transform.position.x,transform.position.y,transform.position.z);
    rlRotatef(transform.rotation_degrees.x,1.0f,0.0f,0.0f);
    rlRotatef(transform.rotation_degrees.y,0.0f,1.0f,0.0f);
    rlRotatef(transform.rotation_degrees.z,0.0f,0.0f,1.0f);
    rlScalef(transform.scale.x,transform.scale.y,transform.scale.z);
    DrawModel(s->v.model,(Vector3){0,0,0},1.0f,rc(lit));
    rlPopMatrix();
    return AM_SUCCESS;
}
AMResult amDrawModelTransformed(AMHandle model,AMTransform3D transform,AMColor tint){
    HSlot *s=slot(model,H_MODEL);
    if(!s)return AM_ERROR_INVALID_HANDLE;
    if(!g_drawing||!g_mode3d)return AM_ERROR_NOT_INITIALIZED;
    if(transform.scale.x<0.0f||transform.scale.y<0.0f||transform.scale.z<0.0f)
        return AM_ERROR_INVALID_ARGUMENT;
    rlPushMatrix();
    rlTranslatef(transform.position.x,transform.position.y,transform.position.z);
    rlRotatef(transform.rotation_degrees.x,1.0f,0.0f,0.0f);
    rlRotatef(transform.rotation_degrees.y,0.0f,1.0f,0.0f);
    rlRotatef(transform.rotation_degrees.z,0.0f,0.0f,1.0f);
    rlScalef(transform.scale.x,transform.scale.y,transform.scale.z);
    DrawModel(s->v.model,(Vector3){0,0,0},1.0f,rc(tint));
    rlPopMatrix();
    return AM_SUCCESS;
}
void amUpdateAnimation3D(AMAnimation3D *animation,float dt,AMTransform3D *transform){
    if(!animation||!transform||!isfinite(dt)||dt<0.0f)return;
    animation->elapsed_seconds+=dt;
    transform->rotation_degrees.x+=animation->rotation_speed_degrees.x*dt;
    transform->rotation_degrees.y+=animation->rotation_speed_degrees.y*dt;
    transform->rotation_degrees.z+=animation->rotation_speed_degrees.z*dt;
    transform->position.x+=animation->movement_speed.x*dt;
    transform->position.y+=animation->movement_speed.y*dt;
    transform->position.z+=animation->movement_speed.z*dt;
}

void amDrawGrid3D(int slices,float spacing){
    if(g_drawing&&g_mode3d&&slices>0&&isfinite(spacing)&&spacing>0.0f)
        DrawGrid(slices,spacing);
}
AMResult amUnloadModel(AMHandle h){if(!slot(h,H_MODEL))return AM_ERROR_INVALID_HANDLE;release_handle(h);return AM_SUCCESS;}
AMResult amSetPosition3D(AMHandle h,AMVector3 p){return amSetObjectPosition(h,p);}
AMResult amSetRotation3D(AMHandle h,AMVector3 p){return amSetObjectRotation(h,p);}
AMResult amSetScale3D(AMHandle h,AMVector3 p){return amSetObjectScale(h,p);}

AMResult amLoadAsset(const char *p,AMAssetType t,AMHandle *out){
    if(!p||!out||!*p)return AM_ERROR_INVALID_ARGUMENT;
    if(t==AM_ASSET_MODEL)return amLoadModel(p,out);
    if(t==AM_ASSET_TEXTURE){
        if(require_window()!=AM_SUCCESS)return AM_ERROR_NOT_INITIALIZED;
        Texture2D v=LoadTexture(p);if(!IsTextureValid(v))return AM_ERROR_RESOURCE_NOT_FOUND;
        AMHandle h=alloc_handle(H_TEXTURE);if(!h){UnloadTexture(v);return AM_ERROR_OUT_OF_MEMORY;}
        g_handles[h].v.texture=v;*out=h;return AM_SUCCESS;
    }
    if(t==AM_ASSET_SOUND||t==AM_ASSET_MUSIC){
        if(!g_audio){AMResult r=amInitAudio();if(r!=AM_SUCCESS&&r!=AM_ERROR_ALREADY_INITIALIZED)return r;}
        if(t==AM_ASSET_SOUND){
            Sound v=LoadSound(p);if(!IsSoundValid(v))return AM_ERROR_RESOURCE_NOT_FOUND;
            AMHandle h=alloc_handle(H_SOUND);if(!h){UnloadSound(v);return AM_ERROR_OUT_OF_MEMORY;}
            g_handles[h].v.sound=v;*out=h;return AM_SUCCESS;
        } else {
            Music v=LoadMusicStream(p);if(!IsMusicValid(v))return AM_ERROR_RESOURCE_NOT_FOUND;
            AMHandle h=alloc_handle(H_MUSIC);if(!h){UnloadMusicStream(v);return AM_ERROR_OUT_OF_MEMORY;}
            g_handles[h].v.music=v;*out=h;return AM_SUCCESS;
        }
    }
    return AM_ERROR_UNSUPPORTED;
}
AMResult amUnloadAsset(AMHandle h){if(!h||h>=AM_MAX_HANDLES||!g_handles[h].used)return AM_ERROR_INVALID_HANDLE;release_handle(h);return AM_SUCCESS;}
AMResult amValidateAsset(const char *p,AMAssetType expected){(void)expected;if(!p||!*p)return AM_ERROR_INVALID_ARGUMENT;return FileExists(p)?AM_SUCCESS:AM_ERROR_RESOURCE_NOT_FOUND;}
AMResult amGetAssetType(AMHandle h,AMAssetType *out){
    if(!out||!h||h>=AM_MAX_HANDLES||!g_handles[h].used)return AM_ERROR_INVALID_HANDLE;
    switch(g_handles[h].type){case H_TEXTURE:*out=AM_ASSET_TEXTURE;break;case H_MODEL:*out=AM_ASSET_MODEL;break;
    case H_SOUND:*out=AM_ASSET_SOUND;break;case H_MUSIC:*out=AM_ASSET_MUSIC;break;default:return AM_ERROR_INVALID_HANDLE;}
    return AM_SUCCESS;
}

AMResult amInitAudio(void){
    if(g_audio)return AM_ERROR_ALREADY_INITIALIZED;
    InitAudioDevice();if(!IsAudioDeviceReady())return AM_ERROR_BACKEND_FAILURE;
    g_audio=1;return AM_SUCCESS;
}
AMResult amLoadSound(const char *p,AMHandle *out){return amLoadAsset(p,AM_ASSET_SOUND,out);}
AMResult amPlaySound(AMHandle h){HSlot*s=slot(h,H_SOUND);if(!s)return AM_ERROR_INVALID_HANDLE;PlaySound(s->v.sound);return AM_SUCCESS;}
AMResult amStopSound(AMHandle h){HSlot*s=slot(h,H_SOUND);if(!s)return AM_ERROR_INVALID_HANDLE;StopSound(s->v.sound);return AM_SUCCESS;}
AMResult amLoadMusic(const char *p,AMHandle *out){return amLoadAsset(p,AM_ASSET_MUSIC,out);}
AMResult amPlayMusic(AMHandle h){HSlot*s=slot(h,H_MUSIC);if(!s)return AM_ERROR_INVALID_HANDLE;PlayMusicStream(s->v.music);return AM_SUCCESS;}
AMResult amPauseMusic(AMHandle h){HSlot*s=slot(h,H_MUSIC);if(!s)return AM_ERROR_INVALID_HANDLE;PauseMusicStream(s->v.music);return AM_SUCCESS;}
AMResult amResumeMusic(AMHandle h){HSlot*s=slot(h,H_MUSIC);if(!s)return AM_ERROR_INVALID_HANDLE;ResumeMusicStream(s->v.music);return AM_SUCCESS;}
AMResult amStopMusic(AMHandle h){HSlot*s=slot(h,H_MUSIC);if(!s)return AM_ERROR_INVALID_HANDLE;StopMusicStream(s->v.music);return AM_SUCCESS;}
AMResult amUpdateMusic(AMHandle h){HSlot*s=slot(h,H_MUSIC);if(!s)return AM_ERROR_INVALID_HANDLE;UpdateMusicStream(s->v.music);return AM_SUCCESS;}
AMResult amSetMasterVolume(float v){if(!g_audio)return AM_ERROR_NOT_INITIALIZED;if(v<0||v>1)return AM_ERROR_INVALID_ARGUMENT;SetMasterVolume(v);return AM_SUCCESS;}
AMResult amUnloadAudioAsset(AMHandle h){if(!slot(h,H_SOUND)&&!slot(h,H_MUSIC))return AM_ERROR_INVALID_HANDLE;release_handle(h);return AM_SUCCESS;}
void amCloseAudio(void){if(g_audio){CloseAudioDevice();g_audio=0;}}

AMResult amCreateObject(const char *name,AMHandle *out){
    if(!out)return AM_ERROR_INVALID_ARGUMENT;
    for(AMHandle i=1;i<AM_MAX_OBJECTS;i++) {
        if(!g_objects[i].used){
            Object *o=&g_objects[i];memset(o,0,sizeof(*o));o->used=o->visible=o->active=1;o->scale=(AMVector3){1,1,1};
            if(name)strncpy(o->name,name,sizeof(o->name)-1);
            *out=i;return AM_SUCCESS;
        }
    }
    return AM_ERROR_OUT_OF_MEMORY;
}
AMResult amDestroyObject(AMHandle h){if(!valid_object(h))return AM_ERROR_INVALID_HANDLE;memset(&g_objects[h],0,sizeof(Object));for(int i=1;i<AM_MAX_SCENES;i++)if(g_scenes[i].used)amRemoveSceneObject((AMHandle)i,h);return AM_SUCCESS;}
AMResult amSetObjectName(AMHandle h,const char *n){if(!valid_object(h)||!n)return AM_ERROR_INVALID_ARGUMENT;strncpy(g_objects[h].name,n,sizeof(g_objects[h].name)-1);return AM_SUCCESS;}
AMResult amSetObjectPosition(AMHandle h,AMVector3 p){if(!valid_object(h))return AM_ERROR_INVALID_HANDLE;g_objects[h].pos=p;return AM_SUCCESS;}
AMResult amSetObjectVelocity(AMHandle h,AMVector3 v){if(!valid_object(h))return AM_ERROR_INVALID_HANDLE;g_objects[h].velocity=v;return AM_SUCCESS;}
AMResult amSetObjectRotation(AMHandle h,AMVector3 p){if(!valid_object(h))return AM_ERROR_INVALID_HANDLE;g_objects[h].rot=p;return AM_SUCCESS;}
AMResult amSetObjectScale(AMHandle h,AMVector3 p){if(!valid_object(h)||p.x<0||p.y<0||p.z<0)return AM_ERROR_INVALID_ARGUMENT;g_objects[h].scale=p;return AM_SUCCESS;}
AMResult amSetObjectVisible(AMHandle h,int v){if(!valid_object(h))return AM_ERROR_INVALID_HANDLE;g_objects[h].visible=!!v;return AM_SUCCESS;}
AMResult amSetObjectActive(AMHandle h,int v){if(!valid_object(h))return AM_ERROR_INVALID_HANDLE;g_objects[h].active=!!v;return AM_SUCCESS;}
AMResult amGetObjectPosition(AMHandle h,AMVector3 *out){if(!valid_object(h)||!out)return AM_ERROR_INVALID_ARGUMENT;*out=g_objects[h].pos;return AM_SUCCESS;}

AMResult amCreateScene(const char *name,AMHandle *out){
    if(!out)return AM_ERROR_INVALID_ARGUMENT;
    for(AMHandle i=1;i<AM_MAX_SCENES;i++)if(!g_scenes[i].used){Scene*s=&g_scenes[i];memset(s,0,sizeof(*s));s->used=1;if(name)strncpy(s->name,name,sizeof(s->name)-1);*out=i;return AM_SUCCESS;}
    return AM_ERROR_OUT_OF_MEMORY;
}
AMResult amLoadScene(const char *path,AMHandle *out){
    if(!path||!out)return AM_ERROR_INVALID_ARGUMENT;
    char *data=LoadFileText(path);if(!data)return AM_ERROR_IO;
    AMHandle scene=0;AMResult result=amCreateScene("Loaded Scene",&scene);
    if(result!=AM_SUCCESS){UnloadFileText(data);return result;}
    char *line=strtok(data,"\n\r");
    while(line){
        if(strncmp(line,"AMSCENE1|",9)==0){char nm[96]={0};if(sscanf(line+9,"%95[^\n]",nm)==1)strncpy(g_scenes[scene].name,nm,95);}
        else if(strncmp(line,"O|",2)==0){
            char name[96]={0};float px,py,pz,rx,ry,rz,sx,sy,sz,vx,vy,vz;int visible,active;
            if(sscanf(line+2,"%95[^|]|%f|%f|%f|%f|%f|%f|%f|%f|%f|%f|%f|%f|%d|%d",
                name,&px,&py,&pz,&rx,&ry,&rz,&sx,&sy,&sz,&vx,&vy,&vz,&visible,&active)==15){
                AMHandle obj=0;if(amCreateObject(name,&obj)==AM_SUCCESS){
                    Object*o=&g_objects[obj];o->pos=(AMVector3){px,py,pz};o->rot=(AMVector3){rx,ry,rz};
                    o->scale=(AMVector3){sx,sy,sz};o->velocity=(AMVector3){vx,vy,vz};o->visible=visible;o->active=active;amAddSceneObject(scene,obj);
                }
            }
        }
        line=strtok(NULL,"\n\r");
    }
    UnloadFileText(data);*out=scene;return AM_SUCCESS;
}
AMResult amSaveScene(AMHandle h,const char *path){
    if(!valid_scene(h)||!path||!*path)return AM_ERROR_INVALID_ARGUMENT;
    size_t cap=256+(size_t)g_scenes[h].count*512;char *buf=(char*)MemAlloc(cap);if(!buf)return AM_ERROR_OUT_OF_MEMORY;
    int n=snprintf(buf,cap,"AMSCENE1|%s\n",g_scenes[h].name);
    Scene*s=&g_scenes[h];
    for(int i=0;i<s->count&&n>0&&(size_t)n<cap;i++){
        AMHandle oh=s->objects[i];if(!valid_object(oh))continue;Object*o=&g_objects[oh];
        int wrote=snprintf(buf+n,cap-(size_t)n,"O|%s|%.6f|%.6f|%.6f|%.6f|%.6f|%.6f|%.6f|%.6f|%.6f|%.6f|%.6f|%.6f|%d|%d\n",
            o->name,o->pos.x,o->pos.y,o->pos.z,o->rot.x,o->rot.y,o->rot.z,
            o->scale.x,o->scale.y,o->scale.z,o->velocity.x,o->velocity.y,o->velocity.z,o->visible,o->active);
        if(wrote<0||(size_t)wrote>=cap-(size_t)n){MemFree(buf);return AM_ERROR_OUT_OF_MEMORY;}n+=wrote;
    }
    int ok=SaveFileText(path,buf);MemFree(buf);return ok?AM_SUCCESS:AM_ERROR_IO;
}
AMResult amUnloadScene(AMHandle h){if(!valid_scene(h))return AM_ERROR_INVALID_HANDLE;if(g_active_scene==h)g_active_scene=0;memset(&g_scenes[h],0,sizeof(Scene));return AM_SUCCESS;}
AMResult amSetActiveScene(AMHandle h){if(!valid_scene(h))return AM_ERROR_INVALID_HANDLE;g_active_scene=h;return AM_SUCCESS;}
AMResult amAddSceneObject(AMHandle sh,AMHandle oh){
    if(!valid_scene(sh)||!valid_object(oh))return AM_ERROR_INVALID_HANDLE;Scene*s=&g_scenes[sh];
    for(int i=0;i<s->count;i++)if(s->objects[i]==oh)return AM_SUCCESS;
    if(s->count>=AM_MAX_SCENE_OBJECTS)return AM_ERROR_OUT_OF_MEMORY;s->objects[s->count++]=oh;return AM_SUCCESS;
}
AMResult amRemoveSceneObject(AMHandle sh,AMHandle oh){
    if(!valid_scene(sh))return AM_ERROR_INVALID_HANDLE;Scene*s=&g_scenes[sh];
    for(int i=0;i<s->count;i++)if(s->objects[i]==oh){memmove(&s->objects[i],&s->objects[i+1],(size_t)(s->count-i-1)*sizeof(AMHandle));s->count--;return AM_SUCCESS;}
    return AM_ERROR_INVALID_HANDLE;
}
AMResult amUpdateScene(AMHandle h,float dt){
    if(!h)h=g_active_scene;
    if(!valid_scene(h))return AM_ERROR_INVALID_HANDLE;
    if(dt<0.0f)return AM_ERROR_INVALID_ARGUMENT;
    Scene*s=&g_scenes[h];
    for(int i=0;i<s->count;i++){
        AMHandle oh=s->objects[i];if(!valid_object(oh))continue;Object*o=&g_objects[oh];
        if(!o->active)continue;
        o->pos.x+=o->velocity.x*dt;o->pos.y+=o->velocity.y*dt;o->pos.z+=o->velocity.z*dt;
    }
    return AM_SUCCESS;
}
AMResult amRenderScene(AMHandle h){
    if(!h)h=g_active_scene;
    if(!valid_scene(h))return AM_ERROR_INVALID_HANDLE;if(!g_drawing)return AM_ERROR_NOT_INITIALIZED;
    HSlot*camera=slot(g_camera3d,H_CAMERA3D);if(!camera)return AM_ERROR_INVALID_HANDLE;
    BeginMode3D(camera->v.c3);g_mode3d=1;Scene*s=&g_scenes[h];
    for(int i=0;i<s->count;i++){AMHandle oh=s->objects[i];if(!valid_object(oh))continue;Object*o=&g_objects[oh];
        if(!o->active||!o->visible)continue;
        rlPushMatrix();
        rlTranslatef(o->pos.x,o->pos.y,o->pos.z);
        rlRotatef(o->rot.x,1.0f,0.0f,0.0f);
        rlRotatef(o->rot.y,0.0f,1.0f,0.0f);
        rlRotatef(o->rot.z,0.0f,0.0f,1.0f);
        rlScalef(o->scale.x,o->scale.y,o->scale.z);
        DrawCubeV((Vector3){0,0,0},(Vector3){1,1,1},WHITE);
        DrawCubeWiresV((Vector3){0,0,0},(Vector3){1,1,1},(Color){80,190,255,255});
        rlPopMatrix();
    }
    EndMode3D();g_mode3d=0;return AM_SUCCESS;
}
