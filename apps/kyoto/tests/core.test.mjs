import test from "node:test";
import assert from "node:assert/strict";

import { THEMES, THEME_ORDER, interpolateTheme, lerpRgb } from "../js/themes.js";
import {
  DEFAULT_FOCUS_SECONDS,
  DEFAULT_BREAK_SECONDS,
  createPomodoroState,
  togglePomodoro,
  tickPomodoro,
  resetPomodoro,
  formatClockDigits
} from "../js/pomodoro.js";
import {
  LOFI_TRACKS,
  AUDIO_PRESETS,
  createInitialState,
  setThemeState,
  cycleThemeState,
  toggleLampState,
  petCatState,
  refillCoffeeState,
  cycleVinylState,
  triggerKeyThockState,
  applyAudioPreset,
  setTrackVolume
} from "../js/state.js";
import { RAIN_FILTER_SPEC, LOFI_PROGRESSIONS } from "../js/audio.js";
import {
  createParticleSystems,
  updateParticles,
  spawnCatHearts,
  spawnKeyRipple,
  spawnMusicNotes
} from "../js/particles.js";

test("themes: 4 cinematic presets exist and interpolate smoothly", () => {
  assert.equal(THEME_ORDER.length, 4);
  for (const id of THEME_ORDER) {
    assert.ok(THEMES[id], `Missing theme ${id}`);
    assert.equal(THEMES[id].skyTop.length, 3);
    assert.equal(THEMES[id].bokehPalette.length, 5);
  }
  const mid = interpolateTheme(THEMES["kyoto-rain"], THEMES["golden-sunset"], 0.5);
  assert.equal(mid.skyTop[0], Math.round((13 + 46) / 2));
  assert.ok(mid.rainIntensity > 0.28 && mid.rainIntensity < 1.0);
  assert.deepEqual(lerpRgb([0, 0, 0], [100, 200, 50], 0.5), [50, 100, 25]);
});

test("audio spec: rain defaults to 22% with dual low-pass smoothing", () => {
  assert.equal(RAIN_FILTER_SPEC.defaultVolume, 0.22);
  assert.ok(RAIN_FILTER_SPEC.lowpass1Hz >= 900 && RAIN_FILTER_SPEC.lowpass1Hz <= 1400);
  assert.ok(RAIN_FILTER_SPEC.lowpass2Hz >= 800 && RAIN_FILTER_SPEC.lowpass2Hz <= 1400);
  assert.ok(RAIN_FILTER_SPEC.sleepLowpassHz < RAIN_FILTER_SPEC.lowpass2Hz);
  assert.ok(Math.abs(RAIN_FILTER_SPEC.pinkWeight + RAIN_FILTER_SPEC.brownWeight - 1) < 1e-6);
  assert.equal(LOFI_PROGRESSIONS.length, 3);
  assert.equal(LOFI_TRACKS.length, 3);
});

test("pomodoro: toggles, counts down, finishes session and formats clock", () => {
  let p = createPomodoroState(10);
  assert.equal(p.active, false);
  const localDigits = formatClockDigits(p, new Date(2026, 11, 25, 22, 5));
  assert.equal(localDigits.left, "22");
  assert.equal(localDigits.right, "05");
  assert.equal(localDigits.isPomodoro, false);

  p = togglePomodoro(p);
  assert.equal(p.active, true);
  assert.equal(p.running, true);

  let tick = tickPomodoro(p, 4);
  assert.equal(tick.finished, false);
  assert.equal(tick.state.remainingSeconds, 6);
  const pomoDigits = formatClockDigits(tick.state);
  assert.equal(pomoDigits.left, "00");
  assert.equal(pomoDigits.right, "06");
  assert.equal(pomoDigits.isPomodoro, true);

  tick = tickPomodoro(tick.state, 6);
  assert.equal(tick.finished, true);
  assert.equal(tick.completedMode, "focus");
  assert.equal(tick.state.completedSessions, 1);
  assert.equal(tick.state.mode, "break");
  assert.equal(tick.state.totalSeconds, DEFAULT_BREAK_SECONDS);

  const reset = resetPomodoro(tick.state);
  assert.equal(reset.active, false);
  assert.equal(reset.remainingSeconds, DEFAULT_FOCUS_SECONDS);
});

test("interactive state: lamp, cat, coffee, vinyl, keyboard, presets & volumes", () => {
  const s = createInitialState();
  assert.equal(s.volumes.rain, 0.22);
  assert.equal(s.lampOn, true);

  assert.equal(toggleLampState(s), false);
  assert.equal(toggleLampState(s), true);

  assert.equal(petCatState(s), 1);
  assert.ok(s.catHappyTimer > 2);

  assert.equal(refillCoffeeState(s), 1);
  assert.equal(s.coffeeLevel, 1);
  assert.ok(s.coffeeSteamBoost > 2);

  const t1 = cycleVinylState(s);
  assert.equal(t1.id, 1);
  const t2 = cycleVinylState(s);
  assert.equal(t2.id, 2);

  assert.equal(triggerKeyThockState(s, 7), 1);
  assert.equal(s.lastPressedKeyIndex, 7);

  assert.equal(setThemeState(s, "sakura-dusk"), true);
  assert.equal(s.themeId, "sakura-dusk");
  assert.equal(cycleThemeState(s), true);
  assert.equal(s.themeId, "morning-mist");

  assert.equal(applyAudioPreset(s, "sleep"), true);
  assert.equal(s.volumes.rain, AUDIO_PRESETS.sleep.volumes.rain);

  assert.equal(setTrackVolume(s, "rain", 1.5), true);
  assert.equal(s.volumes.rain, 1);
  assert.equal(setTrackVolume(s, "rain", -0.2), true);
  assert.equal(s.volumes.rain, 0);
  assert.equal(setTrackVolume(s, "nonexistent", 0.5), false);
});

test("particles: initializes and updates cleanly without NaN", () => {
  const sys = createParticleSystems();
  const state = createInitialState();
  spawnCatHearts(sys, 500, 400, 3);
  spawnKeyRipple(sys, 400, 500);
  spawnMusicNotes(sys, 300, 450);

  for (let i = 0; i < 60; i++) {
    updateParticles(sys, 1 / 60, THEMES["sakura-dusk"], state);
  }
  assert.ok(sys.glassDrops.every((d) => Number.isFinite(d.x) && Number.isFinite(d.y)));
  assert.ok(sys.rainStreaks.every((r) => Number.isFinite(r.x) && Number.isFinite(r.y)));
  assert.ok(sys.steam.every((s) => Number.isFinite(s.age)));
});
