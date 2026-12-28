#include "aether_mine.h"

int main() {
    const AMWindowConfig config{960,540,"AETHER MINE C++ Graphics",60,0};
    if(amInitWindow(&config)!=AM_SUCCESS)return 1;
    AMCamera2D c2{{0,0},{0,0},0.0f,1.0f}; AMHandle h2=AM_INVALID_HANDLE;
    if(amCreateCamera2D(&c2,&h2)==AM_SUCCESS)amSetActiveCamera2D(h2);
    const AMCamera3D c3{{5,5,5},{0,1,0},{0,1,0},45.0f}; AMHandle h3=AM_INVALID_HANDLE;
    if(amCreateCamera3D(&c3,&h3)==AM_SUCCESS)amSetActiveCamera3D(h3);
    AMHandle texture=AM_INVALID_HANDLE; (void)amLoadAsset("assets/checker.png",AM_ASSET_TEXTURE,&texture);
    AMHandle scene=AM_INVALID_HANDLE,loadedScene=AM_INVALID_HANDLE,cube=AM_INVALID_HANDLE;
    if(amCreateScene("C++ Smoke Scene",&scene)==AM_SUCCESS){
        if(amCreateObject("Scene Cube",&cube)==AM_SUCCESS){
            amSetObjectPosition(cube,{0,1,0}); amSetObjectScale(cube,{1.4f,1.4f,1.4f}); amSetObjectVelocity(cube,{0.0f,0.0f,0.0f});
            amAddSceneObject(scene,cube); if(amSaveScene(scene,"/aether-cpp-smoke-scene.txt")==AM_SUCCESS)amLoadScene("/aether-cpp-smoke-scene.txt",&loadedScene);
        } amSetActiveScene(scene);
    }
    AMHandle sound=AM_INVALID_HANDLE; bool soundAttempted=false; float x=0;
    AMHandle model=AM_INVALID_HANDLE;
    (void)amLoadModel("assets/aether-crystal.obj",&model);
    AMMaterial3D crystalMaterial{{110,205,255,255},{8,16,28,255},0.72f,0.28f};
    AMDirectionalLight3D sun{{-0.5f,-1.0f,-0.35f},{255,245,225,255},0.75f};
    AMPointLight3D accent{{2.5f,3.0f,1.5f},{90,170,255,255},0.45f,10.0f};
    (void)amSetAmbientLight3D({150,175,210,255},0.32f);
    (void)amSetDirectionalLight3D(&sun);
    (void)amSetPointLight3D(&accent);
    AMTransform3D crystal{{0,0.9f,0},{0,0,0},{1.35f,1.35f,1.35f}};
    AMAnimation3D crystalAnimation{{8.0f,32.0f,5.0f},{0,0,0},0.0f};
    while(!amWindowShouldClose()){
        if(amIsKeyDown(AM_KEY_LEFT))x-=2;
        if(amIsKeyDown(AM_KEY_RIGHT))x+=2;
        if(h3!=AM_INVALID_HANDLE)
            amUpdateCamera3DControls(h3,amGetFrameTime());
        amUpdateAnimation3D(&crystalAnimation,amGetFrameTime(),&crystal);
        c2.target.x=x*0.25f; if(h2!=AM_INVALID_HANDLE)amUpdateCamera2D(h2,&c2);
        if(amIsKeyPressed(AM_KEY_SPACE)&&!soundAttempted){
            soundAttempted=true;
            if(amLoadSound("assets/short-tone.wav",&sound)==AM_SUCCESS)amPlaySound(sound);
        }
        amBeginDrawing(); amClearBackground({7,24,43,255});
        amDrawText("AETHER MINE GRAPHICS ENGINE",250,24,24,{245,248,255,255});
        amDrawText("C++17 | Lighting + Materials + Transform + Animation + Multi-Object",195,58,17,{90,190,255,255});
        if(texture!=AM_INVALID_HANDLE)amDrawTexture(texture,{24,100},{255,255,255,255});
        amDrawText("Touch drag / Right mouse: look | Pinch / Wheel: zoom | WASD: look | Arrows: move | Q/E: up/down",24,180,16,{220,230,245,255});
        amDrawCircle(static_cast<int>(480+x),230,18,{255,190,60,255});
        if(loadedScene!=AM_INVALID_HANDLE){amUpdateScene(loadedScene,amGetFrameTime());amRenderScene(loadedScene);} else if(scene!=AM_INVALID_HANDLE){amUpdateScene(scene,amGetFrameTime());amRenderScene(scene);}
        if(h3!=AM_INVALID_HANDLE){
            amBeginMode3D(h3);
            amDrawGrid3D(16,1.0f);
            if(model!=AM_INVALID_HANDLE) {
                amDrawModelMaterialEx(model,crystal,&crystalMaterial);
                AMTransform3D left{{-3.0f,0.8f,0.0f},{0,crystal.rotation_degrees.y*0.7f,0},{0.75f,0.75f,0.75f}};
                AMTransform3D right{{3.0f,0.8f,0.0f},{0,-crystal.rotation_degrees.y*0.8f,0},{0.95f,0.95f,0.95f}};
                amDrawModelTransformed(model,left,{255,155,100,255});
                amDrawModelTransformed(model,right,{150,255,185,255});
            } else {
                amDrawCube({0,1,0},2,2,2,{255,190,60,255});
            }
            amEndMode3D();
        }
        amEndDrawing();
    }
    if(model!=AM_INVALID_HANDLE)amUnloadModel(model);
    if(sound!=AM_INVALID_HANDLE)amUnloadAudioAsset(sound);
    if(texture!=AM_INVALID_HANDLE)amUnloadAsset(texture);
    if(loadedScene!=AM_INVALID_HANDLE)amUnloadScene(loadedScene);
    if(scene!=AM_INVALID_HANDLE)amUnloadScene(scene);
    if(cube!=AM_INVALID_HANDLE)amDestroyObject(cube);
    if(h3!=AM_INVALID_HANDLE)amDestroyCamera3D(h3);
    if(h2!=AM_INVALID_HANDLE)amDestroyCamera2D(h2);
    amCloseWindow(); return 0;
}
