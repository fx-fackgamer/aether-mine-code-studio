#include "aether_mine.h"

int main(void) {
    const AMWindowConfig config = {960, 540, "AETHER MINE C Graphics", 60, 0};
    if (amInitWindow(&config) != AM_SUCCESS) return 1;
    AMCamera2D c2 = {{0,0},{0,0},0.0f,1.0f};
    AMHandle h2 = AM_INVALID_HANDLE;
    if (amCreateCamera2D(&c2,&h2)==AM_SUCCESS) amSetActiveCamera2D(h2);
    AMCamera3D c3 = {{5,5,5},{0,1,0},{0,1,0},45.0f};
    AMHandle h3 = AM_INVALID_HANDLE;
    if (amCreateCamera3D(&c3,&h3)==AM_SUCCESS) amSetActiveCamera3D(h3);
    AMHandle texture=AM_INVALID_HANDLE;
    (void)amLoadAsset("assets/checker.png",AM_ASSET_TEXTURE,&texture);
    AMHandle scene=AM_INVALID_HANDLE, loaded_scene=AM_INVALID_HANDLE, cube=AM_INVALID_HANDLE;
    if(amCreateScene("C Smoke Scene",&scene)==AM_SUCCESS){
        if(amCreateObject("Scene Cube",&cube)==AM_SUCCESS){
            amSetObjectPosition(cube,(AMVector3){0,1,0});
            amSetObjectScale(cube,(AMVector3){1.4f,1.4f,1.4f});
            amSetObjectVelocity(cube,(AMVector3){0.0f,0.0f,0.0f});
            amAddSceneObject(scene,cube);
            if(amSaveScene(scene,"/aether-smoke-scene.txt")==AM_SUCCESS)amLoadScene("/aether-smoke-scene.txt",&loaded_scene);
        }
        amSetActiveScene(scene);
    }
    AMHandle sound=AM_INVALID_HANDLE; int sound_attempted=0; float x=0;
    AMHandle model=AM_INVALID_HANDLE;
    (void)amLoadModel("assets/aether-crystal.obj",&model);
    float model_angle=0.0f;
    while(!amWindowShouldClose()){
        if(amIsKeyDown(AM_KEY_LEFT))x-=2;
        if(amIsKeyDown(AM_KEY_RIGHT))x+=2;
        if(h3!=AM_INVALID_HANDLE){
            if(amIsKeyDown(AM_KEY_A))amOrbitCamera3D(h3,-1.2f,0.0f,0.0f);
            if(amIsKeyDown(AM_KEY_D))amOrbitCamera3D(h3,1.2f,0.0f,0.0f);
            if(amIsKeyDown(AM_KEY_W))amOrbitCamera3D(h3,0.0f,0.8f,0.0f);
            if(amIsKeyDown(AM_KEY_S))amOrbitCamera3D(h3,0.0f,-0.8f,0.0f);
        }
        model_angle+=amGetFrameTime()*35.0f;
        c2.target.x=x*0.25f; if(h2!=AM_INVALID_HANDLE)amUpdateCamera2D(h2,&c2);
        if(amIsKeyPressed(AM_KEY_SPACE)&&!sound_attempted){
            sound_attempted=1;
            if(amLoadSound("assets/short-tone.wav",&sound)==AM_SUCCESS)amPlaySound(sound);
        }
        amBeginDrawing(); amClearBackground((AMColor){7,24,43,255});
        amDrawText("AETHER MINE GRAPHICS ENGINE",250,24,24,(AMColor){245,248,255,255});
        amDrawText("C11 | 2D Camera + Input + Texture + 3D Scene",210,58,17,(AMColor){90,190,255,255});
        if(texture!=AM_INVALID_HANDLE)amDrawTexture(texture,(AMVector2){24,100},(AMColor){255,255,255,255});
        amDrawText("A/D orbit | W/S tilt | Arrow keys move marker | SPACE audio",24,180,16,(AMColor){220,230,245,255});
        amDrawCircle((int)(480+x),230,18,(AMColor){255,190,60,255});
        if(loaded_scene!=AM_INVALID_HANDLE){amUpdateScene(loaded_scene,amGetFrameTime());amRenderScene(loaded_scene);} else if(scene!=AM_INVALID_HANDLE){amUpdateScene(scene,amGetFrameTime());amRenderScene(scene);}
        if(h3!=AM_INVALID_HANDLE){
            amBeginMode3D(h3);
            amDrawGrid3D(16,1.0f);
            if(model!=AM_INVALID_HANDLE)
                amDrawModelEx(model,(AMVector3){0,0.9f,0},(AMVector3){0,1,0},model_angle,
                              (AMVector3){1.4f,1.4f,1.4f},(AMColor){255,255,255,255});
            else
                amDrawCube((AMVector3){0,1,0},2,2,2,(AMColor){255,190,60,255});
            amEndMode3D();
        }
        amEndDrawing();
    }
    if(model!=AM_INVALID_HANDLE)amUnloadModel(model);
    if(sound!=AM_INVALID_HANDLE)amUnloadAudioAsset(sound);
    if(texture!=AM_INVALID_HANDLE)amUnloadAsset(texture);
    if(loaded_scene!=AM_INVALID_HANDLE)amUnloadScene(loaded_scene);
    if(scene!=AM_INVALID_HANDLE)amUnloadScene(scene);
    if(cube!=AM_INVALID_HANDLE)amDestroyObject(cube);
    if(h3!=AM_INVALID_HANDLE)amDestroyCamera3D(h3);
    if(h2!=AM_INVALID_HANDLE)amDestroyCamera2D(h2);
    amCloseWindow(); return 0;
}
