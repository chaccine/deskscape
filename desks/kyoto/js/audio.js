// Gentle, Dual-Lowpass-Filtered WebAudio Soundscape & Tactile SFX Engine
// Designed specifically to eliminate harsh white-noise hiss (rain defaults to 22%)

export const RAIN_FILTER_SPEC = {
  defaultVolume: 0.22,
  pinkWeight: 0.45,
  brownWeight: 0.55,
  lowpass1Hz: 1180,
  lowpass1Q: 0.55,
  lowpass2Hz: 940,
  lowpass2Q: 0.70,
  highShelfHz: 2400,
  highShelfGainDb: -9.5,
  sleepLowpassHz: 680
};

export const LOFI_PROGRESSIONS = [
  // 0: Kyoto Rain (Fmaj7 - Em7 - Dm7 - Cmaj7)
  [
    [174.61, 220.0, 261.63, 329.63],
    [164.81, 196.0, 246.94, 293.66],
    [146.83, 174.61, 220.0, 261.63],
    [130.81, 164.81, 196.0, 246.94]
  ],
  // 1: Amber Sunset (Ebmaj7 - Cm7 - Fm9 - Bb13)
  [
    [155.56, 196.0, 233.08, 293.66],
    [130.81, 155.56, 196.0, 233.08],
    [174.61, 207.65, 261.63, 311.13],
    [116.54, 174.61, 207.65, 261.63]
  ],
  // 2: Midnight Tea (Am9 - Fmaj7 - Dm9 - Em7)
  [
    [110.0, 164.81, 196.0, 246.94],
    [174.61, 220.0, 261.63, 329.63],
    [146.83, 220.0, 261.63, 329.63],
    [164.81, 196.0, 246.94, 293.66]
  ]
];

function createPinkBrownNoiseBuffer(ctx, seconds = 4, pinkW = 0.45, brownW = 0.55) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    let brown = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      // Paul Kellet pink noise approximation
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      const pink = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.11;
      b6 = white * 0.115926;

      // Soft leaky brown noise
      brown = (brown + 0.02 * white) / 1.02;
      const sample = pink * pinkW + brown * 3.1 * brownW;
      out[i] = Math.max(-0.95, Math.min(0.95, sample));
    }
  }
  return buffer;
}

function createCrackleBuffer(ctx, seconds = 6, density = 0.00055) {
  const length = Math.floor(ctx.sampleRate * seconds);
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const out = buffer.getChannelData(ch);
    let dust = 0;
    for (let i = 0; i < length; i++) {
      const r = Math.random();
      dust = dust * 0.96 + (Math.random() * 2 - 1) * 0.015;
      let pop = 0;
      if (r < density) {
        pop = (Math.random() * 0.45 + 0.15) * (Math.random() < 0.5 ? 1 : -1);
      }
      out[i] = Math.max(-0.8, Math.min(0.8, dust + pop));
    }
  }
  return buffer;
}

export class SoundscapeEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.trackGains = {};
    this.rainLp1 = null;
    this.rainLp2 = null;
    this.initialized = false;
    this.muted = false;
    this.volumes = {
      rain: RAIN_FILTER_SPEC.defaultVolume,
      fireplace: 0.14,
      vinyl: 0.12,
      thunder: 0.0,
      chime: 0.10,
      lofi: 0.28
    };
    this.lofiTrackIndex = 0;
    this.lofiPlaying = true;
    this.chordStep = 0;
    this.timers = [];
  }

  unlock() {
    if (typeof window === "undefined") return false;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this._buildGraph();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  _buildGraph() {
    if (this.initialized || !this.ctx) return;
    const ctx = this.ctx;
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = this.muted ? 0 : 0.85;

    // Gentle master soft limiter / warmth filter
    const masterWarmth = ctx.createBiquadFilter();
    masterWarmth.type = "lowpass";
    masterWarmth.frequency.value = 6500;
    masterWarmth.Q.value = 0.5;

    this.masterGain.connect(masterWarmth);
    masterWarmth.connect(ctx.destination);

    // 1. Rain: Pink+Brown noise -> Dual Cascaded Lowpass -> High-shelf tame -> Gain
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = createPinkBrownNoiseBuffer(ctx, 5, RAIN_FILTER_SPEC.pinkWeight, RAIN_FILTER_SPEC.brownWeight);
    rainSrc.loop = true;

    this.rainLp1 = ctx.createBiquadFilter();
    this.rainLp1.type = "lowpass";
    this.rainLp1.frequency.value = RAIN_FILTER_SPEC.lowpass1Hz;
    this.rainLp1.Q.value = RAIN_FILTER_SPEC.lowpass1Q;

    this.rainLp2 = ctx.createBiquadFilter();
    this.rainLp2.type = "lowpass";
    this.rainLp2.frequency.value = RAIN_FILTER_SPEC.lowpass2Hz;
    this.rainLp2.Q.value = RAIN_FILTER_SPEC.lowpass2Q;

    const rainShelf = ctx.createBiquadFilter();
    rainShelf.type = "highshelf";
    rainShelf.frequency.value = RAIN_FILTER_SPEC.highShelfHz;
    rainShelf.gain.value = RAIN_FILTER_SPEC.highShelfGainDb;

    const rainGain = ctx.createGain();
    rainGain.gain.value = this.volumes.rain * 0.42;

    rainSrc.connect(this.rainLp1);
    this.rainLp1.connect(this.rainLp2);
    this.rainLp2.connect(rainShelf);
    rainShelf.connect(rainGain);
    rainGain.connect(this.masterGain);
    rainSrc.start();
    this.trackGains.rain = rainGain;

    // 2. Fireplace: Warm low rumble + soft filtered ember crackles
    const fireRumble = ctx.createBufferSource();
    fireRumble.buffer = createPinkBrownNoiseBuffer(ctx, 4, 0.12, 0.88);
    fireRumble.loop = true;
    const fireLp = ctx.createBiquadFilter();
    fireLp.type = "lowpass";
    fireLp.frequency.value = 210;

    const fireCrackle = ctx.createBufferSource();
    fireCrackle.buffer = createCrackleBuffer(ctx, 5, 0.00045);
    fireCrackle.loop = true;
    const fireBp = ctx.createBiquadFilter();
    fireBp.type = "bandpass";
    fireBp.frequency.value = 1100;
    fireBp.Q.value = 1.4;
    const fireCrackleGain = ctx.createGain();
    fireCrackleGain.gain.value = 0.25;

    const fireGain = ctx.createGain();
    fireGain.gain.value = this.volumes.fireplace * 0.55;

    fireRumble.connect(fireLp);
    fireLp.connect(fireGain);
    fireCrackle.connect(fireBp);
    fireBp.connect(fireCrackleGain);
    fireCrackleGain.connect(fireGain);
    fireGain.connect(this.masterGain);
    fireRumble.start();
    fireCrackle.start();
    this.trackGains.fireplace = fireGain;

    // 3. Vinyl crackle: ultra-soft dusty warmth
    const vinylSrc = ctx.createBufferSource();
    vinylSrc.buffer = createCrackleBuffer(ctx, 6, 0.00035);
    vinylSrc.loop = true;
    const vinylBp = ctx.createBiquadFilter();
    vinylBp.type = "bandpass";
    vinylBp.frequency.value = 1500;
    vinylBp.Q.value = 0.9;
    const vinylGain = ctx.createGain();
    vinylGain.gain.value = this.volumes.vinyl * 0.22;
    vinylSrc.connect(vinylBp);
    vinylBp.connect(vinylGain);
    vinylGain.connect(this.masterGain);
    vinylSrc.start();
    this.trackGains.vinyl = vinylGain;

    // 4. Thunder & 5. Chime & 6. Lo-Fi buses
    const thunderGain = ctx.createGain();
    thunderGain.gain.value = this.volumes.thunder * 0.6;
    thunderGain.connect(this.masterGain);
    this.trackGains.thunder = thunderGain;

    const chimeGain = ctx.createGain();
    chimeGain.gain.value = this.volumes.chime * 0.35;
    chimeGain.connect(this.masterGain);
    this.trackGains.chime = chimeGain;

    const lofiGain = ctx.createGain();
    lofiGain.gain.value = this.lofiPlaying ? this.volumes.lofi * 0.38 : 0;
    const lofiLp = ctx.createBiquadFilter();
    lofiLp.type = "lowpass";
    lofiLp.frequency.value = 880;
    lofiLp.Q.value = 0.7;
    lofiLp.connect(lofiGain);
    lofiGain.connect(this.masterGain);
    this.trackGains.lofi = lofiGain;
    this.lofiBus = lofiLp;

    this.initialized = true;
    this._startAmbientSchedulers();
  }

  _startAmbientSchedulers() {
    // Gentle Lo-Fi chord loop (every 3.6s)
    const chordTimer = setInterval(() => {
      if (!this.initialized || this.muted || !this.lofiPlaying || this.volumes.lofi <= 0.01) return;
      if (this.ctx.state !== "running") return;
      this._playLofiChord();
    }, 3600);
    this.timers.push(chordTimer);

    // Gentle occasional wind chimes
    const chimeTimer = setInterval(() => {
      if (!this.initialized || this.muted || this.volumes.chime <= 0.02) return;
      if (this.ctx.state !== "running") return;
      if (Math.random() < 0.55) this._playWindChimeNote();
    }, 4800);
    this.timers.push(chimeTimer);

    // Distant soft thunder rumble
    const thunderTimer = setInterval(() => {
      if (!this.initialized || this.muted || this.volumes.thunder <= 0.02) return;
      if (this.ctx.state !== "running") return;
      if (Math.random() < 0.32) this._playDistantThunder();
    }, 11000);
    this.timers.push(thunderTimer);
  }

  _playLofiChord() {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const prog = LOFI_PROGRESSIONS[this.lofiTrackIndex % LOFI_PROGRESSIONS.length];
    const chord = prog[this.chordStep % prog.length];
    this.chordStep += 1;

    chord.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const oscWarm = ctx.createOscillator();
      const env = ctx.createGain();

      osc.type = "sine";
      oscWarm.type = "triangle";
      const detune = (Math.random() - 0.5) * 6;
      osc.frequency.setValueAtTime(freq, now + i * 0.045);
      osc.detune.setValueAtTime(detune, now);
      oscWarm.frequency.setValueAtTime(freq * 0.5, now + i * 0.045);
      oscWarm.detune.setValueAtTime(-detune, now);

      const subGain = ctx.createGain();
      subGain.gain.value = 0.22;

      env.gain.setValueAtTime(0.0001, now + i * 0.045);
      env.gain.exponentialRampToValueAtTime(0.16 / chord.length, now + i * 0.045 + 0.38);
      env.gain.exponentialRampToValueAtTime(0.0001, now + i * 0.045 + 3.4);

      osc.connect(env);
      oscWarm.connect(subGain);
      subGain.connect(env);
      env.connect(this.lofiBus);

      osc.start(now + i * 0.045);
      oscWarm.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 3.5);
      oscWarm.stop(now + i * 0.045 + 3.5);
    });
  }

  _playWindChimeNote() {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const notes = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5];
    const freq = notes[Math.floor(Math.random() * notes.length)];
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(freq, now);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(0.12, now + 0.03);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);
    osc.connect(env);
    env.connect(this.trackGains.chime);
    osc.start(now);
    osc.stop(now + 2.9);
  }

  _playDistantThunder() {
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = createPinkBrownNoiseBuffer(ctx, 4.5, 0.05, 0.95);
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(105, now);
    lp.frequency.exponentialRampToValueAtTime(52, now + 3.8);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.42, now + 1.1);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 4.3);

    src.connect(lp);
    lp.connect(env);
    env.connect(this.trackGains.thunder);
    src.start(now);
    src.stop(now + 4.4);
  }

  syncVolumes(volumes, muted, preset = "gentle", lofiPlaying = true, lofiTrackIndex = 0) {
    this.volumes = { ...this.volumes, ...volumes };
    this.muted = !!muted;
    this.lofiPlaying = !!lofiPlaying;
    this.lofiTrackIndex = lofiTrackIndex;

    if (!this.initialized || !this.ctx) return;
    const now = this.ctx.currentTime;
    const ramp = 0.18;

    this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.85, now, ramp);
    if (this.trackGains.rain) {
      this.trackGains.rain.gain.setTargetAtTime(this.volumes.rain * 0.42, now, ramp);
    }
    if (this.trackGains.fireplace) {
      this.trackGains.fireplace.gain.setTargetAtTime(this.volumes.fireplace * 0.55, now, ramp);
    }
    if (this.trackGains.vinyl) {
      this.trackGains.vinyl.gain.setTargetAtTime(this.volumes.vinyl * 0.22, now, ramp);
    }
    if (this.trackGains.thunder) {
      this.trackGains.thunder.gain.setTargetAtTime(this.volumes.thunder * 0.6, now, ramp);
    }
    if (this.trackGains.chime) {
      this.trackGains.chime.gain.setTargetAtTime(this.volumes.chime * 0.35, now, ramp);
    }
    if (this.trackGains.lofi) {
      this.trackGains.lofi.gain.setTargetAtTime(this.lofiPlaying ? this.volumes.lofi * 0.38 : 0, now, ramp);
    }
    // Sleep mode softens rain filter even further
    const targetLp2 = preset === "sleep" ? RAIN_FILTER_SPEC.sleepLowpassHz : RAIN_FILTER_SPEC.lowpass2Hz;
    if (this.rainLp2) {
      this.rainLp2.frequency.setTargetAtTime(targetLp2, now, 0.35);
    }
  }

  // Tactile SFX: Cat gentle purr
  playCatPurr() {
    if (!this.unlock() || this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const env = ctx.createGain();
    const lp = ctx.createBiquadFilter();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(58, now);
    lfo.type = "sine";
    lfo.frequency.setValueAtTime(25, now);
    lfoGain.gain.setValueAtTime(0.08, now);

    lp.type = "lowpass";
    lp.frequency.setValueAtTime(160, now);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.14, now + 0.35);
    env.gain.linearRampToValueAtTime(0.10, now + 1.2);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.9);

    lfo.connect(lfoGain);
    lfoGain.connect(env.gain);
    osc.connect(lp);
    lp.connect(env);
    env.connect(this.masterGain);

    osc.start(now);
    lfo.start(now);
    osc.stop(now + 1.95);
    lfo.stop(now + 1.95);
  }

  // Tactile SFX: Soft ceramic coffee pour
  playCoffeePour() {
    if (!this.unlock() || this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = createPinkBrownNoiseBuffer(ctx, 1.3, 0.7, 0.3);

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(520, now);
    bp.frequency.exponentialRampToValueAtTime(1280, now + 1.1);
    bp.Q.value = 3.2;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(0.16, now + 0.18);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);

    src.connect(bp);
    bp.connect(env);
    env.connect(this.masterGain);
    src.start(now);
    src.stop(now + 1.25);
  }

  // Tactile SFX: Velvety mahjong wooden mechanical keyboard "thock"
  playKeyThock() {
    if (!this.unlock() || this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    const lp = ctx.createBiquadFilter();

    const basePitch = 155 + Math.random() * 48;
    osc.type = "triangle";
    osc.frequency.setValueAtTime(basePitch * 1.45, now);
    osc.frequency.exponentialRampToValueAtTime(basePitch * 0.58, now + 0.045);

    lp.type = "lowpass";
    lp.frequency.setValueAtTime(780, now);

    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.24, now + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.068);

    osc.connect(lp);
    lp.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.075);
  }

  // Tactile SFX: Brass lamp pull switch
  playLampSwitch() {
    if (!this.unlock() || this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(310, now + 0.032);
    env.gain.setValueAtTime(0.12, now);
    env.gain.exponentialRampToValueAtTime(0.0001, now + 0.04);
    osc.connect(env);
    env.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.045);
  }

  // Gentle Tibetan singing bowl + wind chime for Pomodoro finish
  playSingingBowl() {
    if (!this.unlock() || this.muted || !this.ctx) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const partials = [
      { f: 396, g: 0.16, d: 4.2 },
      { f: 792, g: 0.07, d: 3.1 },
      { f: 1188, g: 0.035, d: 2.2 }
    ];
    partials.forEach((p) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(p.f, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(p.g, now + 0.08);
      env.gain.exponentialRampToValueAtTime(0.0001, now + p.d);
      osc.connect(env);
      env.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + p.d + 0.1);
    });
  }

  triggerLofiPreview() {
    if (!this.unlock() || this.muted || !this.ctx) return;
    this._playLofiChord();
  }
}
