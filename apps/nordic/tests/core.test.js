import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ATMOSPHERE_ORDER,
  getAtmosphere,
  listAtmospheres,
  lerpNumber,
  lerpHexColor
} from '../src/core/atmospheres.js';

import {
  SOUNDSCAPE_TRACKS,
  getDefaultVolumes,
  computeTrackGain,
  clampVolume
} from '../src/core/soundscapeConfig.js';

import {
  createNewtonCradleState,
  strikeNewtonCradle,
  stepNewtonCradle,
  createSpinningTopState,
  flickSpinningTop,
  stepSpinningTop
} from '../src/core/fidgetPhysics.js';

import {
  createPomodoroState,
  setPomodoroMinutes,
  togglePomodoro,
  resetPomodoro,
  tickPomodoro,
  formatPomodoroTime
} from '../src/core/pomodoro.js';

test('Atmospheres: defines all 4 healing presets with sunset default', () => {
  const list = listAtmospheres();
  assert.equal(list.length, 4);
  assert.deepEqual(ATMOSPHERE_ORDER, ['sunset', 'morning', 'rain', 'night']);
  assert.equal(getAtmosphere('unknown').id, 'sunset');
  assert.ok(getAtmosphere('rain').rainOpacity > 0.7);
  assert.ok(getAtmosphere('night').fireflyOpacity > 0.7);
});

test('Atmospheres: color and number interpolation works accurately', () => {
  assert.equal(lerpNumber(10, 20, 0.5), 15);
  assert.equal(lerpNumber(10, 20, 2), 20);
  assert.equal(lerpHexColor('#000000', '#ffffff', 0.5), '#808080');
  assert.equal(lerpHexColor('#ff0000', '#0000ff', 0), '#ff0000');
  assert.equal(lerpHexColor('#ff0000', '#0000ff', 1), '#0000ff');
});

test('Soundscape: rain default volume is 20% with gentle 1000Hz lowpass filter', () => {
  const rain = SOUNDSCAPE_TRACKS.find((t) => t.id === 'rain');
  assert.ok(rain, 'rain track must exist');
  assert.equal(rain.defaultVolume, 0.20);
  assert.equal(rain.filterType, 'lowpass');
  assert.equal(rain.filterFreq, 1000);
  assert.equal(SOUNDSCAPE_TRACKS.length, 6);

  const defaults = getDefaultVolumes();
  assert.equal(defaults.rain, 0.20);
  const rainGain = computeTrackGain('rain', defaults.rain, 0.75);
  assert.ok(rainGain > 0 && rainGain < 0.05, 'default rain gain must stay gentle');
  assert.equal(clampVolume(-1), 0);
  assert.equal(clampVolume(5), 1);
});

test('Fidget physics: Newton cradle swings, clacks on zero-crossing, and damps smoothly', () => {
  const cradle = createNewtonCradleState(5);
  strikeNewtonCradle(cradle, 0.55);
  assert.ok(cradle.amplitude > 0.5);

  let clacks = 0;
  for (let i = 0; i < 200; i++) {
    const res = stepNewtonCradle(cradle, 0.02);
    if (res.clackIntensity > 0) clacks += 1;
  }
  assert.ok(clacks >= 2, 'should trigger wooden clacks as pendulum crosses center');
  assert.ok(cradle.amplitude < 0.25, 'amplitude should damp down over 4 seconds');
});

test('Fidget physics: spinning top stands upright at high speed and settles as it slows', () => {
  const top = createSpinningTopState();
  flickSpinningTop(top, 22);
  const initialOmega = top.omega;
  for (let i = 0; i < 30; i++) stepSpinningTop(top, 0.02);
  assert.ok(top.tilt < top.restTilt, 'fast spinning top should straighten upright');
  assert.ok(top.omega < initialOmega, 'omega should damp over time');

  for (let i = 0; i < 800; i++) stepSpinningTop(top, 0.03);
  assert.equal(top.omega, 0);
});

test('Pomodoro: countdown, pause, reset, and formatting work cleanly', () => {
  const p = createPomodoroState(25);
  assert.equal(formatPomodoroTime(p.remainingSeconds), '25:00');
  assert.equal(p.phase, 'focus');

  togglePomodoro(p);
  tickPomodoro(p, 65);
  assert.equal(formatPomodoroTime(p.remainingSeconds), '23:55');

  setPomodoroMinutes(p, 5);
  assert.equal(p.phase, 'break');
  assert.equal(formatPomodoroTime(p.remainingSeconds), '05:00');

  togglePomodoro(p);
  const done = tickPomodoro(p, 305);
  assert.equal(done.completed, true);
  assert.equal(p.completedCount, 1);
  assert.equal(p.running, false);

  resetPomodoro(p);
  assert.equal(formatPomodoroTime(p.remainingSeconds), '05:00');
});
