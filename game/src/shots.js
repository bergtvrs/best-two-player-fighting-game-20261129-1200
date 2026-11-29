// Ember & Tide — deterministic screenshot scenes (?shot=title|clash|special|ko).
// One job: pose the game into one exact frame, so a headless screenshot is
// the same every run. No animation is awaited: the frame is drawn as-is.
import { FLOOR_Y, MAX_HP, ROUND_TIME, seededRandom } from './config.js';
import { STATES, applyHit, createFighter, resetFighterForRound, setState, startMove } from './fighters.js';
import { MOVES, spawnSpecial } from './moves.js';

function setHealth(f, hp) {
  f.hp = hp;
}

// A spark that never moves: fixed seed, fixed life.
function fixedSpark(x, y, color, rng) {
  return { x, y, color, life: 14, maxLife: 18, seed: rng() * Math.PI * 2 };
}

export function applyShot(game, name, seed) {
  const rng = seededRandom(seed);
  const [p1, p2] = game.fighters;
  game.projectiles = [];
  game.sparks = [];
  game.banner = null;
  game.hitstop = 0;
  game.slowmo = 0;
  game.shake = 0;
  game.paused = false;
  game.timer = ROUND_TIME;

  if (name === 'title') {
    game.mode = 'title';
    game.time = 40;
    resetFighterForRound(p1, 420, 1);
    resetFighterForRound(p2, 860, -1);
    setState(p1, STATES.IDLE);
    setState(p2, STATES.IDLE);
    p1.stateT = 10;
    p2.stateT = 22;
    return;
  }

  if (name === 'clash') {
    game.mode = 'fight';
    game.round = 1;
    game.timer = 47;
    game.time = 320;
    resetFighterForRound(p1, 560, 1);
    resetFighterForRound(p2, 700, -1);
    setState(p1, STATES.IDLE);
    setState(p2, STATES.IDLE);
    startMove(p1, MOVES.jab);
    startMove(p2, MOVES.jab);
    p1.stateT = 5; // mid active frames
    p2.stateT = 5;
    setHealth(p1, 82);
    setHealth(p2, 74);
    p1.meter = 34;
    p2.meter = 61;
    game.sparks.push(fixedSpark(636, FLOOR_Y - 128, '#ffd23e', rng));
    game.sparks.push(fixedSpark(620, FLOOR_Y - 140, '#ffffff', rng));
    return;
  }

  if (name === 'special') {
    game.mode = 'fight';
    game.round = 2;
    game.timer = 33;
    game.time = 900;
    resetFighterForRound(p1, 380, 1);
    resetFighterForRound(p2, 900, -1);
    setState(p1, STATES.IDLE);
    p1.stateT = 30;
    setState(p2, STATES.BLOCK);
    p2.stateT = 6;
    p2.blocking = true;
    p1.roundsWon = 1;
    setHealth(p1, 66);
    setHealth(p2, 58);
    p1.meter = 12;
    p2.meter = 48;
    // Ember's fireball, halfway to Tide, who is blocking it.
    const fireball = spawnSpecial(p1);
    fireball.x = 640;
    fireball.age = 12;
    game.projectiles.push(fireball);
    game.sparks.push(fixedSpark(660, FLOOR_Y - 118, '#ff7a1a', rng));
    return;
  }

  if (name === 'ko') {
    game.mode = 'ko';
    game.round = 2;
    game.timer = 12;
    game.time = 1500;
    resetFighterForRound(p1, 520, 1);
    resetFighterForRound(p2, 760, -1);
    setState(p1, STATES.WIN);
    p1.stateT = 20;
    p1.roundsWon = 1;
    p2.roundsWon = 1;
    // Tide takes the finishing blow (damage past full health, so it KOs).
    const finisher = { ...MOVES.kick, damage: 120 };
    applyHit(p2, finisher, p1);
    p2.x = 780;
    setHealth(p1, 41);
    p1.meter = 80;
    game.banner = { text: 'K.O.', sub: 'EMBER TAKES ROUND 2', color: '#ff3b30', t: 12 };
    game.sparks.push(fixedSpark(760, FLOOR_Y - 120, '#ffd23e', rng));
    game.sparks.push(fixedSpark(730, FLOOR_Y - 90, '#ff7a1a', rng));
    return;
  }

  // Unknown shot name: fall back to the title screen.
  game.mode = 'title';
}
