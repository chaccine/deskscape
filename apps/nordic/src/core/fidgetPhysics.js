export function createNewtonCradleState(ballCount = 5) {
  return {
    ballCount,
    phase: 0,
    amplitude: 0,
    frequency: 4.6,
    damping: 0.42,
    lastSign: 0,
    angles: new Array(ballCount).fill(0)
  };
}

export function strikeNewtonCradle(state, impulse = 0.58) {
  state.amplitude = Math.min(0.72, Math.max(state.amplitude, 0) + impulse);
  if (state.amplitude > 0.72) state.amplitude = 0.72;
  // Start swinging from left side release
  if (state.amplitude === impulse) {
    state.phase = Math.PI * 0.5;
    state.lastSign = 1;
  }
  return state;
}

export function stepNewtonCradle(state, dt) {
  const clampedDt = Math.max(0, Math.min(0.05, dt));
  let clackIntensity = 0;

  if (state.amplitude < 0.004) {
    state.amplitude = 0;
    state.angles.fill(0);
    return { clackIntensity: 0, active: false };
  }

  state.phase += state.frequency * clampedDt;
  state.amplitude *= Math.exp(-state.damping * clampedDt);

  const swing = Math.sin(state.phase) * state.amplitude;
  const sign = swing >= 0 ? 1 : -1;

  if (state.lastSign !== 0 && sign !== state.lastSign) {
    // Passed center collision
    clackIntensity = Math.min(1, state.amplitude / 0.65);
  }
  state.lastSign = sign;

  state.angles.fill(0);
  if (swing >= 0) {
    // Rightmost ball swings out
    state.angles[state.ballCount - 1] = swing;
    if (state.ballCount >= 3) {
      state.angles[state.ballCount - 2] = swing * 0.06;
    }
  } else {
    // Leftmost ball swings out
    state.angles[0] = swing;
    if (state.ballCount >= 3) {
      state.angles[1] = swing * 0.06;
    }
  }

  return { clackIntensity, active: true };
}

export function createSpinningTopState() {
  return {
    spinAngle: 0,
    omega: 0,
    precessionAngle: 0,
    tilt: 0.24,
    restTilt: 0.24,
    maxOmega: 26,
    damping: 0.26
  };
}

export function flickSpinningTop(state, boost = 18) {
  state.omega = Math.min(state.maxOmega, state.omega + boost);
  return state;
}

export function stepSpinningTop(state, dt) {
  const clampedDt = Math.max(0, Math.min(0.05, dt));
  if (state.omega <= 0.08) {
    state.omega = 0;
    state.tilt += (state.restTilt - state.tilt) * Math.min(1, clampedDt * 4.5);
    return { active: false, speedRatio: 0 };
  }

  state.omega = Math.max(0, state.omega * Math.exp(-state.damping * clampedDt) - 0.18 * clampedDt);
  state.spinAngle = (state.spinAngle + state.omega * clampedDt) % (Math.PI * 2);

  const speedRatio = Math.min(1, state.omega / state.maxOmega);
  // High speed -> nearly upright; low speed -> gentle wobble precession
  const targetTilt = (1 - speedRatio) * (1 - speedRatio) * state.restTilt + 0.015;
  state.tilt += (targetTilt - state.tilt) * Math.min(1, clampedDt * 6);
  state.precessionAngle = (state.precessionAngle + (2.4 + (1 - speedRatio) * 3.8) * clampedDt) % (Math.PI * 2);

  return { active: true, speedRatio };
}
