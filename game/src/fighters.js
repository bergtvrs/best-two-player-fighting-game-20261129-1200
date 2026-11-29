// Ember & Tide — the two fighters: their looks, stats and state machines.
// One job: what a fighter IS and how it moves; hits are resolved in main.js.
import { ARENA, BODY, FLOOR_Y, GRAVITY, MAX_HP, MAX_METER, clamp } from './config.js';
import { MOVES } from './moves.js';

export const FIGHTER_DEFS = {
  ember: {
    id: 'ember',
    name: 'EMBER',
    title: 'The Firebrand',
    main: '#ff5a1f',
    dark: '#c22e00',
    light: '#ffb347',
    glow: '#ff8c42',
    hair: 'flame',
    walkSpeed: 4.6,
    jumpSpeed: 15.5,
    weight: 1.0,
    blurb: 'Fast fists, burning rush. Jab chains into fire.',
  },
  tide: {
    id: 'tide',
    name: 'TIDE',
    title: 'The Wave Crash',
    main: '#1fb6c9',
    dark: '#0a5e7a',
    light: '#7fe7f2',
    glow: '#3fd2e0',
    hair: 'wave',
    walkSpeed: 3.9,
    jumpSpeed: 14.5,
    weight: 1.12,
    blurb: 'Long reach, heavy tide. Kick keeps you at arm’s length.',
  },
};

// States a fighter can be in. Attack states come from moves.js.
export const STATES = {
  IDLE: 'idle',
  WALK: 'walk',
  JUMP: 'jump',
  CROUCH: 'crouch',
  BLOCK: 'block',
  JAB: 'jab',
  KICK: 'kick',
  SPECIAL: 'special',
  AIR_KICK: 'airkick',
  HIT: 'hit',
  BLOCKSTUN: 'blockstun',
  KO: 'ko',
  WIN: 'win',
  INTRO: 'intro',
};

export function createFighter(defId, x, facing) {
  const def = FIGHTER_DEFS[defId];
  return {
    def,
    defId,
    x,
    y: FLOOR_Y,
    vx: 0,
    vy: 0,
    facing, // 1 faces right, -1 faces left
    hp: MAX_HP,
    meter: 0,
    roundsWon: 0,
    state: STATES.INTRO,
    stateT: 0,
    walkPhase: 0,
    attack: null, // current move record from moves.js
    hasHit: false,
    blocking: false,
    crouching: false,
    onGround: true,
    ko: false,
    specialCooldown: 0,
    flash: 0, // white hit flash, frames left
  };
}

export function resetFighterForRound(f, x, facing) {
  f.x = x;
  f.y = FLOOR_Y;
  f.vx = 0;
  f.vy = 0;
  f.facing = facing;
  f.hp = MAX_HP;
  f.meter = 0;
  f.state = STATES.INTRO;
  f.stateT = 0;
  f.attack = null;
  f.hasHit = false;
  f.blocking = false;
  f.crouching = false;
  f.onGround = true;
  f.ko = false;
  f.specialCooldown = 0;
  f.flash = 0;
}

// Can this fighter take a new action right now?
export function isActionable(f) {
  return f.state === STATES.IDLE || f.state === STATES.WALK || f.state === STATES.CROUCH || f.state === STATES.BLOCK;
}

export function isAttacking(f) {
  return f.state === STATES.JAB || f.state === STATES.KICK || f.state === STATES.SPECIAL || f.state === STATES.AIR_KICK;
}

export function isBlocking(f) {
  return f.state === STATES.BLOCK || f.state === STATES.BLOCKSTUN;
}

// The fighter's body box, for hit tests. Crouching is shorter.
export function bodyBox(f) {
  const h = f.crouching || f.state === STATES.KO ? BODY.crouchHeight : BODY.height;
  return { x: f.x - BODY.width / 2, y: f.y - h, w: BODY.width, h };
}

export function startMove(f, move) {
  f.attack = move;
  f.state = move.state;
  f.stateT = 0;
  f.hasHit = false;
  f.vx = 0;
}

export function setState(f, state) {
  if (f.state !== state) {
    f.state = state;
    f.stateT = 0;
  }
}

// One physics + state-timer tick. Input is applied by main.js through applyPad.
export function tickFighter(f) {
  f.stateT += 1;
  if (f.flash > 0) f.flash -= 1;
  if (f.specialCooldown > 0) f.specialCooldown -= 1;

  // Gravity and floor.
  if (!f.onGround || f.vy !== 0) {
    f.vy += GRAVITY;
    f.y += f.vy;
    if (f.y >= FLOOR_Y) {
      f.y = FLOOR_Y;
      f.vy = 0;
      f.onGround = true;
      if (f.state === STATES.JUMP || f.state === STATES.AIR_KICK) setState(f, STATES.IDLE);
    } else {
      f.onGround = false;
    }
  }

  f.x += f.vx;
  f.x = clamp(f.x, ARENA.left, ARENA.right);

  // Attack states end on their own timer.
  if (isAttacking(f) && f.attack) {
    const total = f.attack.startup + f.attack.active + f.attack.recovery;
    if (f.stateT >= total) {
      f.attack = null;
      setState(f, f.onGround ? STATES.IDLE : STATES.JUMP);
    }
  }
  if (f.state === STATES.HIT && f.stateT >= f.hitStun) setState(f, STATES.IDLE);
  if (f.state === STATES.BLOCKSTUN && f.stateT >= f.blockStun) setState(f, STATES.IDLE);
  if (f.state === STATES.INTRO && f.stateT >= 45) setState(f, STATES.IDLE);

  if (f.state === STATES.WALK) f.walkPhase += 0.22;
}

// Read a pad (keyboard or CPU) and steer a fighter that may act.
export function applyPad(f, pad, foe) {
  if (f.ko) return;
  const toward = foe.x > f.x ? 1 : -1;
  const away = -toward;
  // Blocking: hold away from the foe, or hold down.
  const wantBlock = (pad.left && away === -1) || (pad.right && away === 1) || pad.down;
  f.blocking = wantBlock && f.onGround && isActionable(f);
  f.crouching = pad.down && f.onGround && !isAttacking(f);

  if (!isActionable(f)) {
    // In the air only an air kick is allowed.
    if ((f.state === STATES.JUMP) && pad.kick && !f.attack) {
      startMove(f, MOVES.airkick);
    }
    return;
  }

  if (pad.jump && f.onGround) {
    f.vy = -f.def.jumpSpeed;
    f.onGround = false;
    setState(f, STATES.JUMP);
    f.vx = 0;
    return;
  }
  if (pad.special && f.meter >= 50 && f.specialCooldown <= 0 && f.onGround) {
    startMove(f, MOVES.special);
    return;
  }
  if (pad.jab && f.onGround) {
    startMove(f, MOVES.jab);
    return;
  }
  if (pad.kick && f.onGround) {
    startMove(f, MOVES.kick);
    return;
  }

  // Movement.
  let move = 0;
  if (pad.left) move -= 1;
  if (pad.right) move += 1;
  if (f.blocking || f.crouching) {
    f.vx = 0;
    setState(f, f.blocking ? STATES.BLOCK : STATES.CROUCH);
  } else if (move !== 0) {
    f.vx = move * f.def.walkSpeed;
    setState(f, STATES.WALK);
  } else {
    f.vx = 0;
    setState(f, STATES.IDLE);
  }
}

// Face the foe while idle or walking.
export function faceFoe(f, foe) {
  if (isActionable(f) || f.state === STATES.JUMP) {
    f.facing = foe.x >= f.x ? 1 : -1;
  }
}

// Damage a fighter: blocked hits chip, clean hits hurt, knock back and stun.
export function applyHit(victim, move, attacker) {
  const blocked = victim.blocking && victim.onGround && !isAttacking(victim);
  const dir = attacker.x <= victim.x ? 1 : -1;
  if (blocked) {
    victim.hp = Math.max(0, victim.hp - move.chip);
    victim.meter = clamp(victim.meter + 4, 0, MAX_METER);
    victim.blockStun = 10;
    victim.vx = dir * 2;
    setState(victim, STATES.BLOCKSTUN);
  } else {
    victim.hp = Math.max(0, victim.hp - move.damage);
    victim.meter = clamp(victim.meter + 8, 0, MAX_METER);
    victim.hitStun = 12 + Math.floor(move.damage / 2);
    victim.vx = dir * move.knockback;
    victim.flash = 4;
    if (victim.hp <= 0) {
      victim.ko = true;
      victim.attack = null;
      setState(victim, STATES.KO);
      victim.vx = dir * 7;
    } else {
      victim.attack = null;
      setState(victim, STATES.HIT);
    }
  }
  attacker.meter = clamp(attacker.meter + 10, 0, MAX_METER);
  return blocked;
}
