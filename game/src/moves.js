// Ember & Tide — moves: the attack data, projectiles and hit-box tests.
// One job: what each move does and whether it connects; state lives in fighters.js.
import { BODY, clamp } from './config.js';

// Every grounded move, keyed by the state it starts. Air kick is built inline in fighters.js.
export const MOVES = {
  jab: {
    state: 'jab', startup: 4, active: 4, recovery: 8,
    range: 78, height: 132, damage: 6, hitstop: 5, knockback: 3, chip: 1,
    label: 'Jab',
  },
  kick: {
    state: 'kick', startup: 8, active: 5, recovery: 14,
    range: 112, height: 96, damage: 10, hitstop: 7, knockback: 6, chip: 2,
    label: 'Roundhouse',
  },
  special: {
    state: 'special', startup: 14, active: 2, recovery: 20,
    range: 0, height: 0, damage: 0, hitstop: 0, knockback: 0, chip: 0,
    label: 'Special',
  },
  airkick: {
    state: 'airkick', startup: 3, active: 8, recovery: 0,
    range: 84, height: 110, damage: 9, hitstop: 6, knockback: 5, chip: 1,
    label: 'Dive Kick',
  },
};

// Is this move in its active (hitting) frames right now?
export function isMoveActive(move, stateT) {
  return stateT >= move.startup && stateT < move.startup + move.active;
}

// The attack's reach box, in world space, from the attacker's centre.
export function attackBox(attacker, move) {
  const reach = move.range;
  const x = attacker.facing === 1 ? attacker.x + BODY.width / 2 - 6 : attacker.x - BODY.width / 2 + 6 - reach;
  const top = attacker.y - move.height;
  return { x, y: top, w: reach, h: move.height };
}

export function boxesOverlap(a, b) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

// --- Projectiles: the special moves. A fireball for Ember, a wave for Tide. ---

export function spawnSpecial(owner) {
  const speed = 9;
  return {
    owner,
    kind: owner.defId, // 'ember' = fireball, 'tide' = wave
    x: owner.x + owner.facing * 70,
    y: owner.y - 118,
    vx: owner.facing * speed,
    damage: 14,
    chip: 3,
    hitstop: 9,
    knockback: 8,
    radius: 26,
    alive: true,
    age: 0,
  };
}

export function tickProjectiles(projectiles) {
  for (const p of projectiles) {
    p.x += p.vx;
    p.age += 1;
    if (p.x < -60 || p.x > 1340 || p.age > 240) p.alive = false;
  }
  return projectiles.filter((p) => p.alive);
}

// A projectile's circle against a fighter's body box.
export function projectileHitsFighter(p, f) {
  const top = f.y - (f.crouching ? BODY.crouchHeight : BODY.height);
  const cx = clamp(p.x, f.x - BODY.width / 2, f.x + BODY.width / 2);
  const cy = clamp(p.y, top, f.y);
  const dx = p.x - cx;
  const dy = p.y - cy;
  return dx * dx + dy * dy < p.radius * p.radius;
}
