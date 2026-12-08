import { createAudioPlayer, setAudioModeAsync, setIsAudioActiveAsync } from 'expo-audio';
import type { AudioSource } from 'expo-audio';
import { createSoundService, type SoundCue, type SoundService } from './sound-service';

const SOUND_SOURCES: Readonly<Record<SoundCue, AudioSource>> = {
  select: require('../../assets/audio/select.wav'),
  place: require('../../assets/audio/place.wav'),
  invalid: require('../../assets/audio/invalid.wav'),
  clear: require('../../assets/audio/clear.wav'),
  gameOver: require('../../assets/audio/game-over.wav'),
  button: require('../../assets/audio/button.wav'),
};

export const soundService: SoundService = createSoundService({
  sources: SOUND_SOURCES,
  createPlayer: (source) => createAudioPlayer(source, { updateInterval: 500 }),
  configureAudioMode: () =>
    setAudioModeAsync({
      playsInSilentMode: false,
      shouldPlayInBackground: false,
      interruptionMode: 'mixWithOthers',
    }),
  setAudioActive: (active) => setIsAudioActiveAsync(active),
});
