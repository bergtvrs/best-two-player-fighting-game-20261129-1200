// Ember & Tide — rendering: fighters, HUD, menus and effects, all vector canvas.
// One job: draw the game state. It never changes the state.
import { FLOOR_Y, MAX_HP, MAX_METER, VIEW } from './config.js';
import { drawStage } from './stage.js';

// ---- fighters ---------------------------------------------------------------

// Pose angles (radians) per state, relative to a fighter facing right.
function poseFor(f) {
  const s = f.state;
  const t = f.stateT;
  const walk = Math.sin(f.walkPhase) * 0.5;
  switch (s) {
    case 'walk':
      return { lean: 0.08, frontLeg: walk, backLeg: -walk, frontArm: -walk * 0.6, backArm: walk * 0.6, crouch: 0, jump: 0 };
    case 'crouch':
    case 'block':
      return { lean: 0.15, frontLeg: 0.7, backLeg: -0.5, frontArm: s === 'block' ? -1.2 : 0.4, backArm: s === 'block' ? -1.0 : 0.6, crouch: 26, jump: 0 };
    case 'jump':
    case 'airkick':
      return { lean: s === 'airkick' ? 0.35 : 0.1, frontLeg: s === 'airkick' ? 1.35 : 0.9, backLeg: s === 'airkick' ? -0.4 : -0.7, frontArm: -0.5, backArm: 0.7, crouch: 0, jump: 26 };
    case 'jab': {
      const ext = t < 4 ? t / 4 : t < 8 ? 1 : Math.max(0, 1 - (t - 8) / 8);
      return { lean: 0.12 + ext * 0.12, frontLeg: 0.3, backLeg: -0.3, frontArm: -1.55 * ext, backArm: 0.5, crouch: 0, jump: 0 };
    }
    case 'kick': {
      const ext = t < 8 ? t / 8 : t < 13 ? 1 : Math.max(0, 1 - (t - 13) / 14);
      return { lean: -0.1 + ext * 0.15, frontLeg: 1.5 * ext, backLeg: -0.2, frontArm: -0.6, backArm: 0.8, crouch: 0, jump: 0 };
    }
    case 'special': {
      const ch = t < 14 ? t / 14 : 1;
      return { lean: 0.2, frontLeg: 0.45, backLeg: -0.35, frontArm: -1.35 * ch, backArm: -1.2 * ch, crouch: 0, jump: 0 };
    }
    case 'hit':
      return { lean: -0.35, frontLeg: 0.2, backLeg: -0.4, frontArm: 0.6, backArm: 0.9, crouch: 0, jump: 0 };
    case 'blockstun':
      return { lean: -0.15, frontLeg: 0.5, backLeg: -0.3, frontArm: -1.2, backArm: -1.0, crouch: 8, jump: 0 };
    case 'ko':
      return { lean: 0, frontLeg: 0, backLeg: 0, frontArm: 0, backArm: 0, crouch: 0, jump: 0, lying: true };
    case 'win':
      return { lean: -0.08, frontLeg: 0.25, backLeg: -0.25, frontArm: -2.6, backArm: 0.4, crouch: 0, jump: 0 };
    default: // idle
      return { lean: 0.05 + Math.sin(t * 0.06) * 0.02, frontLeg: 0.12, backLeg: -0.12, frontArm: 0.15, backArm: -0.15, crouch: 0, jump: 0 };
  }
}

function limb(ctx, x1, y1, x2, y2, width, color) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();
}

function drawFighter(ctx, f) {
  const def = f.def;
  const pose = poseFor(f);
  ctx.save();
  ctx.translate(f.x, f.y - pose.jump);
  ctx.scale(f.facing, 1);
  if (f.flash > 0) ctx.globalAlpha = 0.85;

  if (pose.lying) {
    // Knocked out: flat on the pier.
    ctx.rotate(-0.06);
    ctx.fillStyle = def.dark;
    ctx.beginPath();
    ctx.roundRect(-84, -26, 168, 26, 12);
    ctx.fill();
    ctx.fillStyle = def.main;
    ctx.beginPath();
    ctx.arc(92, -16, 17, 0, Math.PI * 2);
    ctx.fill();
    drawHair(ctx, def, 92, -16, 17);
    ctx.restore();
    return;
  }

  const hipY = -84 + pose.crouch;
  const shoulderY = hipY - 52;
  const headY = shoulderY - 26;
  const lean = pose.lean;

  // Shadow is drawn by the caller on the floor; here only the body.
  // Back leg.
  const backHip = [0, hipY];
  const backKnee = [Math.sin(pose.backLeg) * 26 - 6, hipY + 34];
  const backFoot = [Math.sin(pose.backLeg) * 40 - 12, 0];
  limb(ctx, backHip[0], backHip[1], backKnee[0], backKnee[1], 13, def.dark);
  limb(ctx, backKnee[0], backKnee[1], backFoot[0], backFoot[1], 11, def.dark);
  // Back arm.
  const backShoulder = [lean * 30 - 4, shoulderY + 4];
  const backElbow = [backShoulder[0] + Math.sin(pose.backArm) * 24, backShoulder[1] + 26];
  const backHand = [backShoulder[0] + Math.sin(pose.backArm) * 44, backShoulder[1] + 44];
  limb(ctx, backShoulder[0], backShoulder[1], backElbow[0], backElbow[1], 11, def.dark);
  limb(ctx, backElbow[0], backElbow[1], backHand[0], backHand[1], 10, def.dark);

  // Torso: a jacket that flares at the waist.
  ctx.fillStyle = def.main;
  ctx.beginPath();
  ctx.moveTo(-20 + lean * 30, shoulderY);
  ctx.lineTo(20 + lean * 30, shoulderY);
  ctx.lineTo(16, hipY + 6);
  ctx.lineTo(-16, hipY + 6);
  ctx.closePath();
  ctx.fill();
  // Belt and chest stripe.
  ctx.fillStyle = def.dark;
  ctx.fillRect(-17, hipY - 2, 34, 8);
  ctx.fillStyle = def.light;
  ctx.fillRect(-4 + lean * 30, shoulderY + 6, 8, 34);
  // Ember's scarf / Tide's sash, trailing behind.
  ctx.fillStyle = def.light;
  ctx.beginPath();
  ctx.moveTo(-14, shoulderY + 8);
  ctx.quadraticCurveTo(-44, shoulderY + 2 + Math.sin(f.stateT * 0.1) * 4, -52, shoulderY + 18);
  ctx.quadraticCurveTo(-40, shoulderY + 26, -14, shoulderY + 22);
  ctx.closePath();
  ctx.fill();

  // Head.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(lean * 30 + 4, headY, 17, 0, Math.PI * 2);
  ctx.fill();
  drawHair(ctx, def, lean * 30 + 4, headY, 17);
  // Headband.
  ctx.fillStyle = def.main;
  ctx.fillRect(lean * 30 - 12, headY - 8, 32, 6);
  // Eye, determined.
  ctx.fillStyle = '#1c1220';
  ctx.fillRect(lean * 30 + 10, headY - 2, 5, 3);

  // Front leg.
  const frontHip = [2, hipY];
  const frontKnee = [Math.sin(pose.frontLeg) * 26 + 8, hipY + 34];
  const frontFoot = [Math.sin(pose.frontLeg) * 44 + 12, 0];
  limb(ctx, frontHip[0], frontHip[1], frontKnee[0], frontKnee[1], 14, def.main);
  limb(ctx, frontKnee[0], frontKnee[1], frontFoot[0], frontFoot[1], 12, def.dark);
  // Front arm (the punching one).
  const frontShoulder = [lean * 30 + 6, shoulderY + 4];
  const frontElbow = [frontShoulder[0] + Math.sin(pose.frontArm) * 26, frontShoulder[1] + 24];
  const frontHand = [frontShoulder[0] + Math.sin(pose.frontArm) * 48, frontShoulder[1] + 40];
  limb(ctx, frontShoulder[0], frontShoulder[1], frontElbow[0], frontElbow[1], 12, def.main);
  limb(ctx, frontElbow[0], frontElbow[1], frontHand[0], frontHand[1], 11, def.main);
  // Fist.
  ctx.fillStyle = '#f2c79b';
  ctx.beginPath();
  ctx.arc(frontHand[0], frontHand[1], 8, 0, Math.PI * 2);
  ctx.fill();

  // Special charge glow.
  if (f.state === 'special' && f.stateT >= 8) {
    const glow = ctx.createRadialGradient(frontHand[0] + 20, frontHand[1], 2, frontHand[0] + 20, frontHand[1], 46);
    glow.addColorStop(0, def.glow);
    glow.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(frontHand[0] + 20, frontHand[1], 46, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHair(ctx, def, x, y, r) {
  ctx.fillStyle = def.hair === 'flame' ? '#ff7a1a' : '#0e7d9e';
  ctx.beginPath();
  if (def.hair === 'flame') {
    // Spiky flame hair.
    ctx.moveTo(x - r, y - 2);
    ctx.lineTo(x - r * 0.7, y - r * 1.5);
    ctx.lineTo(x - r * 0.2, y - r * 1.1);
    ctx.lineTo(x + r * 0.2, y - r * 1.7);
    ctx.lineTo(x + r * 0.6, y - r * 1.0);
    ctx.lineTo(x + r, y - r * 0.5);
    ctx.lineTo(x + r * 0.8, y + 2);
    ctx.lineTo(x - r * 0.8, y + 2);
    ctx.closePath();
  } else {
    // A swept wave crest.
    ctx.moveTo(x - r, y - 2);
    ctx.quadraticCurveTo(x - r * 0.4, y - r * 1.9, x + r * 0.4, y - r * 1.2);
    ctx.quadraticCurveTo(x + r * 1.2, y - r * 0.9, x + r * 1.1, y - r * 0.2);
    ctx.quadraticCurveTo(x + r * 0.6, y - r * 0.4, x + r * 0.3, y + 2);
    ctx.lineTo(x - r, y + 2);
    ctx.closePath();
  }
  ctx.fill();
}

function drawShadow(ctx, f) {
  const h = Math.max(0.25, 1 - (FLOOR_Y - f.y) / 400);
  ctx.fillStyle = `rgba(0, 0, 0, ${0.35 * h})`;
  ctx.beginPath();
  ctx.ellipse(f.x, FLOOR_Y + 50, 52 * h, 8 * h, 0, 0, Math.PI * 2);
  ctx.fill();
}

// ---- projectiles, sparks ----------------------------------------------------

function drawProjectile(ctx, p, t) {
  ctx.save();
  ctx.translate(p.x, p.y);
  const flick = 1 + Math.sin(t * 0.5 + p.age) * 0.12;
  const glow = ctx.createRadialGradient(0, 0, 2, 0, 0, p.radius * 1.8 * flick);
  if (p.kind === 'ember') {
    glow.addColorStop(0, '#fff3c4');
    glow.addColorStop(0.45, '#ff7a1a');
    glow.addColorStop(1, 'rgba(255, 60, 0, 0)');
  } else {
    glow.addColorStop(0, '#e8fbff');
    glow.addColorStop(0.45, '#1fb6c9');
    glow.addColorStop(1, 'rgba(0, 120, 160, 0)');
  }
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, p.radius * 1.8 * flick, 0, Math.PI * 2);
  ctx.fill();
  // Core.
  ctx.fillStyle = p.kind === 'ember' ? '#ffd23e' : '#aef3ff';
  ctx.beginPath();
  ctx.arc(0, 0, p.radius * 0.55, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSpark(ctx, s) {
  const life = s.life / s.maxLife;
  ctx.save();
  ctx.globalAlpha = life;
  ctx.strokeStyle = s.color;
  ctx.lineWidth = 3;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + s.seed;
    const r1 = 6;
    const r2 = 14 + (1 - life) * 26;
    ctx.beginPath();
    ctx.moveTo(s.x + Math.cos(a) * r1, s.y + Math.sin(a) * r1);
    ctx.lineTo(s.x + Math.cos(a) * r2, s.y + Math.sin(a) * r2);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(s.x, s.y, 5 * life + 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

// ---- HUD --------------------------------------------------------------------

function healthBar(ctx, x, y, w, hp, color, flip) {
  ctx.fillStyle = 'rgba(10, 8, 20, 0.85)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 30, 6);
  ctx.fill();
  const frac = Math.max(0, hp / MAX_HP);
  const grad = ctx.createLinearGradient(x, y, x + w, y);
  grad.addColorStop(0, color);
  grad.addColorStop(1, '#ffe08a');
  ctx.fillStyle = grad;
  const barW = (w - 8) * frac;
  const bx = flip ? x + 4 + (w - 8 - barW) : x + 4;
  ctx.beginPath();
  ctx.roundRect(bx, y + 4, Math.max(0, barW), 22, 4);
  ctx.fill();
  // Damage ghost: the pale remainder of the last hit.
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
}

function meterBar(ctx, x, y, w, meter, color, flip) {
  ctx.fillStyle = 'rgba(10, 8, 20, 0.85)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 12, 6);
  ctx.fill();
  const frac = Math.max(0, meter / MAX_METER);
  const barW = (w - 4) * frac;
  ctx.fillStyle = meter >= 50 ? color : 'rgba(255,255,255,0.45)';
  const bx = flip ? x + 2 + (w - 4 - barW) : x + 2;
  ctx.beginPath();
  ctx.roundRect(bx, y + 2, Math.max(0, barW), 8, 4);
  ctx.fill();
}

function drawPips(ctx, cx, cy, won, color) {
  for (let i = 0; i < 2; i++) {
    ctx.beginPath();
    ctx.arc(cx + i * 26, cy, 9, 0, Math.PI * 2);
    ctx.fillStyle = i < won ? color : 'rgba(255,255,255,0.25)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

export function drawHUD(ctx, game) {
  const [p1, p2] = game.fighters;
  ctx.save();
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  // Names.
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 4;
  ctx.fillText(p1.def.name, 40, 26);
  ctx.textAlign = 'right';
  ctx.fillText(p2.def.name, VIEW.width - 40, 26);
  ctx.shadowBlur = 0;
  // Health bars.
  healthBar(ctx, 40, 44, 480, p1.hp, p1.def.main, false);
  healthBar(ctx, VIEW.width - 520, 44, 480, p2.hp, p2.def.main, true);
  // Meters.
  meterBar(ctx, 40, 84, 300, p1.meter, p1.def.light, false);
  meterBar(ctx, VIEW.width - 340, 84, 300, p2.meter, p2.def.light, true);
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'left';
  ctx.fillText('SPECIAL — full at 50', 40, 108);
  ctx.textAlign = 'right';
  ctx.fillText('SPECIAL — full at 50', VIEW.width - 40, 108);
  // Round pips.
  drawPips(ctx, 560, 60, p1.roundsWon, p1.def.main);
  drawPips(ctx, VIEW.width - 612, 60, p2.roundsWon, p2.def.main);
  // Timer.
  ctx.fillStyle = 'rgba(10, 8, 20, 0.85)';
  ctx.beginPath();
  ctx.arc(VIEW.width / 2, 62, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#ffca6a';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(String(Math.max(0, Math.ceil(game.timer))), VIEW.width / 2, 64);
  // Round label.
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText(`ROUND ${game.round}`, VIEW.width / 2, 112);
  ctx.restore();
}

// ---- menus ------------------------------------------------------------------

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(12, 8, 26, 0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 18);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 202, 106, 0.7)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

export function drawTitle(ctx, game) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  // Big title with a flame-to-wave gradient.
  const grad = ctx.createLinearGradient(340, 0, 940, 0);
  grad.addColorStop(0, '#ff7a1a');
  grad.addColorStop(0.5, '#ffd23e');
  grad.addColorStop(1, '#1fb6c9');
  ctx.font = '900 110px system-ui, sans-serif';
  ctx.fillStyle = grad;
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 18;
  ctx.fillText('EMBER & TIDE', VIEW.width / 2, 150);
  ctx.shadowBlur = 0;
  ctx.font = '600 30px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('A two-player fighting game — Duel at Cinder Quay', VIEW.width / 2, 225);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('P1: A/D move · W jump · S block · F jab · G kick · H special', VIEW.width / 2, 700);
  ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · , jab · . kick · / special', VIEW.width / 2, 730);
  const pulse = 0.6 + Math.sin(game.time * 0.08) * 0.4;
  ctx.globalAlpha = pulse;
  ctx.font = 'bold 28px system-ui, sans-serif';
  ctx.fillStyle = '#ffca6a';
  ctx.fillText('PRESS ENTER OR CLICK TO FIGHT', VIEW.width / 2, 285);
  ctx.restore();
}

export function drawSelect(ctx, game) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 56px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 10;
  ctx.fillText('CHOOSE YOUR FIGHTER', VIEW.width / 2, 90);
  ctx.shadowBlur = 0;
  const cards = [
    { def: game.fighters[0].def, x: 300, label: 'PLAYER 1', keys: 'A / D to pick · F to confirm' },
    { def: game.fighters[1].def, x: 980, label: 'PLAYER 2', keys: '← / → to pick · , to confirm' },
  ];
  for (const card of cards) {
    panel(ctx, card.x - 190, 150, 380, 380);
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillStyle = '#ffca6a';
    ctx.fillText(card.label, card.x, 185);
    // Big portrait swatch.
    ctx.fillStyle = card.def.main;
    ctx.beginPath();
    ctx.arc(card.x, 320, 92, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = card.def.light;
    ctx.beginPath();
    ctx.arc(card.x, 320, 92, Math.PI * 0.9, Math.PI * 1.7);
    ctx.fill();
    ctx.fillStyle = '#f2c79b';
    ctx.beginPath();
    ctx.arc(card.x, 300, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '900 44px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(card.def.name, card.x, 440);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fillText(card.def.title, card.x, 478);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText(card.keys, card.x, 508);
  }
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`P2 mode: ${game.cpu ? 'CPU (press C for human)' : 'HUMAN 2P (press C for CPU)'}`, VIEW.width / 2, 580);
  ctx.fillStyle = '#ffca6a';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('ENTER to start the fight', VIEW.width / 2, 630);
  ctx.restore();
}

function drawBanner(ctx, game) {
  const b = game.banner;
  if (!b) return;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const scale = b.t < 8 ? 0.6 + (b.t / 8) * 0.4 : 1;
  ctx.translate(VIEW.width / 2, 300);
  ctx.scale(scale, scale);
  ctx.font = '900 120px system-ui, sans-serif';
  ctx.fillStyle = b.color || '#ff3b30';
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 24;
  ctx.fillText(b.text, 0, 0);
  ctx.shadowBlur = 0;
  if (b.sub) {
    ctx.font = 'bold 32px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(b.sub, 0, 90);
  }
  ctx.restore();
}

export function drawWinner(ctx, game) {
  const w = game.winner;
  ctx.save();
  ctx.fillStyle = 'rgba(8, 6, 18, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 92px system-ui, sans-serif';
  ctx.fillStyle = w.def.light;
  ctx.shadowColor = 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 20;
  ctx.fillText(`${w.def.name} WINS!`, VIEW.width / 2, 280);
  ctx.shadowBlur = 0;
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`${w.def.title} takes the duel at Cinder Quay.`, VIEW.width / 2, 360);
  ctx.fillText(`Rounds: ${game.fighters[0].roundsWon} — ${game.fighters[1].roundsWon}`, VIEW.width / 2, 400);
  const pulse = 0.6 + Math.sin(game.time * 0.08) * 0.4;
  ctx.globalAlpha = pulse;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#ffca6a';
  ctx.fillText('PRESS ENTER FOR A REMATCH', VIEW.width / 2, 470);
  ctx.restore();
}

export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(8, 6, 18, 0.6)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 72px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('PAUSED', VIEW.width / 2, 360);
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText('Press P or click to resume', VIEW.width / 2, 430);
  ctx.restore();
}

// ---- the whole frame ----------------------------------------------------------

export function drawGame(ctx, game) {
  ctx.save();
  if (game.shake > 0) {
    const s = game.shake;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  const focusX = (game.fighters[0].x + game.fighters[1].x) / 2;
  drawStage(ctx, game.time, focusX);
  for (const f of game.fighters) drawShadow(ctx, f);
  // Projectiles behind the fighters' fists but in front of the stage.
  for (const p of game.projectiles) drawProjectile(ctx, p, game.time);
  // Draw the fighter further back first (by y, then x) — here simply P2 then P1
  // when P1 is on the left, so the nearer fighter overlaps.
  const ordered = [...game.fighters].sort((a, b) => a.x - b.x);
  for (const f of ordered) drawFighter(ctx, f);
  for (const s of game.sparks) drawSpark(ctx, s);
  ctx.restore();

  if (game.mode === 'fight' || game.mode === 'ko' || game.mode === 'roundEnd') drawHUD(ctx, game);
  if (game.mode === 'title') drawTitle(ctx, game);
  if (game.mode === 'select') drawSelect(ctx, game);
  if (game.mode === 'winner') drawWinner(ctx, game);
  if (game.paused) drawPaused(ctx);
  drawBanner(ctx, game);
}
