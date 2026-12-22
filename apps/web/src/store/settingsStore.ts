import { create } from 'zustand';

export interface GamePreferences {
  weatherParticlesEnabled: boolean;
  muteOpponentStickers: boolean;
}

const PREFS_STORAGE_KEY = 'manhwa_arena_game_prefs_v1';

const DEFAULT_PREFS: GamePreferences = {
  weatherParticlesEnabled: true,
  muteOpponentStickers: false,
};

function loadPrefs(): GamePreferences {
  if (typeof window === 'undefined') return { ...DEFAULT_PREFS };
  try {
    const raw = window.localStorage.getItem(PREFS_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_PREFS };
    const parsed = JSON.parse(raw) as Partial<GamePreferences>;
    return {
      weatherParticlesEnabled:
        typeof parsed.weatherParticlesEnabled === 'boolean'
          ? parsed.weatherParticlesEnabled
          : DEFAULT_PREFS.weatherParticlesEnabled,
      muteOpponentStickers:
        typeof parsed.muteOpponentStickers === 'boolean'
          ? parsed.muteOpponentStickers
          : DEFAULT_PREFS.muteOpponentStickers,
    };
  } catch {
    return { ...DEFAULT_PREFS };
  }
}

function savePrefs(prefs: GamePreferences): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PREFS_STORAGE_KEY, JSON.stringify(prefs));
  } catch {
    // ignore storage errors
  }
}

interface SettingsStore extends GamePreferences {
  setWeatherParticlesEnabled: (enabled: boolean) => void;
  setMuteOpponentStickers: (muted: boolean) => void;
}

const initial = loadPrefs();

export const useSettingsStore = create<SettingsStore>((set, get) => ({
  weatherParticlesEnabled: initial.weatherParticlesEnabled,
  muteOpponentStickers: initial.muteOpponentStickers,

  setWeatherParticlesEnabled: (enabled) => {
    const next: GamePreferences = {
      weatherParticlesEnabled: enabled,
      muteOpponentStickers: get().muteOpponentStickers,
    };
    savePrefs(next);
    set({ weatherParticlesEnabled: enabled });
  },

  setMuteOpponentStickers: (muted) => {
    const next: GamePreferences = {
      weatherParticlesEnabled: get().weatherParticlesEnabled,
      muteOpponentStickers: muted,
    };
    savePrefs(next);
    set({ muteOpponentStickers: muted });
  },
}));
