export const TIME_PRESETS = {
  morning: {
    id: 'morning',
    label: '晨光',
    en: 'Morning',
    icon: '🌅',
    skyTop: '#5b8fd9',
    skyMid: '#9dc4eb',
    skyBottom: '#ffd6a5',
    fogColor: '#1f2633',
    ambientColor: '#dbe9ff',
    ambientIntensity: 0.78,
    sunColor: '#ffe0b3',
    sunIntensity: 1.65,
    sunPos: [7, 8, -9],
    fillColor: '#98c1f0',
    fillIntensity: 0.48,
    roomTint: '#2e2d35',
    cityLights: 0.14,
    starsOpacity: 0,
    celestial: 'sun',
    celestialColor: '#fff1cc',
    celestialPos: [-2.4, 2.4, -5.8],
    defaultLampOn: false,
    accent: '#f5b067'
  },
  noon: {
    id: 'noon',
    label: '午后',
    en: 'Noon',
    icon: '☀️',
    skyTop: '#2e78cf',
    skyMid: '#7cb8ef',
    skyBottom: '#d8eeff',
    fogColor: '#1d2635',
    ambientColor: '#eef5ff',
    ambientIntensity: 0.98,
    sunColor: '#fff8ea',
    sunIntensity: 1.95,
    sunPos: [5, 11, -6],
    fillColor: '#a6d2ff',
    fillIntensity: 0.58,
    roomTint: '#353844',
    cityLights: 0.0,
    starsOpacity: 0,
    celestial: 'sun',
    celestialColor: '#fffdf2',
    celestialPos: [1.6, 3.1, -5.8],
    defaultLampOn: false,
    accent: '#63b3ed'
  },
  dusk: {
    id: 'dusk',
    label: '黄昏',
    en: 'Dusk',
    icon: '🌇',
    skyTop: '#231f47',
    skyMid: '#8a3e5e',
    skyBottom: '#f29559',
    fogColor: '#1d1726',
    ambientColor: '#e4a68e',
    ambientIntensity: 0.6,
    sunColor: '#ff8a4c',
    sunIntensity: 1.35,
    sunPos: [-6, 4.5, -8],
    fillColor: '#7d68b8',
    fillIntensity: 0.48,
    roomTint: '#282233',
    cityLights: 0.7,
    starsOpacity: 0.4,
    celestial: 'sun',
    celestialColor: '#ff9659',
    celestialPos: [-1.4, 1.35, -5.8],
    defaultLampOn: true,
    accent: '#f08a5d'
  },
  midnight: {
    id: 'midnight',
    label: '深夜',
    en: 'Midnight',
    icon: '🌙',
    skyTop: '#060a18',
    skyMid: '#0f1b36',
    skyBottom: '#1c2b4a',
    fogColor: '#0c101b',
    ambientColor: '#6684ba',
    ambientIntensity: 0.62,
    sunColor: '#8eb5f0',
    sunIntensity: 0.82,
    sunPos: [-5, 9, -8],
    fillColor: '#3f5687',
    fillIntensity: 0.36,
    roomTint: '#1b1f2e',
    cityLights: 1.0,
    starsOpacity: 0.95,
    celestial: 'moon',
    celestialColor: '#eef4ff',
    celestialPos: [2.1, 2.75, -5.8],
    defaultLampOn: true,
    accent: '#f6ad55'
  }
};

export const TIME_ORDER = ['morning', 'noon', 'dusk', 'midnight'];

export const WEATHER_PRESETS = {
  clear: {
    id: 'clear',
    label: '晴空',
    en: 'Clear',
    icon: '✨',
    particleCount: 0,
    fallSpeed: 0,
    windX: 0,
    glassOpacity: 0.14
  },
  rain: {
    id: 'rain',
    label: '细雨',
    en: 'Rain',
    icon: '🌧️',
    particleCount: 380,
    fallSpeed: 9.5,
    windX: -1.4,
    glassOpacity: 0.28
  },
  snow: {
    id: 'snow',
    label: '飘雪',
    en: 'Snow',
    icon: '❄️',
    particleCount: 280,
    fallSpeed: 1.45,
    windX: 0.45,
    glassOpacity: 0.22
  }
};

export const WEATHER_ORDER = ['clear', 'rain', 'snow'];

export const CAMERA_PRESETS = {
  overview: {
    id: 'overview',
    label: '全景工位',
    en: 'Overview',
    position: [4.25, 3.05, 5.25],
    target: [-0.32, 0.92, -0.35]
  },
  keyboard: {
    id: 'keyboard',
    label: '键盘特写',
    en: 'Keyboard',
    position: [0.55, 2.02, 2.48],
    target: [-0.08, 0.18, 0.52]
  },
  scope: {
    id: 'scope',
    label: '示波器与窗',
    en: 'Scope & Window',
    position: [1.58, 1.72, 2.38],
    target: [1.18, 0.72, -0.78]
  }
};

export const CAMERA_ORDER = ['overview', 'keyboard', 'scope'];

export const LAMP_TEMPS = [
  { id: 'warm', label: '2700K 暖琥珀', kelvin: 2700, color: '#ffb56b', emissive: '#ff9d42' },
  { id: 'neutral', label: '4000K 柔暖白', kelvin: 4000, color: '#ffe3be', emissive: '#ffd299' },
  { id: 'cool', label: '5600K 护眼白', kelvin: 5600, color: '#e8f3ff', emissive: '#d6e9ff' }
];

export const LED_STRIP_PRESETS = {
  amber: {
    id: 'amber',
    label: '暖琥珀',
    color: '#ff9a42',
    emissive: '#ff7b24',
    wallIntensity: 2.2,
    swatch: '#ff9a42'
  },
  cyber: {
    id: 'cyber',
    label: '赛博青',
    color: '#34e8d8',
    emissive: '#1cc8ff',
    wallIntensity: 2.1,
    swatch: '#34e8d8'
  },
  lavender: {
    id: 'lavender',
    label: '紫罗兰',
    color: '#b57cff',
    emissive: '#8f4dff',
    wallIntensity: 2.15,
    swatch: '#b57cff'
  },
  rose: {
    id: 'rose',
    label: '落日粉',
    color: '#ff6b96',
    emissive: '#ff4778',
    wallIntensity: 2.1,
    swatch: '#ff6b96'
  },
  off: {
    id: 'off',
    label: '关闭',
    color: '#1b1f2a',
    emissive: '#000000',
    wallIntensity: 0,
    swatch: '#333a4a'
  }
};

export const LED_STRIP_ORDER = ['amber', 'cyber', 'lavender', 'rose', 'off'];

export const CLOCK_MODES = ['clock', 'pomodoro'];

export const SCOPE_WAVEFORMS = [
  { id: 'sine', label: '正弦波 Sine' },
  { id: 'square', label: '方波 Square' },
  { id: 'lissajous', label: '李萨如 X-Y' },
  { id: 'pulse', label: '调幅脉冲 AM' }
];

export const MIXER_TRACKS = [
  { id: 'rain', label: '雨打窗棂', icon: '🌧️', defaultVolume: 0.45 },
  { id: 'lofi', label: '黑胶 Lo-Fi', icon: '💿', defaultVolume: 0.55 },
  { id: 'typing', label: '机械轴轻敲', icon: '⌨️', defaultVolume: 0.18 },
  { id: 'hearth', label: '壁炉暖风', icon: '🔥', defaultVolume: 0.35 }
];

export const AUDIO_PRESETS = {
  'midnight-code': {
    id: 'midnight-code',
    label: '深夜写代码',
    desc: '深夜 · 细雨 · 暖灯 · Lo-Fi + 雨声',
    time: 'midnight',
    weather: 'rain',
    lampOn: true,
    lampTemp: 'warm',
    ledStrip: 'amber',
    tracks: { rain: 0.52, lofi: 0.58, typing: 0.24, hearth: 0.3 }
  },
  'rainy-read': {
    id: 'rainy-read',
    label: '雨天看书',
    desc: '黄昏 · 细雨 · 柔暖灯 · 雨声 + 壁炉',
    time: 'dusk',
    weather: 'rain',
    lampOn: true,
    lampTemp: 'neutral',
    ledStrip: 'rose',
    tracks: { rain: 0.68, lofi: 0.32, typing: 0.0, hearth: 0.56 }
  },
  'focus-sprint': {
    id: 'focus-sprint',
    label: '专注冲刺',
    desc: '晨光 · 飘雪 · 护眼灯 · 清爽白噪',
    time: 'morning',
    weather: 'snow',
    lampOn: true,
    lampTemp: 'cool',
    ledStrip: 'cyber',
    tracks: { rain: 0.0, lofi: 0.4, typing: 0.15, hearth: 0.45 }
  }
};

export const AUDIO_PRESET_ORDER = ['midnight-code', 'rainy-read', 'focus-sprint'];

// Physical keyboard layout mapping to our 4-row 3D mechanical keyboard
const KEYBOARD_ROW_CODES = [
  ['Escape', 'Backquote', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal', 'Backspace'],
  ['Tab', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight', 'Backslash'],
  ['CapsLock', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote', 'Enter'],
  ['ShiftLeft', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash', 'ShiftRight', 'Space', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'ArrowRight']
];

export function mapKeyCodeToGrid(code) {
  if (code === 'Space') return { row: 3, colRatio: 0.46 };
  for (let r = 0; r < KEYBOARD_ROW_CODES.length; r++) {
    const idx = KEYBOARD_ROW_CODES[r].indexOf(code);
    if (idx !== -1) {
      const len = KEYBOARD_ROW_CODES[r].length;
      return { row: r, colRatio: len > 1 ? idx / (len - 1) : 0.5 };
    }
  }
  const str = String(code || 'KeyA');
  const hash = str.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  return { row: hash % 4, colRatio: ((hash * 17) % 100) / 100 };
}

export function formatWallClock(date = new Date()) {
  const d = date instanceof Date ? date : new Date(date);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

export function clampVolume(value) {
  const num = Number(value);
  if (!Number.isFinite(num)) return 0;
  return Math.min(1, Math.max(0, Math.round(num * 100) / 100));
}

export function createDefaultMixerState() {
  const tracks = {};
  for (const t of MIXER_TRACKS) {
    tracks[t.id] = clampVolume(t.defaultVolume);
  }
  return {
    master: 0.78,
    muted: false,
    activePreset: 'midnight-code',
    tracks
  };
}

export function normalizeMixerState(input) {
  const base = createDefaultMixerState();
  if (!input || typeof input !== 'object') return base;
  const tracks = { ...base.tracks };
  if (input.tracks && typeof input.tracks === 'object') {
    for (const t of MIXER_TRACKS) {
      if (t.id in input.tracks) {
        tracks[t.id] = clampVolume(input.tracks[t.id]);
      }
    }
  }
  return {
    master: 'master' in input ? clampVolume(input.master) : base.master,
    muted: Boolean(input.muted),
    activePreset: typeof input.activePreset === 'string' && input.activePreset in AUDIO_PRESETS
      ? input.activePreset
      : null,
    tracks
  };
}

export function getTimePreset(id) {
  return TIME_PRESETS[id] || TIME_PRESETS.midnight;
}

export function getWeatherPreset(id) {
  return WEATHER_PRESETS[id] || WEATHER_PRESETS.rain;
}

export function getCameraPreset(id) {
  return CAMERA_PRESETS[id] || CAMERA_PRESETS.overview;
}

export function getAudioPreset(id) {
  return AUDIO_PRESETS[id] || AUDIO_PRESETS['midnight-code'];
}

export function getLampTemp(id) {
  return LAMP_TEMPS.find((t) => t.id === id) || LAMP_TEMPS[0];
}

export function getLedStripPreset(id) {
  return LED_STRIP_PRESETS[id] || LED_STRIP_PRESETS.amber;
}
