// Sunpatch Garden — the numbers every other file reads: the field, the crops, the seasons.
// Nothing here decides anything; world.js owns the rules and render.js owns the drawing.

/** The logical size the whole game is drawn at; main.js scales it to the window. */
export const VIEW = { width: 1280, height: 720 };

/** Seconds of real time in one garden day. */
export const DAY_SECONDS = 30;

/** The beds: a grid of soil plots the player tends. */
export const BEDS = { cols: 4, rows: 3, x: 236, y: 150, w: 196, h: 148, gapX: 18, gapY: 16 };

/** Three seasons of seven days; the run ends when day 21 ends. */
export const SEASONS = [
  { name: 'Spring', days: 7, star: 'puffroot', sky: '#bfe6c8', light: '#eafbe9' },
  { name: 'Summer', days: 7, star: 'moonberry', sky: '#a8dcf0', light: '#fdf6d8' },
  { name: 'Autumn', days: 7, star: 'ambermelon', sky: '#f2c98f', light: '#fdeeda' },
];
export const SEASON_DAYS = SEASONS.reduce((sum, s) => sum + s.days, 0);

/**
 * The three crops. growDays is watered days from seed to ripe; a crop only grows while its
 * bed is moist. price is what one harvested crop sells for at dusk; seedCost buys one seed.
 * The season's star crop sells for half again as much.
 */
export const CROPS = {
  puffroot: {
    name: 'Puffroot', growDays: 2, price: 9, seedCost: 3,
    leaf: '#4da34f', deep: '#35703a', fruit: '#f08c2e', fruitPale: '#f7c489',
    blurb: 'Fast and cheerful: ripe in 2 watered days.',
  },
  moonberry: {
    name: 'Moonberry', growDays: 3, price: 16, seedCost: 5,
    leaf: '#5d9e6e', deep: '#3c7350', fruit: '#4b3f9e', fruitPale: '#9a8fd0',
    blurb: 'Dusky berries in 3 watered days; loves daily watering.',
  },
  ambermelon: {
    name: 'Ambermelon', growDays: 5, price: 34, seedCost: 8,
    leaf: '#6fae54', deep: '#49793a', fruit: '#f2a91f', fruitPale: '#f7d47e',
    blurb: 'A slow giant: 5 watered days, but a fat payout.',
  },
};
export const CROP_KEYS = Object.keys(CROPS);

/** The tools on the palette, in key order 1..6. */
export const TOOLS = [
  { id: 'plant-puffroot', key: '1', label: 'Sow Puffroot', crop: 'puffroot' },
  { id: 'plant-moonberry', key: '2', label: 'Sow Moonberry', crop: 'moonberry' },
  { id: 'plant-ambermelon', key: '3', label: 'Sow Ambermelon', crop: 'ambermelon' },
  { id: 'water', key: '4', label: 'Watering Can', crop: null },
  { id: 'harvest', key: '5', label: 'Harvest Basket', crop: null },
  { id: 'clear', key: '6', label: 'Trowel', crop: null },
];

/** Starting purse and seed pouch for a fresh season. */
export const START = { coins: 12, seeds: { puffroot: 4, moonberry: 2, ambermelon: 1 } };
