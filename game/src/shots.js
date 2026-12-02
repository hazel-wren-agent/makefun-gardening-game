// The screenshot scenes behind ?shot=start|play|harvest|end. Each one arranges a real world
// by the game's own rules (beds planted with set growth and moisture, a real day on the
// calendar, a real basket), so the frame is what play actually looks like, and the same
// seed always stages the same frame.
import { CROPS, TOOLS } from './config.js';
import { bedRect, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

function plant(state, index, crop, growthDays, moisture) {
  const bed = state.beds[index];
  bed.crop = crop;
  bed.growth = growthDays;
  bed.moisture = moisture;
  bed.ripeAge = 0;
  bed.withered = false;
}
function tool(id) { return TOOLS.find((t) => t.id === id); }
function pointerOverBed(index, dx = 0, dy = -6) {
  const r = bedRect(index);
  return { x: r.x + r.w / 2 + dx, y: r.y + r.h / 2 + dy, inside: true };
}

/** Stage the named scene into `world` and say what to draw over it. */
export function stageShot(name, world) {
  if (name === 'play') return stagePlay(world);
  if (name === 'harvest') return stageHarvest(world);
  if (name === 'end') return stageEnd(world);
  // start: the title over a young spring garden.
  plant(world, 0, 'puffroot', 0.4, 0.9);
  plant(world, 1, 'puffroot', 1.3, 0.8);
  plant(world, 5, 'moonberry', 0.8, 0.9);
  plant(world, 6, 'ambermelon', 1.1, 0.7);
  plant(world, 9, 'puffroot', 0.1, 0.4);
  world.day = 2;
  world.dayTime = 8;
  return { screen: SCREEN_TITLE, tool: tool('plant-puffroot'), pointer: { x: 0, y: 0, inside: false } };
}

function stagePlay(world) {
  world.day = 11; // Summer, day 4 — the Moonberry season
  world.weather = 'sun';
  world.dayTime = 13;
  world.coins = 86;
  world.earned = 154;
  world.seeds = { puffroot: 2, moonberry: 3, ambermelon: 1 };
  world.basket = { puffroot: 1, moonberry: 2, ambermelon: 0 };
  plant(world, 0, 'puffroot', CROPS.puffroot.growDays, 0.85); // ripe
  plant(world, 1, 'moonberry', 2.6, 0.9); // fruiting
  plant(world, 2, 'ambermelon', 2.2, 0.75); // leafy
  plant(world, 4, 'moonberry', 0.5, 0.8); // sprout
  plant(world, 5, 'puffroot', 1.2, 0.55); // leafy, being watered now
  plant(world, 6, 'ambermelon', 3.6, 0.9); // fruiting melon
  plant(world, 8, 'moonberry', CROPS.moonberry.growDays, 0.7); // ripe
  plant(world, 9, 'puffroot', 0.2, 0.08); // just sown and dry — asking for water
  plant(world, 11, 'ambermelon', 0.9, 0.85); // sprout
  world.beds[3].moisture = 0.3;
  world.beds[7].moisture = 0.95;
  world.beds[10].moisture = 0.2;
  world.fx.push({ bed: 5, kind: 'splash', t: 0.25 });
  world.message = 'Watered. It will grow while the soil stays moist.';
  return { screen: SCREEN_PLAY, tool: tool('water'), pointer: pointerOverBed(5) };
}

function stageHarvest(world) {
  world.day = 16; // Autumn, day 2 — the Ambermelon season
  world.weather = 'sun';
  world.dayTime = 18;
  world.coins = 132;
  world.earned = 268;
  world.seeds = { puffroot: 3, moonberry: 2, ambermelon: 2 };
  world.basket = { puffroot: 2, moonberry: 1, ambermelon: 3 };
  plant(world, 0, 'ambermelon', CROPS.ambermelon.growDays, 0.8); // ripe melon
  plant(world, 1, 'moonberry', CROPS.moonberry.growDays, 0.75); // ripe
  plant(world, 2, 'puffroot', CROPS.puffroot.growDays, 0.9); // ripe
  plant(world, 3, 'ambermelon', 4.1, 0.85); // nearly there
  plant(world, 5, 'ambermelon', CROPS.ambermelon.growDays, 0.65); // ripe melon
  plant(world, 6, 'moonberry', 1.8, 0.9); // leafy
  plant(world, 7, 'puffroot', CROPS.puffroot.growDays, 0.8); // ripe
  plant(world, 9, 'moonberry', CROPS.moonberry.growDays, 0.7); // ripe
  plant(world, 10, 'puffroot', 0.7, 0.5); // sprout
  world.beds[4].moisture = 0.4;
  world.beds[8].moisture = 0.25;
  world.beds[11].moisture = 0.6;
  world.fx.push({ bed: 0, kind: 'sparkle', t: 0.2 });
  world.message = 'Ambermelon picked! It sells at dusk, and dropped a seed.';
  return { screen: SCREEN_PLAY, tool: tool('harvest'), pointer: pointerOverBed(0, 10, 0) };
}

function stageEnd(world) {
  world.day = 21;
  world.weather = 'cloud';
  world.coins = 96;
  world.earned = 342;
  world.harvested = 23;
  world.seeds = { puffroot: 5, moonberry: 3, ambermelon: 2 };
  plant(world, 1, 'moonberry', 2.2, 0.5);
  plant(world, 6, 'ambermelon', 3.4, 0.4);
  const withered = world.beds[9];
  withered.crop = 'puffroot'; withered.growth = 2; withered.withered = true; withered.moisture = 0;
  world.over = true;
  world.summary = { earned: 342, harvested: 23, coins: 96, best: 342 };
  world.message = 'The season is over — see how the garden did!';
  return { screen: SCREEN_OVER, tool: tool('harvest'), pointer: { x: 0, y: 0, inside: false } };
}
