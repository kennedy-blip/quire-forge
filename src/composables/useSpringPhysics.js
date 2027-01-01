// Stack B spring physics: Hooke's law with semi-implicit Euler, a fixed
// 1/240 s timestep accumulator and deltas clamped to 0.1 s.
export const STEP = 1 / 240;
export const MAX_DELTA = 0.1;

export function prefersReducedMotion() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function createSpring(options = {}) {
  const mass = options.mass || 1;
  const damping = options.damping || 18;
  const stiffness = options.stiffness || 170;
  const state = {
    value: options.initial ?? options.target ?? 0,
    target: options.target ?? 0,
    velocity: 0,
    accumulator: 0
  };

  function setTarget(target) {
    state.target = target;
  }

  function tick(delta) {
    if (prefersReducedMotion()) {
      state.value = state.target;
      state.velocity = 0;
      state.accumulator = 0;
      return state.value;
    }
    const clamped = Math.min(Math.max(delta, 0), MAX_DELTA);
    state.accumulator += clamped;
    while (state.accumulator >= STEP) {
      const accel = -(stiffness / mass) * (state.value - state.target) - (damping / mass) * state.velocity;
      state.velocity += accel * STEP;
      state.value += state.velocity * STEP;
      state.accumulator -= STEP;
    }
    return state.value;
  }

  function snapTo(target) {
    state.value = target;
    state.target = target;
    state.velocity = 0;
    state.accumulator = 0;
  }

  return {
    value: () => state.value,
    target: () => state.target,
    setTarget,
    tick,
    snapTo,
    isResting: () => Math.abs(state.value - state.target) < 1e-4 && Math.abs(state.velocity) < 1e-4
  };
}
