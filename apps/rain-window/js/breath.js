// 4-7-8 Guided Breathing state machine (Inhale 4s, Hold 7s, Exhale 8s)
export const BREATH_PHASES = [
  { id: "inhale", label: "缓缓吸气", hint: "用鼻轻吸", durationSec: 4 },
  { id: "hold", label: "轻柔屏息", hint: "感受宁静", durationSec: 7 },
  { id: "exhale", label: "慢慢呼气", hint: "释放紧绷", durationSec: 8 }
];

export const BREATH_CYCLE_SEC = BREATH_PHASES.reduce((s, p) => s + p.durationSec, 0); // 19s

export function createBreathState() {
  return {
    active: false,
    elapsedSec: 0,
    phaseIndex: 0,
    completedCycles: 0
  };
}

export function toggleBreath(state, forceValue) {
  const next = typeof forceValue === "boolean" ? forceValue : !state.active;
  state.active = next;
  if (next) {
    state.elapsedSec = 0;
    state.phaseIndex = 0;
  }
  return state;
}

export function getBreathSnapshot(elapsedSec) {
  const safe = Math.max(0, elapsedSec);
  const completedCycles = Math.floor(safe / BREATH_CYCLE_SEC);
  const inCycle = safe % BREATH_CYCLE_SEC;

  let acc = 0;
  for (let i = 0; i < BREATH_PHASES.length; i++) {
    const p = BREATH_PHASES[i];
    if (inCycle < acc + p.durationSec || i === BREATH_PHASES.length - 1) {
      const localElapsed = inCycle - acc;
      const progress = Math.max(0, Math.min(1, localElapsed / p.durationSec));
      const remainingSec = Math.max(0, p.durationSec - localElapsed);

      // Smooth cosine easing for halo radius (0.42 -> 1.0 -> 0.42)
      let scale = 0.42;
      if (p.id === "inhale") {
        const eased = 0.5 - 0.5 * Math.cos(progress * Math.PI);
        scale = 0.42 + eased * 0.58;
      } else if (p.id === "hold") {
        // Gentle subtle pulse while holding
        scale = 1.0 + Math.sin(progress * Math.PI * 2) * 0.018;
      } else {
        const eased = 0.5 - 0.5 * Math.cos(progress * Math.PI);
        scale = 1.0 - eased * 0.58;
      }

      return {
        phaseIndex: i,
        phase: p,
        progress,
        remainingSec,
        scale,
        completedCycles
      };
    }
    acc += p.durationSec;
  }
}

export function stepBreath(state, dtSec) {
  if (!state.active) {
    return {
      active: false,
      phaseChanged: false,
      snapshot: getBreathSnapshot(0)
    };
  }
  const prevPhase = state.phaseIndex;
  state.elapsedSec += Math.max(0, dtSec);
  const snapshot = getBreathSnapshot(state.elapsedSec);
  const phaseChanged = snapshot.phaseIndex !== prevPhase;
  state.phaseIndex = snapshot.phaseIndex;
  state.completedCycles = snapshot.completedCycles;
  return { active: true, phaseChanged, snapshot };
}
