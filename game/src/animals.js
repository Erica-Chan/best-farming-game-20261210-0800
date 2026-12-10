// Emberfield Farm — chickens: the daily-yield trade against feed cost.
// One focused job: the coop, eggs, and the morning feed bill.
import { CHICKEN_MAX, FEED_PER_DAY } from './config.js';

// Chickens are just a count plus a little wander for the render layer:
// each chicken has a home slot in the coop and a jitter offset.
export function createFlock() {
  return { count: 0, offsets: [] };
}

export function buyChicken(state) {
  if (state.chickens >= CHICKEN_MAX) return 'The coop is full';
  return null;
}

// Morning in the coop: pay feed for each chicken; every fed chicken lays
// one egg. Returns {eggs, feedPaid, hungry} for the morning summary.
export function morningEggs(state) {
  const feedDue = state.chickens * FEED_PER_DAY;
  const feedPaid = Math.min(feedDue, state.gold);
  state.gold -= feedPaid;
  const fed = FEED_PER_DAY > 0 ? Math.floor(feedPaid / FEED_PER_DAY) : 0;
  const eggs = fed;
  state.eggs += eggs;
  return { eggs, feedPaid, hungry: state.chickens - fed };
}

// Wander offsets for rendering, seeded so chickens sit still per frame.
export function chickenSpots(count, rng) {
  const spots = [];
  for (let i = 0; i < count; i++) {
    spots.push({ dx: rng() * 200 - 100, dy: rng() * 60 - 30, phase: rng() * 6.28 });
  }
  return spots;
}
