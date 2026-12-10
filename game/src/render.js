// Emberfield Farm — all drawing: fields, buildings, farmer, HUD, panels.
// One focused job: turn game state into pixels. No game logic lives here
// except laying out the market buttons it also hit-tests.
import {
  CANVAS_W, CANVAS_H, HUD_H, BAR_H, TILE, FIELD_A, FIELD_B, CROPS, CROP_ORDER,
  WELL, HOUSE, COOP, STALL, PALETTE, TOOLS, TOOL_ORDER, UPGRADES, CHICKEN_PRICE,
  FIELD_B_PRICE, GOLD_TARGET, DAY_COUNT,
} from './config.js';
import { plotRect, isRipe } from './crops.js';
import { dayLabel, weatherLabel, seasonEndScore } from './calendar.js';

const TAU = Math.PI * 2;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
}

function ellipse(ctx, x, y, rx, ry) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
}

function text(ctx, s, x, y, size, color, align = 'left', bold = false) {
  ctx.fillStyle = color;
  ctx.font = `${bold ? 'bold ' : ''}${size}px "Trebuchet MS", Verdana, sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

function triangle(ctx, x, y, size, up, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  if (up) {
    ctx.moveTo(x, y - size);
    ctx.lineTo(x - size, y + size * 0.7);
    ctx.lineTo(x + size, y + size * 0.7);
  } else {
    ctx.moveTo(x, y + size);
    ctx.lineTo(x - size, y - size * 0.7);
    ctx.lineTo(x + size, y - size * 0.7);
  }
  ctx.closePath();
  ctx.fill();
}

// ---- scenery ----

function drawSky(ctx, state, t) {
  const g = ctx.createLinearGradient(0, 0, 0, CANVAS_H);
  const warm = state.weather === 'rain' ? 0.45 : 1;
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.55, PALETTE.skyBottom);
  g.addColorStop(1, '#e8b06a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  // Sun, low and golden.
  ctx.fillStyle = 'rgba(255, 236, 170, 0.95)';
  circle(ctx, 1120, 92, 34);
  ctx.fill();
  ctx.fillStyle = 'rgba(255, 214, 120, 0.5)';
  circle(ctx, 1120, 92, 48);
  ctx.fill();
  // Drifting clouds.
  ctx.fillStyle = 'rgba(255, 246, 224, 0.85)';
  for (let i = 0; i < 3; i++) {
    const cx = ((t * 6 + i * 430) % 1500) - 120;
    const cy = 56 + i * 34;
    ellipse(ctx, cx, cy, 62, 18);
    ctx.fill();
    ellipse(ctx, cx + 44, cy + 6, 46, 14);
    ctx.fill();
  }
  // Rolling hills and grass.
  ctx.fillStyle = PALETTE.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, 300);
  ctx.quadraticCurveTo(320, 220, 640, 288);
  ctx.quadraticCurveTo(960, 340, 1280, 260);
  ctx.lineTo(1280, CANVAS_H);
  ctx.lineTo(0, CANVAS_H);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = PALETTE.grass;
  ctx.fillRect(0, HUD_H + 40, CANVAS_W, CANVAS_H - HUD_H - 40);
  ctx.fillStyle = PALETTE.grassDark;
  for (let i = 0; i < 40; i++) {
    const gx = (i * 173) % CANVAS_W;
    const gy = HUD_H + 60 + ((i * 97) % 520);
    ctx.fillRect(gx, gy, 14, 3);
  }
  if (state.weather === 'rain') {
    ctx.strokeStyle = 'rgba(180, 200, 235, 0.55)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 26; i++) {
      const rx = ((i * 211 + t * 300) % 1340) - 30;
      const ry = ((i * 137 + t * 700) % 720);
      ctx.beginPath();
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 16);
      ctx.stroke();
    }
  }
}

function drawHouse(ctx) {
  const h = HOUSE;
  ctx.fillStyle = PALETTE.houseWall;
  ctx.fillRect(h.x, h.y + 60, h.w, h.h - 60);
  ctx.fillStyle = PALETTE.houseRoof;
  ctx.beginPath();
  ctx.moveTo(h.x - 14, h.y + 66);
  ctx.lineTo(h.x + h.w / 2, h.y - 6);
  ctx.lineTo(h.x + h.w + 14, h.y + 66);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#5d3a20';
  ctx.fillRect(h.x + h.w / 2 - 24, h.y + h.h - 74, 48, 74);
  ctx.fillStyle = PALETTE.cream;
  ctx.fillRect(h.x + 26, h.y + 92, 44, 44);
  ctx.fillRect(h.x + h.w - 70, h.y + 92, 44, 44);
  ctx.strokeStyle = '#5d3a20';
  ctx.lineWidth = 3;
  ctx.strokeRect(h.x + 26, h.y + 92, 44, 44);
  ctx.strokeRect(h.x + h.w - 70, h.y + 92, 44, 44);
  ctx.beginPath();
  ctx.moveTo(h.x + 48, h.y + 92);
  ctx.lineTo(h.x + 48, h.y + 136);
  ctx.moveTo(h.x + 26, h.y + 114);
  ctx.lineTo(h.x + 70, h.y + 114);
  ctx.stroke();
  text(ctx, 'EMBERFIELD', h.x + h.w / 2, h.y + 52, 15, '#fff3d6', 'center', true);
}

function drawWell(ctx) {
  ctx.fillStyle = '#8d8d94';
  circle(ctx, WELL.x, WELL.y, WELL.r);
  ctx.fill();
  ctx.fillStyle = '#5f6b7a';
  circle(ctx, WELL.x, WELL.y, WELL.r - 10);
  ctx.fill();
  ctx.fillStyle = '#2e4a66';
  circle(ctx, WELL.x, WELL.y, WELL.r - 18);
  ctx.fill();
  ctx.strokeStyle = PALETTE.wood;
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(WELL.x - 34, WELL.y - 6);
  ctx.lineTo(WELL.x - 34, WELL.y - 62);
  ctx.moveTo(WELL.x + 34, WELL.y - 6);
  ctx.lineTo(WELL.x + 34, WELL.y - 62);
  ctx.stroke();
  ctx.fillStyle = '#a34a3a';
  ctx.beginPath();
  ctx.moveTo(WELL.x - 46, WELL.y - 56);
  ctx.lineTo(WELL.x, WELL.y - 84);
  ctx.lineTo(WELL.x + 46, WELL.y - 56);
  ctx.closePath();
  ctx.fill();
  text(ctx, 'WELL', WELL.x, WELL.y + WELL.r + 16, 12, PALETTE.ink, 'center', true);
}

function drawCoop(ctx, state, t) {
  const c = COOP;
  ctx.fillStyle = '#c9a25e';
  ctx.fillRect(c.x, c.y, c.w, c.h);
  ctx.strokeStyle = PALETTE.fence;
  ctx.lineWidth = 5;
  ctx.strokeRect(c.x + 4, c.y + 4, c.w - 8, c.h - 8);
  ctx.beginPath();
  for (let i = 0; i <= 7; i++) {
    const x = c.x + 12 + i * ((c.w - 24) / 7);
    ctx.moveTo(x, c.y + 6);
    ctx.lineTo(x, c.y + c.h - 6);
  }
  ctx.stroke();
  // Chickens pecking inside.
  for (let i = 0; i < state.chickens; i++) {
    const cx = c.x + 40 + (i % 3) * 92 + Math.sin(t * 1.4 + i * 2.1) * 6;
    const cy = c.y + 44 + Math.floor(i / 3) * 56 + Math.cos(t * 1.1 + i) * 3;
    ctx.fillStyle = '#fff8ea';
    ellipse(ctx, cx, cy, 15, 12);
    ctx.fill();
    circle(ctx, cx + 12, cy - 10, 8);
    ctx.fill();
    ctx.fillStyle = '#e8802e';
    triangle(ctx, cx + 20, cy - 9, 4, false, '#e8802e');
    ctx.fillStyle = '#e85d5d';
    circle(ctx, cx + 12, cy - 17, 3);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(58, 42, 26, 0.85)';
  rr(ctx, c.x + 8, c.y - 24, 150, 24, 6);
  ctx.fill();
  text(ctx, `COOP — ${state.chickens} chicken${state.chickens === 1 ? '' : 's'}`, c.x + 83, c.y - 12, 13, '#fff3d6', 'center', true);
}

function drawStall(ctx, state) {
  const s = STALL;
  ctx.fillStyle = '#8a5a33';
  ctx.fillRect(s.x + 10, s.y + 66, s.w - 20, s.h - 66);
  // Striped awning.
  for (let i = 0; i < 7; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#d94f3d' : '#fff3d6';
    ctx.fillRect(s.x + i * (s.w / 7), s.y, s.w / 7, 52);
  }
  ctx.fillStyle = '#5d3a20';
  ctx.fillRect(s.x, s.y + 52, s.w, 8);
  // Crates with produce.
  const crates = [
    { dx: 18, color: '#e8802e' },
    { dx: 78, color: '#f2ead8' },
    { dx: 138, color: '#e07820' },
    { dx: 198, color: '#e85d8a' },
  ];
  for (const cr of crates) {
    ctx.fillStyle = '#a0713f';
    ctx.fillRect(s.x + cr.dx, s.y + 84, 52, 34);
    ctx.fillStyle = cr.color;
    for (let j = 0; j < 3; j++) {
      circle(ctx, s.x + cr.dx + 12 + j * 14, s.y + 80, 9);
      ctx.fill();
    }
  }
  ctx.fillStyle = 'rgba(58, 42, 26, 0.85)';
  rr(ctx, s.x + 8, s.y + s.h - 26, 190, 22, 6);
  ctx.fill();
  text(ctx, 'MARKET — press B', s.x + 103, s.y + s.h - 15, 13, '#fff3d6', 'center', true);
}

// ---- crops ----

function drawCrop(ctx, cropKey, stage, cx, cy, t, seed) {
  const c = CROPS[cropKey];
  const s = Math.sin(t * 2 + seed) * 1.5;
  if (stage === 0) {
    ctx.strokeStyle = c.leaf;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy + 10);
    ctx.lineTo(cx - 4 + s, cy - 4);
    ctx.moveTo(cx, cy + 10);
    ctx.lineTo(cx + 4 - s, cy - 4);
    ctx.stroke();
    return;
  }
  // Leaves grow with the stage.
  const leafR = 6 + stage * 4;
  ctx.fillStyle = c.leaf;
  for (let i = 0; i < 3 + stage; i++) {
    const a = (-Math.PI / 2) + (i - (2 + stage) / 2) * 0.55;
    ellipse(ctx, cx + Math.cos(a) * leafR * 0.8, cy + 4 - Math.abs(Math.sin(a)) * leafR * 0.9, 6 + stage, 3 + stage * 0.8);
    ctx.fill();
  }
  if (stage === 1) return;
  // Buds, then fruit.
  const fy = cy - 2 - stage * 2;
  if (stage === 2) {
    ctx.fillStyle = c.fruitAlt;
    for (let i = 0; i < 3; i++) {
      circle(ctx, cx - 10 + i * 10, fy - 2, 4);
      ctx.fill();
    }
    return;
  }
  // Ripe: big fruit, unmistakable at a glance, with a sparkle.
  ctx.fillStyle = c.fruit;
  if (cropKey === 'pumpkin') {
    ellipse(ctx, cx, fy + 4, 17, 13);
    ctx.fill();
    ctx.strokeStyle = '#b85c14';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(cx - 8, fy - 6);
    ctx.quadraticCurveTo(cx - 10, fy + 10, cx - 6, fy + 15);
    ctx.moveTo(cx + 8, fy - 6);
    ctx.quadraticCurveTo(cx + 10, fy + 10, cx + 6, fy + 15);
    ctx.stroke();
  } else if (cropKey === 'starberry') {
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i * TAU) / 5;
      circle(ctx, cx + Math.cos(a) * 9, fy + Math.sin(a) * 9, 5);
      ctx.fill();
    }
    ctx.fillStyle = c.fruitAlt;
    circle(ctx, cx, fy, 4);
    ctx.fill();
  } else {
    circle(ctx, cx, fy + 2, 11);
    ctx.fill();
    ctx.fillStyle = c.fruitAlt;
    circle(ctx, cx - 4, fy - 1, 4);
    ctx.fill();
  }
  const tw = 0.5 + 0.5 * Math.sin(t * 4 + seed * 3);
  ctx.fillStyle = `rgba(255, 240, 150, ${0.35 + tw * 0.6})`;
  const sx = cx + 14;
  const sy = fy - 12;
  ctx.beginPath();
  ctx.moveTo(sx, sy - 6);
  ctx.lineTo(sx + 2, sy - 2);
  ctx.lineTo(sx + 6, sy);
  ctx.lineTo(sx + 2, sy + 2);
  ctx.lineTo(sx, sy + 6);
  ctx.lineTo(sx - 2, sy + 2);
  ctx.lineTo(sx - 6, sy);
  ctx.lineTo(sx - 2, sy - 2);
  ctx.closePath();
  ctx.fill();
}

function drawField(ctx, state, t) {
  for (const field of [FIELD_A, FIELD_B]) {
    ctx.fillStyle = 'rgba(58, 42, 26, 0.25)';
    rr(ctx, field.x - 8, field.y - 8, field.cols * TILE + 16, field.rows * TILE + 16, 10);
    ctx.fill();
  }
  for (const p of state.plots) {
    const r = plotRect(p);
    const locked = p.field === 'B' && !state.fieldB;
    if (locked) {
      ctx.fillStyle = 'rgba(120, 90, 50, 0.55)';
      ctx.fillRect(r.x + 2, r.y + 2, r.w - 4, r.h - 4);
      ctx.strokeStyle = 'rgba(255, 243, 214, 0.7)';
      ctx.lineWidth = 2;
      ctx.strokeRect(r.x + 8, r.y + 8, r.w - 16, r.h - 16);
      continue;
    }
    if (p.tilled) {
      ctx.fillStyle = p.watered ? PALETTE.soilWet : PALETTE.soil;
      rr(ctx, r.x + 2, r.y + 2, r.w - 4, r.h - 4, 6);
      ctx.fill();
      ctx.fillStyle = p.watered ? '#4a2d18' : PALETTE.soilDark;
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(r.x + 8, r.y + 12 + i * 18, r.w - 16, 3);
      }
    } else {
      ctx.fillStyle = '#7fae4e';
      rr(ctx, r.x + 2, r.y + 2, r.w - 4, r.h - 4, 6);
      ctx.fill();
      ctx.fillStyle = '#6d9c3f';
      for (let i = 0; i < 3; i++) {
        ctx.fillRect(r.x + 10 + i * 16, r.y + 8, 3, r.h - 16);
      }
    }
    if (p.crop) {
      drawCrop(ctx, p.crop, p.stage, r.x + r.w / 2, r.y + r.h / 2 + 8, t, p.col * 7 + p.row * 3);
    }
  }
  // Hover highlight: the tool lands exactly where aimed.
  if (state.hoverTile && state.screen === 'play') {
    const r = plotRect(state.hoverTile);
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    ctx.strokeRect(r.x + 3, r.y + 3, r.w - 6, r.h - 6);
  }
  if (!state.fieldB) {
    text(ctx, 'NEW LAND — 120g at the market', FIELD_B.x + FIELD_B.cols * TILE / 2, FIELD_B.y - 20, 13, PALETTE.ink, 'center', true);
  }
}

// ---- farmer ----

function drawToolInHand(ctx, tool, cx, cy, angle) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  ctx.strokeStyle = '#5d3a20';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -26);
  ctx.stroke();
  if (tool === 'hoe') {
    ctx.fillStyle = '#9aa0a8';
    ctx.beginPath();
    ctx.moveTo(-2, -26);
    ctx.lineTo(12, -22);
    ctx.lineTo(12, -14);
    ctx.lineTo(-2, -18);
    ctx.closePath();
    ctx.fill();
  } else if (tool === 'can') {
    ctx.fillStyle = '#5b8fa8';
    ctx.fillRect(-8, -30, 16, 14);
    ctx.beginPath();
    ctx.moveTo(8, -26);
    ctx.lineTo(16, -20);
    ctx.stroke();
  } else if (tool === 'seeds') {
    ctx.fillStyle = '#e8b84b';
    for (let i = 0; i < 3; i++) {
      circle(ctx, -6 + i * 6, -24, 3);
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = '#c8ccd2';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(4, -22, 10, Math.PI * 0.9, Math.PI * 2.1);
    ctx.stroke();
  }
  ctx.restore();
}

function drawFarmer(ctx, state, t) {
  const f = state.farmer;
  const bob = f.moving ? Math.sin(t * 10) * 2 : Math.sin(t * 2) * 0.8;
  const x = f.x;
  const y = f.y + bob;
  // Shadow.
  ctx.fillStyle = 'rgba(58, 42, 26, 0.3)';
  ellipse(ctx, x, f.y + 24, 20, 6);
  ctx.fill();
  // Legs and overalls.
  ctx.fillStyle = '#3f6fb5';
  ctx.fillRect(x - 11, y + 2, 9, 20);
  ctx.fillRect(x + 2, y + 2, 9, 20);
  ctx.fillStyle = '#e8b84b';
  ctx.fillRect(x - 13, y - 12, 26, 16);
  ctx.fillStyle = '#3f6fb5';
  ctx.fillRect(x - 13, y - 12, 5, 16);
  ctx.fillRect(x + 8, y - 12, 5, 16);
  // Head and straw hat.
  ctx.fillStyle = '#f2c89b';
  circle(ctx, x, y - 22, 11);
  ctx.fill();
  ctx.fillStyle = '#e8c96a';
  ellipse(ctx, x, y - 30, 17, 5);
  ctx.fill();
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(x - 9, y - 40, 18, 11);
  // Tool arm swings when a tool is used.
  const swing = f.swing > 0 ? Math.sin(f.swing * Math.PI) * 0.9 : 0;
  const handX = f.dir === 'left' ? x - 16 : x + 16;
  const handY = y - 6;
  const angle = (f.dir === 'left' ? 0.7 : -0.7) - swing;
  drawToolInHand(ctx, state.selectedTool, handX, handY, angle);
  ctx.fillStyle = '#f2c89b';
  circle(ctx, handX, handY, 4);
  ctx.fill();
}

// ---- particles, floats, toast ----

export function spawnParticles(state, x, y, kind, n) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * TAU;
    const sp = 40 + Math.random() * 120;
    state.particles.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 60,
      life: 0.5 + Math.random() * 0.5,
      maxLife: 1,
      kind,
      size: 2 + Math.random() * 4,
      color: kind === 'water' ? '#7ec8e8' : kind === 'coin' ? '#f5b81e' : kind === 'dirt' ? '#8a5a33' : '#ffd94d',
    });
  }
}

export function addFloat(state, x, y, textStr, color) {
  state.floats.push({ x, y, text: textStr, color: color || '#fff3d6', life: 1.2 });
}

function drawParticles(ctx, state, dt) {
  for (const p of state.particles) {
    p.life -= dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 260 * dt;
    if (p.life <= 0) continue;
    ctx.globalAlpha = Math.min(1, p.life * 2);
    ctx.fillStyle = p.color;
    circle(ctx, p.x, p.y, p.size);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const fl of state.floats) {
    fl.life -= dt;
    fl.y -= 30 * dt;
    if (fl.life <= 0) continue;
    ctx.globalAlpha = Math.min(1, fl.life);
    text(ctx, fl.text, fl.x, fl.y, 18, fl.color, 'center', true);
  }
  ctx.globalAlpha = 1;
  state.floats = state.floats.filter((f) => f.life > 0);
}

// ---- HUD ----

function drawWeatherIcon(ctx, weather, x, y) {
  if (weather === 'sunny') {
    ctx.fillStyle = '#ffd94d';
    circle(ctx, x, y, 12);
    ctx.fill();
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * 16, y + Math.sin(a) * 16);
      ctx.lineTo(x + Math.cos(a) * 21, y + Math.sin(a) * 21);
      ctx.stroke();
    }
  } else if (weather === 'cloudy') {
    ctx.fillStyle = '#e8e8e8';
    ellipse(ctx, x, y, 16, 9);
    ctx.fill();
    ellipse(ctx, x + 10, y + 3, 11, 7);
    ctx.fill();
  } else {
    ctx.fillStyle = '#c8d4e8';
    ellipse(ctx, x, y - 2, 16, 9);
    ctx.fill();
    ctx.strokeStyle = '#7ea8d8';
    ctx.lineWidth = 2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(x + i * 9, y + 8);
      ctx.lineTo(x + i * 9 - 2, y + 16);
      ctx.stroke();
    }
  }
}

function drawHud(ctx, state) {
  ctx.fillStyle = 'rgba(58, 42, 26, 0.92)';
  ctx.fillRect(0, 0, CANVAS_W, HUD_H);
  // Gold.
  ctx.fillStyle = PALETTE.gold;
  circle(ctx, 30, 32, 13);
  ctx.fill();
  ctx.fillStyle = '#8a5a00';
  text(ctx, 'g', 30, 33, 14, '#8a5a00', 'center', true);
  text(ctx, `${state.gold}g`, 50, 32, 22, '#ffd94d', 'left', true);
  text(ctx, `goal ${GOLD_TARGET}g`, 50, 52, 12, '#d8c8a8', 'left');
  // Day + weather.
  text(ctx, dayLabel(state), 210, 26, 20, '#fff3d6', 'left', true);
  drawWeatherIcon(ctx, state.weather, 220, 50);
  text(ctx, weatherLabel(state.weather), 254, 50, 14, '#fff3d6', 'left');
  // Market prices strip.
  let px = 470;
  text(ctx, 'MARKET', px, 18, 11, '#d8c8a8', 'left', true);
  px += 8;
  for (const key of [...CROP_ORDER, 'egg']) {
    const price = state.prices[key];
    const move = state.moves[key] || 0;
    ctx.fillStyle = key === 'egg' ? '#fff8ea' : CROPS[key].fruit;
    circle(ctx, px + 6, 44, 7);
    ctx.fill();
    text(ctx, `${price}g`, px + 16, 44, 14, '#fff3d6', 'left', true);
    triangle(ctx, px + 52, 44, 5, move >= 0, move === 0 ? '#d8c8a8' : move > 0 ? '#7ec850' : '#e85d5d');
    px += 74;
  }
  // Inventory: seeds, harvest, eggs.
  let ix = 940;
  text(ctx, 'SEEDS', ix, 18, 11, '#d8c8a8', 'left', true);
  for (const key of CROP_ORDER) {
    ctx.fillStyle = CROPS[key].leaf;
    circle(ctx, ix + 6, 44, 6);
    ctx.fill();
    text(ctx, `${state.seeds[key] || 0}`, ix + 15, 44, 14, '#fff3d6', 'left', true);
    ix += 42;
  }
  text(ctx, `H:${CROP_ORDER.map((k) => state.harvest[k] || 0).join('·')}  E:${state.eggs}`, 1120, 44, 14, '#fff3d6', 'left', true);
}

function drawToolBar(ctx, state) {
  const y = CANVAS_H - BAR_H;
  ctx.fillStyle = 'rgba(58, 42, 26, 0.92)';
  ctx.fillRect(0, y, CANVAS_W, BAR_H);
  let x = 24;
  for (const tool of TOOL_ORDER) {
    const selected = state.selectedTool === tool;
    ctx.fillStyle = selected ? '#f5b81e' : '#6e5238';
    rr(ctx, x, y + 8, 118, 44, 8);
    ctx.fill();
    if (selected) {
      ctx.strokeStyle = '#fff3d6';
      ctx.lineWidth = 2;
      rr(ctx, x, y + 8, 118, 44, 8);
      ctx.stroke();
    }
    text(ctx, TOOLS[tool].key, x + 10, y + 22, 13, selected ? '#3a2a1a' : '#d8c8a8', 'left', true);
    text(ctx, TOOLS[tool].name, x + 26, y + 22, 15, selected ? '#3a2a1a' : '#fff3d6', 'left', true);
    text(ctx, TOOLS[tool].hint, x + 26, y + 40, 11, selected ? '#5d3a20' : '#d8c8a8', 'left');
    x += 128;
  }
  // Seed selector.
  text(ctx, 'SEED (Q):', x + 6, y + 30, 13, '#d8c8a8', 'left', true);
  x += 92;
  for (const key of CROP_ORDER) {
    const selected = state.selectedSeed === key;
    ctx.fillStyle = selected ? '#7ec850' : '#6e5238';
    rr(ctx, x, y + 12, 86, 36, 8);
    ctx.fill();
    ctx.fillStyle = CROPS[key].fruit;
    circle(ctx, x + 12, y + 30, 7);
    ctx.fill();
    text(ctx, `${CROPS[key].name} ${state.seeds[key] || 0}`, x + 24, y + 30, 13, '#fff3d6', 'left', true);
    x += 94;
  }
  text(ctx, `Water ${state.water}/${state.waterMax} · E sleep · B market`, x + 8, y + 30, 13, '#fff3d6', 'left');
}

// ---- market overlay ----

export function marketButtons(state) {
  const panel = { x: 190, y: 84, w: 900, h: 560 };
  const buttons = [];
  const add = (id, x, y, w, h, label, disabled) => {
    buttons.push({ id, rect: { x, y, w, h }, label, disabled: !!disabled });
  };
  let rowY = panel.y + 98;
  for (const key of [...CROP_ORDER, 'egg']) {
    const have = key === 'egg' ? state.eggs : state.harvest[key] || 0;
    add(`sell1:${key}`, panel.x + 560, rowY, 90, 30, 'Sell 1', have < 1);
    add(`sellAll:${key}`, panel.x + 660, rowY, 90, 30, 'Sell all', have < 1);
    rowY += 38;
  }
  let seedX = panel.x + 24;
  for (const key of CROP_ORDER) {
    add(`buySeed:${key}`, seedX, panel.y + 312, 120, 32, `Buy ${CROPS[key].name} ${CROPS[key].seedPrice}g`, state.gold < CROPS[key].seedPrice);
    seedX += 132;
  }
  add('buyChicken', panel.x + 24, panel.y + 390, 200, 34, `Buy chicken ${CHICKEN_PRICE}g (${state.chickens}/6)`, state.gold < CHICKEN_PRICE || state.chickens >= 6);
  if (!state.fieldB) {
    add('buyFieldB', panel.x + 244, panel.y + 390, 220, 34, `Open new land ${FIELD_B_PRICE}g`, state.gold < FIELD_B_PRICE);
  }
  let upX = panel.x + 24;
  for (const key of Object.keys(UPGRADES)) {
    const owned = state.upgrades[key];
    add(`buyUp:${key}`, upX, panel.y + 470, 200, 34, owned ? `${UPGRADES[key].name} — owned` : `${UPGRADES[key].name} ${UPGRADES[key].price}g`, owned || state.gold < UPGRADES[key].price);
    upX += 212;
  }
  add('closeMarket', panel.x + panel.w - 120, panel.y + 12, 100, 30, 'Close (B)', false);
  return { panel, buttons };
}

function drawButton(ctx, b) {
  ctx.fillStyle = b.disabled ? '#6e6258' : '#f5b81e';
  rr(ctx, b.rect.x, b.rect.y, b.rect.w, b.rect.h, 7);
  ctx.fill();
  text(ctx, b.label, b.rect.x + b.rect.w / 2, b.rect.y + b.rect.h / 2 + 1, 13, b.disabled ? '#d8c8a8' : '#3a2a1a', 'center', true);
}

function drawMarket(ctx, state) {
  const { panel, buttons } = marketButtons(state);
  ctx.fillStyle = 'rgba(30, 20, 10, 0.6)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = '#fff3d6';
  rr(ctx, panel.x, panel.y, panel.w, panel.h, 14);
  ctx.fill();
  ctx.strokeStyle = '#a0713f';
  ctx.lineWidth = 3;
  rr(ctx, panel.x, panel.y, panel.w, panel.h, 14);
  ctx.stroke();
  text(ctx, 'EMBERFIELD MARKET', panel.x + 24, panel.y + 28, 24, PALETTE.ink, 'left', true);
  text(ctx, `Gold: ${state.gold}g — prices move every morning. Sell high, plant for tomorrow.`, panel.x + 24, panel.y + 56, 14, '#6e5238', 'left');
  text(ctx, 'SELL YOUR HARVEST', panel.x + 24, panel.y + 88, 13, '#8a5a33', 'left', true);
  let rowY = panel.y + 98;
  for (const key of [...CROP_ORDER, 'egg']) {
    const have = key === 'egg' ? state.eggs : state.harvest[key] || 0;
    const name = key === 'egg' ? 'Egg' : CROPS[key].name;
    const price = state.prices[key];
    const move = state.moves[key] || 0;
    ctx.fillStyle = key === 'egg' ? '#fff8ea' : CROPS[key].fruit;
    circle(ctx, panel.x + 36, rowY + 15, 9);
    ctx.fill();
    text(ctx, `${name} — have ${have} · ${price}g each`, panel.x + 54, rowY + 15, 15, PALETTE.ink, 'left');
    triangle(ctx, panel.x + 330, rowY + 15, 6, move >= 0, move === 0 ? '#a89a7e' : move > 0 ? '#4c8f3e' : '#c65b4e');
    rowY += 38;
  }
  text(ctx, 'BUY SEEDS', panel.x + 24, panel.y + 300, 13, '#8a5a33', 'left', true);
  let seedX = panel.x + 24;
  for (const key of CROP_ORDER) {
    text(ctx, `${CROPS[key].name} · ${CROPS[key].days}d · ~${CROPS[key].basePrice}g`, seedX, panel.y + 358, 12, PALETTE.ink, 'left');
    seedX += 132;
  }
  text(ctx, 'ANIMALS & LAND', panel.x + 24, panel.y + 378, 13, '#8a5a33', 'left', true);
  text(ctx, `Chickens lay 1 egg each morning · feed ${1}g/day each`, panel.x + 24, panel.y + 438, 13, PALETTE.ink, 'left');
  text(ctx, 'UPGRADES', panel.x + 24, panel.y + 458, 13, '#8a5a33', 'left', true);
  let upX = panel.x + 24;
  for (const key of Object.keys(UPGRADES)) {
    text(ctx, UPGRADES[key].desc, upX, panel.y + 518, 11, PALETTE.ink, 'left');
    upX += 212;
  }
  for (const b of buttons) drawButton(ctx, b);
}

// ---- title / end / pause ----

export function titleButtonRect() {
  return { x: CANVAS_W / 2 - 130, y: 560, w: 260, h: 56 };
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(40, 24, 8, 0.45)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = 'rgba(255, 243, 214, 0.96)';
  rr(ctx, 240, 90, 800, 520, 18);
  ctx.fill();
  ctx.strokeStyle = '#a0713f';
  ctx.lineWidth = 3;
  rr(ctx, 240, 90, 800, 520, 18);
  ctx.stroke();
  text(ctx, 'EMBERFIELD FARM', CANVAS_W / 2, 160, 52, PALETTE.ink, 'center', true);
  text(ctx, 'A little valley farm at golden hour. Ten days to the Harvest Festival.', CANVAS_W / 2, 200, 17, '#6e5238', 'center');
  text(ctx, 'Till, plant, water, harvest — and sell on the days prices are high.', CANVAS_W / 2, 226, 17, '#6e5238', 'center');
  text(ctx, `Earn ${GOLD_TARGET}g by the end of Day ${DAY_COUNT} to win the festival.`, CANVAS_W / 2, 252, 17, '#6e5238', 'center', true);
  const lines = [
    'WASD / arrows — walk the farm',
    'Mouse — aim a tool at a tile, click to use it (Space uses it ahead of you)',
    '1 Hoe · 2 Seeds · 3 Watering can · 4 Harvest hand — Q changes seed',
    'Click the well to refill the can · B opens the market · E sleeps to end the day',
    'Rain waters everything free · Chickens lay an egg each morning (feed 1g/day)',
  ];
  lines.forEach((line, i) => text(ctx, line, CANVAS_W / 2, 310 + i * 28, 15, PALETTE.ink, 'center'));
  const b = titleButtonRect();
  ctx.fillStyle = '#f5b81e';
  rr(ctx, b.x, b.y, b.w, b.h, 10);
  ctx.fill();
  text(ctx, 'START FARMING  (Enter)', b.x + b.w / 2, b.y + b.h / 2 + 1, 20, '#3a2a1a', 'center', true);
  text(ctx, 'Chickens, crops, weather and prices — one season, one plan.', CANVAS_W / 2, 640 - 8, 13, '#6e5238', 'center');
}

export function endButtonRect() {
  return { x: CANVAS_W / 2 - 130, y: 580, w: 260, h: 52 };
}

function drawEnd(ctx, state) {
  const s = seasonEndScore(state);
  ctx.fillStyle = 'rgba(40, 24, 8, 0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.fillStyle = 'rgba(255, 243, 214, 0.97)';
  rr(ctx, 300, 80, 680, 560, 18);
  ctx.fill();
  ctx.strokeStyle = '#a0713f';
  ctx.lineWidth = 3;
  rr(ctx, 300, 80, 680, 560, 18);
  ctx.stroke();
  if (state.won) {
    text(ctx, 'HARVEST FESTIVAL!', CANVAS_W / 2, 140, 40, '#4c8f3e', 'center', true);
    text(ctx, 'You did it — the valley feasts on your harvest.', CANVAS_W / 2, 178, 17, '#6e5238', 'center');
  } else {
    text(ctx, 'THE SEASON ENDS', CANVAS_W / 2, 140, 40, '#8e3b32', 'center', true);
    text(ctx, `The festival needed ${GOLD_TARGET}g — you finished with ${state.gold}g. Try again!`, CANVAS_W / 2, 178, 17, '#6e5238', 'center');
  }
  const rows = [
    ['Gold in hand', `${s.gold}g`],
    ['Harvest & eggs still in store', `${s.stock}g`],
    ['Chickens (30g each)', `${s.chickenValue}g`],
    ['Crops harvested', `${s.harvested}`],
    ['Items sold', `${s.sold}`],
    ['Gold earned from sales', `${s.earned}g`],
    ['Best single day', `Day ${Math.max(1, s.bestDay)}`],
  ];
  rows.forEach((row, i) => {
    const y = 230 + i * 34;
    text(ctx, row[0], 360, y, 16, PALETTE.ink, 'left');
    text(ctx, row[1], 920, y, 16, PALETTE.ink, 'right', true);
  });
  text(ctx, `FINAL SCORE: ${s.total}`, CANVAS_W / 2, 500, 30, PALETTE.ink, 'center', true);
  const b = endButtonRect();
  ctx.fillStyle = '#f5b81e';
  rr(ctx, b.x, b.y, b.w, b.h, 10);
  ctx.fill();
  text(ctx, 'PLAY AGAIN  (R)', b.x + b.w / 2, b.y + b.h / 2 + 1, 18, '#3a2a1a', 'center', true);
}

function drawPause(ctx) {
  ctx.fillStyle = 'rgba(40, 24, 8, 0.55)';
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  text(ctx, 'PAUSED', CANVAS_W / 2, CANVAS_H / 2 - 20, 44, '#fff3d6', 'center', true);
  text(ctx, 'Press P to keep farming', CANVAS_W / 2, CANVAS_H / 2 + 30, 18, '#fff3d6', 'center');
}

// ---- main draw ----

export function drawScene(ctx, state, input, t, dt) {
  drawSky(ctx, state, t);
  drawHouse(ctx);
  drawWell(ctx);
  drawCoop(ctx, state, t);
  drawStall(ctx, state);
  drawField(ctx, state, t);
  if (state.screen !== 'title') drawFarmer(ctx, state, t);
  drawParticles(ctx, state, dt);
  if (state.screen === 'play' || state.screen === 'market') {
    drawHud(ctx, state);
    drawToolBar(ctx, state);
  }
  if (state.screen === 'market') drawMarket(ctx, state);
  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.screen === 'end') drawEnd(ctx, state);
  if (state.paused && state.screen === 'play') drawPause(ctx);
  // Toast message (not over the market panel, which starts at the same y).
  if (state.message && state.messageT > 0 && state.screen !== 'market') {
    ctx.font = '15px "Trebuchet MS", Verdana, sans-serif';
    const w = ctx.measureText(state.message).width + 36;
    ctx.fillStyle = 'rgba(58, 42, 26, 0.9)';
    rr(ctx, CANVAS_W / 2 - w / 2, 76, w, 36, 8);
    ctx.fill();
    text(ctx, state.message, CANVAS_W / 2, 95, 15, '#fff3d6', 'center', true);
  }
  // Sleep fade.
  if (state.sleepFade > 0) {
    ctx.fillStyle = `rgba(20, 14, 40, ${state.sleepFade})`;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    if (state.sleepFade > 0.4) {
      text(ctx, 'Night falls over Emberfield…', CANVAS_W / 2, CANVAS_H / 2, 26, '#fff3d6', 'center', true);
    }
  }
}
