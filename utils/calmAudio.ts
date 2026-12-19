import AsyncStorage from '@react-native-async-storage/async-storage';
import { createAudioPlayer, setAudioModeAsync, AudioPlayer } from 'expo-audio';

export type SoundscapeId = 'silent' | 'rain' | 'ocean' | 'focus' | 'forest';

export interface SoundscapeOption {
  id: SoundscapeId;
  label: string;
  icon: 'volume-x' | 'cloud-rain' | 'waves' | 'headphones' | 'wind';
}

export const SOUNDSCAPES: {
  id: SoundscapeId;
  label: string;
  icon: 'volume-x' | 'cloud-rain' | 'droplet' | 'headphones' | 'feather';
}[] = [
  { id: 'silent', label: 'Silent', icon: 'volume-x' },
  { id: 'rain', label: 'Rain', icon: 'cloud-rain' },
  { id: 'ocean', label: 'Ocean', icon: 'droplet' },
  { id: 'focus', label: 'Focus', icon: 'headphones' },
  { id: 'forest', label: 'Forest', icon: 'feather' },
];

const SOUNDSCAPE_PREF_KEY = 'equinox_calm_soundscape_v1';
const CHIME_PREF_KEY = 'equinox_calm_chimes_v1';

const AMBIENT_SOURCES: Record<Exclude<SoundscapeId, 'silent'>, number> = {
  rain: require('../assets/sounds/rain.wav'),
  ocean: require('../assets/sounds/ocean.wav'),
  focus: require('../assets/sounds/focus_pad.wav'),
  forest: require('../assets/sounds/forest.wav'),
};

const CHIME_INHALE_SOURCE = require('../assets/sounds/chime_inhale.wav');
const CHIME_EXHALE_SOURCE = require('../assets/sounds/chime_exhale.wav');

export async function loadCalmAudioPrefs(): Promise<{
  soundscape: SoundscapeId;
  chimesEnabled: boolean;
}> {
  try {
    const [savedSound, savedChimes] = await Promise.all([
      AsyncStorage.getItem(SOUNDSCAPE_PREF_KEY),
      AsyncStorage.getItem(CHIME_PREF_KEY),
    ]);
    const validSound =
      savedSound === 'rain' ||
      savedSound === 'ocean' ||
      savedSound === 'focus' ||
      savedSound === 'forest' ||
      savedSound === 'silent'
        ? savedSound
        : 'rain';
    const chimesEnabled = savedChimes === null ? true : savedChimes === 'true';
    return { soundscape: validSound, chimesEnabled };
  } catch {
    return { soundscape: 'rain', chimesEnabled: true };
  }
}

export async function saveSoundscapePref(soundscape: SoundscapeId): Promise<void> {
  try {
    await AsyncStorage.setItem(SOUNDSCAPE_PREF_KEY, soundscape);
  } catch {
    // Ignore storage error
  }
}

export async function saveChimesPref(enabled: boolean): Promise<void> {
  try {
    await AsyncStorage.setItem(CHIME_PREF_KEY, String(enabled));
  } catch {
    // Ignore storage error
  }
}

export class CalmAudioController {
  private ambientPlayer: AudioPlayer | null = null;
  private activeSoundscape: SoundscapeId = 'silent';
  private inhaleChime: AudioPlayer | null = null;
  private exhaleChime: AudioPlayer | null = null;
  private fadeTimer: ReturnType<typeof setInterval> | null = null;
  private isMuted = false;
  private targetVolume = 0.55;

  private clearFade() {
    if (this.fadeTimer) {
      clearInterval(this.fadeTimer);
      this.fadeTimer = null;
    }
  }

  private async configureMode() {
    try {
      await setAudioModeAsync({
        playsInSilentMode: false,
      });
    } catch {
      // Safe fallback
    }
  }

  private fadeVolume(player: AudioPlayer, from: number, to: number, durationMs = 700, onDone?: () => void) {
    this.clearFade();
    const steps = 14;
    const stepMs = Math.max(25, Math.round(durationMs / steps));
    let step = 0;
    try {
      player.volume = from;
    } catch {
      return;
    }
    this.fadeTimer = setInterval(() => {
      step += 1;
      const ratio = Math.min(1, step / steps);
      try {
        player.volume = from + (to - from) * ratio;
      } catch {
        this.clearFade();
        return;
      }
      if (step >= steps) {
        this.clearFade();
        onDone?.();
      }
    }, stepMs);
  }

  async startAmbient(soundscape: SoundscapeId): Promise<void> {
    if (soundscape === 'silent') {
      await this.stopAmbient();
      return;
    }

    await this.configureMode();

    if (this.ambientPlayer && this.activeSoundscape === soundscape) {
      try {
        this.ambientPlayer.muted = this.isMuted;
        this.ambientPlayer.play();
        if (!this.isMuted) {
          this.fadeVolume(this.ambientPlayer, 0.05, this.targetVolume, 650);
        }
      } catch {
        // Ignore playback errors
      }
      return;
    }

    await this.stopAmbient(true);

    try {
      const player = createAudioPlayer(AMBIENT_SOURCES[soundscape]);
      player.loop = true;
      player.muted = this.isMuted;
      player.volume = 0.02;
      player.play();
      this.ambientPlayer = player;
      this.activeSoundscape = soundscape;
      if (!this.isMuted) {
        this.fadeVolume(player, 0.02, this.targetVolume, 850);
      }
    } catch {
      this.ambientPlayer = null;
      this.activeSoundscape = 'silent';
    }
  }

  pauseAmbient(): void {
    if (!this.ambientPlayer) return;
    const player = this.ambientPlayer;
    this.fadeVolume(player, player.volume ?? this.targetVolume, 0.01, 280, () => {
      try {
        player.pause();
      } catch {
        // Ignore
      }
    });
  }

  async stopAmbient(immediate = false): Promise<void> {
    this.clearFade();
    const player = this.ambientPlayer;
    this.ambientPlayer = null;
    this.activeSoundscape = 'silent';
    if (!player) return;

    if (immediate) {
      try {
        player.pause();
        player.remove();
      } catch {
        // Ignore
      }
      return;
    }

    this.fadeVolume(player, player.volume ?? this.targetVolume, 0, 350, () => {
      try {
        player.pause();
        player.remove();
      } catch {
        // Ignore
      }
    });
  }

  setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.ambientPlayer) {
      try {
        this.ambientPlayer.muted = muted;
      } catch {
        // Ignore
      }
    }
  }

  playPhaseChime(type: 'inhale' | 'exhale'): void {
    if (this.isMuted) return;
    try {
      if (type === 'inhale') {
        if (!this.inhaleChime) {
          this.inhaleChime = createAudioPlayer(CHIME_INHALE_SOURCE);
          this.inhaleChime.volume = 0.42;
        }
        this.inhaleChime.seekTo(0).catch(() => {});
        this.inhaleChime.play();
      } else {
        if (!this.exhaleChime) {
          this.exhaleChime = createAudioPlayer(CHIME_EXHALE_SOURCE);
          this.exhaleChime.volume = 0.42;
        }
        this.exhaleChime.seekTo(0).catch(() => {});
        this.exhaleChime.play();
      }
    } catch {
      // Ignore chime errors
    }
  }

  dispose(): void {
    this.clearFade();
    const players = [this.ambientPlayer, this.inhaleChime, this.exhaleChime];
    this.ambientPlayer = null;
    this.inhaleChime = null;
    this.exhaleChime = null;
    this.activeSoundscape = 'silent';
    players.forEach((p) => {
      if (!p) return;
      try {
        p.pause();
        p.remove();
      } catch {
        // Ignore
      }
    });
  }
}
