// Ember & Tide — the stage: Cinder Quay at dusk, drawn in vector layers.
// One job: the backdrop. Fighters and HUD are drawn over it in render.js.
import { FLOOR_Y, VIEW } from './config.js';

// The skyline is fixed geometry so every frame (and every screenshot) matches.
const FAR_BUILDINGS = [
  { x: 0, w: 90, h: 210 }, { x: 96, w: 64, h: 150 }, { x: 166, w: 110, h: 260 },
  { x: 282, w: 70, h: 180 }, { x: 358, w: 130, h: 300 }, { x: 494, w: 80, h: 170 },
  { x: 580, w: 120, h: 240 }, { x: 706, w: 66, h: 150 }, { x: 778, w: 140, h: 290 },
  { x: 924, w: 84, h: 190 }, { x: 1014, w: 120, h: 260 }, { x: 1140, w: 140, h: 200 },
];
const NEAR_BUILDINGS = [
  { x: -20, w: 180, h: 150 }, { x: 170, w: 140, h: 210 }, { x: 320, w: 200, h: 170 },
  { x: 530, w: 160, h: 230 }, { x: 700, w: 190, h: 160 }, { x: 900, w: 170, h: 220 },
  { x: 1080, w: 220, h: 180 },
];
const LANTERNS = [180, 470, 760, 1050];

function drawSky(ctx) {
  const g = ctx.createLinearGradient(0, 0, 0, 560);
  g.addColorStop(0, '#2b1a4e');
  g.addColorStop(0.45, '#7a2d5e');
  g.addColorStop(0.75, '#e2603f');
  g.addColorStop(1, '#f7a44a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, 560);
  // Low sun over the water.
  const sun = ctx.createRadialGradient(640, 430, 10, 640, 430, 150);
  sun.addColorStop(0, 'rgba(255, 236, 170, 0.95)');
  sun.addColorStop(0.4, 'rgba(255, 170, 80, 0.55)');
  sun.addColorStop(1, 'rgba(255, 170, 80, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(440, 230, 400, 400);
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(640, 430, 46, 0, Math.PI * 2);
  ctx.fill();
  // A few early stars up high.
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  for (const [sx, sy] of [[90, 70], [240, 40], [420, 90], [900, 55], [1060, 80], [1200, 45]]) {
    ctx.fillRect(sx, sy, 3, 3);
  }
}

function drawSkyline(ctx, buildings, baseY, color, windows) {
  ctx.fillStyle = color;
  for (const b of buildings) {
    ctx.fillRect(b.x, baseY - b.h, b.w, b.h);
    // Rooftop notch.
    ctx.fillRect(b.x + b.w * 0.3, baseY - b.h - 12, b.w * 0.4, 12);
  }
  if (windows) {
    ctx.fillStyle = 'rgba(255, 214, 130, 0.85)';
    for (const b of buildings) {
      for (let row = 0; row < Math.floor(b.h / 34); row++) {
        for (let col = 0; col < Math.floor(b.w / 26); col++) {
          if ((row * 7 + col * 3 + b.x) % 5 === 0) {
            ctx.fillRect(b.x + 10 + col * 26, baseY - b.h + 16 + row * 34, 8, 12);
          }
        }
      }
    }
  }
}

function drawPier(ctx, t) {
  // Water under the pier, with a slow shimmer.
  const water = ctx.createLinearGradient(0, FLOOR_Y + 46, 0, VIEW.height);
  water.addColorStop(0, '#274b63');
  water.addColorStop(1, '#0e2438');
  ctx.fillStyle = water;
  ctx.fillRect(0, FLOOR_Y + 46, VIEW.width, VIEW.height - FLOOR_Y - 46);
  ctx.strokeStyle = 'rgba(255, 190, 110, 0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    const y = FLOOR_Y + 70 + i * 18;
    ctx.beginPath();
    for (let x = 0; x <= VIEW.width; x += 40) {
      const wob = Math.sin(x * 0.02 + t * 0.05 + i * 1.7) * 3;
      ctx.lineTo(x, y + wob);
    }
    ctx.stroke();
  }
  // Sun reflection.
  ctx.fillStyle = 'rgba(255, 200, 110, 0.35)';
  for (let i = 0; i < 5; i++) {
    const w = 120 - i * 18;
    ctx.fillRect(640 - w / 2, FLOOR_Y + 62 + i * 20, w, 4);
  }

  // The pier deck the fighters stand on.
  ctx.fillStyle = '#5a3a24';
  ctx.fillRect(0, FLOOR_Y, VIEW.width, 46);
  ctx.fillStyle = '#6e4a2e';
  for (let x = 0; x < VIEW.width; x += 64) {
    ctx.fillRect(x, FLOOR_Y, 60, 46);
    ctx.fillStyle = '#4a2f1c';
    ctx.fillRect(x + 60, FLOOR_Y, 4, 46);
    ctx.fillStyle = '#6e4a2e';
  }
  ctx.fillStyle = 'rgba(255, 170, 90, 0.18)';
  ctx.fillRect(0, FLOOR_Y, VIEW.width, 6);
  // Lantern posts along the back edge.
  for (const lx of LANTERNS) {
    ctx.fillStyle = '#3a2415';
    ctx.fillRect(lx - 3, FLOOR_Y - 96, 6, 96);
    ctx.fillStyle = '#ffca6a';
    ctx.beginPath();
    ctx.arc(lx, FLOOR_Y - 104, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 202, 106, 0.25)';
    ctx.beginPath();
    ctx.arc(lx, FLOOR_Y - 104, 26, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawStage(ctx, t, focusX) {
  // focusX drifts the skyline a touch toward the fighters' midpoint: a
  // whisper of parallax that never moves the floor under their feet.
  const drift = (focusX - VIEW.width / 2) * 0.02;
  drawSky(ctx);
  ctx.save();
  ctx.translate(-drift * 0.4, 0);
  drawSkyline(ctx, FAR_BUILDINGS, 560, '#4a2a55', false);
  ctx.restore();
  ctx.save();
  ctx.translate(-drift, 0);
  drawSkyline(ctx, NEAR_BUILDINGS, 560, '#33203f', true);
  ctx.restore();
  drawPier(ctx, t);
}
