// Canvas rendering: ASCII map with field of view, intent telegraphs, and a
// side panel that names seed, region, quest, clue, gear and the forecast.
// One archetype: diegetic tactile HUD on obsidian, one amber accent.

import { FOES, GEAR, QUESTS, CARRY_LIMIT } from './data.js';
import { region, visible, intentTiles, forecast, outcome } from './engine.js';

export const VIEW_W = 1280;
export const VIEW_H = 800;
const TILE_W = 21;
const TILE_H = 26;
const MAP_X = 14;
const MAP_Y = 62;
const PANEL_X = 786;
const PANEL_W = 480;

const C = {
  bg: '#090a0d', panel: '#101318', line: 'rgba(255,255,255,0.14)',
  text: '#f2ead8', muted: '#a89f8d', amber: '#ffb454', red: '#ff5a4e',
  green: '#7ee787', cyan: '#7dd3fc', violet: '#c4b5fd',
};
const TILE_COLOR = {
  '#': '#4b5563', '.': '#8a7f68', ',': '#cbd5e1', '^': '#fbbf24', 'o': '#9ca3af',
  '/': '#d97706', '=': '#7dd3fc', '%': '#4ade80', ':': '#c084fc', '*': '#e0f2fe',
  '+': '#ffb454', '&': '#a16207', 'x': '#38bdf8', '~': '#60a5fa',
};
const ITEM_GLYPH = { potion: '!', scroll: '?', stones: '*', food: '%' };

function wrap(ctx, text, maxWidth) {
  const words = String(text).split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) { lines.push(line); line = word; }
    else line = trial;
  }
  if (line) lines.push(line);
  return lines;
}

function textBlock(ctx, text, x, y, maxWidth, lineHeight, color = C.text, font = '15px ui-monospace, monospace') {
  ctx.font = font;
  ctx.fillStyle = color;
  let cy = y;
  for (const line of wrap(ctx, text, maxWidth)) {
    ctx.fillText(line, x, cy);
    cy += lineHeight;
  }
  return cy;
}

function bar(ctx, x, y, w, frac, color, label) {
  ctx.fillStyle = '#1f2430';
  ctx.fillRect(x, y, w, 13);
  ctx.fillStyle = color;
  ctx.fillRect(x, y, Math.max(0, Math.min(1, frac)) * w, 13);
  ctx.strokeStyle = C.line;
  ctx.strokeRect(x + 0.5, y + 0.5, w, 13);
  ctx.font = 'bold 12px ui-monospace, monospace';
  ctx.fillStyle = C.text;
  ctx.fillText(label, x + 6, y + 11);
}

function drawMap(ctx, state) {
  const r = region(state);
  const seen = visible(state);
  const intents = intentTiles(state);
  ctx.fillStyle = '#0c0e12';
  ctx.fillRect(MAP_X - 6, MAP_Y - 6, 36 * TILE_W + 12, 21 * TILE_H + 12);
  ctx.strokeStyle = C.line;
  ctx.strokeRect(MAP_X - 6.5, MAP_Y - 6.5, 36 * TILE_W + 12, 21 * TILE_H + 12);
  ctx.font = 'bold 20px ui-monospace, monospace';
  ctx.textAlign = 'center';
  for (let y = 0; y < 21; y++) {
    for (let x = 0; x < 36; x++) {
      const key = `${x},${y}`;
      const isSeen = seen.has(key);
      const explored = r.explored[y * 36 + x];
      if (!isSeen && !explored) continue;
      const cx = MAP_X + x * TILE_W + TILE_W / 2;
      const cy = MAP_Y + y * TILE_H + 20;
      const tile = r.tiles[y * 36 + x];
      ctx.fillStyle = tile === '#' ? '#242a36' : '#141922';
      ctx.globalAlpha = isSeen ? 1 : 0.55;
      ctx.fillRect(MAP_X + x * TILE_W, MAP_Y + y * TILE_H, TILE_W, TILE_H);
      ctx.globalAlpha = 1;
      if (isSeen && intents.has(key)) {
        ctx.fillStyle = intents.get(key) === 'channel' ? 'rgba(192,132,252,0.40)' : 'rgba(255,90,78,0.45)';
        ctx.fillRect(MAP_X + x * TILE_W, MAP_Y + y * TILE_H, TILE_W, TILE_H);
      }
      ctx.globalAlpha = isSeen ? 1 : 0.55;
      ctx.fillStyle = TILE_COLOR[tile] || C.muted;
      ctx.fillText(tile, cx, cy);
      ctx.globalAlpha = 1;
    }
  }
  // Features, items, foes, then the adventurer on top.
  for (const f of r.features) {
    if (f.done || !seen.has(`${f.x},${f.y}`)) continue;
    ctx.fillStyle = f.kind === 'relic' ? C.amber : C.violet;
    ctx.font = 'bold 22px ui-monospace, monospace';
    ctx.fillText(f.kind === 'relic' ? 'R' : 'S',
      MAP_X + f.x * TILE_W + TILE_W / 2, MAP_Y + f.y * TILE_H + 21);
  }
  ctx.font = 'bold 19px ui-monospace, monospace';
  for (const item of r.items) {
    if (!seen.has(`${item.x},${item.y}`)) continue;
    ctx.fillStyle = item.kind === 'gear' ? C.green : C.cyan;
    const glyph = item.kind === 'gear' ? GEAR[item.gearId].glyph : ITEM_GLYPH[item.kind];
    ctx.fillText(glyph, MAP_X + item.x * TILE_W + TILE_W / 2, MAP_Y + item.y * TILE_H + 20);
  }
  for (const foe of r.foes) {
    if (foe.hp <= 0 || !seen.has(`${foe.x},${foe.y}`)) continue;
    ctx.fillStyle = foe.kind === 'beast' ? C.red : (foe.windup || foe.channel ? C.red : '#fca5a5');
    ctx.font = 'bold 21px ui-monospace, monospace';
    ctx.fillText(FOES[foe.kind].glyph, MAP_X + foe.x * TILE_W + TILE_W / 2, MAP_Y + foe.y * TILE_H + 20);
    ctx.fillStyle = '#1f2430';
    ctx.fillRect(MAP_X + foe.x * TILE_W + 1, MAP_Y + foe.y * TILE_H + TILE_H - 4, TILE_W - 2, 3);
    ctx.fillStyle = foe.hp / foe.maxHp > 0.4 ? C.green : C.red;
    ctx.fillRect(MAP_X + foe.x * TILE_W + 1, MAP_Y + foe.y * TILE_H + TILE_H - 4,
      (TILE_W - 2) * Math.max(0, foe.hp / foe.maxHp), 3);
  }
  const p = state.player;
  ctx.fillStyle = 'rgba(255,180,84,0.25)';
  ctx.fillRect(MAP_X + p.x * TILE_W - 1, MAP_Y + p.y * TILE_H - 1, TILE_W + 2, TILE_H + 2);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 23px ui-monospace, monospace';
  ctx.fillText('@', MAP_X + p.x * TILE_W + TILE_W / 2, MAP_Y + p.y * TILE_H + 21);
  ctx.textAlign = 'left';
}

function drawPanel(ctx, state) {
  const p = state.player;
  const r = region(state);
  let y = 84;
  ctx.fillStyle = C.panel;
  ctx.fillRect(PANEL_X, 56, PANEL_W, 560);
  ctx.strokeStyle = C.line;
  ctx.strokeRect(PANEL_X + 0.5, 56.5, PANEL_W, 560);
  const x = PANEL_X + 16;
  const w = PANEL_W - 32;
  ctx.font = 'bold 17px ui-monospace, monospace';
  ctx.fillStyle = C.amber;
  ctx.fillText(`REGION ${state.regionIndex + 1}/9  ${r.name}`, x, y);
  y += 22;
  ctx.font = '14px ui-monospace, monospace';
  ctx.fillStyle = C.muted;
  ctx.fillText(`seed ${state.seed}  turn ${state.turn}  ${state.phase.toUpperCase()}  hazard: ${r.hazard}`, x, y);
  y += 14;
  // 3x3 pass minimap
  for (let i = 0; i < 9; i++) {
    const mx = x + (i % 3) * 34;
    const my = y + Math.floor(i / 3) * 26;
    ctx.fillStyle = i === state.regionIndex ? C.amber : (state.visited.has(i) ? '#2b3242' : '#171b23');
    ctx.fillRect(mx, my, 30, 22);
    ctx.fillStyle = i === state.regionIndex ? '#111111' : C.text;
    ctx.font = 'bold 13px ui-monospace, monospace';
    ctx.fillText(String(i + 1), mx + 11, my + 15);
  }
  ctx.font = '13px ui-monospace, monospace';
  ctx.fillStyle = C.muted;
  ctx.fillText('1 trailhead ... 9 summit shrine', x + 112, y + 15);
  ctx.fillText(state.phase === 'return' ? 'RETURN: pass changed, storm, rubble' : 'outward: find gear, settle the quest', x + 112, y + 36);
  ctx.fillText(`visited ${state.visited.size}/9 regions, kills ${p.kills}`, x + 112, y + 57);
  y += 86;
  bar(ctx, x, y, 210, p.hp / p.maxHp, p.hp > 8 ? C.green : C.red, `HP ${p.hp}/${p.maxHp}`);
  bar(ctx, x + 224, y, 210, p.stamina / p.maxStamina, C.cyan, `STAMINA ${p.stamina}/${p.maxStamina}`);
  y += 20;
  bar(ctx, x, y, 210, p.hunger / 100, C.amber, `HUNGER ${p.hunger}/100`);
  ctx.font = 'bold 14px ui-monospace, monospace';
  ctx.fillStyle = C.text;
  ctx.fillText(`!${p.potions}  ?${p.scrolls}  *${p.stones}  %${p.food} supplies`, x + 224, y + 12);
  y += 34;
  ctx.font = 'bold 15px ui-monospace, monospace';
  ctx.fillStyle = C.amber;
  ctx.fillText(`QUEST: ${QUESTS[state.questKind].title}`, x, y);
  y += 19;
  y = textBlock(ctx, QUESTS[state.questKind].goal, x, y, w, 18, C.text, '14px ui-monospace, monospace');
  y = textBlock(ctx, `True clue: ${state.clue}`, x, y + 2, w, 18, C.cyan, '14px ui-monospace, monospace');
  y += 8;
  ctx.font = 'bold 15px ui-monospace, monospace';
  ctx.fillStyle = C.amber;
  ctx.fillText(`GEAR ${p.gear.length}/${CARRY_LIMIT} (gear gates danger)`, x, y);
  y += 19;
  if (!p.gear.length) y = textBlock(ctx, 'empty pack: gear glyphs on the map are worth the detour', x, y, w, 18, C.muted, '14px ui-monospace, monospace');
  for (const id of p.gear) {
    y = textBlock(ctx, `${GEAR[id].glyph} ${GEAR[id].name}: ${GEAR[id].blurb}`, x, y, w, 18, C.green, '14px ui-monospace, monospace');
  }
  y += 8;
  ctx.font = 'bold 15px ui-monospace, monospace';
  ctx.fillStyle = C.red;
  ctx.fillText('TACTICAL FORECAST (ordinary encounter)', x, y);
  y += 19;
  for (const line of forecast(state).slice(0, 7)) {
    y = textBlock(ctx, `${line.label}: ${line.text}`, x, y, w, 15,
      line.label === 'FOE' ? '#fca5a5' : C.text, '12.5px ui-monospace, monospace');
    if (y > 604) break;
  }
}

function drawFooter(ctx, state) {
  const y0 = 630;
  ctx.fillStyle = C.panel;
  ctx.fillRect(14, y0, VIEW_W - 28, 156);
  ctx.strokeStyle = C.line;
  ctx.strokeRect(14.5, y0 + 0.5, VIEW_W - 28, 156);
  let y = y0 + 24;
  for (const line of state.log.slice(-3)) {
    const color = line.startsWith('INTENT') || line.startsWith('RETURN') ? C.red : C.text;
    y = textBlock(ctx, line, 30, y, VIEW_W - 60, 19, color, '14px ui-monospace, monospace');
    if (y > y0 + 104) break;
  }
  ctx.fillStyle = C.muted;
  ctx.font = '13px ui-monospace, monospace';
  ctx.fillText('Move WASD/arrows/vi (bump = strike)  G guard  V shove  Shift+dir dash  F throw  Q potion  R scroll  E eat  . wait  H help  N new seed', 30, y0 + 132);
  ctx.fillText('Legend: @ you  + gate  ^ high ground (+1)  o cover  / scree  = ice  % thorn  : mist  * deep snow  & rubble  red = telegraphed intent', 30, y0 + 150);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.fillStyle = C.muted;
  ctx.font = '20px ui-monospace, monospace';
  const art = ['        /\\          /\\', '       /  \\   /\\   /  \\', '      / /\\ \\ /  \\ / /\\ \\', '     /_/  \\_X____X_/  \\_\\'];
  art.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 120 + i * 26));
  ctx.fillStyle = C.amber;
  ctx.font = 'bold 52px ui-monospace, monospace';
  ctx.fillText('WHEN THE MOUNTAIN CALLS', VIEW_W / 2, 280);
  ctx.fillStyle = C.text;
  ctx.font = '20px ui-monospace, monospace';
  ctx.fillText('an original ASCII roguelike: nine regions, one quest, a pass that changes behind you', VIEW_W / 2, 318);
  ctx.font = '17px ui-monospace, monospace';
  ctx.fillStyle = C.cyan;
  ctx.fillText(`seed ${state.seedName}   quest: ${QUESTS[state.questKind].title}`, VIEW_W / 2, 366);
  ctx.fillStyle = C.text;
  ctx.fillText('Every foe telegraphs its intent. Guard, shove, dash or strike: the forecast shows the numbers.', VIEW_W / 2, 404);
  ctx.fillText('Gear gates danger and your pack holds four. Death is permanent. Get home after the quest.', VIEW_W / 2, 434);
  ctx.fillStyle = C.green;
  ctx.font = 'bold 22px ui-monospace, monospace';
  ctx.fillText('Press Enter to climb    H for help    N for a new seed', VIEW_W / 2, 500);
  ctx.fillStyle = C.muted;
  ctx.font = '14px ui-monospace, monospace';
  ctx.fillText('Credits: all ASCII art and code drawn by the maker for this entry; no external asset packs, no libraries.', VIEW_W / 2, 560);
  ctx.textAlign = 'left';
}

function drawHelp(ctx) {
  ctx.fillStyle = 'rgba(9,10,13,0.96)';
  ctx.fillRect(190, 70, 900, 660);
  ctx.strokeStyle = C.amber;
  ctx.strokeRect(190.5, 70.5, 900, 660);
  let y = 116;
  ctx.fillStyle = C.amber;
  ctx.font = 'bold 26px ui-monospace, monospace';
  ctx.fillText('HOW TO CLIMB', 230, y);
  y += 16;
  const lines = [
    'Goal: settle the seed quest (relic, curse or beast), then return to the Trailhead centre in Region 1. The pass changes on the way back.',
    'Move: WASD, arrows or vi-keys (h j k l, diagonals y u b n). Bump a foe to strike. Bump a curse stone to break it.',
    'G guard: halve incoming damage, counter for 2, regain stamina. V shove: push the foe you face; wall or hazard behind it stuns.',
    'Shift plus direction: dash 2 tiles for 3 stamina, out of a red telegraphed line. F throw a stone. Q potion. R storm scroll. E eat. Period waits.',
    'Foes telegraph: goats and the beast charge along red lines, archers shoot open lines (boulders give cover), wolves flank for +2,',
    'cultists channel two turns then toll, wraiths swap places, slimes split when struck but not when shoved.',
    'Hazards: scree slides and cuts, ice carries you, thorn wounds, mist poisons, deep snow drains stamina.',
    'Gear gates each hazard (cleats, frost boots, machete, mask, snowshoes, lantern, rope, bell) and the pack holds four: swaps are decisions.',
    'Hunger falls every turn; starvation wounds. Death ends the run with a report. Same seed, same pass, same quest.',
    'Press H or Esc to return.',
  ];
  for (const line of lines) y = textBlock(ctx, line, 230, y + 24, 820, 21, C.text, '16px ui-monospace, monospace');
}

function drawOutcome(ctx, state) {
  const o = outcome(state);
  const won = o.phase === 'won';
  ctx.fillStyle = 'rgba(9,10,13,0.97)';
  ctx.fillRect(240, 120, 800, 520);
  ctx.strokeStyle = won ? C.green : C.red;
  ctx.lineWidth = 2;
  ctx.strokeRect(240.5, 120.5, 800, 520);
  ctx.lineWidth = 1;
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? C.green : C.red;
  ctx.font = 'bold 44px ui-monospace, monospace';
  ctx.fillText(won ? 'YOU CAME HOME' : 'THE PASS KEEPS YOU', VIEW_W / 2, 200);
  ctx.fillStyle = C.text;
  ctx.font = '19px ui-monospace, monospace';
  const lines = [
    `Outcome: ${won ? 'quest settled and returned alive' : `died to ${o.cause || 'the mountain'}`}`,
    `Quest: ${o.quest}    Seed: ${o.seed}`,
    `Turns ${o.turns}    Kills ${o.kills}    Regions visited ${o.regionsVisited}/9`,
    `Objective ${o.objectiveDone ? 'completed, return journey changed the pass' : 'not completed'}`,
    `Gear carried: ${o.gear.length ? o.gear.join(', ') : 'none'}`,
    won ? 'The relic, curse or beast is settled. The trailhead fire is lit.' : 'Permadeath: this run is over. A new seed is a new mountain.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 262 + i * 38));
  ctx.fillStyle = C.amber;
  ctx.font = 'bold 21px ui-monospace, monospace';
  ctx.fillText('Press N for a new seed    Enter to retry this seed', VIEW_W / 2, 540);
  ctx.fillStyle = C.muted;
  ctx.font = '14px ui-monospace, monospace';
  ctx.fillText('Credits: all ASCII art and code drawn by the maker; no external asset packs, no libraries.', VIEW_W / 2, 592);
  ctx.textAlign = 'left';
}

export function draw(ctx, state, ui = {}) {
  ctx.fillStyle = C.bg;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  if (ui.screen === 'title') { drawTitle(ctx, state); return; }
  ctx.fillStyle = C.amber;
  ctx.font = 'bold 24px ui-monospace, monospace';
  ctx.fillText('WHEN THE MOUNTAIN CALLS', 14, 36);
  ctx.fillStyle = C.muted;
  ctx.font = '14px ui-monospace, monospace';
  ctx.fillText('ASCII roguelike - nine regions, one quest, changed return', 470, 36);
  ctx.fillText('credits: ASCII in code', 1090, 36);
  drawMap(ctx, state);
  drawPanel(ctx, state);
  drawFooter(ctx, state);
  if (ui.screen === 'help') drawHelp(ctx);
  if (state.phase === 'dead' || state.phase === 'won') drawOutcome(ctx, state);
}
