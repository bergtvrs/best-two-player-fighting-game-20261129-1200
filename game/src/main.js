// Ember & Tide — the game loop: modes, rounds, hits, and the frame tick.
// One job: run the match. Drawing lives in render.js, fighters in fighters.js.
import { FLOOR_Y, MAX_METER, ROUND_TIME, ROUNDS_TO_WIN, VIEW } from './config.js';
import { Input, emptyPad, readQuery } from './input.js';
import {
  STATES,
  applyHit,
  applyPad,
  bodyBox,
  createFighter,
  faceFoe,
  isAttacking,
  resetFighterForRound,
  setState,
  startMove,
  tickFighter,
} from './fighters.js';
import { MOVES, attackBox, boxesOverlap, isMoveActive, projectileHitsFighter, spawnSpecial, tickProjectiles } from './moves.js';
import { drawGame } from './render.js';
import { applyShot } from './shots.js';
import { SoundBank } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = new Input();
input.attach(canvas);
const sounds = new SoundBank();
const query = readQuery();

// --- the whole game state in one object --------------------------------------
const game = {
  mode: 'title', // title | select | fight | ko | winner
  round: 1,
  timer: ROUND_TIME,
  timerFrames: 0,
  fighters: [createFighter('ember', 420, 1), createFighter('tide', 860, -1)],
  projectiles: [],
  sparks: [],
  hitstop: 0,
  slowmo: 0,
  shake: 0,
  banner: null,
  winner: null,
  cpu: false,
  time: 0,
  frame: 0,
  paused: false,
  koT: 0,
  select: { p1: 'ember', p2: 'tide', p1Done: false, p2Done: false },
};

function other(i) {
  return game.fighters[1 - i];
}

function addSpark(x, y, color) {
  game.sparks.push({ x, y, color, life: 16, maxLife: 16, seed: Math.random() * Math.PI * 2 });
}

function showBanner(text, sub, color) {
  game.banner = { text, sub: sub || null, color: color || '#ffffff', t: 0 };
}

// --- rounds -------------------------------------------------------------------

function startRound() {
  const [p1, p2] = game.fighters;
  resetFighterForRound(p1, 420, 1);
  resetFighterForRound(p2, 860, -1);
  game.projectiles = [];
  game.sparks = [];
  game.timer = ROUND_TIME;
  game.timerFrames = 0;
  game.hitstop = 0;
  game.slowmo = 0;
  game.mode = 'fight';
  showBanner(`ROUND ${game.round}`, null, '#ffca6a');
  sounds.round();
}

function startFight() {
  game.fighters = [
    createFighter(game.select.p1, 420, 1),
    createFighter(game.select.p2, 860, -1),
  ];
  game.round = 1;
  game.winner = null;
  game.banner = null;
  startRound();
}

function endRound(winnerIndex) {
  const winner = game.fighters[winnerIndex];
  const loser = other(winnerIndex);
  winner.roundsWon += 1;
  setState(winner, STATES.WIN);
  game.mode = 'roundEnd';
  game.koT = 0;
  if (winner.roundsWon >= ROUNDS_TO_WIN) {
    game.winner = winner;
    game.mode = 'winner';
    game.banner = null;
    sounds.win();
  } else {
    game.round += 1;
  }
}

function timeUp() {
  const [p1, p2] = game.fighters;
  if (p1.hp === p2.hp) {
    // A drawn round is replayed, not awarded.
    startRound();
    return;
  }
  const winnerIndex = p1.hp > p2.hp ? 0 : 1;
  const loser = other(winnerIndex);
  loser.hp = 0;
  loser.ko = true;
  setState(loser, STATES.KO);
  game.mode = 'ko';
  game.koT = 0;
  showBanner('TIME UP', `${game.fighters[winnerIndex].def.name} TAKES THE ROUND`, '#ffca6a');
}

// --- combat -------------------------------------------------------------------

function resolveStrikes() {
  const [p1, p2] = game.fighters;
  const pairs = [[p1, p2], [p2, p1]];
  for (const [attacker, victim] of pairs) {
    if (!isAttacking(attacker) || !attacker.attack || attacker.hasHit) continue;
    if (attacker.attack.state === 'special') continue; // the projectile does the hitting
    if (!isMoveActive(attacker.attack, attacker.stateT)) continue;
    const box = attackBox(attacker, attacker.attack);
    if (!boxesOverlap(box, bodyBox(victim))) continue;
    attacker.hasHit = true;
    const blocked = applyHit(victim, attacker.attack, attacker);
    const hx = victim.x - victim.facing * 30;
    const hy = victim.y - 120;
    addSpark(hx, hy, blocked ? '#9adcff' : '#ffd23e');
    game.hitstop = attacker.attack.hitstop;
    game.shake = blocked ? 3 : 6;
    if (blocked) sounds.block();
    else sounds.hit();
    if (victim.ko) onKnockout(attacker);
  }
}

function resolveProjectiles() {
  for (const p of game.projectiles) {
    if (!p.alive) continue;
    const victim = game.fighters.find((f) => f !== p.owner);
    if (projectileHitsFighter(p, victim)) {
      p.alive = false;
      const move = { damage: p.damage, chip: p.chip, hitstop: p.hitstop, knockback: p.knockback };
      const blocked = applyHit(victim, move, p.owner);
      addSpark(p.x, p.y, blocked ? '#9adcff' : p.kind === 'ember' ? '#ff7a1a' : '#3fd2e0');
      game.hitstop = p.hitstop;
      game.shake = 7;
      if (blocked) sounds.block();
      else sounds.hit();
      if (victim.ko) onKnockout(p.owner);
    }
  }
  game.projectiles = tickProjectiles(game.projectiles);
}

function onKnockout(attacker) {
  game.mode = 'ko';
  game.koT = 0;
  game.slowmo = 55;
  showBanner('K.O.', `${attacker.def.name} TAKES ROUND ${game.round}`, '#ff3b30');
  sounds.ko();
}

// --- CPU driver for player 2 (optional mode, toggled on the select screen) -----
function cpuPad(f, foe) {
  const pad = emptyPad();
  const dist = Math.abs(foe.x - f.x);
  const towardRight = foe.x > f.x;
  if (dist > 140) {
    pad[towardRight ? 'right' : 'left'] = true;
    if (Math.random() < 0.008) pad.jump = true;
  } else {
    const roll = Math.random();
    if (roll < 0.06) pad.jab = true;
    else if (roll < 0.10) pad.kick = true;
    else if (roll < 0.12 && f.meter >= 50 && f.specialCooldown <= 0) pad.special = true;
    else if (roll < 0.18) pad.down = true;
    else if (roll < 0.22) pad.jump = true;
  }
  return pad;
}

// --- one fixed tick -------------------------------------------------------------

function step(pad1, pad2) {
  game.frame += 1;
  game.time += 1;
  if (game.banner) game.banner.t += 1;
  for (const s of game.sparks) s.life -= 1;
  game.sparks = game.sparks.filter((s) => s.life > 0);
  if (game.shake > 0) game.shake = Math.max(0, game.shake - 0.6);

  if (game.mode === 'title') {
    if (input.confirmPressed()) {
      sounds.unlock();
      sounds.select();
      game.mode = 'select';
    }
    return;
  }

  if (game.mode === 'select') {
    const sel = game.select;
    if (input.wasPressed('KeyA') || input.wasPressed('KeyD')) {
      sel.p1 = sel.p1 === 'ember' ? 'tide' : 'ember';
      sounds.select();
    }
    if (input.wasPressed('ArrowLeft') || input.wasPressed('ArrowRight')) {
      sel.p2 = sel.p2 === 'ember' ? 'tide' : 'ember';
      sounds.select();
    }
    if (input.wasPressed('KeyF')) sel.p1Done = true;
    if (input.wasPressed('Comma')) sel.p2Done = true;
    if (input.wasPressed('KeyC')) {
      game.cpu = !game.cpu;
      sounds.select();
    }
    // Clicking a card picks that fighter for the player on that side.
    if (input.mouse.clicked) {
      const { x } = input.mouse;
      if (x < VIEW.width / 2) sel.p1 = sel.p1 === 'ember' ? 'tide' : 'ember';
      else sel.p2 = sel.p2 === 'ember' ? 'tide' : 'ember';
      sounds.select();
    }
    if (input.wasPressed('Enter') || (sel.p1Done && sel.p2Done)) {
      sounds.unlock();
      startFight();
    }
    return;
  }

  if (game.mode === 'winner') {
    if (input.confirmPressed()) startFight();
    return;
  }

  if (game.mode === 'roundEnd') {
    game.koT += 1;
    for (const f of game.fighters) tickFighter(f);
    if (game.koT > 70) startRound();
    return;
  }

  if (game.mode === 'ko') {
    game.koT += 1;
    if (game.slowmo > 0) game.slowmo -= 1;
    for (const f of game.fighters) tickFighter(f);
    game.projectiles = tickProjectiles(game.projectiles);
    if (game.koT > 110) {
      const winnerIndex = game.fighters[0].ko ? 1 : 0;
      endRound(winnerIndex);
    }
    return;
  }

  // Fight mode.
  if (input.wasPressed('KeyP')) {
    game.paused = !game.paused;
  }
  if (game.paused) return;

  // Intro banners: ROUND n, then FIGHT!
  if (game.banner && game.banner.text.startsWith('ROUND') && game.banner.t > 50) {
    showBanner('FIGHT!', null, '#ffffff');
    sounds.round();
  } else if (game.banner && game.banner.text === 'FIGHT!' && game.banner.t > 25) {
    game.banner = null;
  }

  const fighting = !game.banner || game.banner.text === 'FIGHT!';
  if (game.hitstop > 0) {
    game.hitstop -= 1;
    return;
  }

  const [p1, p2] = game.fighters;
  if (fighting) {
    applyPad(p1, pad1, p2);
    applyPad(p2, game.cpu ? cpuPad(p2, p1) : pad2, p1);
    faceFoe(p1, p2);
    faceFoe(p2, p1);
  }
  tickFighter(p1);
  tickFighter(p2);

  // Keep the fighters from standing inside each other.
  const dx = p2.x - p1.x;
  if (Math.abs(dx) < 58 && p1.onGround && p2.onGround) {
    const push = (58 - Math.abs(dx)) / 2;
    const dir = dx >= 0 ? 1 : -1;
    p1.x -= dir * push;
    p2.x += dir * push;
  }

  // Specials fire their projectile on the active frame.
  for (const f of game.fighters) {
    if (f.state === 'special' && f.stateT === MOVES.special.startup && !f._fired) {
      f._fired = true;
      f.meter = Math.max(0, f.meter - 50);
      f.specialCooldown = 120;
      game.projectiles.push(spawnSpecial(f));
      sounds.special();
    }
    if (f.state !== 'special') f._fired = false;
  }

  if (fighting) {
    resolveStrikes();
    resolveProjectiles();
  }

  // The round clock.
  game.timerFrames += 1;
  if (game.timerFrames >= 60) {
    game.timerFrames = 0;
    game.timer -= 1;
    if (game.timer <= 0) {
      game.timer = 0;
      timeUp();
    }
  }
}

// --- the animation loop ---------------------------------------------------------

let last = 0;
let accumulator = 0;
const STEP_MS = 1000 / 60;

function frame(now) {
  requestAnimationFrame(frame);
  if (!last) last = now;
  let elapsed = now - last;
  last = now;
  if (elapsed > 250) elapsed = 250;
  // KO slow motion stretches real time.
  if (game.slowmo > 0) elapsed *= 0.3;
  accumulator += elapsed;
  while (accumulator >= STEP_MS) {
    accumulator -= STEP_MS;
    step(input.padFor('p1'), input.padFor('p2'));
    input.endFrame();
  }
  drawGame(ctx, game);
}

// --- deterministic screenshot mode ------------------------------------------------
// ?shot=title|clash|special|ko draws exactly one frame and stops: no loop,
// no animation, so a headless screenshot is the same on every run.
if (query.shot) {
  applyShot(game, query.shot, query.seed);
  drawGame(ctx, game);
} else if (query.selftest) {
  runSelfTest();
} else {
  requestAnimationFrame(frame);
}

// --- scripted self-test -----------------------------------------------------------
// ?selftest=1 plays a whole match with scripted pads and reports the result
// into the DOM, so a headless run can prove title -> fight -> KO -> winner.
function runSelfTest() {
  startFight();
  let frames = 0;
  let koSeen = false;
  let strikesLanded = 0;
  let specialsFired = 0;
  const scriptedPad = (me, foe, frameNo) => {
    const pad = emptyPad();
    const dist = Math.abs(foe.x - me.x);
    const towardRight = foe.x > me.x;
    if (dist > 100) {
      pad[towardRight ? 'right' : 'left'] = true;
    } else if (frameNo % 47 === 0) {
      pad.jab = true;
    } else if (frameNo % 89 === 0) {
      pad.kick = true;
    } else if (frameNo % 151 === 0 && me.meter >= 50) {
      pad.special = true;
    }
    return pad;
  };
  while (frames < 12000 && game.mode !== 'winner') {
    const before = game.fighters[0].hp + game.fighters[1].hp;
    const wasSpecial = game.fighters.map((f) => f.state === 'special');
    const p1 = scriptedPad(game.fighters[0], game.fighters[1], frames);
    const p2 = scriptedPad(game.fighters[1], game.fighters[0], frames + 23);
    step(p1, p2);
    const after = game.fighters[0].hp + game.fighters[1].hp;
    if (after < before) strikesLanded += 1;
    game.fighters.forEach((f, i) => {
      if (f.state === 'special' && !wasSpecial[i]) specialsFired += 1;
    });
    if (game.fighters.some((f) => f.ko)) koSeen = true;
    frames += 1;
  }
  const result = {
    frames,
    koSeen,
    winnerSeen: game.mode === 'winner',
    mode: game.mode,
    round: game.round,
    hp: game.fighters.map((f) => f.hp),
    roundsWon: game.fighters.map((f) => f.roundsWon),
    strikesLanded,
    specialsFired,
    timer: game.timer,
  };
  const div = document.createElement('div');
  div.id = 'selftest';
  div.textContent = JSON.stringify(result);
  document.body.appendChild(div);
  document.title = `SELFTEST ${JSON.stringify(result)}`;
  drawGame(ctx, game);
}
