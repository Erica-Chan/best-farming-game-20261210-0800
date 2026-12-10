// Emberfield Farm — the market board: daily prices, selling, the shop.
// One focused job: every gold decision. Prices are the planning hook:
// each day's price is a seeded walk from the base, so planting is a bet
// on a future price.
import { CROPS, CROP_ORDER, EGG_BASE_PRICE, CHICKEN_PRICE, FIELD_B_PRICE, UPGRADES } from './config.js';
import { daySeed, mulberry32 } from './random.js';

// Roll today's prices from the base seed and the day number. A crop's
// price drifts 0.7x–1.5x around its base, whole gold only.
export function rollPrices(baseSeed, day) {
  const rng = mulberry32(daySeed(baseSeed, day));
  const prices = {};
  for (const key of CROP_ORDER) {
    const f = 0.7 + rng() * 0.8;
    prices[key] = Math.max(1, Math.round(CROPS[key].basePrice * f));
  }
  prices.egg = Math.max(1, Math.round(EGG_BASE_PRICE * (0.7 + rng() * 0.8)));
  return prices;
}

// Price arrows: +1 up, -1 down, 0 flat vs yesterday.
export function priceMoves(today, yesterday) {
  const moves = {};
  for (const key of [...CROP_ORDER, 'egg']) {
    moves[key] = today[key] > yesterday[key] ? 1 : today[key] < yesterday[key] ? -1 : 0;
  }
  return moves;
}

// Sell harvested crops / eggs at today's price. Returns gold earned.
export function sell(state, kind, amount) {
  const price = state.prices[kind];
  let have = 0;
  if (kind === 'egg') have = state.eggs;
  else have = state.harvest[kind] || 0;
  const n = Math.min(amount, have);
  if (n <= 0) return 0;
  if (kind === 'egg') state.eggs -= n;
  else state.harvest[kind] -= n;
  const earned = n * price;
  state.gold += earned;
  state.stats.earned += earned;
  state.stats.sold += n;
  return earned;
}

export function sellAllValue(state) {
  let v = 0;
  for (const key of CROP_ORDER) v += (state.harvest[key] || 0) * state.prices[key];
  v += state.eggs * state.prices.egg;
  return v;
}

// Buy one seed of a type. Returns a message or null.
export function buySeed(state, cropKey) {
  const price = CROPS[cropKey].seedPrice;
  if (state.gold < price) return 'Not enough gold';
  state.gold -= price;
  state.seeds[cropKey] = (state.seeds[cropKey] || 0) + 1;
  return null;
}

export function buyChicken(state) {
  if (state.chickens >= 6) return 'The coop is full (6)';
  if (state.gold < CHICKEN_PRICE) return 'Not enough gold';
  state.gold -= CHICKEN_PRICE;
  state.chickens += 1;
  return null;
}

export function buyFieldB(state) {
  if (state.fieldB) return 'Already yours';
  if (state.gold < FIELD_B_PRICE) return 'Not enough gold';
  state.gold -= FIELD_B_PRICE;
  state.fieldB = true;
  return null;
}

export function buyUpgrade(state, key) {
  const up = UPGRADES[key];
  if (!up) return 'Unknown upgrade';
  if (state.upgrades[key]) return 'Already bought';
  if (state.gold < up.price) return 'Not enough gold';
  state.gold -= up.price;
  state.upgrades[key] = true;
  if (key === 'bigCan') state.waterMax = 20;
  return null;
}
