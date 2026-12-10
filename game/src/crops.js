// Emberfield Farm — crops: planting, watering, growth and harvest.
// One focused job: the plot grid and everything that grows in it.
import { CROPS, CROP_ORDER, FIELD_A, FIELD_B, TILE } from './config.js';

// A plot: {field, col, row, tilled, crop, stage, watered}.
// stage 0 sprout, 1 leafy, 2 budding, 3 ripe. stage grows only on a
// watered (or rainy) morning, so watering is the daily chore.
export function createPlots() {
  const plots = [];
  for (const [field, def] of [['A', FIELD_A], ['B', FIELD_B]]) {
    for (let row = 0; row < def.rows; row++) {
      for (let col = 0; col < def.cols; col++) {
        plots.push({ field, col, row, tilled: false, crop: null, stage: 0, watered: false });
      }
    }
  }
  return plots;
}

export function plotAt(plots, field, col, row) {
  return plots.find((p) => p.field === field && p.col === col && p.row === row) || null;
}

export function plotCenter(plot) {
  const def = plot.field === 'A' ? FIELD_A : FIELD_B;
  return { x: def.x + plot.col * TILE + TILE / 2, y: def.y + plot.row * TILE + TILE / 2 };
}

export function plotRect(plot) {
  const def = plot.field === 'A' ? FIELD_A : FIELD_B;
  return { x: def.x + plot.col * TILE, y: def.y + plot.row * TILE, w: TILE, h: TILE };
}

// Growth stages a crop needs before it is ripe.
export function stagesFor(cropKey) {
  return CROPS[cropKey].days;
}

export function isRipe(plot) {
  return plot.crop !== null && plot.stage >= stagesFor(plot.crop);
}

// One morning passes: watered crops (or every crop when it rains) grow
// a stage. Returns how many crops grew, for the morning summary.
export function growMorning(plots, raining) {
  let grew = 0;
  for (const p of plots) {
    if (!p.crop) continue;
    if (p.watered || raining) {
      if (p.stage < stagesFor(p.crop)) {
        p.stage += 1;
        grew += 1;
      }
    }
    p.watered = false;
  }
  return grew;
}

// Hoe: turn untilled grass into tilled soil. Returns a message or null.
export function tillPlot(plot) {
  if (plot.tilled) return 'Already tilled';
  plot.tilled = true;
  return null;
}

// Plant the selected seed in tilled empty soil.
export function plantPlot(plot, cropKey, seeds) {
  if (!plot.tilled) return 'Till the soil first (tool 1)';
  if (plot.crop) return 'Something already grows here';
  if ((seeds[cropKey] || 0) <= 0) return `No ${CROPS[cropKey].name} seeds — buy more at the market (B)`;
  seeds[cropKey] -= 1;
  plot.crop = cropKey;
  plot.stage = 0;
  plot.watered = false;
  return null;
}

// Water a planted crop. Returns a message or null.
export function waterPlot(plot) {
  if (!plot.crop) return 'Nothing planted here to water';
  if (plot.watered) return 'Already watered today';
  if (isRipe(plot)) return 'Already ripe — harvest it (tool 4)';
  plot.watered = true;
  return null;
}

// Harvest a ripe crop into the inventory. Returns the crop key or null.
export function harvestPlot(plot, harvest) {
  if (!isRipe(plot)) {
    if (!plot.crop) return null;
    return null;
  }
  const key = plot.crop;
  harvest[key] = (harvest[key] || 0) + 1;
  plot.crop = null;
  plot.stage = 0;
  plot.watered = false;
  return key;
}

// How many crops sit at each stage — used by the HUD and screenshots.
export function stageCounts(plots) {
  const counts = { 0: 0, 1: 0, 2: 0, 3: 0 };
  for (const p of plots) {
    if (p.crop) counts[Math.min(3, p.stage)] += 1;
  }
  return counts;
}

export function cropNames() {
  return CROP_ORDER;
}
