// Ember & Tide — shared constants for the whole game.
// One job: every number the other modules agree on lives here.
export const VIEW = { width: 1280, height: 800 };
export const FLOOR_Y = 640;
export const GRAVITY = 0.85;
export const ROUND_TIME = 60;
export const MAX_HP = 100;
export const MAX_METER = 100;
export const ROUNDS_TO_WIN = 2;

// The arena's horizontal bounds for a fighter's centre.
export const ARENA = { left: 90, right: 1190 };

// Fighter body size (used for hit boxes and drawing).
export const BODY = { width: 64, height: 168, crouchHeight: 112 };

// Keyboard controls. P1 on the left hand, P2 on the arrows.
export const CONTROLS = {
  p1: { left: 'KeyA', right: 'KeyD', jump: 'KeyW', down: 'KeyS', jab: 'KeyF', kick: 'KeyG', special: 'KeyH' },
  p2: { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', down: 'ArrowDown', jab: 'Comma', kick: 'Period', special: 'Slash' },
};

// Deterministic random: mulberry32, so a seeded shot renders the same frame every run.
export function seededRandom(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Small helpers shared by the fighting modules.
export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}
export function lerp(a, b, t) {
  return a + (b - a) * t;
}
