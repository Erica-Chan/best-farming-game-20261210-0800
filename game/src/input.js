// Emberfield Farm — keyboard and mouse input, plus tile targeting.
// One focused job: turn raw events into game intents (move, use tool,
// open panels) and tell the game which plot tile the mouse is aiming at.
import { CANVAS_W, CANVAS_H, FIELD_A, FIELD_B, TILE, WELL, STALL, COOP } from './config.js';

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouse: { x: -1, y: -1, inside: false },
    clicked: null, // {x, y} consumed once by the game loop
    pressed: new Set(), // keys pressed since last consume
  };

  function toCanvas(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((clientX - r.left) / r.width) * CANVAS_W,
      y: ((clientY - r.top) / r.height) * CANVAS_H,
    };
  }

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    input.keys.add(e.code);
    input.pressed.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
      e.preventDefault();
    }
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  canvas.addEventListener('mousemove', (e) => {
    const p = toCanvas(e.clientX, e.clientY);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
    input.mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => { input.mouse.inside = false; });
  canvas.addEventListener('mousedown', (e) => {
    const p = toCanvas(e.clientX, e.clientY);
    input.clicked = p;
  });
  return input;
}

// True once for a key pressed since the last call (edge-triggered).
export function wasPressed(input, code) {
  if (input.pressed.has(code)) {
    input.pressed.delete(code);
    return true;
  }
  return false;
}

export function consumeClick(input) {
  const c = input.clicked;
  input.clicked = null;
  return c;
}

// Movement direction from WASD / arrow keys, normalised.
export function moveVector(input) {
  let x = 0;
  let y = 0;
  if (input.keys.has('KeyA') || input.keys.has('ArrowLeft')) x -= 1;
  if (input.keys.has('KeyD') || input.keys.has('ArrowRight')) x += 1;
  if (input.keys.has('KeyW') || input.keys.has('ArrowUp')) y -= 1;
  if (input.keys.has('KeyS') || input.keys.has('ArrowDown')) y += 1;
  if (x !== 0 && y !== 0) {
    x *= Math.SQRT1_2;
    y *= Math.SQRT1_2;
  }
  return { x, y };
}

// Which plot tile (if any) sits under a canvas point. Returns
// {field, col, row, cx, cy} or null.
export function tileAtPoint(px, py) {
  for (const [field, def] of [['A', FIELD_A], ['B', FIELD_B]]) {
    const col = Math.floor((px - def.x) / TILE);
    const row = Math.floor((py - def.y) / TILE);
    if (col >= 0 && col < def.cols && row >= 0 && row < def.rows) {
      return { field, col, row, cx: def.x + col * TILE + TILE / 2, cy: def.y + row * TILE + TILE / 2 };
    }
  }
  return null;
}

export function pointInWell(px, py) {
  const dx = px - WELL.x;
  const dy = py - WELL.y;
  return dx * dx + dy * dy < (WELL.r + 14) * (WELL.r + 14);
}

export function pointInRect(px, py, r) {
  return px >= r.x && px <= r.x + r.w && py >= r.y && py <= r.y + r.h;
}

export function pointInStall(px, py) {
  return pointInRect(px, py, STALL);
}

export function pointInCoop(px, py) {
  return pointInRect(px, py, COOP);
}
