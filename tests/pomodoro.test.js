import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PomodoroTimer,
  clampMinutes,
  formatClock,
  formatDateKey
} from '../src/core/pomodoro.js';

function createMemoryStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem(k) { return map.has(k) ? map.get(k) : null; },
    setItem(k, v) { map.set(k, String(v)); },
    removeItem(k) { map.delete(k); }
  };
}

test('formatClock formats seconds into MM:SS with floor and zero floor', () => {
  assert.equal(formatClock(1500), '25:00');
  assert.equal(formatClock(65), '01:05');
  assert.equal(formatClock(0), '00:00');
  assert.equal(formatClock(-15), '00:00');
  assert.equal(formatClock(NaN), '00:00');
});

test('clampMinutes enforces bounds and fallback', () => {
  assert.equal(clampMinutes(25, 1, 180, 25), 25);
  assert.equal(clampMinutes(0, 1, 180, 25), 1);
  assert.equal(clampMinutes(300, 1, 180, 25), 180);
  assert.equal(clampMinutes('abc', 1, 180, 30), 30);
});

test('PomodoroTimer starts in 25/5 idle focus state', () => {
  const timer = new PomodoroTimer({ storage: createMemoryStorage() });
  const s = timer.getState();
  assert.equal(s.mode, '25/5');
  assert.equal(s.phase, 'focus');
  assert.equal(s.status, 'idle');
  assert.equal(s.remainingSec, 1500);
  assert.equal(s.formatted, '25:00');
  assert.equal(s.progress, 0);
});

test('start, pause, toggle and reset transition state machine accurately', () => {
  const timer = new PomodoroTimer({ storage: createMemoryStorage() });
  assert.equal(timer.start().status, 'running');
  timer.tick(30);
  assert.equal(timer.getState().remainingSec, 1470);
  assert.equal(timer.pause().status, 'paused');
  timer.tick(30); // paused should not advance
  assert.equal(timer.getState().remainingSec, 1470);
  assert.equal(timer.toggle().status, 'running');
  assert.equal(timer.reset().status, 'idle');
  assert.equal(timer.getState().remainingSec, 1500);
});

test('tick calculates progress accurately during focus session', () => {
  const timer = new PomodoroTimer({ storage: createMemoryStorage() });
  timer.setMode('custom', 10, 2);
  timer.start();
  const s = timer.tick(300);
  assert.equal(s.remainingSec, 300);
  assert.equal(s.progress, 0.5);
  assert.equal(s.formatted, '05:00');
});

test('completing a focus phase increments stats, persists, and switches to break', () => {
  const storage = createMemoryStorage();
  const fixedDate = new Date('2026-12-25T10:00:00+08:00');
  let completedEvent = null;
  const timer = new PomodoroTimer({
    storage,
    now: () => fixedDate,
    onPhaseComplete: (e) => { completedEvent = e; }
  });
  timer.setMode('custom', 15, 5);
  timer.start();
  const s = timer.tick(900);

  assert.ok(completedEvent);
  assert.equal(completedEvent.completedPhase, 'focus');
  assert.equal(s.phase, 'break');
  assert.equal(s.status, 'idle');
  assert.equal(s.remainingSec, 300);
  assert.equal(s.stats.completedCount, 1);
  assert.equal(s.stats.focusedMinutes, 15);

  // Verify persistence in storage
  const timer2 = new PomodoroTimer({ storage, now: () => fixedDate });
  assert.equal(timer2.getState().stats.completedCount, 1);
  assert.equal(timer2.getState().stats.focusedMinutes, 15);
});

test('completing a break phase returns to focus without inflating focus stats', () => {
  const storage = createMemoryStorage();
  const timer = new PomodoroTimer({ storage });
  timer.switchPhase('break');
  timer.start();
  const s = timer.tick(300);
  assert.equal(s.phase, 'focus');
  assert.equal(s.remainingSec, 1500);
  assert.equal(s.stats.completedCount, 0);
  assert.equal(s.stats.focusedMinutes, 0);
});

test('setMode supports 50/10 and clamped custom durations', () => {
  const timer = new PomodoroTimer({ storage: createMemoryStorage() });
  const s50 = timer.setMode('50/10');
  assert.equal(s50.focusMin, 50);
  assert.equal(s50.breakMin, 10);
  assert.equal(s50.remainingSec, 3000);

  const sCustom = timer.setMode('custom', 500, 0);
  assert.equal(sCustom.mode, 'custom');
  assert.equal(sCustom.focusMin, 180);
  assert.equal(sCustom.breakMin, 1);
});

test('daily stats reset automatically when the calendar date changes', () => {
  const storage = createMemoryStorage();
  let current = new Date('2026-12-25T23:50:00+08:00');
  const timer = new PomodoroTimer({ storage, now: () => current });
  timer.setMode('custom', 10, 5);
  timer.start();
  timer.tick(600);
  assert.equal(timer.getState().stats.completedCount, 1);

  current = new Date('2026-12-26T00:05:00+08:00');
  const nextDayState = timer.getState();
  assert.equal(nextDayState.stats.date, formatDateKey(current));
  assert.equal(nextDayState.stats.completedCount, 0);
  assert.equal(nextDayState.stats.focusedMinutes, 0);
});

test('corrupted JSON in storage is handled gracefully without throwing', () => {
  const storage = createMemoryStorage({ 'deskscape.pomodoro.stats.v1': '{broken-json' });
  const timer = new PomodoroTimer({ storage });
  assert.equal(timer.getState().stats.completedCount, 0);
  assert.equal(timer.getState().stats.focusedMinutes, 0);
});

test('switchPhase toggles between focus and break and resets timer', () => {
  const timer = new PomodoroTimer({ storage: createMemoryStorage() });
  timer.start();
  timer.tick(100);
  const b = timer.switchPhase();
  assert.equal(b.phase, 'break');
  assert.equal(b.status, 'idle');
  assert.equal(b.remainingSec, 300);

  const f = timer.switchPhase();
  assert.equal(f.phase, 'focus');
  assert.equal(f.remainingSec, 1500);
});

test('tick ignores non-positive delta values while running', () => {
  const timer = new PomodoroTimer({ storage: createMemoryStorage() });
  timer.start();
  timer.tick(0);
  timer.tick(-10);
  assert.equal(timer.getState().remainingSec, 1500);
});
