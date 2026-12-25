export function createPomodoroState(minutes = 25) {
  const totalSeconds = Math.max(60, Math.round(minutes * 60));
  return {
    durationSeconds: totalSeconds,
    remainingSeconds: totalSeconds,
    running: false,
    phase: minutes <= 10 ? 'break' : 'focus',
    completedCount: 0
  };
}

export function setPomodoroMinutes(state, minutes) {
  const totalSeconds = Math.max(60, Math.round(minutes * 60));
  state.durationSeconds = totalSeconds;
  state.remainingSeconds = totalSeconds;
  state.running = false;
  state.phase = minutes <= 10 ? 'break' : 'focus';
  return state;
}

export function togglePomodoro(state) {
  state.running = !state.running;
  return state;
}

export function resetPomodoro(state) {
  state.remainingSeconds = state.durationSeconds;
  state.running = false;
  return state;
}

export function tickPomodoro(state, dtSeconds) {
  if (!state.running) return { completed: false };
  const dt = Math.max(0, dtSeconds);
  state.remainingSeconds = Math.max(0, state.remainingSeconds - dt);
  if (state.remainingSeconds <= 0) {
    state.running = false;
    state.completedCount += 1;
    return { completed: true };
  }
  return { completed: false };
}

export function formatPomodoroTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  const mm = Math.floor(s / 60);
  const ss = s % 60;
  return String(mm).padStart(2, '0') + ':' + String(ss).padStart(2, '0');
}
