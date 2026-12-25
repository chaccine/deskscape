// Central Interactive State for DeskScape v3.0 A
import { THEMES, THEME_ORDER } from "./themes.js";
import { createPomodoroState } from "./pomodoro.js";

export const LOFI_TRACKS = [
  { id: 0, name: "京町细雨 · Fmaj7", tempo: 66 },
  { id: 1, name: "琥珀黄昏 · Ebmaj7", tempo: 62 },
  { id: 2, name: "深夜煎茶 · Am9", tempo: 58 }
];

export const AUDIO_PRESETS = {
  gentle: {
    id: "gentle",
    name: "柔和",
    volumes: {
      rain: 0.22,
      fireplace: 0.14,
      vinyl: 0.12,
      thunder: 0.0,
      chime: 0.10,
      lofi: 0.28
    }
  },
  immersion: {
    id: "immersion",
    name: "沉浸",
    volumes: {
      rain: 0.34,
      fireplace: 0.24,
      vinyl: 0.18,
      thunder: 0.16,
      chime: 0.18,
      lofi: 0.36
    }
  },
  sleep: {
    id: "sleep",
    name: "睡眠",
    volumes: {
      rain: 0.18,
      fireplace: 0.22,
      vinyl: 0.06,
      thunder: 0.08,
      chime: 0.04,
      lofi: 0.14
    }
  }
};

export function createInitialState() {
  return {
    themeId: "kyoto-rain",
    prevThemeId: "kyoto-rain",
    themeTransition: 1,

    lampOn: true,
    lampBrightness: 1,

    catPetCount: 0,
    catHappyTimer: 0,
    catTailWag: 0,

    coffeeLevel: 0.88,
    coffeeSteamBoost: 0,
    coffeeRefillCount: 0,

    vinylPlaying: true,
    vinylTrackIndex: 0,
    vinylAngle: 0,
    tonearmProgress: 1,

    keyPresses: 0,
    lastPressedKeyIndex: -1,
    keyRippleTimer: 0,
    keyGlowPulse: 0,

    pomodoro: createPomodoroState(),

    muted: false,
    audioUnlocked: false,
    audioPreset: "gentle",
    volumes: { ...AUDIO_PRESETS.gentle.volumes },

    cinemaMode: false,
    mixerOpen: false,
    hoveredItem: null,
    toastText: "",
    toastTimer: 0,

    pointer: { x: 0, y: 0, targetX: 0, targetY: 0 }
  };
}

export function setThemeState(state, nextThemeId) {
  if (!THEMES[nextThemeId] || nextThemeId === state.themeId) return false;
  state.prevThemeId = state.themeId;
  state.themeId = nextThemeId;
  state.themeTransition = 0;
  return true;
}

export function cycleThemeState(state) {
  const idx = THEME_ORDER.indexOf(state.themeId);
  const nextId = THEME_ORDER[(idx + 1) % THEME_ORDER.length];
  return setThemeState(state, nextId);
}

export function toggleLampState(state) {
  state.lampOn = !state.lampOn;
  return state.lampOn;
}

export function petCatState(state) {
  state.catPetCount += 1;
  state.catHappyTimer = 3.2;
  state.catTailWag = 1.0;
  return state.catPetCount;
}

export function refillCoffeeState(state) {
  state.coffeeLevel = 1.0;
  state.coffeeSteamBoost = 2.6;
  state.coffeeRefillCount += 1;
  return state.coffeeRefillCount;
}

export function cycleVinylState(state) {
  if (!state.vinylPlaying) {
    state.vinylPlaying = true;
  } else {
    state.vinylTrackIndex = (state.vinylTrackIndex + 1) % LOFI_TRACKS.length;
  }
  return LOFI_TRACKS[state.vinylTrackIndex];
}

export function triggerKeyThockState(state, keyIndex = -1) {
  state.keyPresses += 1;
  state.lastPressedKeyIndex = keyIndex >= 0 ? keyIndex : Math.floor(Math.random() * 44);
  state.keyRippleTimer = 0.75;
  state.keyGlowPulse = 1.0;
  return state.keyPresses;
}

export function applyAudioPreset(state, presetId) {
  const preset = AUDIO_PRESETS[presetId];
  if (!preset) return false;
  state.audioPreset = presetId;
  state.volumes = { ...preset.volumes };
  return true;
}

export function setTrackVolume(state, track, value) {
  if (!(track in state.volumes)) return false;
  state.volumes[track] = Math.max(0, Math.min(1, Number(value) || 0));
  state.audioPreset = "custom";
  return true;
}

export function showToast(state, text, duration = 2.2) {
  state.toastText = text;
  state.toastTimer = duration;
}
