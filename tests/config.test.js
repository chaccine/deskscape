import test from 'node:test';
import assert from 'node:assert/strict';
import {
  AUDIO_PRESETS,
  AUDIO_PRESET_ORDER,
  CAMERA_ORDER,
  CAMERA_PRESETS,
  LAMP_TEMPS,
  MIXER_TRACKS,
  SCOPE_WAVEFORMS,
  TIME_ORDER,
  TIME_PRESETS,
  WEATHER_ORDER,
  WEATHER_PRESETS,
  clampVolume,
  createDefaultMixerState,
  getAudioPreset,
  getCameraPreset,
  getLampTemp,
  getTimePreset,
  getWeatherPreset,
  normalizeMixerState
} from '../src/core/config.js';

test('TIME_PRESETS contains all 4 required time atmospheres', () => {
  assert.deepEqual(TIME_ORDER, ['morning', 'noon', 'dusk', 'midnight']);
  for (const id of TIME_ORDER) {
    const p = TIME_PRESETS[id];
    assert.ok(p && p.label && p.en && p.skyTop && p.skyBottom);
    assert.equal(p.sunPos.length, 3);
  }
});

test('WEATHER_PRESETS defines clear, rain and snow with valid particle settings', () => {
  assert.deepEqual(WEATHER_ORDER, ['clear', 'rain', 'snow']);
  assert.equal(WEATHER_PRESETS.clear.particleCount, 0);
  assert.ok(WEATHER_PRESETS.rain.particleCount > 100);
  assert.ok(WEATHER_PRESETS.snow.particleCount > 100);
  assert.ok(WEATHER_PRESETS.rain.fallSpeed > WEATHER_PRESETS.snow.fallSpeed);
});

test('CAMERA_PRESETS provides 3 valid 3D bookmarks', () => {
  assert.equal(CAMERA_ORDER.length, 3);
  for (const id of CAMERA_ORDER) {
    const c = CAMERA_PRESETS[id];
    assert.equal(c.position.length, 3);
    assert.equal(c.target.length, 3);
  }
});

test('LAMP_TEMPS and SCOPE_WAVEFORMS expose expected presets', () => {
  assert.equal(LAMP_TEMPS.length, 3);
  assert.equal(SCOPE_WAVEFORMS.length, 4);
  assert.equal(getLampTemp('cool').kelvin, 5600);
  assert.equal(getLampTemp('unknown').id, 'warm');
});

test('MIXER_TRACKS defines at least 4 independent tracks', () => {
  assert.equal(MIXER_TRACKS.length, 4);
  const ids = MIXER_TRACKS.map((t) => t.id);
  assert.deepEqual(ids, ['rain', 'lofi', 'typing', 'hearth']);
});

test('AUDIO_PRESETS has 3 valid atmosphere presets linked to valid time/weather/tracks', () => {
  assert.equal(AUDIO_PRESET_ORDER.length, 3);
  for (const id of AUDIO_PRESET_ORDER) {
    const p = AUDIO_PRESETS[id];
    assert.ok(p.time in TIME_PRESETS);
    assert.ok(p.weather in WEATHER_PRESETS);
    for (const t of MIXER_TRACKS) {
      assert.ok(p.tracks[t.id] >= 0 && p.tracks[t.id] <= 1);
    }
  }
});

test('clampVolume clamps out-of-range and invalid inputs cleanly', () => {
  assert.equal(clampVolume(-0.5), 0);
  assert.equal(clampVolume(1.8), 1);
  assert.equal(clampVolume(0.456), 0.46);
  assert.equal(clampVolume('0.35'), 0.35);
  assert.equal(clampVolume(NaN), 0);
  assert.equal(clampVolume(Infinity), 0);
});

test('createDefaultMixerState returns normalized initial mixer values', () => {
  const s = createDefaultMixerState();
  assert.equal(s.muted, false);
  assert.ok(s.master > 0 && s.master <= 1);
  assert.equal(s.activePreset, 'midnight-code');
  assert.equal(Object.keys(s.tracks).length, 4);
});

test('normalizeMixerState sanitizes partial, dirty, or malformed input', () => {
  const clean = normalizeMixerState({
    master: 2.5,
    muted: 1,
    activePreset: 'nonexistent',
    tracks: { rain: -1, lofi: 0.777, extra: 0.9 }
  });
  assert.equal(clean.master, 1);
  assert.equal(clean.muted, true);
  assert.equal(clean.activePreset, null);
  assert.equal(clean.tracks.rain, 0);
  assert.equal(clean.tracks.lofi, 0.78);
  assert.equal('extra' in clean.tracks, false);
});

test('normalizeMixerState falls back to defaults when input is null or primitive', () => {
  assert.deepEqual(normalizeMixerState(null), createDefaultMixerState());
  assert.deepEqual(normalizeMixerState('bad'), createDefaultMixerState());
});

test('preset getters fall back safely on unknown keys', () => {
  assert.equal(getTimePreset('nope').id, 'midnight');
  assert.equal(getWeatherPreset('nope').id, 'rain');
  assert.equal(getCameraPreset('nope').id, 'overview');
  assert.equal(getAudioPreset('nope').id, 'midnight-code');
});

test('LED_STRIP_PRESETS exposes all 5 ambient strip modes with safe fallback', async () => {
  const { LED_STRIP_ORDER, LED_STRIP_PRESETS, getLedStripPreset } = await import('../src/core/config.js');
  assert.deepEqual(LED_STRIP_ORDER, ['amber', 'cyber', 'lavender', 'rose', 'off']);
  for (const id of LED_STRIP_ORDER) {
    const p = LED_STRIP_PRESETS[id];
    assert.ok(p && p.label && p.color && p.swatch);
  }
  assert.equal(LED_STRIP_PRESETS.off.wallIntensity, 0);
  assert.equal(getLedStripPreset('cyber').id, 'cyber');
  assert.equal(getLedStripPreset('unknown').id, 'amber');
});

test('formatWallClock formats HH:MM:SS with zero padding', async () => {
  const { formatWallClock } = await import('../src/core/config.js');
  const d = new Date(2026, 11, 25, 8, 5, 9);
  assert.equal(formatWallClock(d), '08:05:09');
});

test('mapKeyCodeToGrid maps physical keyboard rows and columns accurately', async () => {
  const { mapKeyCodeToGrid } = await import('../src/core/config.js');
  const esc = mapKeyCodeToGrid('Escape');
  assert.equal(esc.row, 0);
  assert.equal(esc.colRatio, 0);

  const q = mapKeyCodeToGrid('KeyQ');
  assert.equal(q.row, 1);
  assert.ok(q.colRatio > 0 && q.colRatio < 0.25);

  const enter = mapKeyCodeToGrid('Enter');
  assert.equal(enter.row, 2);
  assert.equal(enter.colRatio, 1);

  const space = mapKeyCodeToGrid('Space');
  assert.equal(space.row, 3);
  assert.ok(space.colRatio > 0.3 && space.colRatio < 0.7);
});
