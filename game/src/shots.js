// Emberfield Farm — deterministic screenshot scenes for ?shot= hooks.
// One focused job: build a fixed, attractive farm state for each shot so
// screenshots are reproducible: same seed, same picture, every time.
//   ?shot=start   title screen over a tended farm at dawn
//   ?shot=play    mid-day farming: farmer watering, crops at every stage
//   ?shot=harvest ripe field + market open, gold flying
//   ?shot=end     season-end festival screen with a winning score
import { createPlots, plotAt } from './crops.js';
import { rollPrices, priceMoves } from './market.js';
import { rollWeather } from './calendar.js';
import { mulberry32 } from './random.js';

// Fill a fresh state with a lively farm: tilled rows, crops at every
// stage, a few ripe ones ready to pick.
function plantDemoFarm(state, rng) {
  const plan = [
    ['turnip', 3], ['turnip', 2], ['carrot', 1], ['carrot', 3], ['pumpkin', 2],
    ['pumpkin', 3], ['starberry', 1], ['starberry', 2],
    ['turnip', 1], ['carrot', 2], ['pumpkin', 1], ['starberry', 3],
    ['turnip', 3], ['carrot', 3], ['pumpkin', 3], ['starberry', 0],
  ];
  let i = 0;
  for (const p of state.plots) {
    if (p.field !== 'A') continue;
    if (i >= plan.length) break;
    const [crop, stage] = plan[i];
    p.tilled = true;
    p.crop = crop;
    p.stage = stage;
    p.watered = rng() < 0.6;
    i += 1;
  }
  // A second tilled row, empty and waiting for seed.
  for (const p of state.plots) {
    if (p.field === 'A' && p.row === 3) p.tilled = true;
  }
}

export function applyShot(state, shot, seed) {
  const rng = mulberry32(seed * 7919 + 13);
  state.seed = seed;
  state.day = shot === 'end' ? 11 : shot === 'harvest' ? 6 : shot === 'play' ? 4 : 1;
  state.weather = rollWeather(seed, state.day);
  state.prevPrices = rollPrices(seed, Math.max(1, state.day - 1));
  state.prices = rollPrices(seed, state.day);
  state.moves = priceMoves(state.prices, state.prevPrices);
  state.plots = createPlots();

  if (shot === 'start') {
    // Cover scene: the farm itself at dawn, farmer with hoe in the field,
    // crops at every stage, HUD legible — the title screen is a panel over
    // this same farm, but the cover must show the game, not the panel.
    plantDemoFarm(state, rng);
    state.gold = 142;
    state.seeds = { turnip: 6, carrot: 4, pumpkin: 2, starberry: 1 };
    state.harvest = { turnip: 2, carrot: 1, pumpkin: 0, starberry: 0 };
    state.eggs = 3;
    state.chickens = 3;
    state.farmer.x = 330;
    state.farmer.y = 290;
    state.farmer.dir = 'up';
    state.farmer.swing = 0.6;
    state.selectedTool = 'hoe';
    state.screen = 'play';
    return;
  }
  if (shot === 'play') {
    plantDemoFarm(state, rng);
    state.gold = 238;
    state.seeds = { turnip: 4, carrot: 5, pumpkin: 2, starberry: 1 };
    state.harvest = { turnip: 3, carrot: 2, pumpkin: 1, starberry: 0 };
    state.eggs = 4;
    state.chickens = 4;
    state.fieldB = true;
    for (const p of state.plots) {
      if (p.field === 'B' && p.row < 2) {
        p.tilled = true;
        p.crop = p.col % 2 === 0 ? 'pumpkin' : 'carrot';
        p.stage = 1 + (p.col % 2);
        p.watered = true;
      }
    }
    const target = plotAt(state.plots, 'A', 4, 1);
    state.farmer.x = 48 + 4 * 62 + 31;
    state.farmer.y = 132 + 1 * 62 + 31 + 70;
    state.farmer.dir = 'up';
    state.farmer.swing = 0.6;
    state.selectedTool = 'can';
    state.selectedSeed = 'carrot';
    state.water = 8;
    state.screen = 'play';
    return;
  }
  if (shot === 'harvest') {
    plantDemoFarm(state, rng);
    for (const p of state.plots) {
      if (p.field === 'A' && p.crop) {
        p.stage = p.crop === 'turnip' ? 3 : p.stage;
        if (p.row === 0) p.stage = 3;
      }
    }
    state.gold = 486;
    state.seeds = { turnip: 2, carrot: 3, pumpkin: 1, starberry: 2 };
    state.harvest = { turnip: 6, carrot: 4, pumpkin: 2, starberry: 1 };
    state.eggs = 6;
    state.chickens = 5;
    state.farmer.x = 320;
    state.farmer.y = 300;
    state.farmer.dir = 'right';
    state.farmer.swing = 0.5;
    state.selectedTool = 'harvest';
    state.screen = 'market';
    state.message = 'Pumpkins sold for 38g each — a great day at market!';
    state.messageT = 3;
    return;
  }
  // end: a winning season.
  plantDemoFarm(state, rng);
  state.gold = 684;
  state.seeds = { turnip: 3, carrot: 2, pumpkin: 1, starberry: 1 };
  state.harvest = { turnip: 4, carrot: 3, pumpkin: 2, starberry: 1 };
  state.eggs = 5;
  state.chickens = 6;
  state.stats = { harvested: 41, sold: 33, earned: 512, bestDay: 8 };
  state.won = true;
  state.screen = 'end';
}
