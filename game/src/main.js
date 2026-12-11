// Browser entry: canvas, keyboard and mouse turns, screens, seed handling.
// All rules live in engine.js; this file only translates input into actions.

import { createGame, applyAction } from './engine.js';
import { draw, VIEW_W, VIEW_H } from './render.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(location.search);
const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');

let seed = params.get('seed') || 'ash-bell-42';
let state = createGame(seed, params.get('quest') || null);
const shot = params.get('shot');
if (shot) stageShot(state, shot);
let screen = shot ? 'play' : 'title';

function render() { draw(ctx, state, { screen }); }

function restart(newSeed) {
  seed = newSeed;
  state = createGame(seed);
  screen = 'play';
  render();
}

function randomSeed() {
  const words = ['ash', 'bell', 'crow', 'ember', 'frost', 'gale', 'iron', 'mist', 'pine'];
  const pick = () => words[Math.floor(Math.random() * words.length)];
  return `${pick()}-${pick()}-${10 + Math.floor(Math.random() * 90)}`;
}

const MOVE_KEYS = {
  arrowup: [0, -1], w: [0, -1], k: [0, -1],
  arrowdown: [0, 1], s: [0, 1], j: [0, 1],
  arrowleft: [-1, 0], a: [-1, 0], h: [-1, 0],
  arrowright: [1, 0], d: [1, 0], l: [1, 0],
  y: [-1, -1], u: [1, -1], b: [-1, 1], n: [1, 1],
};

function handleKey(event) {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  if (screen === 'title') {
    if (key === 'enter') { screen = 'play'; render(); }
    else if (key === 'h') { screen = 'help'; render(); }
    else if (key === 'n') restart(randomSeed());
    return;
  }
  if (screen === 'help') {
    if (key === 'h' || key === 'escape' || key === 'enter') { screen = 'play'; render(); }
    return;
  }
  if (state.phase === 'dead' || state.phase === 'won') {
    if (key === 'n') restart(randomSeed());
    else if (key === 'enter') restart(seed);
    return;
  }
  if (state.pendingSwap) {
    if (['1', '2', '3', '4'].includes(key)) {
      applyAction(state, { type: 'swap', index: Number(key) - 1 });
    } else if (key === 'escape') {
      applyAction(state, { type: 'cancel' });
    }
    render();
    return;
  }
  if (key === 'h') { screen = 'help'; render(); return; }
  if (key === 'g') applyAction(state, { type: 'guard' });
  else if (key === 'v') applyAction(state, { type: 'shove' });
  else if (key === 'f') applyAction(state, { type: 'throw' });
  else if (key === 'q') applyAction(state, { type: 'potion' });
  else if (key === 'r') applyAction(state, { type: 'scroll' });
  else if (key === 'e') applyAction(state, { type: 'food' });
  else if (key === '.' || key === ' ') applyAction(state, { type: 'wait' });
  else if (MOVE_KEYS[key] && !(key === 'n' && event.shiftKey)) {
    const [dx, dy] = MOVE_KEYS[key];
    // Diagonal bump uses the dominant facing in the engine; dash is cardinal.
    if (event.shiftKey && (dx === 0 || dy === 0)) applyAction(state, { type: 'dash', dx, dy });
    else applyAction(state, { type: 'move', dx, dy });
  } else return;
  render();
}

document.addEventListener('keydown', handleKey);

canvas.addEventListener('click', (event) => {
  if (screen !== 'play') { screen = 'play'; render(); return; }
  const rect = canvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * VIEW_W;
  const y = ((event.clientY - rect.top) / rect.height) * VIEW_H;
  const tileX = Math.floor((x - 14) / 21);
  const tileY = Math.floor((y - 62) / 26);
  const dx = Math.sign(tileX - state.player.x);
  const dy = Math.sign(tileY - state.player.y);
  if (dx === 0 && dy === 0) applyAction(state, { type: 'guard' });
  else if (Math.abs(tileX - state.player.x) <= 1 && Math.abs(tileY - state.player.y) <= 1) {
    applyAction(state, { type: 'move', dx, dy });
  }
  render();
});

for (const button of document.querySelectorAll('[data-action]')) {
  button.addEventListener('click', () => {
    if (screen !== 'play') screen = 'play';
    const action = button.dataset.action;
    if (action === 'help') screen = screen === 'help' ? 'play' : 'help';
    else if (action === 'new') restart(randomSeed());
    else applyAction(state, { type: action });
    render();
    canvas.focus();
  });
}

canvas.tabIndex = 0;
canvas.focus();
render();
// Exposed for headless playtests; not used by the game itself.
window.__mountain = { get state() { return state; }, applyAction, render };
