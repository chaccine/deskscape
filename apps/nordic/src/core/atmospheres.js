export const ATMOSPHERE_ORDER = ['sunset', 'morning', 'rain', 'night'];

export const ATMOSPHERES = {
  sunset: {
    id: 'sunset',
    name: '黄金落日',
    subtitle: '黄金落日 · 斜阳微尘',
    accentHex: '#f2a65a',
    skyTop: '#2c3d5e',
    skyMid: '#c47b78',
    skyHorizon: '#f8bc74',
    sunColor: '#ffd494',
    sunVisible: 1.0,
    sunPosition: [-1.8, 2.05, -8.4],
    mountainFar: '#6d5e78',
    mountainMid: '#4c4c63',
    mountainNear: '#2f3d47',
    fogColor: '#d9a47e',
    fogDensity: 0.018,
    sunLightColor: '#ffbe78',
    sunLightIntensity: 3.1,
    sunLightPos: [-5.5, 4.2, -5.2],
    hemiSkyColor: '#ffdcc0',
    hemiGroundColor: '#5c4433',
    hemiIntensity: 1.05,
    fillLightColor: '#a8b8d8',
    fillLightIntensity: 0.55,
    lampIntensity: 1.35,
    lampColor: '#ffb96e',
    candleIntensity: 0.45,
    roomExposure: 1.08,
    wallTint: '#f2e7d8',
    dustOpacity: 0.72,
    rainOpacity: 0.0,
    fireflyOpacity: 0.0,
    windowBeamOpacity: 0.24
  },
  morning: {
    id: 'morning',
    name: '晨雾森语',
    subtitle: '晨雾森语 · 清透松林',
    accentHex: '#88c0a8',
    skyTop: '#8db4c9',
    skyMid: '#c8dfe3',
    skyHorizon: '#f2f5ee',
    sunColor: '#fff8e8',
    sunVisible: 0.85,
    sunPosition: [2.6, 3.3, -8.5],
    mountainFar: '#9fb8ba',
    mountainMid: '#739492',
    mountainNear: '#476961',
    fogColor: '#dbe7e3',
    fogDensity: 0.024,
    sunLightColor: '#fff5e6',
    sunLightIntensity: 2.65,
    sunLightPos: [4.8, 5.4, -4.8],
    hemiSkyColor: '#e8f5f2',
    hemiGroundColor: '#7a6e5d',
    hemiIntensity: 1.35,
    fillLightColor: '#d6ebf5',
    fillLightIntensity: 0.72,
    lampIntensity: 0.35,
    lampColor: '#ffd6a3',
    candleIntensity: 0.15,
    roomExposure: 1.06,
    wallTint: '#eef0ea',
    dustOpacity: 0.45,
    rainOpacity: 0.0,
    fireflyOpacity: 0.0,
    windowBeamOpacity: 0.14
  },
  rain: {
    id: 'rain',
    name: '靛蓝暮雨',
    subtitle: '靛蓝暮雨 · 暖灯听雨',
    accentHex: '#7d9ec9',
    skyTop: '#182238',
    skyMid: '#2d3f5e',
    skyHorizon: '#516782',
    sunColor: '#9ab4d4',
    sunVisible: 0.0,
    sunPosition: [-1.5, 3.5, -8.5],
    mountainFar: '#32435e',
    mountainMid: '#243347',
    mountainNear: '#192533',
    fogColor: '#364963',
    fogDensity: 0.028,
    sunLightColor: '#8fb0d9',
    sunLightIntensity: 1.05,
    sunLightPos: [-2.8, 4.8, -5.5],
    hemiSkyColor: '#7e99bd',
    hemiGroundColor: '#3b332d',
    hemiIntensity: 0.72,
    fillLightColor: '#6d8bb5',
    fillLightIntensity: 0.42,
    lampIntensity: 2.85,
    lampColor: '#ffae59',
    candleIntensity: 0.95,
    roomExposure: 1.05,
    wallTint: '#d8dee6',
    dustOpacity: 0.25,
    rainOpacity: 0.88,
    fireflyOpacity: 0.0,
    windowBeamOpacity: 0.07
  },
  night: {
    id: 'night',
    name: '暖夜烛光',
    subtitle: '暖夜烛光 · 静谧萤火',
    accentHex: '#e8a864',
    skyTop: '#080e1c',
    skyMid: '#132038',
    skyHorizon: '#233452',
    sunColor: '#e8eef8',
    sunVisible: 0.95,
    sunPosition: [2.2, 3.1, -8.5],
    mountainFar: '#162238',
    mountainMid: '#101a2b',
    mountainNear: '#0b1320',
    fogColor: '#142033',
    fogDensity: 0.022,
    sunLightColor: '#8aa8d9',
    sunLightIntensity: 0.65,
    sunLightPos: [3.2, 4.8, -5.5],
    hemiSkyColor: '#3e5378',
    hemiGroundColor: '#36271d',
    hemiIntensity: 0.52,
    fillLightColor: '#4e638a',
    fillLightIntensity: 0.28,
    lampIntensity: 3.35,
    lampColor: '#ffa54f',
    candleIntensity: 1.45,
    roomExposure: 1.06,
    wallTint: '#d6ccb8',
    dustOpacity: 0.32,
    rainOpacity: 0.0,
    fireflyOpacity: 0.92,
    windowBeamOpacity: 0.04
  }
};

export function getAtmosphere(id) {
  return ATMOSPHERES[id] || ATMOSPHERES.sunset;
}

export function listAtmospheres() {
  return ATMOSPHERE_ORDER.map((id) => ATMOSPHERES[id]);
}

export function lerpNumber(a, b, t) {
  const clamped = Math.max(0, Math.min(1, t));
  return a + (b - a) * clamped;
}

export function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return {
    r: (n >> 16) & 255,
    g: (n >> 8) & 255,
    b: n & 255
  };
}

export function lerpHexColor(hexA, hexB, t) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const r = Math.round(lerpNumber(a.r, b.r, t));
  const g = Math.round(lerpNumber(a.g, b.g, t));
  const bl = Math.round(lerpNumber(a.b, b.b, t));
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | bl).toString(16).slice(1);
}
