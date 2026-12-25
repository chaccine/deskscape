// Gentle Pomodoro & Local Flip Clock Logic
export const DEFAULT_FOCUS_SECONDS = 25 * 60;
export const DEFAULT_BREAK_SECONDS = 5 * 60;

export function createPomodoroState(focusSeconds = DEFAULT_FOCUS_SECONDS) {
  return {
    active: false,
    running: false,
    mode: "focus", // "focus" | "break"
    totalSeconds: focusSeconds,
    remainingSeconds: focusSeconds,
    completedSessions: 0,
    lastCompletedAt: 0
  };
}

export function startPomodoro(state) {
  return {
    ...state,
    active: true,
    running: true
  };
}

export function pausePomodoro(state) {
  return {
    ...state,
    running: false
  };
}

export function togglePomodoro(state) {
  if (!state.active) {
    return {
      ...state,
      active: true,
      running: true,
      remainingSeconds: state.remainingSeconds > 0 ? state.remainingSeconds : state.totalSeconds
    };
  }
  return {
    ...state,
    running: !state.running
  };
}

export function resetPomodoro(state, focusSeconds = DEFAULT_FOCUS_SECONDS) {
  return {
    ...state,
    active: false,
    running: false,
    mode: "focus",
    totalSeconds: focusSeconds,
    remainingSeconds: focusSeconds
  };
}

export function tickPomodoro(state, deltaSeconds = 1) {
  if (!state.active || !state.running) {
    return { state, finished: false };
  }
  const nextRemaining = Math.max(0, state.remainingSeconds - deltaSeconds);
  if (nextRemaining <= 0) {
    const wasFocus = state.mode === "focus";
    const nextMode = wasFocus ? "break" : "focus";
    const nextTotal = nextMode === "focus" ? DEFAULT_FOCUS_SECONDS : DEFAULT_BREAK_SECONDS;
    return {
      state: {
        ...state,
        running: false,
        mode: nextMode,
        totalSeconds: nextTotal,
        remainingSeconds: nextTotal,
        completedSessions: wasFocus ? state.completedSessions + 1 : state.completedSessions,
        lastCompletedAt: Date.now()
      },
      finished: true,
      completedMode: state.mode
    };
  }
  return {
    state: {
      ...state,
      remainingSeconds: nextRemaining
    },
    finished: false
  };
}

export function formatClockDigits(pomodoro, now = new Date()) {
  if (pomodoro && pomodoro.active) {
    const secs = Math.ceil(pomodoro.remainingSeconds);
    const mm = Math.floor(secs / 60);
    const ss = secs % 60;
    return {
      left: String(mm).padStart(2, "0"),
      right: String(ss).padStart(2, "0"),
      label: pomodoro.mode === "focus" ? (pomodoro.running ? "专注中" : "已暂停") : "小憩中",
      isPomodoro: true
    };
  }
  const hh = now.getHours();
  const mm = now.getMinutes();
  return {
    left: String(hh).padStart(2, "0"),
    right: String(mm).padStart(2, "0"),
    label: "当地时间",
    isPomodoro: false
  };
}
