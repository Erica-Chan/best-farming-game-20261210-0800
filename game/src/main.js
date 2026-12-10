// Emberfield Farm — game loop and state machine.
// One focused job: own the state, run the loop, and wire input to the
// systems (crops, animals, market, calendar). Rendering lives in render.js.
import {
  CANVAS_W, CANVAS_H, TILE, FIELD_A, FIELD_B, CROP_ORDER, CROPS,
  START_GOLD, DAY_COUNT, GOLD_TARGET, TOOLS,
} from './config.js';
import { createInput, wasPressed, consumeClick, moveVector, tileAtPoint, pointInWell, pointInStall, pointInCoop, pointInRect } from './input.js';
import { ensureAudio, setMuted, sfx } from './audio.js';
import { createPlots, plotAt, plotCenter, tillPlot, plantPlot, waterPlot, harvestPlot, isRipe } from './crops.js';
import { rollPrices, priceMoves, sell, buySeed, buyChicken, buyFieldB, buyUpgrade } from './market.js';
import { rollWeather, sleepToNextDay } from './calendar.js';
import { drawScene, marketButtons, titleButtonRect, endButtonRect, spawnParticles, addFloat } from './render.js';
import { applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');

export function createState(seed) {
  const prices = rollPrices(seed, 1);
  return {
    seed,
    screen: 'title', // title | play | market | end
    paused: false,
    muted: false,
    day: 1,
    gold: START_GOLD,
    weather: rollWeather(seed, 1),
    prices,
    prevPrices: rollPrices(seed, 0),
    moves: priceMoves(prices, rollPrices(seed, 0)),
    seeds: { turnip: 6, carrot: 2, pumpkin: 0, starberry: 0 },
    harvest: { turnip: 0, carrot: 0, pumpkin: 0, starberry: 0 },
    eggs: 0,
    chickens: 0,
    fieldB: false,
    upgrades: { bigCan: false, sprinkler: false, boots: false },
    selectedTool: 'hoe',
    selectedSeed: 'turnip',
    water: 10,
    waterMax: 10,
    farmer: { x: 480, y: 500, dir: 'down', moving: false, swing: 0 },
    plots: createPlots(),
    particles: [],
    floats: [],
    hoverTile: null,
    message: '',
    messageT: 0,
    sleepFade: 0,
    won: false,
    stats: { harvested: 0, sold: 0, earned: 0, bestDay: 1 },
    dayEarned: 0,
    bestDayEarned: 0,
  };
}

let state = createState((Math.random() * 1e9) | 0);
let shotMode = null;

// Deterministic screenshot hooks: ?shot=start|play|harvest|end&seed=N
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number(params.get('seed') || '1');
if (shot && ['start', 'play', 'harvest', 'end'].includes(shot)) {
  shotMode = shot;
  applyShot(state, shot, Number.isFinite(seedParam) ? seedParam : 1);
}

const input = createInput(canvas);

function say(msg, secs = 3) {
  state.message = msg;
  state.messageT = secs;
  if (statusEl) statusEl.textContent = msg;
}

function useToolOn(plot) {
  if (!plot) return;
  if (plot.field === 'B' && !state.fieldB) {
    say('New land — buy it at the market (B) for 120g');
    sfx.error();
    return;
  }
  const center = plotCenter(plot);
  const tool = state.selectedTool;
  state.farmer.swing = 1;
  if (tool === 'hoe') {
    const msg = tillPlot(plot);
    if (msg) { say(msg); sfx.error(); return; }
    sfx.thud();
    spawnParticles(state, center.x, center.y, 'dirt', 8);
  } else if (tool === 'seeds') {
    const before = state.seeds[state.selectedSeed];
    const msg = plantPlot(plot, state.selectedSeed, state.seeds);
    if (msg) { say(msg); sfx.error(); return; }
    if (before !== state.seeds[state.selectedSeed]) {
      sfx.plant();
      spawnParticles(state, center.x, center.y, 'leaf', 6);
      addFloat(state, center.x, center.y - 20, CROPS[state.selectedSeed].name, '#c8f0a8');
    }
  } else if (tool === 'can') {
    if (state.water <= 0) {
      say('The can is empty — click the well to refill');
      sfx.error();
      return;
    }
    const targets = [plot];
    if (state.upgrades.bigCan) {
      const left = plotAt(state.plots, plot.field, plot.col - 1, plot.row);
      const right = plotAt(state.plots, plot.field, plot.col + 1, plot.row);
      if (left) targets.push(left);
      if (right) targets.push(right);
    }
    let watered = 0;
    for (const t of targets) {
      if (t.crop && !t.watered && !isRipe(t)) {
        waterPlot(t);
        watered += 1;
      }
    }
    if (watered === 0) {
      say(plot.crop ? 'Already watered today' : 'Nothing planted here to water');
      sfx.error();
      return;
    }
    state.water -= 1;
    sfx.splash();
    for (const t of targets) {
      const c = plotCenter(t);
      spawnParticles(state, c.x, c.y, 'water', 10);
    }
  } else if (tool === 'harvest') {
    const key = harvestPlot(plot, state.harvest);
    if (!key) {
      say(plot.crop ? 'Not ripe yet — water it and wait a day' : 'Nothing to harvest here');
      sfx.error();
      return;
    }
    state.stats.harvested += 1;
    sfx.pop();
    spawnParticles(state, center.x, center.y, 'leaf', 10);
    addFloat(state, center.x, center.y - 24, `+1 ${CROPS[key].name}`, '#ffd94d');
  }
}

// The tile directly in front of the farmer, for the Space key.
function facedTile() {
  const f = state.farmer;
  const ahead = { x: f.x, y: f.y };
  if (f.dir === 'up') ahead.y -= TILE * 0.75;
  if (f.dir === 'down') ahead.y += TILE * 0.75;
  if (f.dir === 'left') ahead.x -= TILE * 0.75;
  if (f.dir === 'right') ahead.x += TILE * 0.75;
  const hit = tileAtPoint(ahead.x, ahead.y);
  if (!hit) return null;
  return plotAt(state.plots, hit.field, hit.col, hit.row);
}

function sleep() {
  if (state.screen !== 'play') return;
  if (state.dayEarned > state.bestDayEarned) {
    state.bestDayEarned = state.dayEarned;
    state.stats.bestDay = state.day;
  }
  state.dayEarned = 0;
  const summary = sleepToNextDay(state);
  state.sleepFade = 1;
  sfx.sleep();
  say(summary ? `Day ${state.day}: ${summary}` : `Day ${state.day}`, 4);
  if (state.screen === 'end') {
    if (state.won) sfx.fanfare();
    say(state.won ? 'Harvest Festival — you won!' : 'The season is over', 5);
  }
}

function startGame() {
  const seed = state.seed;
  state = createState(seed);
  state.screen = 'play';
  say('Day 1 — till the soil, plant, and water. Sleep (E) to end the day.', 5);
}

function handleMarketClick(click) {
  const { buttons } = marketButtons(state);
  for (const b of buttons) {
    if (b.disabled) continue;
    if (!pointInRect(click.x, click.y, b.rect)) continue;
    const [action, arg] = b.id.split(':');
    sfx.click();
    if (action === 'closeMarket') {
      state.screen = 'play';
      return;
    }
    if (action === 'sell1' || action === 'sellAll') {
      const n = action === 'sell1' ? 1 : 999;
      const before = state.gold;
      const earned = sell(state, arg, n);
      if (earned > 0) {
        state.dayEarned += earned;
        sfx.coin();
        const c = plotCenter(state.plots[0]);
        spawnParticles(state, state.farmer.x, state.farmer.y - 30, 'coin', 12);
        say(`Sold for ${earned}g (was ${before}g)`);
      } else {
        say('Nothing to sell');
        sfx.error();
      }
      return;
    }
    if (action === 'buySeed') {
      const msg = buySeed(state, arg);
      if (msg) { say(msg); sfx.error(); } else { sfx.coin(); say(`Bought 1 ${CROPS[arg].name} seed`); }
      return;
    }
    if (action === 'buyChicken') {
      const msg = buyChicken(state);
      if (msg) { say(msg); sfx.error(); } else { sfx.cluck(); say('A chicken joins the coop — it lays an egg each morning'); }
      return;
    }
    if (action === 'buyFieldB') {
      const msg = buyFieldB(state);
      if (msg) { say(msg); sfx.error(); } else { sfx.coin(); say('New land open — 16 more plots to farm'); }
      return;
    }
    if (action === 'buyUp') {
      const msg = buyUpgrade(state, arg);
      if (msg) { say(msg); sfx.error(); } else { sfx.coin(); say('Upgrade bought'); }
      return;
    }
  }
}

function handleClick(click) {
  ensureAudio();
  if (state.screen === 'title') {
    if (pointInRect(click.x, click.y, titleButtonRect())) {
      sfx.click();
      startGame();
    }
    return;
  }
  if (state.screen === 'end') {
    if (pointInRect(click.x, click.y, endButtonRect())) {
      sfx.click();
      startGame();
    }
    return;
  }
  if (state.screen === 'market') {
    handleMarketClick(click);
    return;
  }
  if (state.paused) return;
  if (pointInWell(click.x, click.y)) {
    state.water = state.waterMax;
    sfx.splash();
    say('Can refilled at the well');
    return;
  }
  if (pointInStall(click.x, click.y)) {
    state.screen = 'market';
    sfx.click();
    return;
  }
  if (pointInCoop(click.x, click.y)) {
    sfx.cluck();
    say(state.chickens > 0 ? `${state.chickens} chicken${state.chickens === 1 ? '' : 's'} — ${state.eggs} egg${state.eggs === 1 ? '' : 's'} waiting` : 'No chickens yet — buy one at the market (B)');
    return;
  }
  const hit = tileAtPoint(click.x, click.y);
  if (hit) {
    const plot = plotAt(state.plots, hit.field, hit.col, hit.row);
    useToolOn(plot);
  }
}

function update(dt) {
  if (state.messageT > 0) state.messageT -= dt;
  if (state.sleepFade > 0) state.sleepFade = Math.max(0, state.sleepFade - dt * 1.4);
  if (state.farmer.swing > 0) state.farmer.swing = Math.max(0, state.farmer.swing - dt * 2.2);
  if (state.screen !== 'play' || state.paused) return;

  // Walk.
  const mv = moveVector(input);
  const speed = state.upgrades.boots ? 260 : 170;
  const f = state.farmer;
  f.moving = mv.x !== 0 || mv.y !== 0;
  if (f.moving) {
    f.x = Math.min(CANVAS_W - 20, Math.max(20, f.x + mv.x * speed * dt));
    f.y = Math.min(CANVAS_H - BAR_H - 8, Math.max(96, f.y + mv.y * speed * dt));
    if (Math.abs(mv.x) > Math.abs(mv.y)) f.dir = mv.x > 0 ? 'right' : 'left';
    else f.dir = mv.y > 0 ? 'down' : 'up';
  }
  // Hover highlight follows the mouse.
  if (input.mouse.inside) {
    const hit = tileAtPoint(input.mouse.x, input.mouse.y);
    state.hoverTile = hit ? plotAt(state.plots, hit.field, hit.col, hit.row) : null;
  } else {
    state.hoverTile = null;
  }
}

// Edge-triggered keys for the play screen. Runs BEFORE clicks each frame
// so a tool switch and the click that uses it never land out of order.
function handlePlayKeys() {
  if (wasPressed(input, 'Digit1')) { state.selectedTool = 'hoe'; sfx.click(); }
  if (wasPressed(input, 'Digit2')) { state.selectedTool = 'seeds'; sfx.click(); }
  if (wasPressed(input, 'Digit3')) { state.selectedTool = 'can'; sfx.click(); }
  if (wasPressed(input, 'Digit4')) { state.selectedTool = 'harvest'; sfx.click(); }
  if (wasPressed(input, 'KeyQ')) {
    const i = CROP_ORDER.indexOf(state.selectedSeed);
    state.selectedSeed = CROP_ORDER[(i + 1) % CROP_ORDER.length];
    say(`Seed: ${CROPS[state.selectedSeed].name}`);
    sfx.click();
  }
  if (wasPressed(input, 'Space')) {
    ensureAudio();
    useToolOn(facedTile());
  }
  if (wasPressed(input, 'KeyE')) sleep();
  if (wasPressed(input, 'KeyB')) {
    state.screen = 'market';
    sfx.click();
  }
  if (wasPressed(input, 'KeyP')) {
    state.paused = !state.paused;
    sfx.click();
  }
  if (wasPressed(input, 'KeyM')) {
    state.muted = !state.muted;
    setMuted(state.muted);
    say(state.muted ? 'Sound off' : 'Sound on');
  }
  if (wasPressed(input, 'KeyR')) startGame();
}

function handleGlobalKeys() {
  if (state.screen === 'title' && wasPressed(input, 'Enter')) {
    ensureAudio();
    sfx.click();
    startGame();
    return;
  }
  if (state.screen === 'end' && (wasPressed(input, 'KeyR') || wasPressed(input, 'Enter'))) {
    ensureAudio();
    startGame();
    return;
  }
  if (state.screen === 'market') {
    if (wasPressed(input, 'KeyB') || wasPressed(input, 'Escape')) {
      state.screen = 'play';
      sfx.click();
    }
    if (wasPressed(input, 'KeyM')) {
      state.muted = !state.muted;
      setMuted(state.muted);
    }
    return;
  }
}

let last = performance.now();
let elapsed = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  elapsed += dt;
  handleGlobalKeys();
  if (state.screen === 'play') {
    if (state.paused) {
      if (wasPressed(input, 'KeyP')) {
        state.paused = false;
        sfx.click();
      }
    } else {
      handlePlayKeys();
    }
  }
  const click = consumeClick(input);
  if (click) handleClick(click);
  update(dt);
  drawScene(ctx, state, input, elapsed, dt);
  requestAnimationFrame(frame);
}

// Playtest hooks: the automated browser checks drive the game through
// these instead of guessing at pixels.
window.__ember = {
  get state() { return state; },
  shot: shotMode,
  useToolOn,
  sleep,
  startGame,
  say,
  version: 'emberfield-1.0',
};
window.__emberReady = true;
requestAnimationFrame(frame);
