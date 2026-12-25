// Gentle Pomodoro / focus timer state machine
export const TIMER_MODES = {
  focus: { id: "focus", label: "专注", durationSec: 25 * 60 },
  shortBreak: { id: "shortBreak", label: "小憩", durationSec: 5 * 60 },
  longBreak: { id: "longBreak", label: "深休", durationSec: 15 * 60 }
};

export function createTimerState(mode = "focus") {
  const cfg = TIMER_MODES[mode] || TIMER_MODES.focus;
  return {
    mode: cfg.id,
    remainingSec: cfg.durationSec,
    totalSec: cfg.durationSec,
    running: false,
    completedFocusCount: 0
  };
}

export function setTimerMode(state, mode) {
  const cfg = TIMER_MODES[mode] || TIMER_MODES.focus;
  state.mode = cfg.id;
  state.totalSec = cfg.durationSec;
  state.remainingSec = cfg.durationSec;
  state.running = false;
  return state;
}

export function stepTimer(state, dtSec) {
  if (!state.running) return { finished: false };
  state.remainingSec = Math.max(0, state.remainingSec - Math.max(0, dtSec));
  if (state.remainingSec <= 0) {
    state.running = false;
    if (state.mode === "focus") {
      state.completedFocusCount += 1;
    }
    return { finished: true };
  }
  return { finished: false };
}

export function formatTimeMMSS(totalSec) {
  const s = Math.max(0, Math.ceil(totalSec));
  const mm = String(Math.floor(s / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return `${mm}:${ss}`;
}
