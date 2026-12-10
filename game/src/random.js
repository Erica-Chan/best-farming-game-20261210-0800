// Emberfield Farm — small seeded random number generator.
// One focused job: reproducible randomness so screenshot scenes and daily
// weather/prices are the same for a given seed.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Roll one value in [min, max) from a seeded stream.
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// Pick one item from an array with a seeded stream.
export function pick(rng, items) {
  return items[Math.floor(rng() * items.length)];
}

// A stable per-day seed: day 3 of seed 7 is always the same weather.
export function daySeed(baseSeed, day) {
  return (baseSeed * 100003 + day * 9176 + 11) >>> 0;
}
