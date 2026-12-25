// 4 Cinematic Mood Presets & Smooth Color Interpolation
export const THEME_ORDER = ["kyoto-rain", "golden-sunset", "sakura-dusk", "morning-mist"];

export const THEMES = {
  "kyoto-rain": {
    id: "kyoto-rain",
    name: "京町雨夜",
    shortName: "雨夜",
    subtitle: "细雨打窗 · 暖灯听雨",
    skyTop: [13, 21, 38],
    skyMid: [25, 42, 68],
    skyHorizon: [54, 72, 92],
    cityGlow: [215, 148, 86],
    mountainFar: [22, 34, 54],
    mountainNear: [16, 25, 41],
    eavesColor: [11, 17, 29],
    eavesRim: [95, 132, 168],
    windowLightWarm: [255, 194, 118],
    bokehPalette: [
      [255, 196, 122],
      [255, 148, 102],
      [130, 196, 232],
      [255, 224, 166],
      [182, 162, 228]
    ],
    rainIntensity: 1.0,
    rainColor: [195, 220, 245],
    mistAlpha: 0.24,
    wallTint: [24, 21, 24],
    wallHighlight: [58, 48, 44],
    deskTint: [54, 37, 27],
    lampGlow: [255, 198, 122],
    ambientCool: [72, 112, 156],
    ambientAlpha: 0.34,
    accentHex: "#f0b97a",
    petalMode: false,
    defaultLampOn: true
  },
  "golden-sunset": {
    id: "golden-sunset",
    name: "黄金落日",
    shortName: "落日",
    subtitle: "晚霞漫天 · 琥珀余晖",
    skyTop: [46, 36, 68],
    skyMid: [152, 82, 86],
    skyHorizon: [245, 168, 96],
    cityGlow: [255, 196, 112],
    mountainFar: [94, 56, 74],
    mountainNear: [62, 38, 54],
    eavesColor: [34, 23, 33],
    eavesRim: [255, 186, 122],
    windowLightWarm: [255, 216, 142],
    bokehPalette: [
      [255, 212, 128],
      [255, 156, 108],
      [255, 234, 178],
      [238, 132, 122],
      [255, 184, 96]
    ],
    rainIntensity: 0.28,
    rainColor: [255, 224, 190],
    mistAlpha: 0.14,
    wallTint: [44, 29, 28],
    wallHighlight: [110, 68, 52],
    deskTint: [78, 49, 32],
    lampGlow: [255, 206, 130],
    ambientCool: [232, 148, 98],
    ambientAlpha: 0.26,
    accentHex: "#f5a860",
    petalMode: false,
    defaultLampOn: true
  },
  "sakura-dusk": {
    id: "sakura-dusk",
    name: "樱粉黄昏",
    shortName: "樱昏",
    subtitle: "暮色微醺 · 落樱轻舞",
    skyTop: [44, 42, 82],
    skyMid: [122, 86, 126],
    skyHorizon: [236, 168, 176],
    cityGlow: [255, 196, 188],
    mountainFar: [86, 66, 102],
    mountainNear: [56, 44, 74],
    eavesColor: [32, 26, 46],
    eavesRim: [242, 184, 196],
    windowLightWarm: [255, 210, 168],
    bokehPalette: [
      [255, 196, 208],
      [255, 222, 176],
      [212, 176, 240],
      [255, 172, 192],
      [180, 206, 245]
    ],
    rainIntensity: 0.22,
    rainColor: [246, 214, 226],
    mistAlpha: 0.16,
    wallTint: [38, 30, 42],
    wallHighlight: [92, 68, 84],
    deskTint: [68, 46, 42],
    lampGlow: [255, 204, 152],
    ambientCool: [212, 150, 178],
    ambientAlpha: 0.28,
    accentHex: "#eca8b8",
    petalMode: true,
    defaultLampOn: true
  },
  "morning-mist": {
    id: "morning-mist",
    name: "晨雾微光",
    shortName: "晨雾",
    subtitle: "清岚薄雾 · 静谧清晨",
    skyTop: [108, 136, 156],
    skyMid: [164, 186, 194],
    skyHorizon: [232, 226, 212],
    cityGlow: [246, 236, 214],
    mountainFar: [122, 144, 154],
    mountainNear: [86, 108, 118],
    eavesColor: [44, 58, 66],
    eavesRim: [218, 232, 234],
    windowLightWarm: [255, 236, 196],
    bokehPalette: [
      [255, 246, 220],
      [206, 230, 236],
      [240, 222, 196],
      [194, 218, 214],
      [255, 236, 200]
    ],
    rainIntensity: 0.35,
    rainColor: [226, 240, 244],
    mistAlpha: 0.32,
    wallTint: [54, 58, 56],
    wallHighlight: [116, 122, 114],
    deskTint: [92, 68, 50],
    lampGlow: [255, 218, 156],
    ambientCool: [188, 212, 218],
    ambientAlpha: 0.24,
    accentHex: "#a8c8c6",
    petalMode: false,
    defaultLampOn: false
  }
};

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function lerpRgb(a, b, t) {
  return [
    Math.round(lerp(a[0], b[0], t)),
    Math.round(lerp(a[1], b[1], t)),
    Math.round(lerp(a[2], b[2], t))
  ];
}

export function rgbStr(rgb, alpha = 1) {
  if (alpha >= 0.999) return `rgb(${rgb[0]}, ${rgb[1]}, ${rgb[2]})`;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(3)})`;
}

export function interpolateTheme(fromTheme, toTheme, rawT) {
  const t = Math.max(0, Math.min(1, rawT));
  const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  return {
    id: toTheme.id,
    name: toTheme.name,
    shortName: toTheme.shortName,
    subtitle: toTheme.subtitle,
    skyTop: lerpRgb(fromTheme.skyTop, toTheme.skyTop, ease),
    skyMid: lerpRgb(fromTheme.skyMid, toTheme.skyMid, ease),
    skyHorizon: lerpRgb(fromTheme.skyHorizon, toTheme.skyHorizon, ease),
    cityGlow: lerpRgb(fromTheme.cityGlow, toTheme.cityGlow, ease),
    mountainFar: lerpRgb(fromTheme.mountainFar, toTheme.mountainFar, ease),
    mountainNear: lerpRgb(fromTheme.mountainNear, toTheme.mountainNear, ease),
    eavesColor: lerpRgb(fromTheme.eavesColor, toTheme.eavesColor, ease),
    eavesRim: lerpRgb(fromTheme.eavesRim, toTheme.eavesRim, ease),
    windowLightWarm: lerpRgb(fromTheme.windowLightWarm, toTheme.windowLightWarm, ease),
    bokehPalette: toTheme.bokehPalette.map((col, idx) =>
      lerpRgb(fromTheme.bokehPalette[idx % fromTheme.bokehPalette.length], col, ease)
    ),
    rainIntensity: lerp(fromTheme.rainIntensity, toTheme.rainIntensity, ease),
    rainColor: lerpRgb(fromTheme.rainColor, toTheme.rainColor, ease),
    mistAlpha: lerp(fromTheme.mistAlpha, toTheme.mistAlpha, ease),
    wallTint: lerpRgb(fromTheme.wallTint, toTheme.wallTint, ease),
    wallHighlight: lerpRgb(fromTheme.wallHighlight, toTheme.wallHighlight, ease),
    deskTint: lerpRgb(fromTheme.deskTint, toTheme.deskTint, ease),
    lampGlow: lerpRgb(fromTheme.lampGlow, toTheme.lampGlow, ease),
    ambientCool: lerpRgb(fromTheme.ambientCool, toTheme.ambientCool, ease),
    ambientAlpha: lerp(fromTheme.ambientAlpha, toTheme.ambientAlpha, ease),
    accentHex: toTheme.accentHex,
    petalMode: ease > 0.5 ? toTheme.petalMode : fromTheme.petalMode
  };
}
