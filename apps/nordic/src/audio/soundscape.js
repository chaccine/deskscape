import {
  SOUNDSCAPE_TRACKS,
  DEFAULT_MASTER_VOLUME,
  LOFI_CHORDS,
  clampVolume,
  getDefaultVolumes,
  computeTrackGain
} from '../core/soundscapeConfig.js';

function createNoiseBuffer(ctx, type = 'pink', seconds = 4) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);

  for (let ch = 0; ch < 2; ch++) {
    const data = buffer.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    let lastBrown = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      if (type === 'brown') {
        lastBrown = (lastBrown + 0.02 * white) / 1.02;
        data[i] = lastBrown * 2.8;
      } else {
        // Paul Kellet pink noise filter
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
        b6 = white * 0.115926;
      }
    }
  }
  return buffer;
}

export class SoundscapeEngine {
  constructor() {
    this.ctx = null;
    this.enabled = false;
    this.masterVolume = DEFAULT_MASTER_VOLUME;
    this.volumes = getDefaultVolumes();
    this.nodes = {};
    this.chordIndex = 0;
    this.timers = [];
  }

  ensureContext() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0;
    // Gentle master lowpass to guarantee zero ear fatigue
    this.masterLpf = this.ctx.createBiquadFilter();
    this.masterLpf.type = 'lowpass';
    this.masterLpf.frequency.value = 4200;
    this.masterLpf.Q.value = 0.5;

    this.masterGain.connect(this.masterLpf);
    this.masterLpf.connect(this.ctx.destination);

    this._buildContinuousTracks();
    this._startPeriodicTracks();
    return this.ctx;
  }

  _buildContinuousTracks() {
    const ctx = this.ctx;
    const pinkBuf = createNoiseBuffer(ctx, 'pink', 5);
    const brownBuf = createNoiseBuffer(ctx, 'brown', 5);

    const continuousSpecs = [
      { id: 'rain', useBrownBlend: true },
      { id: 'wind', lfoRate: 0.11, lfoDepth: 140 },
      { id: 'fireplace', useBrownOnly: true },
      { id: 'stream', lfoRate: 0.28, lfoDepth: 180 }
    ];

    for (const spec of continuousSpecs) {
      const cfg = SOUNDSCAPE_TRACKS.find((t) => t.id === spec.id);
      const gain = ctx.createGain();
      gain.gain.value = 0;

      const filter = ctx.createBiquadFilter();
      filter.type = cfg.filterType;
      filter.frequency.value = cfg.filterFreq;
      filter.Q.value = cfg.filterQ;

      // Primary noise source
      const src = ctx.createBufferSource();
      src.buffer = spec.useBrownOnly ? brownBuf : pinkBuf;
      src.loop = true;
      src.connect(filter);
      src.start();

      // For rain: blend warm brown noise so it sounds cozy behind double-glazed glass
      if (spec.useBrownBlend) {
        const subSrc = ctx.createBufferSource();
        subSrc.buffer = brownBuf;
        subSrc.loop = true;
        const subGain = ctx.createGain();
        subGain.gain.value = 0.55;
        subSrc.connect(subGain);
        subGain.connect(filter);
        subSrc.start();
      }

      // Gentle slow LFO filter sway for wind & stream
      if (spec.lfoRate) {
        const lfo = ctx.createOscillator();
        lfo.frequency.value = spec.lfoRate;
        const lfoGain = ctx.createGain();
        lfoGain.gain.value = spec.lfoDepth;
        lfo.connect(lfoGain);
        lfoGain.connect(filter.frequency);
        lfo.start();
      }

      filter.connect(gain);
      gain.connect(this.masterGain);
      this.nodes[spec.id] = { gain, filter };
    }

    // Buses for periodic harmonic tracks (singingBowl, lofi)
    for (const id of ['singingBowl', 'lofi']) {
      const cfg = SOUNDSCAPE_TRACKS.find((t) => t.id === id);
      const filter = ctx.createBiquadFilter();
      filter.type = cfg.filterType;
      filter.frequency.value = cfg.filterFreq;
      filter.Q.value = cfg.filterQ;

      const gain = ctx.createGain();
      gain.gain.value = 0;
      filter.connect(gain);
      gain.connect(this.masterGain);
      this.nodes[id] = { gain, filter };
    }
  }

  _startPeriodicTracks() {
    // Warm Lo-Fi chord pad every 5.2 seconds
    const lofiTimer = setInterval(() => {
      if (!this.enabled || !this.ctx || this.volumes.lofi <= 0.01) return;
      this._triggerLofiChord();
    }, 5200);

    // Tibetan singing bowl gentle resonance every 9.5 seconds
    const bowlTimer = setInterval(() => {
      if (!this.enabled || !this.ctx || this.volumes.singingBowl <= 0.01) return;
      this._triggerSingingBowl();
    }, 9500);

    // Soft fireplace crackle every 1.2s when fireplace > 0
    const crackleTimer = setInterval(() => {
      if (!this.enabled || !this.ctx || this.volumes.fireplace <= 0.02) return;
      if (Math.random() < 0.55) this._triggerSoftCrackle();
    }, 1100);

    this.timers.push(lofiTimer, bowlTimer, crackleTimer);
  }

  _triggerLofiChord(advance = true) {
    const ctx = this.ctx;
    const bus = this.nodes.lofi;
    if (!ctx || !bus) return;
    const chord = LOFI_CHORDS[this.chordIndex % LOFI_CHORDS.length];
    if (advance) this.chordIndex = (this.chordIndex + 1) % LOFI_CHORDS.length;

    const now = ctx.currentTime;
    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      osc.type = i === 0 ? 'sine' : 'triangle';
      osc.frequency.value = freq;
      osc.detune.value = (i - 2) * 3.2;

      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(0.11 / chord.length, now + 1.1 + i * 0.08);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 5.6);

      osc.connect(env);
      env.connect(bus.filter);
      osc.start(now + i * 0.06);
      osc.stop(now + 5.8);
    });
  }

  _triggerSingingBowl() {
    const ctx = this.ctx;
    const bus = this.nodes.singingBowl;
    if (!ctx || !bus) return;
    const now = ctx.currentTime;
    const partials = [
      { f: 216, g: 0.22 },
      { f: 432, g: 0.14 },
      { f: 648.8, g: 0.06 }
    ];
    for (const p of partials) {
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = p.f;
      const env = ctx.createGain();
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(p.g, now + 0.7);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 8.5);
      osc.connect(env);
      env.connect(bus.filter);
      osc.start(now);
      osc.stop(now + 8.8);
    }
  }

  _triggerSoftCrackle() {
    const ctx = this.ctx;
    const bus = this.nodes.fireplace;
    if (!ctx || !bus) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280 + Math.random() * 420, now);
    osc.frequency.exponentialRampToValueAtTime(75, now + 0.035);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.07, now + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    osc.connect(env);
    env.connect(bus.filter);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  setEnabled(on) {
    this.enabled = Boolean(on);
    if (this.enabled) {
      this.ensureContext();
      this.applyGains();
      if (this.volumes.lofi > 0.01) this._triggerLofiChord();
    } else if (this.ctx && this.masterGain) {
      const now = this.ctx.currentTime;
      this.masterGain.gain.cancelScheduledValues(now);
      this.masterGain.gain.setTargetAtTime(0, now, 0.15);
    }
  }

  setMasterVolume(val) {
    this.masterVolume = clampVolume(val);
    this.applyGains();
  }

  setTrackVolume(trackId, val) {
    this.volumes[trackId] = clampVolume(val);
    this.applyGains();
  }

  applyGains() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    this.masterGain.gain.setTargetAtTime(this.enabled ? 1 : 0, now, 0.18);

    for (const track of SOUNDSCAPE_TRACKS) {
      const node = this.nodes[track.id];
      if (!node) continue;
      const g = computeTrackGain(track.id, this.volumes[track.id], this.masterVolume);
      node.gain.gain.setTargetAtTime(g, now, 0.14);
    }
  }

  // --- Soft Tactile Interactive SFX (all warm & gentle) ---

  _playDirectTone({ freq, endFreq = freq, type = 'sine', peak = 0.08, duration = 0.25, lpf = 1800 }) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lpf;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(peak * this.masterVolume, now + 0.012);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(filter);
    filter.connect(env);
    env.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.03);
  }

  playCeramicTap() {
    this._playDirectTone({ freq: 740, endFreq: 715, type: 'sine', peak: 0.065, duration: 0.32, lpf: 1600 });
    this._playDirectTone({ freq: 1480, endFreq: 1440, type: 'sine', peak: 0.024, duration: 0.20, lpf: 1800 });
  }

  playWoodClack(intensity = 0.7) {
    const p = 0.065 * Math.max(0.15, Math.min(1, intensity));
    this._playDirectTone({ freq: 390 + Math.random() * 45, endFreq: 180, type: 'triangle', peak: p, duration: 0.085, lpf: 950 });
  }

  playTopWhirr() {
    this._playDirectTone({ freq: 240, endFreq: 310, type: 'triangle', peak: 0.045, duration: 0.42, lpf: 780 });
  }

  playMistWhoosh() {
    this._playDirectTone({ freq: 520, endFreq: 660, type: 'sine', peak: 0.045, duration: 0.35, lpf: 1200 });
  }

  playLampClick() {
    this._playDirectTone({ freq: 320, endFreq: 140, type: 'triangle', peak: 0.055, duration: 0.06, lpf: 900 });
  }

  playRadioTune() {
    this._playDirectTone({ freq: 440, endFreq: 523.25, type: 'sine', peak: 0.05, duration: 0.38, lpf: 1200 });
    if (this.enabled) {
      this._triggerLofiChord(true);
    }
  }

  playBellChime() {
    this._playDirectTone({ freq: 528, endFreq: 528, type: 'sine', peak: 0.07, duration: 1.4, lpf: 1600 });
    this._playDirectTone({ freq: 792, endFreq: 792, type: 'sine', peak: 0.03, duration: 1.1, lpf: 1600 });
  }

  dispose() {
    for (const id of this.timers) clearInterval(id);
    this.timers = [];
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
