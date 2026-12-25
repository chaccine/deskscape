export const SOUNDSCAPE_TRACKS = [
  {
    id: 'rain',
    label: '窗外柔雨',
    hint: '1000Hz 双层玻璃低通',
    defaultVolume: 0.20,
    maxGain: 0.28,
    filterType: 'lowpass',
    filterFreq: 1000,
    filterQ: 0.6
  },
  {
    id: 'wind',
    label: '森林微风',
    hint: '松林轻拂低频微风',
    defaultVolume: 0.16,
    maxGain: 0.22,
    filterType: 'bandpass',
    filterFreq: 380,
    filterQ: 0.85
  },
  {
    id: 'fireplace',
    label: '篝火木柴',
    hint: '暖融低频与轻柔噼啪',
    defaultVolume: 0.0,
    maxGain: 0.26,
    filterType: 'lowpass',
    filterFreq: 520,
    filterQ: 0.7
  },
  {
    id: 'stream',
    label: '溪流轻响',
    hint: '林间浅溪柔和流水',
    defaultVolume: 0.10,
    maxGain: 0.20,
    filterType: 'lowpass',
    filterFreq: 900,
    filterQ: 0.75
  },
  {
    id: 'singingBowl',
    label: '暖音钵声',
    hint: '432Hz 温润泛音共鸣',
    defaultVolume: 0.0,
    maxGain: 0.18,
    filterType: 'lowpass',
    filterFreq: 1400,
    filterQ: 0.5
  },
  {
    id: 'lofi',
    label: 'Lo-Fi 柔弦',
    hint: '温暖电钢慢板和弦',
    defaultVolume: 0.18,
    maxGain: 0.22,
    filterType: 'lowpass',
    filterFreq: 950,
    filterQ: 0.55
  }
];

export const DEFAULT_MASTER_VOLUME = 0.75;

export const LOFI_CHORDS = [
  // Fmaj9
  [174.61, 220.0, 261.63, 329.63, 392.0],
  // Em7
  [164.81, 196.0, 246.94, 293.66, 392.0],
  // Dm9
  [146.83, 174.61, 220.0, 261.63, 329.63],
  // Cmaj9
  [130.81, 164.81, 196.0, 246.94, 293.66]
];

export function clampVolume(v) {
  if (typeof v !== 'number' || Number.isNaN(v)) return 0;
  return Math.max(0, Math.min(1, v));
}

export function getDefaultVolumes() {
  const out = {};
  for (const track of SOUNDSCAPE_TRACKS) {
    out[track.id] = track.defaultVolume;
  }
  return out;
}

export function computeTrackGain(trackId, sliderVolume, masterVolume = DEFAULT_MASTER_VOLUME) {
  const track = SOUNDSCAPE_TRACKS.find((t) => t.id === trackId);
  if (!track) return 0;
  const v = clampVolume(sliderVolume);
  const m = clampVolume(masterVolume);
  // Perceptual gentle curve (v^1.35) so lower slider values stay extra soft
  return Math.pow(v, 1.35) * track.maxGain * m;
}
