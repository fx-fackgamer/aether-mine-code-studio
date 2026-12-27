#ifndef AETHER_MINE_AM_AUDIO_H
#define AETHER_MINE_AM_AUDIO_H

#include "am_types.h"

#ifdef __cplusplus
extern "C" {
#endif

AMResult amInitAudio(void);
AMResult amLoadSound(const char *relative_path, AMHandle *out_sound);
AMResult amPlaySound(AMHandle sound);
AMResult amStopSound(AMHandle sound);
AMResult amLoadMusic(const char *relative_path, AMHandle *out_music);
AMResult amPlayMusic(AMHandle music);
AMResult amPauseMusic(AMHandle music);
AMResult amResumeMusic(AMHandle music);
AMResult amStopMusic(AMHandle music);
AMResult amUpdateMusic(AMHandle music);
AMResult amStopMusic(AMHandle music);
AMResult amUpdateMusic(AMHandle music);
AMResult amSetMasterVolume(float volume);
AMResult amUnloadAudioAsset(AMHandle audio_asset);
void amCloseAudio(void);

#ifdef __cplusplus
}
#endif

#endif
