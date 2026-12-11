// Deterministic screenshot states, built by placing the real game state:
// a tactical encounter, the quest start, the changed return, the outcome.
// Used through ?shot=encounter|quest|return|outcome&seed=... in a browser.

import { completeObjective, log } from './engine.js';

function clearRoom(state, cx, cy, rw, rh) {
  const r = state.regions[state.regionIndex];
  for (let y = cy - rh; y <= cy + rh; y++) {
    for (let x = cx - rw; x <= cx + rw; x++) {
      if (x > 0 && y > 0 && x < 35 && y < 20) r.tiles[y * 36 + x] = '.';
    }
  }
  return r;
}

function put(state, x, y, glyph) {
  state.regions[state.regionIndex].tiles[y * 36 + x] = glyph;
}

export function stageShot(state, name) {
  const p = state.player;
  // Screenshot states are mid-run: the current region has been traversed,
  // so its explored memory shows dimmed beyond the field of view.
  const markExplored = () => {
    state.regions[state.regionIndex].explored.fill(true);
  };
  if (name === 'quest') {
    state.regionIndex = 0;
    p.x = 18; p.y = 10; p.gear = ['cleats'];
    p.hp = 24; p.stamina = 10; p.hunger = 96; state.turn = 3;
    log(state, 'Region 1/9: Trailhead Pines. The clue is true; the gear is real.');
    markExplored();
    return state;
  }
  if (name === 'encounter') {
    state.regionIndex = 4;
    state.visited = new Set([0, 1, 2, 3, 4]);
    const r = clearRoom(state, 17, 10, 9, 6);
    p.x = 17; p.y = 10; p.facing = 'e';
    p.hp = 17; p.stamina = 8; p.hunger = 71; p.potions = 2; p.scrolls = 1; p.stones = 4;
    p.gear = ['cleats', 'lantern', 'machete'];
    state.turn = 84;
    // Terrain that matters: high ground underfoot, boulder cover, scree trap.
    put(state, 17, 10, '^');
    put(state, 16, 9, 'o');
    put(state, 20, 10, '/'); put(state, 21, 10, '/'); put(state, 20, 11, '/');
    put(state, 13, 13, '%'); put(state, 14, 13, '%');
    put(state, 22, 7, '='); put(state, 23, 7, '=');
    r.foes = [
      { id: 'shot-goat', kind: 'goat', x: 13, y: 10, hp: 9, maxHp: 9, dmg: 4, stun: 0, windup: 1, channel: 0, splitDone: false, alerted: true },
      { id: 'shot-wolf', kind: 'wolf', x: 18, y: 10, hp: 5, maxHp: 7, dmg: 3, stun: 0, windup: 0, channel: 0, splitDone: false, alerted: true },
      { id: 'shot-archer', kind: 'archer', x: 17, y: 5, hp: 6, maxHp: 6, dmg: 3, stun: 0, windup: 0, channel: 0, splitDone: false, alerted: true },
      { id: 'shot-cultist', kind: 'cultist', x: 23, y: 13, hp: 8, maxHp: 8, dmg: 5, stun: 0, windup: 0, channel: 1, splitDone: false, alerted: true },
    ];
    r.items = [
      { kind: 'gear', gearId: 'mask', x: 12, y: 7 },
      { kind: 'potion', x: 21, y: 13 },
      { kind: 'scroll', x: 11, y: 14 },
    ];
    log(state, 'INTENT: ironhorn goat paws the ground. It charges along the marked line next turn.');
    log(state, 'A wolf is adjacent east, scree waits behind it, an archer holds the north line.');
    log(state, 'Choice: shove the wolf onto scree, dash off the charge line, or guard and counter.');
    markExplored();
    return state;
  }
  if (name === 'return') {
    state.regionIndex = 2;
    state.visited = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    const r = clearRoom(state, 17, 10, 10, 6);
    p.x = 15; p.y = 10; p.facing = 'w';
    p.hp = 13; p.stamina = 6; p.hunger = 44; p.potions = 1; p.scrolls = 0; p.stones = 2;
    p.gear = ['frostboots', 'lantern', 'cleats', 'mask'];
    p.kills = 11;
    state.turn = 231;
    completeObjective(state, 'Objective settled at the summit. Now get home.');
    // Make the change unmissable around the player: rubble, cracks, fresh foes.
    put(state, 18, 9, '&'); put(state, 19, 10, '&'); put(state, 18, 11, '&');
    put(state, 12, 8, 'x'); put(state, 13, 8, 'x'); put(state, 12, 12, 'x');
    put(state, 20, 7, '='); put(state, 21, 7, 'x');
    r.foes = [
      { id: 'ret-wolf', kind: 'wolf', x: 11, y: 10, hp: 9, maxHp: 9, dmg: 3, stun: 0, windup: 0, channel: 0, splitDone: false, alerted: true },
      { id: 'ret-wraith', kind: 'wraith', x: 21, y: 13, hp: 9, maxHp: 9, dmg: 4, stun: 0, windup: 0, channel: 0, splitDone: false, alerted: true },
    ];
    log(state, 'RETURN: the tarn ice cracked, rubble chokes the east path, storm cuts sight.');
    log(state, 'Fresh foes hunt the way back. Frost Boots make the cracks a road, not a trap.');
    markExplored();
    return state;
  }
  if (name === 'outcome') {
    state.regionIndex = 0;
    state.visited = new Set([0, 1, 2, 3, 4, 5, 6, 7, 8]);
    p.x = 18; p.y = 10; p.hp = 9; p.hunger = 31; p.kills = 17;
    p.gear = ['frostboots', 'lantern', 'cleats', 'bell'];
    state.turn = 318;
    state.objectiveDone = true;
    state.phase = 'won';
    log(state, 'You reach the Trailhead gate. The mountain lets you go.');
    return state;
  }
  return state;
}
