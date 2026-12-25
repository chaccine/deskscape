import test from "node:test";
import assert from "node:assert/strict";

import {
  SCENES,
  getSceneById,
  getSceneByIndex,
  createSceneTransition,
  switchScene,
  stepSceneTransition
} from "../js/scenes.js";

import {
  AUDIO_TRACKS,
  RAIN_FILTER_CONFIG,
  createDefaultVolumes,
  clampVolume
} from "../js/audio.js";

import {
  FOG_CONFIG,
  createFogState,
  computeWipeStep,
  endWipeStroke,
  computeRecondenseAlpha
} from "../js/fog.js";

import {
  CHIME_CONFIG,
  createChimeState,
  impulseChime,
  stepChime
} from "../js/chime.js";

import {
  BREATH_PHASES,
  BREATH_CYCLE_SEC,
  createBreathState,
  toggleBreath,
  getBreathSnapshot,
  stepBreath
} from "../js/breath.js";

import {
  TIMER_MODES,
  createTimerState,
  setTimerMode,
  stepTimer,
  formatTimeMMSS
} from "../js/timer.js";

test("Scene presets: 4 scenes with smooth transition easing", () => {
  assert.equal(SCENES.length, 4);
  assert.equal(getSceneById("neon-rain").shaderIndex, 0);
  assert.equal(getSceneByIndex(-1).id, "aurora-snow");

  const tr = createSceneTransition(0);
  switchScene(tr, 2);
  assert.equal(tr.currentIndex, 0);
  assert.equal(tr.targetIndex, 2);
  assert.equal(tr.blend, 0);

  const mid = stepSceneTransition(tr, tr.durationSec * 0.5);
  assert.ok(mid > 0.45 && mid < 0.55);

  const done = stepSceneTransition(tr, tr.durationSec);
  assert.equal(done, 1);
  assert.equal(tr.blend, 1);
});

test("Audio config: rain default 20% with dual-stage lowpass 900-1300Hz", () => {
  assert.equal(AUDIO_TRACKS.length, 6);
  const vols = createDefaultVolumes();
  assert.equal(vols.rain, 0.20);
  assert.ok(RAIN_FILTER_CONFIG.stage1CutoffHz >= 900 && RAIN_FILTER_CONFIG.stage1CutoffHz <= 1300);
  assert.ok(RAIN_FILTER_CONFIG.stage2CutoffHz >= 900 && RAIN_FILTER_CONFIG.stage2CutoffHz <= 1300);
  assert.ok(RAIN_FILTER_CONFIG.stage2CutoffHz < RAIN_FILTER_CONFIG.stage1CutoffHz);
  assert.equal(clampVolume(1.8), 1);
  assert.equal(clampVolume(-0.5), 0);
  assert.equal(clampVolume(Number.NaN), 0);
});

test("Fog wiping state: tracks strokes, clamps coords, gentle re-condensation", () => {
  const st = createFogState();
  assert.equal(st.enabled, true);
  assert.equal(st.baseFogLevel, FOG_CONFIG.defaultFogLevel);

  const s1 = computeWipeStep(st, 0.2, 0.3);
  assert.equal(st.wipeStrokeCount, 1);
  assert.equal(s1.dist, 0);

  const s2 = computeWipeStep(st, 0.5, 0.7);
  assert.ok(Math.abs(s2.dist - 0.5) < 1e-6);
  assert.ok(st.totalWipeDistance >= 0.49);

  const s3 = computeWipeStep(st, 1.5, -0.2);
  assert.equal(s3.to.x, 1);
  assert.equal(s3.to.y, 0);

  endWipeStroke(st);
  assert.equal(st.lastPointer, null);

  assert.equal(computeRecondenseAlpha(0.5, false), 0);
  assert.ok(computeRecondenseAlpha(0.5, true) > 0);
});

test("Wind chime physics: impulse rings with cooldown and decays smoothly", () => {
  const ch = createChimeState();
  assert.equal(impulseChime(ch, 2.0, 1000), true);
  assert.equal(ch.ringCount, 1);
  // Within cooldown should not double-ring
  assert.equal(impulseChime(ch, 1.5, 1100), false);
  // After cooldown should ring again
  assert.equal(impulseChime(ch, -1.5, 1000 + CHIME_CONFIG.ringCooldownMs + 10), true);
  assert.equal(ch.ringCount, 2);

  // Simulate 5 seconds of damping without new impulses
  let maxPeak = 0;
  for (let i = 0; i < 250; i++) {
    stepChime(ch, 0.02, i * 0.02);
    maxPeak = Math.max(maxPeak, Math.abs(ch.angle));
  }
  assert.ok(maxPeak <= CHIME_CONFIG.maxAngle + 1e-6);
  assert.ok(Math.abs(ch.angle) < 0.15, "Pendulum should damp down smoothly");
});

test("4-7-8 Breathing guide: exact 19s cycle, smooth expansion/hold/contraction", () => {
  assert.equal(BREATH_PHASES.length, 3);
  assert.equal(BREATH_CYCLE_SEC, 19);

  const start = getBreathSnapshot(0);
  assert.equal(start.phase.id, "inhale");
  assert.ok(Math.abs(start.scale - 0.42) < 1e-4);

  const endInhale = getBreathSnapshot(4.0);
  assert.equal(endInhale.phase.id, "hold");
  assert.ok(endInhale.scale >= 0.98);

  const midExhale = getBreathSnapshot(15.0); // 4 + 7 + 4 = halfway through 8s exhale
  assert.equal(midExhale.phase.id, "exhale");
  assert.ok(midExhale.scale > 0.65 && midExhale.scale < 0.77);

  const st = createBreathState();
  toggleBreath(st, true);
  const r1 = stepBreath(st, 4.1);
  assert.equal(r1.phaseChanged, true);
  assert.equal(r1.snapshot.phase.id, "hold");

  const r2 = stepBreath(st, 15.2); // total 19.3s -> 1 completed cycle
  assert.equal(st.completedCycles, 1);
  assert.equal(r2.snapshot.phase.id, "inhale");
});

test("Pomodoro timer: modes, countdown, completion & formatting", () => {
  const tm = createTimerState("focus");
  assert.equal(tm.remainingSec, TIMER_MODES.focus.durationSec);
  assert.equal(formatTimeMMSS(tm.remainingSec), "25:00");

  tm.running = true;
  const res = stepTimer(tm, 25 * 60 + 1);
  assert.equal(res.finished, true);
  assert.equal(tm.running, false);
  assert.equal(tm.completedFocusCount, 1);

  setTimerMode(tm, "shortBreak");
  assert.equal(formatTimeMMSS(tm.remainingSec), "05:00");
});
