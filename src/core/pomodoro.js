const STORAGE_KEY = 'deskscape.pomodoro.stats.v1';

export const POMODORO_MODES = {
  '25/5': { id: '25/5', label: '25 / 5', focusMin: 25, breakMin: 5 },
  '50/10': { id: '50/10', label: '50 / 10', focusMin: 50, breakMin: 10 },
  custom: { id: 'custom', label: '自定义', focusMin: 30, breakMin: 5 }
};

export function clampMinutes(value, min = 1, max = 180, fallback = 25) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function formatDateKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatClock(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getDefaultStorage() {
  try {
    if (typeof globalThis !== 'undefined' && globalThis.localStorage) {
      return globalThis.localStorage;
    }
  } catch {
    // ignore
  }
  return null;
}

export class PomodoroTimer {
  constructor(options = {}) {
    this.storage = options.storage !== undefined ? options.storage : getDefaultStorage();
    this.now = typeof options.now === 'function' ? options.now : () => new Date();
    this.onChange = typeof options.onChange === 'function' ? options.onChange : () => {};
    this.onPhaseComplete = typeof options.onPhaseComplete === 'function' ? options.onPhaseComplete : () => {};

    this.mode = '25/5';
    this.focusMin = 25;
    this.breakMin = 5;
    this.phase = 'focus'; // 'focus' | 'break'
    this.status = 'idle'; // 'idle' | 'running' | 'paused'
    this.remainingSec = this.focusMin * 60;
    this.totalSec = this.focusMin * 60;
    this.stats = this._loadStats();
  }

  _loadStats() {
    const today = formatDateKey(this.now());
    const empty = { date: today, completedCount: 0, focusedMinutes: 0 };
    if (!this.storage) return empty;
    try {
      const raw = this.storage.getItem(STORAGE_KEY);
      if (!raw) return empty;
      const parsed = JSON.parse(raw);
      if (!parsed || parsed.date !== today) return empty;
      return {
        date: today,
        completedCount: Math.max(0, Math.floor(Number(parsed.completedCount) || 0)),
        focusedMinutes: Math.max(0, Math.floor(Number(parsed.focusedMinutes) || 0))
      };
    } catch {
      return empty;
    }
  }

  _saveStats() {
    if (!this.storage) return;
    try {
      this.storage.setItem(STORAGE_KEY, JSON.stringify(this.stats));
    } catch {
      // ignore quota / privacy errors
    }
  }

  _ensureTodayStats() {
    const today = formatDateKey(this.now());
    if (this.stats.date !== today) {
      this.stats = { date: today, completedCount: 0, focusedMinutes: 0 };
      this._saveStats();
    }
  }

  getState() {
    this._ensureTodayStats();
    const progress = this.totalSec > 0
      ? Math.min(1, Math.max(0, 1 - this.remainingSec / this.totalSec))
      : 0;
    return {
      mode: this.mode,
      focusMin: this.focusMin,
      breakMin: this.breakMin,
      phase: this.phase,
      status: this.status,
      remainingSec: this.remainingSec,
      totalSec: this.totalSec,
      formatted: formatClock(this.remainingSec),
      progress,
      stats: { ...this.stats }
    };
  }

  setMode(mode, customFocus, customBreak) {
    if (mode === '25/5' || mode === '50/10') {
      this.mode = mode;
      this.focusMin = POMODORO_MODES[mode].focusMin;
      this.breakMin = POMODORO_MODES[mode].breakMin;
    } else {
      this.mode = 'custom';
      this.focusMin = clampMinutes(customFocus ?? this.focusMin, 1, 180, 30);
      this.breakMin = clampMinutes(customBreak ?? this.breakMin, 1, 60, 5);
    }
    this.phase = 'focus';
    this.status = 'idle';
    this.totalSec = this.focusMin * 60;
    this.remainingSec = this.totalSec;
    this.onChange(this.getState());
    return this.getState();
  }

  start() {
    if (this.status === 'running') return this.getState();
    this.status = 'running';
    this.onChange(this.getState());
    return this.getState();
  }

  pause() {
    if (this.status !== 'running') return this.getState();
    this.status = 'paused';
    this.onChange(this.getState());
    return this.getState();
  }

  toggle() {
    return this.status === 'running' ? this.pause() : this.start();
  }

  reset() {
    this.status = 'idle';
    this.totalSec = (this.phase === 'focus' ? this.focusMin : this.breakMin) * 60;
    this.remainingSec = this.totalSec;
    this.onChange(this.getState());
    return this.getState();
  }

  switchPhase(nextPhase) {
    this.phase = nextPhase === 'break' || nextPhase === 'focus'
      ? nextPhase
      : (this.phase === 'focus' ? 'break' : 'focus');
    this.status = 'idle';
    this.totalSec = (this.phase === 'focus' ? this.focusMin : this.breakMin) * 60;
    this.remainingSec = this.totalSec;
    this.onChange(this.getState());
    return this.getState();
  }

  tick(deltaSec = 1) {
    if (this.status !== 'running') return this.getState();
    const step = Math.max(0, Number(deltaSec) || 0);
    if (step <= 0) return this.getState();

    this.remainingSec = Math.max(0, this.remainingSec - step);
    if (this.remainingSec === 0) {
      const completedPhase = this.phase;
      this._ensureTodayStats();
      if (completedPhase === 'focus') {
        this.stats.completedCount += 1;
        this.stats.focusedMinutes += this.focusMin;
        this._saveStats();
      }
      this.phase = completedPhase === 'focus' ? 'break' : 'focus';
      this.status = 'idle';
      this.totalSec = (this.phase === 'focus' ? this.focusMin : this.breakMin) * 60;
      this.remainingSec = this.totalSec;
      const state = this.getState();
      this.onPhaseComplete({ completedPhase, state });
      this.onChange(state);
      return state;
    }

    const state = this.getState();
    this.onChange(state);
    return state;
  }
}
