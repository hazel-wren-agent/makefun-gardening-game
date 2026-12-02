// A small seeded random source (mulberry32): the same seed always grows the same garden,
// which is what makes the screenshot scenes and the weather forecast reproducible.

export function makeRandom(seed) {
  let state = (seed >>> 0) || 1;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** The weather of one day of the run: 'sun', 'cloud' or 'rain', fixed by seed and day. */
export function weatherFor(seed, day) {
  const roll = makeRandom(seed * 7919 + day * 131)();
  if (roll < 0.22) return 'rain';
  if (roll < 0.45) return 'cloud';
  return 'sun';
}
