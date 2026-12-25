import { clampVolume, createDefaultMixerState } from '../core/config.js';

const LOFI_CHORDS = [
  [174.61, 220.0, 261.63, 329.63], // Fmaj7
  [164.81, 196.0, 246.94, 293.66], // Em7
  [146.83, 174.61, 220.0, 261.63], // Dm7
  [130.81, 164.81, 196.0, 246.94]  // Cmaj7
];

export class SoundscapeEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.trackGains = {};
    this.state = createDefaultMixerState();
    this.initialized = false;
    this.lofiTimer = null;
    this.typingTimer = null;
    this.crackleTimer = null;
    this.chordIndex = 0;
    this.typingImpulse = 0;
    this.lofiImpulse = 0;
  }

  ensureStarted() {
    if (typeof window === 'undefined') return false;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return false;

    if (!this.ctx) {
      this.ctx = new AudioCtx();
      this._buildGraph();
      this.initialized = true;
      this._syncGains();
      this._startSchedulers();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return true;
  }

  _createNoiseBuffer(seconds = 3, type = 'white') {
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    let lastOut = 0;

    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      if (type === 'pink') {
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.06;
        b6 = white * 0.115926;
      } else if (type === 'brown') {
        lastOut = (lastOut + 0.02 * white) / 1.02;
        data[i] = lastOut * 2.4;
      } else {
        data[i] = white * 0.5;
      }
    }
    return buffer;
  }

  _buildGraph() {
    const ctx = this.ctx;
    this.masterGain = ctx.createGain();
    this.masterGain.gain.value = 0;
    this.masterGain.connect(ctx.destination);

    // 1. Rain on window (layered filtered pink noise)
    const rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    rainGain.connect(this.masterGain);
    this.trackGains.rain = rainGain;

    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = this._createNoiseBuffer(4, 'pink');
    rainSrc.loop = true;
    const rainLP = ctx.createBiquadFilter();
    rainLP.type = 'lowpass';
    rainLP.frequency.value = 1600;
    const rainHP = ctx.createBiquadFilter();
    rainHP.type = 'highpass';
    rainHP.frequency.value = 260;
    rainSrc.connect(rainLP);
    rainLP.connect(rainHP);
    rainHP.connect(rainGain);
    rainSrc.start();

    // Subtle raindrop shimmer
    const dropSrc = ctx.createBufferSource();
    dropSrc.buffer = this._createNoiseBuffer(3, 'white');
    dropSrc.loop = true;
    const dropBP = ctx.createBiquadFilter();
    dropBP.type = 'bandpass';
    dropBP.frequency.value = 2900;
    dropBP.Q.value = 1.8;
    const dropSubGain = ctx.createGain();
    dropSubGain.gain.value = 0.18;
    dropSrc.connect(dropBP);
    dropBP.connect(dropSubGain);
    dropSubGain.connect(rainGain);
    dropSrc.start();

    // 2. Vinyl Lo-Fi bus
    const lofiGain = ctx.createGain();
    lofiGain.gain.value = 0;
    lofiGain.connect(this.masterGain);
    this.trackGains.lofi = lofiGain;

    // Gentle vinyl hiss floor
    const hissSrc = ctx.createBufferSource();
    hissSrc.buffer = this._createNoiseBuffer(3, 'pink');
    hissSrc.loop = true;
    const hissBP = ctx.createBiquadFilter();
    hissBP.type = 'bandpass';
    hissBP.frequency.value = 1850;
    hissBP.Q.value = 0.8;
    const hissGain = ctx.createGain();
    hissGain.gain.value = 0.08;
    hissSrc.connect(hissBP);
    hissBP.connect(hissGain);
    hissGain.connect(lofiGain);
    hissSrc.start();

    // 3. Ambient mechanical typing bus
    const typingGain = ctx.createGain();
    typingGain.gain.value = 0;
    typingGain.connect(this.masterGain);
    this.trackGains.typing = typingGain;

    // 4. Hearth / warm air brown noise + slow breathing LFO
    const hearthGain = ctx.createGain();
    hearthGain.gain.value = 0;
    hearthGain.connect(this.masterGain);
    this.trackGains.hearth = hearthGain;

    const hearthSrc = ctx.createBufferSource();
    hearthSrc.buffer = this._createNoiseBuffer(4, 'brown');
    hearthSrc.loop = true;
    const hearthLP = ctx.createBiquadFilter();
    hearthLP.type = 'lowpass';
    hearthLP.frequency.value = 340;
    const hearthModGain = ctx.createGain();
    hearthModGain.gain.value = 0.65;

    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.14;
    const lfoDepth = ctx.createGain();
    lfoDepth.gain.value = 0.16;
    lfo.connect(lfoDepth);
    lfoDepth.connect(hearthModGain.gain);
    lfo.start();

    hearthSrc.connect(hearthLP);
    hearthLP.connect(hearthModGain);
    hearthModGain.connect(hearthGain);
    hearthSrc.start();
  }

  _startSchedulers() {
    // Lo-Fi chord loop (~3.33s per bar, ~72 BPM)
    this._playLofiChord();
    this.lofiTimer = window.setInterval(() => {
      if (this.state.tracks.lofi > 0.01 && !this.state.muted) {
        this._playLofiChord();
      }
    }, 3333);

    // Vinyl & hearth micro crackles
    this.crackleTimer = window.setInterval(() => {
      if (!this.ctx || this.state.muted) return;
      if (this.state.tracks.lofi > 0.05 && Math.random() < 0.45) {
        this._triggerCrackle(this.trackGains.lofi, 0.06);
      }
      if (this.state.tracks.hearth > 0.08 && Math.random() < 0.35) {
        this._triggerCrackle(this.trackGains.hearth, 0.09, 1400);
      }
    }, 420);

    // Ambient mechanical typing loop
    const scheduleNextTap = () => {
      const delay = 135 + Math.random() * 240 + (Math.random() < 0.15 ? 480 : 0);
      this.typingTimer = window.setTimeout(() => {
        if (this.ctx && !this.state.muted && this.state.tracks.typing > 0.02) {
          this._synthesizeKeyClick(this.trackGains.typing, 0.88 + Math.random() * 0.24, 0.45);
        }
        scheduleNextTap();
      }, delay);
    };
    scheduleNextTap();
  }

  _playLofiChord() {
    this.lofiImpulse = 1.0;
    if (!this.ctx || !this.trackGains.lofi) return;
    const now = this.ctx.currentTime;
    const notes = LOFI_CHORDS[this.chordIndex % LOFI_CHORDS.length];
    this.chordIndex += 1;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, now);
    filter.frequency.exponentialRampToValueAtTime(480, now + 3.1);
    filter.connect(this.trackGains.lofi);

    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      // subtle vintage tape detune
      osc.frequency.setValueAtTime(freq * (1 + (Math.random() - 0.5) * 0.004), now);

      const env = this.ctx.createGain();
      const start = now + idx * 0.035;
      env.gain.setValueAtTime(0.0001, start);
      env.gain.linearRampToValueAtTime(0.075, start + 0.12);
      env.gain.exponentialRampToValueAtTime(0.022, start + 1.6);
      env.gain.exponentialRampToValueAtTime(0.0001, start + 3.25);

      osc.connect(env);
      env.connect(filter);
      osc.start(start);
      osc.stop(start + 3.3);
    });
  }

  _triggerCrackle(dest, amp = 0.06, freq = 3200) {
    if (!this.ctx || !dest) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq + Math.random() * 1800, now);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(amp, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.014);
    osc.connect(gain);
    gain.connect(dest);
    osc.start(now);
    osc.stop(now + 0.018);
  }

  _synthesizeKeyClick(dest, pitchFactor = 1.0, volumeScale = 1.0) {
    if (!this.ctx || !dest) return;
    const now = this.ctx.currentTime;

    // 1. Tactile switch click transient
    const clickOsc = this.ctx.createOscillator();
    clickOsc.type = 'triangle';
    clickOsc.frequency.setValueAtTime(1950 * pitchFactor, now);
    clickOsc.frequency.exponentialRampToValueAtTime(420 * pitchFactor, now + 0.018);
    const clickGain = this.ctx.createGain();
    clickGain.gain.setValueAtTime(0.16 * volumeScale, now);
    clickGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.022);
    clickOsc.connect(clickGain);
    clickGain.connect(dest);
    clickOsc.start(now);
    clickOsc.stop(now + 0.026);

    // 2. PBT keycap / aluminum case thock
    const thockOsc = this.ctx.createOscillator();
    thockOsc.type = 'sine';
    thockOsc.frequency.setValueAtTime(215 * pitchFactor, now);
    thockOsc.frequency.exponentialRampToValueAtTime(92, now + 0.045);
    const thockGain = this.ctx.createGain();
    thockGain.gain.setValueAtTime(0.24 * volumeScale, now);
    thockGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);
    thockOsc.connect(thockGain);
    thockGain.connect(dest);
    thockOsc.start(now);
    thockOsc.stop(now + 0.06);
  }

  _syncGains() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const targetMaster = this.state.muted ? 0 : this.state.master;
    this.masterGain.gain.setTargetAtTime(targetMaster, now, 0.08);
    for (const [id, gainNode] of Object.entries(this.trackGains)) {
      const vol = this.state.tracks[id] ?? 0;
      gainNode.gain.setTargetAtTime(vol, now, 0.08);
    }
  }

  setTrackVolume(trackId, value) {
    if (!(trackId in this.state.tracks)) return this.state;
    this.state.tracks[trackId] = clampVolume(value);
    this.state.activePreset = null;
    this.ensureStarted();
    this._syncGains();
    return { ...this.state, tracks: { ...this.state.tracks } };
  }

  setMasterVolume(value) {
    this.state.master = clampVolume(value);
    this.ensureStarted();
    this._syncGains();
    return { ...this.state, tracks: { ...this.state.tracks } };
  }

  setMuted(muted) {
    this.state.muted = Boolean(muted);
    if (!this.state.muted) this.ensureStarted();
    this._syncGains();
    return { ...this.state, tracks: { ...this.state.tracks } };
  }

  applyTracks(tracks, presetId = null) {
    for (const [k, v] of Object.entries(tracks)) {
      if (k in this.state.tracks) {
        this.state.tracks[k] = clampVolume(v);
      }
    }
    this.state.activePreset = presetId;
    this.ensureStarted();
    this._syncGains();
    return { ...this.state, tracks: { ...this.state.tracks } };
  }

  playKeyClick(pitchFactor = 1.0) {
    this.typingImpulse = 1.0;
    if (this.state.muted) return;
    if (!this.ensureStarted()) return;
    this._synthesizeKeyClick(this.masterGain, pitchFactor, 0.9);
  }

  playLampSwitch(isOn) {
    if (this.state.muted) return;
    if (!this.ensureStarted()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(isOn ? 1150 : 780, now);
    osc.frequency.exponentialRampToValueAtTime(isOn ? 1600 : 420, now + 0.025);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.035);
  }

  playScopeBeep() {
    if (this.state.muted) return;
    if (!this.ensureStarted()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, now);
    osc.frequency.setValueAtTime(1174.66, now + 0.05);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.07, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  playChime() {
    if (this.state.muted) return;
    if (!this.ensureStarted()) return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'sine';
      const t = now + i * 0.16;
      osc.frequency.setValueAtTime(freq, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.9);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.95);
    });
  }

  playCoffeeSip() {
    if (this.state.muted) return;
    if (!this.ensureStarted()) return;
    const now = this.ctx.currentTime;
    // Soft ceramic clink
    const clink = this.ctx.createOscillator();
    clink.type = 'sine';
    clink.frequency.setValueAtTime(1680, now);
    clink.frequency.exponentialRampToValueAtTime(1120, now + 0.045);
    const clinkGain = this.ctx.createGain();
    clinkGain.gain.setValueAtTime(0.055, now);
    clinkGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.06);
    clink.connect(clinkGain);
    clinkGain.connect(this.masterGain);
    clink.start(now);
    clink.stop(now + 0.065);

    // Gentle warm sip / steam exhale
    const noise = this.ctx.createBufferSource();
    noise.buffer = this._createNoiseBuffer(0.6, 'pink');
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(920, now + 0.06);
    bp.frequency.exponentialRampToValueAtTime(480, now + 0.45);
    bp.Q.value = 2.4;
    const sipGain = this.ctx.createGain();
    sipGain.gain.setValueAtTime(0.0001, now + 0.05);
    sipGain.gain.linearRampToValueAtTime(0.075, now + 0.16);
    sipGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    noise.connect(bp);
    bp.connect(sipGain);
    sipGain.connect(this.masterGain);
    noise.start(now + 0.05);
    noise.stop(now + 0.52);
  }

  playDevBoardClick() {
    if (this.state.muted) return;
    if (!this.ensureStarted()) return;
    const now = this.ctx.currentTime;
    [1320, 1760].forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      const t = now + idx * 0.055;
      osc.frequency.setValueAtTime(freq, t);
      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(0.06, t);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.05);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.055);
    });
  }

  playClockTick() {
    if (this.state.muted) return;
    if (!this.ensureStarted()) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(980, now);
    osc.frequency.exponentialRampToValueAtTime(420, now + 0.025);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.065, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.032);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.036);
  }

  getTrackLevels(timeSec = 0) {
    this.typingImpulse = Math.max(0, this.typingImpulse - 0.07);
    this.lofiImpulse = Math.max(0, this.lofiImpulse - 0.025);
    if (this.state.muted || this.state.master <= 0.01) {
      return { rain: 0, lofi: 0, typing: 0, hearth: 0 };
    }
    const activeFactor = this.initialized ? 1 : 0.42;
    const master = this.state.master * activeFactor;
    const t = timeSec;
    const rainVol = this.state.tracks.rain || 0;
    const lofiVol = this.state.tracks.lofi || 0;
    const typingVol = this.state.tracks.typing || 0;
    const hearthVol = this.state.tracks.hearth || 0;

    return {
      rain: Math.min(1, rainVol * master * (0.68 + 0.24 * Math.sin(t * 4.3) + 0.14 * Math.cos(t * 9.7))),
      lofi: Math.min(1, lofiVol * master * (0.52 + 0.32 * Math.abs(Math.sin(t * 2.1)) + 0.35 * this.lofiImpulse)),
      typing: Math.min(1, Math.max(typingVol * master * (0.35 + 0.48 * Math.pow(Math.max(0, Math.sin(t * 7.8 + Math.sin(t * 2.3))), 2)), this.typingImpulse * 0.85)),
      hearth: Math.min(1, hearthVol * master * (0.6 + 0.28 * Math.sin(t * 3.1 + 1.2) + 0.18 * Math.sin(t * 8.4)))
    };
  }

  dispose() {
    if (this.lofiTimer) window.clearInterval(this.lofiTimer);
    if (this.crackleTimer) window.clearInterval(this.crackleTimer);
    if (this.typingTimer) window.clearTimeout(this.typingTimer);
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
  }
}
