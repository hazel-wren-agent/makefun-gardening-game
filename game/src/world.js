// Sunpatch Garden — the rules: beds, crops, water, days and the purse.
// A bed is { crop, growth, moisture, ripeAge } or an empty bed has crop null. growth counts
// watered days; a crop is ripe when growth reaches its growDays, and withers if it then
// sits unharvested for WITHER_DAYS more. At dusk the basket sells and the day rolls over.
import { BEDS, CROPS, CROP_KEYS, DAY_SECONDS, SEASONS, SEASON_DAYS, START } from './config.js';
import { weatherFor } from './random.js';

export const STAGE_COUNT = 5; // seed, sprout, leafy, fruiting, ripe
const WITHER_DAYS = 1.5;
const MOISTURE_DRAIN = 1 / DAY_SECONDS; // a full watering lasts about a day

export function seasonOf(day) {
  let rest = day;
  for (let i = 0; i < SEASONS.length; i += 1) {
    if (rest <= SEASONS[i].days) return { index: i, ...SEASONS[i], dayInSeason: rest };
    rest -= SEASONS[i].days;
  }
  return { index: SEASONS.length - 1, ...SEASONS[SEASONS.length - 1], dayInSeason: SEASONS[SEASONS.length - 1].days };
}

/** Growth stage 0..4 of a planted bed, from its growth against the crop's schedule. */
export function stageOf(bed) {
  if (!bed.crop) return -1;
  const frac = bed.growth / CROPS[bed.crop].growDays;
  if (frac >= 1) return 4;
  return Math.min(3, Math.floor(frac * 4));
}

export function isRipe(bed) {
  return Boolean(bed.crop) && bed.growth >= CROPS[bed.crop].growDays && !bed.withered;
}

export function createWorld(seed) {
  const beds = [];
  for (let i = 0; i < BEDS.cols * BEDS.rows; i += 1) {
    beds.push({ crop: null, growth: 0, moisture: 0.25, ripeAge: 0, withered: false });
  }
  return {
    seed,
    beds,
    day: 1,
    dayTime: 0, // seconds into the current day
    coins: START.coins,
    seeds: { ...START.seeds },
    basket: { puffroot: 0, moonberry: 0, ambermelon: 0 }, // harvested, sells at dusk
    earned: 0, // season earnings, the score
    harvested: 0,
    lastSale: 0,
    message: 'Pick a seed packet and click a bed to sow.',
    over: false,
    summary: null,
    weather: weatherFor(seed, 1),
    fx: [], // transient sparkles and splashes render.js animates: {x, y, kind, t}
  };
}

/** The price one crop of `key` sells for today (the season's star pays half again). */
export function priceOf(state, key) {
  const star = seasonOf(state.day).star === key;
  return Math.round(CROPS[key].price * (star ? 1.5 : 1));
}

export function basketValue(state) {
  return CROP_KEYS.reduce((sum, key) => sum + state.basket[key] * priceOf(state, key), 0);
}

/** Use the selected tool on bed `index`; returns a short sound cue name or null. */
export function useTool(state, tool, index) {
  const bed = state.beds[index];
  if (!bed || state.over) return null;
  if (tool.crop) {
    if (bed.crop) { state.message = 'That bed is taken — harvest or clear it first.'; return null; }
    if (state.seeds[tool.crop] <= 0) { state.message = `No ${CROPS[tool.crop].name} seeds left — buy more below.`; return null; }
    state.seeds[tool.crop] -= 1;
    bed.crop = tool.crop; bed.growth = 0; bed.ripeAge = 0; bed.withered = false;
    state.message = `${CROPS[tool.crop].name} sown. Water it so it can grow.`;
    return 'plant';
  }
  if (tool.id === 'water') {
    if (bed.moisture > 0.92) { state.message = 'That bed is already soaked.'; return null; }
    bed.moisture = 1;
    state.fx.push({ bed: index, kind: 'splash', t: 0 });
    state.message = bed.crop ? 'Watered. It will grow while the soil stays moist.' : 'Watered the soil.';
    return 'water';
  }
  if (tool.id === 'harvest') {
    if (!bed.crop) { state.message = 'Nothing grows there yet.'; return null; }
    if (bed.withered) return clearBed(state, bed, 'Cleared the withered plant.');
    if (!isRipe(bed)) { state.message = 'Not ripe yet — give it more watered days.'; return null; }
    state.basket[bed.crop] += 1;
    state.seeds[bed.crop] += 1; // every harvest drops a seed back in the pouch
    state.harvested += 1;
    state.fx.push({ bed: index, kind: 'sparkle', t: 0 });
    state.message = `${CROPS[bed.crop].name} picked! It sells at dusk, and dropped a seed.`;
    bed.crop = null; bed.growth = 0; bed.ripeAge = 0;
    return 'harvest';
  }
  if (tool.id === 'clear') {
    if (!bed.crop) { state.message = 'That bed is already empty.'; return null; }
    return clearBed(state, bed, 'Bed cleared.');
  }
  return null;
}

function clearBed(state, bed, message) {
  bed.crop = null; bed.growth = 0; bed.ripeAge = 0; bed.withered = false;
  state.message = message;
  return 'clear';
}

/** Buy one seed of `key` for the purse, if it can pay. */
export function buySeed(state, key) {
  const cost = CROPS[key].seedCost;
  if (state.coins < cost) { state.message = `Not enough coins for a ${CROPS[key].name} seed (${cost}c).`; return null; }
  state.coins -= cost;
  state.seeds[key] += 1;
  state.message = `Bought a ${CROPS[key].name} seed for ${cost}c.`;
  return 'buy';
}

/** Advance the world by dt seconds: moisture drains, moist crops grow, ripe ones age. */
export function step(state, dt) {
  for (const fx of state.fx) fx.t += dt;
  state.fx = state.fx.filter((fx) => fx.t < 0.8);
  if (state.over) return;
  for (const bed of state.beds) {
    if (bed.moisture > 0) bed.moisture = Math.max(0, bed.moisture - MOISTURE_DRAIN * dt * 0.7);
    if (bed.crop && !bed.withered) {
      if (isRipe(bed)) {
        bed.ripeAge += dt / DAY_SECONDS;
        if (bed.ripeAge >= WITHER_DAYS) bed.withered = true;
      } else if (bed.moisture > 0.05) {
        bed.growth += dt / DAY_SECONDS;
      }
    }
  }
  state.dayTime += dt;
  if (state.dayTime >= DAY_SECONDS) endDay(state);
}

/** Dusk: sell the basket, roll the calendar, rain soaks every bed, the season may end. */
export function endDay(state) {
  const sale = basketValue(state);
  state.lastSale = sale;
  state.coins += sale;
  state.earned += sale;
  for (const key of CROP_KEYS) state.basket[key] = 0;
  if (state.day >= SEASON_DAYS) {
    state.over = true;
    state.summary = {
      earned: state.earned,
      harvested: state.harvested,
      coins: state.coins,
      best: Math.max(state.earned, Number(state.best || 0)),
    };
    state.message = 'The season is over — see how the garden did!';
    return;
  }
  state.day += 1;
  state.dayTime = 0;
  state.weather = weatherFor(state.seed, state.day);
  if (state.weather === 'rain') for (const bed of state.beds) bed.moisture = 1;
  const season = seasonOf(state.day);
  state.message = sale > 0
    ? `Dusk: the basket sold for ${sale}c. ${season.name} day ${season.dayInSeason} — ${state.weather === 'rain' ? 'rain soaks every bed!' : 'a new day in the garden.'}`
    : `${season.name} day ${season.dayInSeason} begins. ${state.weather === 'rain' ? 'Rain soaks every bed!' : ''}`;
}

/** A fresh season in the same world object (the New Season button). */
export function restart(state) {
  const fresh = createWorld(state.seed + 1);
  fresh.best = Math.max(state.earned, Number(state.best || 0));
  Object.assign(state, fresh);
}
