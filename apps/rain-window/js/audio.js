// Anti-harsh WebAudio soundscape engine for DeskScape C
export const AUDIO_TRACKS = [
  { id: "rain", label: "玻璃柔雨", defaultVolume: 0.20, icon: "rain" },
  { id: "thunder", label: "远雷低鸣", defaultVolume: 0.00, icon: "thunder" },
  { id: "chime", label: "玻璃风铃", defaultVolume: 0.35, icon: "chime" },
  { id: "fire", label: "壁炉暖火", defaultVolume: 0.00, icon: "fire" },
  { id: "crickets", label: "夜间虫鸣", defaultVolume: 0.00, icon: "crickets" },
  { id: "lofi", label: "Lo-Fi 和弦", defaultVolume: 0.24, icon: "lofi" }
];

// Dual-stage low-pass filter guarantees warm, non-fatiguing rain on glass (900-1300Hz)
export const RAIN_FILTER_CONFIG = {
  stage1CutoffHz: 1180,
  stage1Q: 0.55,
  stage2CutoffHz: 960,
  stage2Q: 0.50,
  highpassCutoffHz: 115,
  maxRainGain: 0.42
};

export function createDefaultVolumes() {
  const vols = {};
  for (const t of AUDIO_TRACKS) {
    vols[t.id] = t.defaultVolume;
  }
  return vols;
}

export function clampVolume(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

function midiToFreq(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Create warm pink-brown noise buffer (much softer than raw white noise)
function createWarmNoiseBuffer(ctx, durationSec = 4.0) {
  const sampleRate = ctx.sampleRate;
  const length = Math.floor(sampleRate * durationSec);
  const buffer = ctx.createBuffer(2, length, sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.045;
      b6 = white * 0.115926;
      out[i] = Math.max(-1, Math.min(1, pink));
    }
    // Crossfade tail to head for seamless loop
    const fadeSamples = Math.min(4096, Math.floor(length * 0.08));
    for (let i = 0; i < fadeSamples; i++) {
      const t = i / fadeSamples;
      out[i] = out[i] * t + out[length - fadeSamples + i] * (1 - t);
    }
  }
  return buffer;
}

export class SoundscapeEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.running = false;
    this.muted = false;
    this.volumes = createDefaultVolumes();
    this.trackGains = {};
    this.sceneRootMidi = 57;
    this.sceneScale = [0, 3, 7, 10, 14];
    this._timers = [];
    this._chordStep = 0;
  }

  ensureContext() {
    if (this.ctx) return this.ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    this.ctx = new AudioCtx();
    this.masterGain = this.ctx.createGain();
    this.masterGain.gain.value = 0.0001;
    this.masterGain.connect(this.ctx.destination);

    this._buildContinuousTracks();
    this._startSchedulers();
    return this.ctx;
  }

  _buildContinuousTracks() {
    const ctx = this.ctx;
    const warmNoise = createWarmNoiseBuffer(ctx, 5.0);

    // 1. Glass Soft Rain (Dual-stage lowpass 1180Hz -> 960Hz, zero harsh hiss)
    const rainGain = ctx.createGain();
    rainGain.gain.value = this.volumes.rain * RAIN_FILTER_CONFIG.maxRainGain;

    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = warmNoise;
    rainSrc.loop = true;

    const rainHp = ctx.createBiquadFilter();
    rainHp.type = "highpass";
    rainHp.frequency.value = RAIN_FILTER_CONFIG.highpassCutoffHz;

    const rainLp1 = ctx.createBiquadFilter();
    rainLp1.type = "lowpass";
    rainLp1.frequency.value = RAIN_FILTER_CONFIG.stage1CutoffHz;
    rainLp1.Q.value = RAIN_FILTER_CONFIG.stage1Q;

    const rainLp2 = ctx.createBiquadFilter();
    rainLp2.type = "lowpass";
    rainLp2.frequency.value = RAIN_FILTER_CONFIG.stage2CutoffHz;
    rainLp2.Q.value = RAIN_FILTER_CONFIG.stage2Q;

    rainSrc.connect(rainHp);
    rainHp.connect(rainLp1);
    rainLp1.connect(rainLp2);
    rainLp2.connect(rainGain);
    rainGain.connect(this.masterGain);
    rainSrc.start();
    this.trackGains.rain = rainGain;

    // 2. Distant Thunder bus (low rumble triggered periodically)
    const thunderGain = ctx.createGain();
    thunderGain.gain.value = this.volumes.thunder * 0.65;
    thunderGain.connect(this.masterGain);
    this.trackGains.thunder = thunderGain;

    // 3. Glass Wind Chime bus
    const chimeGain = ctx.createGain();
    chimeGain.gain.value = this.volumes.chime * 0.55;
    chimeGain.connect(this.masterGain);
    this.trackGains.chime = chimeGain;

    // 4. Fireplace Warmth (deep muffled rumble + periodic soft crackles)
    const fireGain = ctx.createGain();
    fireGain.gain.value = this.volumes.fire * 0.45;
    const fireSrc = ctx.createBufferSource();
    fireSrc.buffer = warmNoise;
    fireSrc.loop = true;
    const fireLp = ctx.createBiquadFilter();
    fireLp.type = "lowpass";
    fireLp.frequency.value = 260;
    fireSrc.connect(fireLp);
    fireLp.connect(fireGain);
    fireGain.connect(this.masterGain);
    fireSrc.start();
    this.trackGains.fire = fireGain;

    // 5. Night Crickets bus
    const cricketsGain = ctx.createGain();
    cricketsGain.gain.value = this.volumes.crickets * 0.25;
    cricketsGain.connect(this.masterGain);
    this.trackGains.crickets = cricketsGain;

    // 6. Gentle Lo-Fi Rhodes Chords bus (warm lowpass + soft echo)
    const lofiGain = ctx.createGain();
    lofiGain.gain.value = this.volumes.lofi * 0.42;
    const lofiLp = ctx.createBiquadFilter();
    lofiLp.type = "lowpass";
    lofiLp.frequency.value = 1150;
    lofiLp.Q.value = 0.6;

    const delay = ctx.createDelay(1.2);
    delay.delayTime.value = 0.36;
    const delayFeedback = ctx.createGain();
    delayFeedback.gain.value = 0.26;
    const delayWet = ctx.createGain();
    delayWet.gain.value = 0.28;

    lofiLp.connect(lofiGain);
    lofiLp.connect(delay);
    delay.connect(delayFeedback);
    delayFeedback.connect(delay);
    delay.connect(delayWet);
    delayWet.connect(lofiGain);
    lofiGain.connect(this.masterGain);

    this.lofiInput = lofiLp;
    this.trackGains.lofi = lofiGain;
  }

  _startSchedulers() {
    // Soft window raindrop plips
    const rainPlipId = setInterval(() => {
      if (!this.running || this.muted || this.volumes.rain <= 0.01) return;
      if (Math.random() > 0.55) return;
      this._triggerSoftRaindrop();
    }, 340);

    // Distant thunder roll
    const thunderId = setInterval(() => {
      if (!this.running || this.muted || this.volumes.thunder <= 0.01) return;
      if (Math.random() > 0.32) return;
      this._triggerThunder();
    }, 6500);

    // Fireplace soft crackles
    const fireId = setInterval(() => {
      if (!this.running || this.muted || this.volumes.fire <= 0.01) return;
      if (Math.random() > 0.6) return;
      this._triggerFireCrackle();
    }, 280);

    // Night crickets soft pulse
    const cricketId = setInterval(() => {
      if (!this.running || this.muted || this.volumes.crickets <= 0.01) return;
      if (Math.random() > 0.45) return;
      this._triggerCricket();
    }, 1800);

    // Gentle Lo-Fi chord progression every 4.2s
    const lofiId = setInterval(() => {
      if (!this.running || this.muted || this.volumes.lofi <= 0.01) return;
      this._triggerLofiChord();
    }, 4200);

    // Occasional gentle breeze chime
    const chimeId = setInterval(() => {
      if (!this.running || this.muted || this.volumes.chime <= 0.01) return;
      if (Math.random() > 0.25) return;
      this.playGlassChime(0.35);
    }, 5200);

    this._timers.push(rainPlipId, thunderId, fireId, cricketId, lofiId, chimeId);
  }

  async start() {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    if (ctx.state === "suspended") {
      await ctx.resume();
    }
    this.running = true;
    this.muted = false;
    const now = ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(0.95, now, 0.25);
    // Play a soft welcoming Lo-Fi chord if lofi is audible
    if (this.volumes.lofi > 0.02) {
      setTimeout(() => this._triggerLofiChord(), 250);
    }
    return true;
  }

  toggleMute() {
    if (!this.running) {
      return this.start();
    }
    this.muted = !this.muted;
    const now = this.ctx.currentTime;
    this.masterGain.gain.cancelScheduledValues(now);
    this.masterGain.gain.setTargetAtTime(this.muted ? 0.0001 : 0.95, now, 0.18);
    return !this.muted;
  }

  setTrackVolume(id, value) {
    const v = clampVolume(value);
    this.volumes[id] = v;
    if (!this.ctx || !this.trackGains[id]) return;
    const scaleMap = {
      rain: RAIN_FILTER_CONFIG.maxRainGain,
      thunder: 0.65,
      chime: 0.55,
      fire: 0.45,
      crickets: 0.25,
      lofi: 0.42
    };
    const now = this.ctx.currentTime;
    this.trackGains[id].gain.setTargetAtTime(v * (scaleMap[id] || 0.4), now, 0.08);
  }

  setSceneHarmony(rootMidi, scale) {
    this.sceneRootMidi = rootMidi || 57;
    this.sceneScale = Array.isArray(scale) && scale.length ? scale : [0, 3, 7, 10, 14];
  }

  _triggerSoftRaindrop() {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    const freq = 420 + Math.random() * 480;
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    osc.frequency.exponentialRampToValueAtTime(freq * 0.62, now + 0.065);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.032 * (0.5 + Math.random() * 0.5), now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.075);
    osc.connect(g);
    g.connect(this.trackGains.rain);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  _triggerThunder() {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const dur = 3.8 + Math.random() * 2.2;
    const buf = createWarmNoiseBuffer(ctx, dur);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(140, now);
    lp.frequency.exponentialRampToValueAtTime(55, now + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.55, now + 0.55);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.trackGains.thunder);
    src.start(now);
    src.stop(now + dur + 0.1);
  }

  _triggerFireCrackle() {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(1200 + Math.random() * 1400, now);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.025);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.11 * Math.random(), now + 0.003);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    osc.connect(g);
    g.connect(this.trackGains.fire);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  _triggerCricket() {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const baseFreq = 3750 + Math.random() * 240;
    for (let i = 0; i < 3; i++) {
      const t = now + i * 0.068;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(baseFreq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.045, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.048);
      osc.connect(g);
      g.connect(this.trackGains.crickets);
      osc.start(t);
      osc.stop(t + 0.055);
    }
  }

  _triggerLofiChord() {
    if (!this.ctx || !this.lofiInput) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    // Gentle 4-bar jazz/lofi progression offsets in semitones
    const prog = [0, -4, -7, -2];
    const offset = prog[this._chordStep % prog.length];
    this._chordStep += 1;

    const root = this.sceneRootMidi + offset;
    const intervals = this.sceneScale;
    intervals.forEach((semi, idx) => {
      const start = now + idx * 0.065; // Soft rolled chord
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const g = ctx.createGain();
      const freq = midiToFreq(root + semi);
      osc.type = "sine";
      osc2.type = "triangle";
      osc.frequency.setValueAtTime(freq, start);
      osc2.frequency.setValueAtTime(freq * 2.0, start); // Gentle Rhodes bell overtone
      osc.detune.setValueAtTime((Math.random() - 0.5) * 6, start);

      const g2 = ctx.createGain();
      g2.gain.setValueAtTime(0.12, start);
      g2.gain.exponentialRampToValueAtTime(0.001, start + 0.9);

      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(0.095, start + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, start + 3.8);

      osc.connect(g);
      osc2.connect(g2);
      g2.connect(g);
      g.connect(this.lofiInput);
      osc.start(start);
      osc2.start(start);
      osc.stop(start + 4.0);
      osc2.stop(start + 1.2);
    });
  }

  // Shimmering Japanese glass Furin wind chime harmonics
  playGlassChime(intensity = 0.7) {
    if (!this.ctx) {
      // Allow interactive chime even before clicking master play!
      this.ensureContext();
      if (this.ctx && this.ctx.state === "suspended") {
        this.ctx.resume().catch(() => {});
      }
      if (this.masterGain && !this.running) {
        this.masterGain.gain.setTargetAtTime(0.85, this.ctx.currentTime, 0.05);
      }
    }
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const pentatonic = [1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0];
    const base = pentatonic[Math.floor(Math.random() * pentatonic.length)];
    const partials = [1.0, 2.756, 5.404];
    const amp = Math.max(0.15, Math.min(1, intensity)) * 0.14;

    partials.forEach((ratio, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(base * ratio, now);
      const decay = idx === 0 ? 2.1 : idx === 1 ? 0.95 : 0.42;
      const gainPeak = amp / (idx + 1);
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainPeak, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.0001, now + decay);
      osc.connect(g);
      g.connect(this.trackGains.chime || this.masterGain);
      osc.start(now);
      osc.stop(now + decay + 0.05);
    });
  }

  // Gentle singing bowl tone for 4-7-8 breathing phase cues
  playBowlTone(phaseId = "inhale") {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const freqMap = { inhale: 396, hold: 432, exhale: 329.63 };
    const freq = freqMap[phaseId] || 396;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.055, now + 0.18);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 2.5);
  }

  playCupClink() {
    if (!this.ctx || this.muted) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(1680, now);
    osc.frequency.exponentialRampToValueAtTime(1420, now + 0.14);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.06, now + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.18);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  dispose() {
    for (const id of this._timers) clearInterval(id);
    this._timers = [];
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
