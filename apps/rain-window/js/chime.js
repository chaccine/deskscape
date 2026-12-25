// Damped pendulum physics for interactive Japanese glass wind chime (Furin)
export const CHIME_CONFIG = {
  stiffness: 18.5,      // Restoring spring gravity constant
  damping: 1.45,        // Gentle air resistance damping
  tanzakuStiffness: 11, // Paper strip follows bell with soft lag
  tanzakuDamping: 2.1,
  maxAngle: 0.72,       // Radians (~41 deg)
  ringCooldownMs: 260,
  ambientBreezeAmp: 0.025
};

export function createChimeState() {
  return {
    angle: 0.03,
    angularVelocity: 0,
    tanzakuAngle: 0.04,
    tanzakuVelocity: 0,
    lastRingTimeMs: -1000,
    ringCount: 0,
    shimmer: 0 // 0..1 visual highlight pulse when rung
  };
}

export function impulseChime(state, impulse, nowMs = Date.now()) {
  const clampedImpulse = Math.max(-4.5, Math.min(4.5, impulse));
  state.angularVelocity += clampedImpulse;
  state.tanzakuVelocity += clampedImpulse * 0.7;
  state.shimmer = Math.min(1, state.shimmer + Math.min(1, Math.abs(clampedImpulse) * 0.45));

  const shouldRing =
    Math.abs(clampedImpulse) >= 0.35 &&
    nowMs - state.lastRingTimeMs >= CHIME_CONFIG.ringCooldownMs;

  if (shouldRing) {
    state.lastRingTimeMs = nowMs;
    state.ringCount += 1;
  }
  return shouldRing;
}

export function stepChime(state, dtSec, elapsedSec = 0) {
  const dt = Math.min(0.05, Math.max(0, dtSec));
  // Subtle natural night breeze sway
  const breeze =
    Math.sin(elapsedSec * 0.85) * CHIME_CONFIG.ambientBreezeAmp +
    Math.sin(elapsedSec * 1.9 + 1.2) * CHIME_CONFIG.ambientBreezeAmp * 0.4;

  // Bell pendulum ODE
  const acc =
    -CHIME_CONFIG.stiffness * (state.angle - breeze) -
    CHIME_CONFIG.damping * state.angularVelocity;
  state.angularVelocity += acc * dt;
  state.angle += state.angularVelocity * dt;
  if (state.angle > CHIME_CONFIG.maxAngle) {
    state.angle = CHIME_CONFIG.maxAngle;
    state.angularVelocity *= -0.3;
  } else if (state.angle < -CHIME_CONFIG.maxAngle) {
    state.angle = -CHIME_CONFIG.maxAngle;
    state.angularVelocity *= -0.3;
  }

  // Tanzaku paper strip coupled to bell
  const targetTanzaku = state.angle * 1.25 - state.angularVelocity * 0.08 + breeze * 1.6;
  const tAcc =
    -CHIME_CONFIG.tanzakuStiffness * (state.tanzakuAngle - targetTanzaku) -
    CHIME_CONFIG.tanzakuDamping * state.tanzakuVelocity;
  state.tanzakuVelocity += tAcc * dt;
  state.tanzakuAngle += state.tanzakuVelocity * dt;

  // Visual shimmer decay
  state.shimmer = Math.max(0, state.shimmer - dt * 1.35);
  return state;
}
