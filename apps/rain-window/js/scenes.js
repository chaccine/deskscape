// 4 cinematic outdoor rain-window lighting presets
export const SCENES = [
  {
    id: "neon-rain",
    name: "雨夜霓虹",
    subtitle: "冷蓝夜雨与暖琥珀街灯散景",
    poem: "窗外灯火在雨滴里缓缓晕开",
    shaderIndex: 0,
    accent: "#7dd3fc",
    accentWarm: "#fbbf77",
    fogTint: [0.68, 0.78, 0.92],
    lampDefault: 0.85,
    lofiRootMidi: 57, // A minor9 / Fmaj7
    lofiScale: [0, 3, 7, 10, 14]
  },
  {
    id: "sakura-dusk",
    name: "樱海黄昏",
    subtitle: "落日余晖与柔粉海面波光",
    poem: "海风把晚霞吹进起雾的玻璃窗",
    shaderIndex: 1,
    accent: "#fda4af",
    accentWarm: "#fed7aa",
    fogTint: [0.94, 0.78, 0.84],
    lampDefault: 0.65,
    lofiRootMidi: 60, // Cmaj9 / Am9
    lofiScale: [0, 4, 7, 11, 14]
  },
  {
    id: "forest-mist",
    name: "深林青岚",
    subtitle: "晨雾松林与林间柔和日光",
    poem: "松针上的晨露顺着玻璃轻声滑落",
    shaderIndex: 2,
    accent: "#6ee7b7",
    accentWarm: "#fde68a",
    fogTint: [0.74, 0.88, 0.84],
    lampDefault: 0.5,
    lofiRootMidi: 62, // Dmaj9 / Bm9
    lofiScale: [0, 2, 7, 9, 14]
  },
  {
    id: "aurora-snow",
    name: "极光雪夜",
    subtitle: "静谧极光帷幕与远方暖灯木屋",
    poem: "极光在寂静雪夜里轻轻呼吸",
    shaderIndex: 3,
    accent: "#5eead4",
    accentWarm: "#c4b5fd",
    fogTint: [0.70, 0.85, 0.95],
    lampDefault: 0.92,
    lofiRootMidi: 55, // Gmaj9 / Em9
    lofiScale: [0, 4, 7, 11, 14]
  }
];

export function getSceneById(id) {
  return SCENES.find((s) => s.id === id) || SCENES[0];
}

export function getSceneByIndex(index) {
  const safe = ((index % SCENES.length) + SCENES.length) % SCENES.length;
  return SCENES[safe];
}

export function createSceneTransition(initialIndex = 0) {
  return {
    currentIndex: initialIndex,
    targetIndex: initialIndex,
    blend: 1, // 1 means fully arrived at targetIndex
    durationSec: 1.4
  };
}

export function switchScene(state, nextIndex) {
  const clamped = ((nextIndex % SCENES.length) + SCENES.length) % SCENES.length;
  if (clamped === state.targetIndex) return state;
  state.currentIndex = state.targetIndex;
  state.targetIndex = clamped;
  state.blend = 0;
  return state;
}

export function stepSceneTransition(state, dtSec) {
  if (state.blend >= 1) return 1;
  state.blend = Math.min(1, state.blend + Math.max(0, dtSec) / state.durationSec);
  // Smoothstep easing
  const t = state.blend;
  return t * t * (3 - 2 * t);
}
