// Emberfield Farm — the calendar: days, seasons, weather and sleep.
// One focused job: the day loop. A day ends when the farmer sleeps, so
// it never drags; weather and prices are seeded per day so the calendar
// is something the player plans around.
import { DAY_COUNT, GOLD_TARGET } from './config.js';
import { daySeed, mulberry32 } from './random.js';
import { growMorning } from './crops.js';
import { morningEggs } from './animals.js';
import { rollPrices, priceMoves } from './market.js';

export const WEATHERS = ['sunny', 'cloudy', 'rain'];

// Roll the weather for a day from the base seed: mostly sunny, sometimes
// cloudy, rain about one day in five — and rain waters everything free.
export function rollWeather(baseSeed, day) {
  const rng = mulberry32(daySeed(baseSeed, day) ^ 0x5f3759df);
  const r = rng();
  if (r < 0.55) return 'sunny';
  if (r < 0.8) return 'cloudy';
  return 'rain';
}

export function weatherLabel(weather) {
  if (weather === 'sunny') return 'Sunny';
  if (weather === 'cloudy') return 'Cloudy';
  return 'Rain';
}

// Advance to the next morning. Applies growth, eggs, feed, prices and
// weather, then reports a one-line summary for the toast.
export function sleepToNextDay(state) {
  const raining = state.weather === 'rain';
  const grew = growMorning(state.plots, raining);
  const eggs = morningEggs(state);
  // Sprinkler waters the top row of Field A before growth is counted next
  // morning — it waters now so tomorrow's growth sees it.
  if (state.upgrades.sprinkler) {
    for (const p of state.plots) {
      if (p.field === 'A' && p.row === 0 && p.crop) p.watered = true;
    }
  }
  state.day += 1;
  state.prevPrices = state.prices;
  state.prices = rollPrices(state.seed, state.day);
  state.moves = priceMoves(state.prices, state.prevPrices);
  state.weather = rollWeather(state.seed, state.day);
  state.water = state.waterMax;
  const parts = [];
  if (grew > 0) parts.push(`${grew} crop${grew > 1 ? 's' : ''} grew`);
  if (eggs.eggs > 0) parts.push(`${eggs.eggs} egg${eggs.eggs > 1 ? 's' : ''} laid`);
  if (eggs.feedPaid > 0) parts.push(`feed ${eggs.feedPaid}g`);
  if (state.weather === 'rain') parts.push('rain waters the fields');
  if (state.day > DAY_COUNT) {
    state.screen = 'end';
    state.won = state.gold >= GOLD_TARGET;
  }
  return parts.join(' · ') || 'A quiet night';
}

export function dayLabel(state) {
  return `Day ${Math.min(state.day, DAY_COUNT)} / ${DAY_COUNT} — Spring`;
}

export function seasonEndScore(state) {
  let stock = 0;
  for (const key of Object.keys(state.harvest)) stock += (state.harvest[key] || 0) * state.prices[key];
  stock += state.eggs * state.prices.egg;
  const chickenValue = state.chickens * 30;
  return {
    gold: state.gold,
    stock,
    chickenValue,
    total: state.gold + stock + chickenValue,
    harvested: state.stats.harvested,
    sold: state.stats.sold,
    earned: state.stats.earned,
    bestDay: state.stats.bestDay,
  };
}
