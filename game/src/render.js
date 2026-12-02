// Sunpatch Garden — every pixel: the beds and their crops, the calendar, the palette with
// the watering can in hand, the seed pouch and the harvest basket. Pure canvas 2D, flat
// colours, no assets. Geometry helpers live here too, so input hit-testing (in main.js)
// uses exactly the rectangles that are drawn.
import { BEDS, CROPS, CROP_KEYS, SEASONS, SEASON_DAYS, TOOLS, VIEW } from './config.js';
import { basketValue, isRipe, priceOf, seasonOf, stageOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

export function bedRect(index) {
  const col = index % BEDS.cols;
  const row = Math.floor(index / BEDS.cols);
  return { x: BEDS.x + col * (BEDS.w + BEDS.gapX), y: BEDS.y + row * (BEDS.h + BEDS.gapY), w: BEDS.w, h: BEDS.h };
}
export function toolRect(i) { return { x: 16, y: 96 + i * 78, w: 176, h: 68 }; }
export function buyRect(i) { return { x: 700 + i * 188, y: 656, w: 176, h: 48 }; }
export const END_DAY_RECT = { x: 1096, y: 560, w: 168, h: 62 };
export const NEW_SEASON_RECT = { x: 490, y: 470, w: 300, h: 64 };

const WEATHER_GLYPH = { sun: '☀', cloud: '☁', rain: '🌧' };

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}
function text(ctx, str, x, y, size, colour, align = 'left', bold = false) {
  ctx.fillStyle = colour;
  ctx.font = `${bold ? '700 ' : ''}${size}px "Trebuchet MS", "Segoe UI", sans-serif`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}
/** Deterministic 0..1 jitter from an index, so every frame (and screenshot) agrees. */
function jitter(index, salt) {
  const v = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

export function draw(ctx, state, screen, tool, pointer, now) {
  const season = seasonOf(state.day);
  // Sky and grass.
  const sky = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  sky.addColorStop(0, season.sky);
  sky.addColorStop(0.35, season.light);
  sky.addColorStop(0.36, '#8fce6d');
  sky.addColorStop(1, '#69b455');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawFence(ctx);
  for (let i = 0; i < state.beds.length; i += 1) drawBed(ctx, state, i, now);
  if (state.weather === 'rain' && screen === SCREEN_PLAY) drawRain(ctx, now);
  drawTopBar(ctx, state, season);
  drawPalette(ctx, state, tool);
  drawSideCards(ctx, state, season);
  drawBottomBar(ctx, state);
  if (screen === SCREEN_PLAY || screen === SCREEN_TITLE) drawHeldTool(ctx, tool, pointer, state);
  if (screen === SCREEN_TITLE) drawTitle(ctx, state);
  if (screen === SCREEN_OVER) drawSummary(ctx, state);
}

function drawFence(ctx) {
  ctx.fillStyle = '#c9a06b';
  ctx.fillRect(0, 118, VIEW.width, 10);
  ctx.fillRect(0, 140, VIEW.width, 8);
  for (let x = 8; x < VIEW.width; x += 46) ctx.fillRect(x, 104, 12, 52);
}

function drawBed(ctx, state, index, now) {
  const bed = state.beds[index];
  const r = bedRect(index);
  // Wooden frame, then soil whose darkness is the moisture the player reads at a glance.
  ctx.fillStyle = '#a4713e';
  roundRect(ctx, r.x - 6, r.y - 6, r.w + 12, r.h + 12, 12); ctx.fill();
  const wet = bed.moisture;
  const soil = `rgb(${Math.round(146 - 62 * wet)}, ${Math.round(98 - 44 * wet)}, ${Math.round(56 - 26 * wet)})`;
  ctx.fillStyle = soil;
  roundRect(ctx, r.x, r.y, r.w, r.h, 8); ctx.fill();
  ctx.strokeStyle = 'rgba(60,35,15,0.35)';
  ctx.lineWidth = 3;
  for (let row = 1; row <= 3; row += 1) {
    ctx.beginPath();
    ctx.moveTo(r.x + 12, r.y + (r.h / 4) * row);
    ctx.lineTo(r.x + r.w - 12, r.y + (r.h / 4) * row);
    ctx.stroke();
  }
  if (bed.crop) drawCrop(ctx, bed, r, index, now);
  else {
    ctx.fillStyle = 'rgba(255,255,255,0.20)';
    ctx.beginPath(); ctx.arc(r.x + r.w / 2, r.y + r.h / 2, 13, 0, Math.PI * 2); ctx.fill();
    text(ctx, '+', r.x + r.w / 2, r.y + r.h / 2 + 1, 24, 'rgba(255,255,255,0.75)', 'center', true);
  }
  // A dry planted bed asks for water; a ripe one sparkles.
  if (bed.crop && !bed.withered && bed.moisture < 0.18 && !isRipe(bed)) {
    text(ctx, '💧', r.x + r.w - 20, r.y + 20, 20, '#fff', 'center');
  }
  for (const fx of state.fx) {
    if (fx.bed !== index) continue;
    if (fx.kind === 'splash') {
      ctx.fillStyle = 'rgba(120,200,255,0.85)';
      for (let d = 0; d < 7; d += 1) {
        const a = (d / 7) * Math.PI * 2 + fx.t * 3;
        const dist = 12 + fx.t * 46;
        ctx.beginPath();
        ctx.arc(r.x + r.w / 2 + Math.cos(a) * dist, r.y + r.h / 2 + Math.sin(a) * dist * 0.6 - fx.t * 18, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
    } else {
      text(ctx, '✦', r.x + r.w / 2 + (jitter(index, 5) - 0.5) * 60, r.y + 26 - fx.t * 22, 26, '#ffe066', 'center');
    }
  }
}

function drawCrop(ctx, bed, r, index, now) {
  const crop = CROPS[bed.crop];
  const cx = r.x + r.w / 2;
  const cy = r.y + r.h / 2 + 14;
  const stage = stageOf(bed);
  if (bed.withered) {
    ctx.strokeStyle = '#7a6248'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let s = -1; s <= 1; s += 1) {
      ctx.beginPath(); ctx.moveTo(cx + s * 16, cy + 26);
      ctx.quadraticCurveTo(cx + s * 22, cy, cx + s * 30, cy + 14); ctx.stroke();
    }
    text(ctx, 'withered', cx, r.y + 20, 14, '#5d4a33', 'center', true);
    return;
  }
  if (stage === 0) {
    ctx.fillStyle = '#6d4525';
    ctx.beginPath(); ctx.ellipse(cx, cy + 20, 34, 10, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = crop.fruitPale;
    for (let s = -1; s <= 1; s += 1) { ctx.beginPath(); ctx.arc(cx + s * 16, cy + 18, 5, 0, Math.PI * 2); ctx.fill(); }
    return;
  }
  // Leafy body grows with the stage.
  const bush = [0, 15, 27, 33, 36][stage];
  ctx.strokeStyle = crop.deep; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, cy + 26); ctx.lineTo(cx, cy + 4); ctx.stroke();
  ctx.fillStyle = crop.leaf;
  for (let leaf = 0; leaf < 7; leaf += 1) {
    const a = (leaf / 7) * Math.PI * 2 + jitter(index, leaf) * 0.7;
    const dist = bush * (0.45 + jitter(index, leaf + 9) * 0.4);
    ctx.beginPath();
    ctx.ellipse(cx + Math.cos(a) * dist, cy - 4 + Math.sin(a) * dist * 0.62, bush * 0.52, bush * 0.34, a, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = crop.deep;
  ctx.beginPath(); ctx.ellipse(cx, cy - 6, bush * 0.5, bush * 0.36, 0, 0, Math.PI * 2); ctx.fill();
  if (stage === 1) return;
  if (bed.crop === 'ambermelon' && stage >= 3) {
    // The melon swells on the ground beside the vine, striped when ripe.
    const rad = stage === 3 ? 15 : 24;
    ctx.fillStyle = stage === 3 ? crop.fruitPale : crop.fruit;
    ctx.beginPath(); ctx.ellipse(cx + 34, cy + 22, rad + 6, rad - 3, 0, 0, Math.PI * 2); ctx.fill();
    if (stage === 4) {
      ctx.strokeStyle = '#d17f06'; ctx.lineWidth = 3;
      for (let s = -1; s <= 1; s += 1) {
        ctx.beginPath(); ctx.ellipse(cx + 34, cy + 22, (rad + 6) * (0.35 + 0.3 * (s + 1) * 0.5), rad - 3, 0, 0, Math.PI * 2); ctx.stroke();
      }
    }
    return;
  }
  if (stage >= 3) {
    const count = stage === 3 ? 3 : 5;
    const colour = stage === 3 ? crop.fruitPale : crop.fruit;
    ctx.fillStyle = colour;
    for (let f = 0; f < count; f += 1) {
      const a = (f / count) * Math.PI * 2 + jitter(index, f + 20);
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * bush * 0.62, cy - 6 + Math.sin(a) * bush * 0.45, stage === 3 ? 6 : 8.5, 0, Math.PI * 2);
      ctx.fill();
    }
    if (bed.crop === 'puffroot' && stage === 4) {
      ctx.fillStyle = crop.fruit;
      ctx.beginPath(); ctx.ellipse(cx, cy + 24, 17, 10, 0, 0, Math.PI * 2); ctx.fill();
    }
  }
  if (stage === 4) {
    const tw = 0.6 + 0.4 * Math.sin(now * 4 + index);
    ctx.fillStyle = `rgba(255,224,102,${0.55 + 0.35 * tw})`;
    for (const [dx, dy] of [[-bush - 8, -26], [bush + 6, -18], [4, -bush - 16]]) {
      text(ctx, '✦', cx + dx, cy + dy, 17, `rgba(255,214,64,${0.5 + 0.4 * tw})`, 'center');
    }
  }
}

function drawRain(ctx, now) {
  ctx.strokeStyle = 'rgba(190,225,255,0.55)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 70; i += 1) {
    const x = (jitter(i, 1) * VIEW.width + now * 60) % VIEW.width;
    const y = (jitter(i, 2) * VIEW.height + now * 520) % VIEW.height;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - 5, y + 16); ctx.stroke();
  }
}

function drawTopBar(ctx, state, season) {
  ctx.fillStyle = 'rgba(255,251,238,0.96)';
  roundRect(ctx, 12, 10, VIEW.width - 24, 62, 14); ctx.fill();
  text(ctx, '🌻 Sunpatch Garden', 28, 41, 25, '#33512e', 'left', true);
  // The season calendar: 21 cells, season-tinted, today ringed, rain marked.
  const x0 = 330; const cw = 30;
  for (let d = 1; d <= SEASON_DAYS; d += 1) {
    const s = seasonOf(d);
    const x = x0 + (d - 1) * (cw + 3);
    ctx.fillStyle = d < state.day ? '#d8d2c2' : ['#bfe3c0', '#ffe9a8', '#f7c489'][s.index];
    roundRect(ctx, x, 18, cw, 34, 6); ctx.fill();
    if (d === state.day && !state.over) {
      ctx.strokeStyle = '#e2543e'; ctx.lineWidth = 3;
      roundRect(ctx, x - 2, 16, cw + 4, 38, 8); ctx.stroke();
    }
    text(ctx, String(d), x + cw / 2, 32, 14, '#4a3b28', 'center', true);
  }
  text(ctx, `${season.name} · Day ${state.day} of ${SEASON_DAYS} · ★ ${CROPS[season.star].name} +50%`, x0, 63, 13.5, '#6b543a', 'left');
  text(ctx, `🪙 ${state.coins}`, 1090, 30, 24, '#8a6414', 'left', true);
  text(ctx, `earned ${state.earned}c`, 1090, 56, 14, '#6b543a', 'left');
}

function drawPalette(ctx, state, tool) {
  text(ctx, 'TOOLS', 24, 84, 13, '#fffbe8', 'left', true);
  for (let i = 0; i < TOOLS.length; i += 1) {
    const t = TOOLS[i];
    const r = toolRect(i);
    const selected = tool.id === t.id;
    ctx.fillStyle = selected ? '#fff3b0' : 'rgba(255,251,238,0.92)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.fill();
    if (selected) { ctx.strokeStyle = '#e2543e'; ctx.lineWidth = 3; roundRect(ctx, r.x, r.y, r.w, r.h, 12); ctx.stroke(); }
    drawToolIcon(ctx, t, r.x + 30, r.y + r.h / 2, 1);
    text(ctx, t.label.replace('Sow ', '').replace('Harvest ', ''), r.x + 56, r.y + 24, 15.5, '#33512e', 'left', true);
    const sub = t.crop ? `seeds × ${state.seeds[t.crop]} · key ${t.key}` : `key ${t.key}`;
    text(ctx, sub, r.x + 56, r.y + 47, 12.5, '#6b543a', 'left');
  }
}

export function drawToolIcon(ctx, t, cx, cy, scale) {
  ctx.save();
  ctx.translate(cx, cy); ctx.scale(scale, scale);
  if (t.crop) {
    const crop = CROPS[t.crop];
    ctx.fillStyle = '#f3e3bb';
    roundRect(ctx, -13, -16, 26, 32, 5); ctx.fill();
    ctx.strokeStyle = '#b08d4f'; ctx.lineWidth = 2; roundRect(ctx, -13, -16, 26, 32, 5); ctx.stroke();
    ctx.fillStyle = crop.fruit;
    ctx.beginPath(); ctx.arc(0, 2, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = crop.leaf;
    ctx.beginPath(); ctx.ellipse(0, -8, 7, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  } else if (t.id === 'water') {
    ctx.fillStyle = '#5b8dd9';
    roundRect(ctx, -12, -8, 24, 18, 4); ctx.fill();
    ctx.beginPath(); ctx.moveTo(10, -4); ctx.lineTo(20, -13); ctx.lineTo(23, -9); ctx.lineTo(14, 2); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#3c629c'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(-2, -12, 8, Math.PI, 0); ctx.stroke();
  } else if (t.id === 'harvest') {
    ctx.fillStyle = '#c98d4b';
    ctx.beginPath(); ctx.moveTo(-14, -4); ctx.lineTo(14, -4); ctx.lineTo(10, 14); ctx.lineTo(-10, 14); ctx.closePath(); ctx.fill();
    ctx.strokeStyle = '#96682f'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(0, -6, 13, Math.PI, 0); ctx.stroke();
  } else {
    ctx.strokeStyle = '#8a8f98'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-9, 13); ctx.lineTo(5, -3); ctx.stroke();
    ctx.fillStyle = '#b9bfc7';
    ctx.beginPath(); ctx.moveTo(5, -14); ctx.lineTo(15, -6); ctx.lineTo(7, 2); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
}

function drawSideCards(ctx, state, season) {
  const x = 1096; const w = 168;
  ctx.fillStyle = 'rgba(255,251,238,0.94)';
  roundRect(ctx, x, 96, w, 108, 12); ctx.fill();
  text(ctx, 'TODAY', x + 14, 116, 12.5, '#6b543a', 'left', true);
  text(ctx, WEATHER_GLYPH[state.weather], x + 34, 152, 40, '#33512e', 'center');
  const weatherName = state.weather === 'rain' ? 'Rain' : state.weather === 'cloud' ? 'Cloudy' : 'Sunny';
  const weatherNote = state.weather === 'rain' ? 'every bed soaked' : state.weather === 'cloud' ? 'mild and grey' : 'bright and warm';
  text(ctx, weatherName, x + 64, 144, 16, '#33512e', 'left', true);
  text(ctx, weatherNote, x + 64, 164, 12, '#6b543a', 'left');
  text(ctx, `★ ${CROPS[season.star].name} pays +50%`, x + 14, 190, 13, '#8a6414', 'left', true);

  ctx.fillStyle = 'rgba(255,251,238,0.94)';
  roundRect(ctx, x, 216, w, 150, 12); ctx.fill();
  text(ctx, '🧺 HARVEST BASKET', x + 14, 236, 12.5, '#6b543a', 'left', true);
  CROP_KEYS.forEach((key, i) => {
    ctx.fillStyle = CROPS[key].fruit;
    ctx.beginPath(); ctx.arc(x + 22, 264 + i * 26, 7, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${CROPS[key].name} × ${state.basket[key]}`, x + 38, 264 + i * 26, 14, '#33512e', 'left');
  });
  text(ctx, `sells at dusk: ${basketValue(state)}c`, x + 14, 348, 13.5, '#8a6414', 'left', true);

  ctx.fillStyle = 'rgba(255,251,238,0.94)';
  roundRect(ctx, x, 378, w, 96, 12); ctx.fill();
  text(ctx, '🌱 SEED POUCH', x + 14, 398, 12.5, '#6b543a', 'left', true);
  CROP_KEYS.forEach((key, i) => {
    text(ctx, `${CROPS[key].name} × ${state.seeds[key]}`, x + 14, 424 + i * 20, 13.5, '#33512e', 'left');
  });

  // Day progress and the End Day button.
  ctx.fillStyle = 'rgba(255,251,238,0.94)';
  roundRect(ctx, x, 486, w, 62, 12); ctx.fill();
  text(ctx, 'Daylight', x + 14, 504, 12.5, '#6b543a', 'left', true);
  ctx.fillStyle = '#e8dfc8'; roundRect(ctx, x + 14, 518, w - 28, 12, 6); ctx.fill();
  ctx.fillStyle = '#f2a91f'; roundRect(ctx, x + 14, 518, (w - 28) * Math.min(1, state.dayTime / 30), 12, 6); ctx.fill();
  ctx.fillStyle = '#e2543e';
  roundRect(ctx, END_DAY_RECT.x, END_DAY_RECT.y, END_DAY_RECT.w, END_DAY_RECT.h, 14); ctx.fill();
  text(ctx, 'End Day ▸', END_DAY_RECT.x + END_DAY_RECT.w / 2, END_DAY_RECT.y + 24, 19, '#ffffff', 'center', true);
  text(ctx, state.lastSale > 0 ? `last dusk: +${state.lastSale}c` : 'basket sells at dusk', END_DAY_RECT.x + END_DAY_RECT.w / 2, END_DAY_RECT.y + 47, 12, '#ffd9d2', 'center');
}

function drawBottomBar(ctx, state) {
  ctx.fillStyle = 'rgba(43,58,36,0.88)';
  roundRect(ctx, 12, 648, VIEW.width - 24, 62, 12); ctx.fill();
  text(ctx, state.message, 28, 672, 16.5, '#fdf6d8', 'left');
  text(ctx, 'SEED SHOP', 700, 664, 11, '#cfd8b8', 'left', true);
  CROP_KEYS.forEach((key, i) => {
    const r = buyRect(i);
    ctx.fillStyle = 'rgba(255,251,238,0.95)';
    roundRect(ctx, r.x, r.y, r.w, r.h, 10); ctx.fill();
    ctx.fillStyle = CROPS[key].fruit;
    ctx.beginPath(); ctx.arc(r.x + 18, 680, 8, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${CROPS[key].name} seed`, r.x + 32, 672, 13.5, '#33512e', 'left', true);
    text(ctx, `buy · ${CROPS[key].seedCost}c`, r.x + 32, 692, 12.5, '#8a6414', 'left');
  });
}

function drawHeldTool(ctx, tool, pointer, state) {
  if (!pointer.inside) return;
  const { x, y } = pointer;
  ctx.fillStyle = 'rgba(0,0,0,0.18)';
  ctx.beginPath(); ctx.ellipse(x, y + 22, 20, 6, 0, 0, Math.PI * 2); ctx.fill();
  drawToolIcon(ctx, tool, x, y, 1.35);
  if (tool.id === 'water') {
    text(ctx, '💧', x + 22, y - 16, 18, '#7ec3ff', 'center');
  }
  void state;
}

function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(30,45,26,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#fffbe8';
  roundRect(ctx, 340, 168, 600, 330, 22); ctx.fill();
  text(ctx, '🌻', 640, 224, 44, '#33512e', 'center');
  text(ctx, 'SUNPATCH GARDEN', 640, 272, 46, '#33512e', 'center', true);
  text(ctx, 'Sow · water · harvest — 21 days, three seasons, one garden.', 640, 312, 18, '#6b543a', 'center');
  text(ctx, 'Click a seed packet, then a bed. Keep the soil moist so crops grow.', 640, 352, 15.5, '#4a3b28', 'center');
  text(ctx, 'Ripe crops sell at dusk. The season’s ★ crop pays +50%.', 640, 378, 15.5, '#4a3b28', 'center');
  text(ctx, 'Keys 1–6 pick a tool · Space ends the day', 640, 404, 15.5, '#4a3b28', 'center');
  ctx.fillStyle = '#e2543e';
  roundRect(ctx, 490, 428, 300, 48, 14); ctx.fill();
  text(ctx, 'Click anywhere to play', 640, 452, 18, '#ffffff', 'center', true);
  void state;
}

function drawSummary(ctx, state) {
  const s = state.summary || { earned: state.earned, harvested: state.harvested, coins: state.coins, best: state.earned };
  ctx.fillStyle = 'rgba(30,45,26,0.5)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#fffbe8';
  roundRect(ctx, 340, 150, 600, 400, 22); ctx.fill();
  text(ctx, '🍂 Season Complete!', 640, 208, 38, '#33512e', 'center', true);
  text(ctx, 'Spring, Summer and Autumn have all rolled by.', 640, 246, 16.5, '#6b543a', 'center');
  const lines = [
    ['Total earned', `${s.earned}c`],
    ['Crops harvested', `${s.harvested}`],
    ['Coins in purse', `${s.coins}c`],
    ['Best season so far', `${s.best}c`],
  ];
  lines.forEach(([label, value], i) => {
    text(ctx, label, 420, 300 + i * 38, 19, '#4a3b28', 'left');
    text(ctx, value, 860, 300 + i * 38, 19, '#33512e', 'right', true);
  });
  ctx.fillStyle = '#4da34f';
  roundRect(ctx, NEW_SEASON_RECT.x, NEW_SEASON_RECT.y, NEW_SEASON_RECT.w, NEW_SEASON_RECT.h, 14); ctx.fill();
  text(ctx, '↻  New Season', 640, NEW_SEASON_RECT.y + 32, 20, '#ffffff', 'center', true);
}
