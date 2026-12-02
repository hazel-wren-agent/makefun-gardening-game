// Sunpatch Garden — the boot and the loop: wires the world, the input and the renderer
// together, answers clicks on beds, tools, the seed shop and the End Day button, and plays
// the little sounds. With ?shot=<scene> it stages that scene instead of starting a game
// and flags the frame ready for the maker's screenshots.
import { CROP_KEYS, TOOLS, VIEW } from './config.js';
import { createWorld, endDay, restart, step, useTool, buySeed } from './world.js';
import { bedRect, buyRect, draw, toolRect, END_DAY_RECT, NEW_SEASON_RECT, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { createInput } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const status = document.getElementById('status');

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 20261201);
const world = createWorld(seed);

let screen = SCREEN_TITLE;
let tool = TOOLS[0];
let pointer = { x: 0, y: 0, inside: false };

const shot = params.get('shot');
if (shot) {
  const staged = stageShot(shot, world);
  screen = staged.screen;
  tool = staged.tool;
  pointer = staged.pointer;
}

function toLogical(clientX, clientY) {
  const rect = canvas.getBoundingClientRect();
  return { x: ((clientX - rect.left) / rect.width) * VIEW.width, y: ((clientY - rect.top) / rect.height) * VIEW.height };
}
const input = shot ? null : createInput(canvas, toLogical);

// --- tiny WebAudio cues, made on the spot; no audio files ---
let audio = null;
function cue(name) {
  if (shot) return;
  try {
    audio = audio || new (window.AudioContext || window.webkitAudioContext)();
    const t0 = audio.currentTime;
    const tone = (freq, at, dur, type = 'sine', gain = 0.08) => {
      const osc = audio.createOscillator();
      const g = audio.createGain();
      osc.type = type; osc.frequency.value = freq;
      g.gain.setValueAtTime(gain, t0 + at);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + at + dur);
      osc.connect(g).connect(audio.destination);
      osc.start(t0 + at); osc.stop(t0 + at + dur);
    };
    if (name === 'plant') tone(340, 0, 0.1, 'triangle');
    else if (name === 'water') { tone(720, 0, 0.16, 'sine', 0.05); tone(540, 0.05, 0.16, 'sine', 0.05); }
    else if (name === 'harvest') { tone(660, 0, 0.12, 'triangle'); tone(990, 0.09, 0.18, 'triangle'); }
    else if (name === 'buy') { tone(880, 0, 0.08, 'square', 0.05); tone(1320, 0.06, 0.12, 'square', 0.05); }
    else if (name === 'clear') tone(180, 0, 0.12, 'sawtooth', 0.05);
    else if (name === 'day') { tone(523, 0, 0.2, 'sine', 0.06); tone(784, 0.12, 0.3, 'sine', 0.06); }
  } catch { /* sound is a garnish; silence is fine */ }
}

function inRect(x, y, r) { return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h; }

function handleClick(x, y) {
  if (screen === SCREEN_TITLE) { screen = SCREEN_PLAY; return; }
  if (screen === SCREEN_OVER) {
    if (inRect(x, y, NEW_SEASON_RECT)) { restart(world); screen = SCREEN_PLAY; cue('day'); }
    return;
  }
  for (let i = 0; i < TOOLS.length; i += 1) {
    if (inRect(x, y, toolRect(i))) { tool = TOOLS[i]; return; }
  }
  for (let i = 0; i < CROP_KEYS.length; i += 1) {
    if (inRect(x, y, buyRect(i))) { cue(buySeed(world, CROP_KEYS[i])); return; }
  }
  if (inRect(x, y, END_DAY_RECT)) { endDay(world); cue('day'); if (world.over) screen = SCREEN_OVER; return; }
  for (let i = 0; i < world.beds.length; i += 1) {
    if (inRect(x, y, bedRect(i))) { cue(useTool(world, tool, i)); return; }
  }
}

let last = performance.now();
let lastMessage = '';
function frame(nowMs) {
  const dt = Math.min(0.1, (nowMs - last) / 1000);
  last = nowMs;
  if (!shot) {
    pointer = input.pointer;
    const click = input.takeClick();
    if (click) handleClick(click.x, click.y);
    for (const t of TOOLS) if (input.pressed(t.key)) tool = t;
    if (input.pressed(' ')) { if (screen === SCREEN_PLAY) { endDay(world); cue('day'); if (world.over) screen = SCREEN_OVER; } }
    if (screen === SCREEN_PLAY) {
      step(world, dt);
      if (world.over) screen = SCREEN_OVER;
    }
  }
  draw(ctx, world, screen, tool, pointer, nowMs / 1000);
  if (world.message !== lastMessage) { lastMessage = world.message; status.textContent = world.message; }
  if (shot) window.__shotReady = true;
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
