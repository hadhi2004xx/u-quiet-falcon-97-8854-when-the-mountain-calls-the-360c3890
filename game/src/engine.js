// Turn engine: movement, bump combat, telegraphed foe intents, gear-gated
// hazards, hunger and stamina, the changed return pass, permadeath and wins.
// Pure state transitions: same seed plus same actions replays identically.

import { FOES, GEAR, QUESTS, RELICS, CLUE_GEAR, CARRY_LIMIT, TILES } from './data.js';
import { genPass, tileAt, setTile, computeFov } from './world.js';
import { makeRng, seedWord } from './rng.js';

const DIRS = { n: [0, -1], s: [0, 1], w: [-1, 0], e: [1, 0] };
const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

export function createGame(seedText, forcedQuest = null) {
  const seed = String(seedText || 'ash-bell-42');
  const questRng = makeRng(`${seed}:quest`);
  const questKind = forcedQuest || questRng.pick(['relic', 'curse', 'beast']);
  const regions = genPass(seed, questKind);
  const relic = questRng.pick(RELICS);
  const state = {
    seed, seedName: seedWord(seed), questKind, relic,
    regions, regionIndex: 0, turn: 0, phase: 'outward', // outward | return | won | dead
    player: {
      x: 18, y: 10, hp: 24, maxHp: 24, stamina: 10, maxStamina: 10,
      hunger: 100, facing: 'e', guarding: false, gear: [], potions: 1,
      scrolls: 0, stones: 3, food: 1, kills: 0, gold: 0,
    },
    rng: makeRng(`${seed}:play`),
    log: [], pendingSwap: null, objectiveDone: false, stonesBroken: 0,
    startedAtRegion: 0, visited: new Set([0]), cause: '',
  };
  for (const region of regions) {
    region.foes = region.foes.map((f, i) => spawnFoe(f.kind, f.x, f.y, region.index, i));
  }
  state.clue = buildClue(state);
  log(state, `The mountain calls. Seed ${state.seedName}.`);
  log(state, QUESTS[questKind].goal);
  log(state, `True clue: ${state.clue}`);
  return state;
}

function spawnFoe(kind, x, y, regionIndex, i) {
  const def = FOES[kind];
  const bonus = regionIndex >= 6 && kind !== 'beast' ? 2 : 0;
  return {
    id: `${regionIndex}-${kind}-${i}-${x}-${y}`, kind, x, y,
    hp: def.hp + bonus, maxHp: def.hp + bonus, dmg: def.dmg,
    stun: 0, windup: 0, channel: 0, splitDone: false, alerted: false,
  };
}

function buildClue(state) {
  const gear = GEAR[CLUE_GEAR[state.questKind]];
  if (state.questKind === 'relic') {
    return `the ${state.relic} sleeps in Region 9, past black ice. ${gear.name} bite where the shrine path glazes.`;
  }
  if (state.questKind === 'curse') {
    return `curse stones stand in Regions 3, 6 and 9. A ${gear.name} breaks each in one strike; bare steel takes two.`;
  }
  return `the Pale Beast lairs in Region 8, where sight dies. A ${gear.name} makes wraiths flinch and shows its charge line.`;
}

export function log(state, text) {
  state.log.push(text);
  if (state.log.length > 60) state.log.splice(0, state.log.length - 60);
}

export function region(state) { return state.regions[state.regionIndex]; }
export function hasGear(state, id) { return state.player.gear.includes(id); }

export function sightRadius(state) {
  let r = region(state).theme === 'dark' ? 4 : 7;
  if (hasGear(state, 'lantern')) r += 3;
  if (state.phase === 'return') r -= 2; // storm on the way back
  return Math.max(3, r);
}

export function visible(state) {
  return computeFov(region(state), state.player.x, state.player.y, sightRadius(state));
}

function foeAt(state, x, y) {
  return region(state).foes.find((f) => f.hp > 0 && f.x === x && f.y === y) || null;
}

function featureAt(state, x, y) {
  return region(state).features.find((f) => !f.done && f.x === x && f.y === y) || null;
}

function walkable(state, x, y) {
  const t = TILES[tileAt(region(state), x, y)];
  return Boolean(t && t.walk);
}

function strikeDamage(state, foe) {
  let dmg = 4;
  if (hasGear(state, 'machete')) dmg += 1;
  if (tileAt(region(state), state.player.x, state.player.y) === '^') dmg += 1;
  if (foe && foe.stun > 0) dmg += 2;
  return dmg;
}

function hurtPlayer(state, amount, source) {
  const p = state.player;
  let dmg = amount;
  if (p.guarding) dmg = Math.floor(dmg / 2);
  p.hp -= dmg;
  log(state, `${source} hits you for ${dmg}${p.guarding ? ' (guarded)' : ''}. HP ${Math.max(0, p.hp)}/${p.maxHp}.`);
  if (p.hp <= 0 && state.phase !== 'dead') {
    state.phase = 'dead';
    state.cause = source;
    log(state, `You die in ${region(state).name}. The pass keeps its secret.`);
  }
  return dmg;
}

function hurtFoe(state, foe, amount, how) {
  foe.hp -= amount;
  log(state, `${how} ${FOES[foe.kind].name} for ${amount}. (${Math.max(0, foe.hp)}/${foe.maxHp})`);
  if (foe.hp > 0) return;
  state.player.kills++;
  log(state, `The ${FOES[foe.kind].name} falls.`);
  if (foe.kind === 'slime' && !foe.splitDone && how === 'You strike') {
    foe.splitDone = true;
    const spots = [[1, 0], [-1, 0], [0, 1], [0, -1]]
      .map(([dx, dy]) => ({ x: foe.x + dx, y: foe.y + dy }))
      .filter((s) => walkable(state, s.x, s.y) && !foeAt(state, s.x, s.y));
    for (const s of spots.slice(0, 2)) {
      const child = spawnFoe('slime', s.x, s.y, state.regionIndex, state.turn);
      child.hp = 3; child.maxHp = 3; child.splitDone = true;
      region(state).foes.push(child);
    }
    if (spots.length) log(state, 'The slime splits into two smaller slimes. Shoves do not split it.');
  }
  if (foe.kind === 'beast') completeObjective(state, 'The Pale Beast is driven out. The pass exhales, then changes.');
}

// Exported for screenshot staging and tests; gameplay calls it on quest completion.
export function completeObjective(state, message) {
  if (state.objectiveDone) return;
  state.objectiveDone = true;
  state.phase = 'return';
  log(state, message);
  log(state, 'RETURN: avalanche rubble chokes old paths, ice cracks, a storm cuts sight, fresh foes hunt the way back.');
  const rng = state.rng;
  for (const r of state.regions) {
    for (let i = 0; i < 10; i++) {
      const x = rng.int(1, 34); const y = rng.int(1, 19);
      const t = tileAt(r, x, y);
      if (t === '.' || t === ',') setTile(r, x, y, '&');
      if (t === '=') setTile(r, x, y, 'x');
    }
    const kinds = ['wolf', 'goat', 'wraith', 'archer'];
    for (let i = 0; i < 2; i++) {
      const x = rng.int(2, 33); const y = rng.int(2, 18);
      if (TILES[tileAt(r, x, y)]?.walk) {
        const foe = spawnFoe(rng.pick(kinds), x, y, r.index, 90 + i);
        foe.hp += 2; foe.maxHp += 2; foe.alerted = true;
        r.foes.push(foe);
      }
    }
  }
}

function checkQuestFeature(state, feature) {
  if (feature.kind === 'relic') {
    feature.done = true;
    log(state, `You lift the ${state.relic}. It is heavier than it looks.`);
    completeObjective(state, 'Relic recovered. Now get it home.');
  }
}

function hazardOnEnter(state, x, y, dx, dy) {
  const t = tileAt(region(state), x, y);
  const p = state.player;
  if (t === '/' && !hasGear(state, 'cleats')) {
    hurtPlayer(state, 2, 'Sliding scree');
    const sx = x + dx; const sy = y + dy;
    if (walkable(state, sx, sy) && !foeAt(state, sx, sy)) { p.x = sx; p.y = sy; log(state, 'The scree slides you one tile on. Iron Cleats would hold.'); }
  } else if ((t === '=' || t === 'x' || t === '~') && !hasGear(state, 'frostboots')) {
    const sx = x + dx; const sy = y + dy;
    if (walkable(state, sx, sy) && !foeAt(state, sx, sy)) { p.x = sx; p.y = sy; log(state, 'Black ice carries you one tile on. Frost Boots would grip.'); }
    if (t === 'x') hurtPlayer(state, 1, 'Cracked ice');
  } else if (t === '%' && !hasGear(state, 'machete')) {
    hurtPlayer(state, 2, 'Thorn scrub');
  } else if (t === '%' && hasGear(state, 'machete')) {
    setTile(region(state), x, y, '.');
    log(state, 'Your machete clears the thorn scrub.');
  } else if (t === ':' && !hasGear(state, 'mask')) {
    hurtPlayer(state, 1, 'Poison mist');
    p.hunger = Math.max(0, p.hunger - 4);
  } else if (t === '*' && !hasGear(state, 'snowshoes')) {
    p.stamina = Math.max(0, p.stamina - 2);
    log(state, 'Deep snow drains 2 stamina. Ash Snowshoes would float you.');
  }
}

function pickupAt(state) {
  const r = region(state);
  const p = state.player;
  const i = r.items.findIndex((it) => it.x === p.x && it.y === p.y);
  if (i < 0) return;
  const item = r.items[i];
  if (item.kind === 'gear') {
    if (p.gear.length >= CARRY_LIMIT) {
      state.pendingSwap = item;
      log(state, `Pack full (${CARRY_LIMIT}). Press 1-4 to swap out a gear piece for ${GEAR[item.gearId].name}, or Esc to leave it.`);
      return;
    }
    p.gear.push(item.gearId);
    r.items.splice(i, 1);
    log(state, `Gear: ${GEAR[item.gearId].name} (${GEAR[item.gearId].blurb}). Pack ${p.gear.length}/${CARRY_LIMIT}.`);
    return;
  }
  r.items.splice(i, 1);
  if (item.kind === 'potion') { p.potions++; log(state, `Picked up a potion. Potions ${p.potions} (Q).`); }
  if (item.kind === 'scroll') { p.scrolls++; log(state, `Picked up a storm scroll. Scrolls ${p.scrolls} (R): 4 damage and stun to every foe in sight.`); }
  if (item.kind === 'stones') { p.stones += 3; log(state, `Picked up 3 throwing stones. Stones ${p.stones} (F).`); }
  if (item.kind === 'food') { p.food++; log(state, `Picked up trail food. Food ${p.food} (E).`); }
}

function tryGate(state, x, y) {
  const r = region(state);
  for (const [dir, exit] of Object.entries(r.exits)) {
    if (exit.x === x && exit.y === y) {
      const target = state.regions[exit.to];
      const backDir = { n: 's', s: 'n', w: 'e', e: 'w' }[dir];
      const back = target.exits[backDir];
      state.regionIndex = exit.to;
      state.visited.add(exit.to);
      const [dx, dy] = DIRS[dir];
      state.player.x = Math.min(34, Math.max(1, back.x + dx));
      state.player.y = Math.min(19, Math.max(1, back.y + dy));
      log(state, `Region ${exit.to + 1}/9: ${target.name}. Hazard: ${target.hazard}.`);
      return true;
    }
  }
  return false;
}

function endTurn(state) {
  const p = state.player;
  state.turn++;
  p.hunger = Math.max(0, p.hunger - 1);
  if (p.hunger === 0) hurtPlayer(state, 1, 'Starvation');
  if (!p.guarding) p.stamina = Math.min(p.maxStamina, p.stamina + 1);
  foeTurn(state);
  p.guarding = false;
  if (state.phase === 'return' && state.regionIndex === 0 &&
      p.x === 18 && p.y === 10) {
    state.phase = 'won';
    log(state, 'You reach the Trailhead gate. The mountain lets you go.');
  }
}

function lineClear(state, x0, y0, x1, y1) {
  const steps = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
  for (let s = 1; s < steps; s++) {
    const x = Math.round(x0 + ((x1 - x0) * s) / steps);
    const y = Math.round(y0 + ((y1 - y0) * s) / steps);
    const t = tileAt(region(state), x, y);
    if (t === '#' || t === 'o') return false;
  }
  return true;
}

function foeStepToward(state, foe) {
  const p = state.player;
  const options = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]
    .map(([dx, dy]) => ({ x: foe.x + dx, y: foe.y + dy }))
    .filter((s) => walkable(state, s.x, s.y) && !foeAt(state, s.x, s.y) &&
      !(s.x === p.x && s.y === p.y))
    .sort((a, b) => dist(a, p) - dist(b, p));
  if (options.length && dist(options[0], p) < dist(foe, p)) {
    foe.x = options[0].x; foe.y = options[0].y;
  }
}

function foeTurn(state) {
  if (state.phase === 'dead' || state.phase === 'won') return;
  const p = state.player;
  const seen = visible(state);
  for (const foe of region(state).foes) {
    if (foe.hp <= 0 || state.phase === 'dead') continue;
    if (foe.stun > 0) { foe.stun--; log(state, `The ${FOES[foe.kind].name} is stunned and loses its turn.`); continue; }
    const d = dist(foe, p);
    if (seen.has(`${foe.x},${foe.y}`) && d <= 9) foe.alerted = true;
    if (!foe.alerted) continue;
    const def = FOES[foe.kind];
    if (def.ai === 'charge' && foe.windup > 0) {
      foe.windup = 0;
      const dx = Math.sign(p.x - foe.x); const dy = Math.sign(p.y - foe.y);
      const aligned = (dx === 0 || dy === 0) && d <= 6 && lineClear(state, foe.x, foe.y, p.x, p.y);
      if (aligned) {
        foe.x = p.x - dx; foe.y = p.y - dy;
        hurtPlayer(state, foe.dmg, `Charging ${def.name}`);
        if (foe.kind === 'beast' && state.phase !== 'dead') hurtPlayer(state, 2, 'Pale Beast rake');
      } else {
        log(state, `The ${def.name} charges past where you stood. The telegraph paid off.`);
        foeStepToward(state, foe);
      }
      continue;
    }
    if (def.ai === 'charge' && d >= 2 && d <= 5 &&
        (foe.x === p.x || foe.y === p.y) && lineClear(state, foe.x, foe.y, p.x, p.y)) {
      foe.windup = 1;
      log(state, `INTENT: ${def.name} paws the ground. It charges along the marked line next turn.`);
      continue;
    }
    if (def.ai === 'channel' && d <= 6 && lineClear(state, foe.x, foe.y, p.x, p.y)) {
      foe.channel++;
      if (foe.channel >= 2) {
        foe.channel = 0;
        hurtPlayer(state, foe.dmg, 'Bell toll');
      } else {
        log(state, `INTENT: bell cultist channels (1/2). Break line of sight, stun it, or Guard the toll.`);
      }
      continue;
    }
    if (def.ai === 'shoot' && d >= 2 && d <= 6 && lineClear(state, foe.x, foe.y, p.x, p.y)) {
      const cover = [[1, 0], [-1, 0], [0, 1], [0, -1]]
        .some(([dx, dy]) => tileAt(region(state), p.x + dx, p.y + dy) === 'o');
      hurtPlayer(state, cover ? Math.max(1, foe.dmg - 2) : foe.dmg,
        cover ? 'Pass archer (boulder cover)' : 'Pass archer');
      if (d < 3) { // keeps range
        const away = { x: foe.x + Math.sign(foe.x - p.x), y: foe.y + Math.sign(foe.y - p.y) };
        if (walkable(state, away.x, away.y) && !foeAt(state, away.x, away.y)) { foe.x = away.x; foe.y = away.y; }
      }
      continue;
    }
    if (d === 1) {
      let dmg = foe.dmg;
      if (foe.kind === 'wolf') {
        const pack = region(state).foes.some((f) => f !== foe && f.hp > 0 && f.kind === 'wolf' && dist(f, p) === 1);
        if (pack) { dmg += 2; log(state, 'Flanked: the second wolf adds +2 damage.'); }
      }
      if (foe.kind === 'wraith' && hasGear(state, 'lantern')) dmg = Math.max(1, dmg - 1);
      const wasGuarding = p.guarding;
      hurtPlayer(state, dmg, def.name);
      if (wasGuarding && foe.hp > 0 && state.phase !== 'dead') hurtFoe(state, foe, 2, 'Your guard counter strikes');
      if (foe.kind === 'wraith' && state.phase !== 'dead' && !hasGear(state, 'lantern')) {
        [foe.x, p.x] = [p.x, foe.x];
        [foe.y, p.y] = [p.y, foe.y];
        log(state, 'The wraith swaps places with you.');
      }
      continue;
    }
    foeStepToward(state, foe);
  }
  region(state).foes = region(state).foes.filter((f) => f.hp > 0);
}

// Telegraphed intent tiles for rendering: charge and shot lines, channel ring.
export function intentTiles(state) {
  const p = state.player;
  const tiles = new Map();
  for (const foe of region(state).foes) {
    if (foe.hp <= 0 || !foe.alerted) continue;
    const def = FOES[foe.kind];
    if (def.ai === 'charge' && (foe.windup > 0 ||
        (dist(foe, p) >= 2 && dist(foe, p) <= 5 && (foe.x === p.x || foe.y === p.y)))) {
      const dx = Math.sign(p.x - foe.x); const dy = Math.sign(p.y - foe.y);
      for (let s = 1; s <= 6; s++) {
        const x = foe.x + dx * s; const y = foe.y + dy * s;
        if (!walkable(state, x, y)) break;
        tiles.set(`${x},${y}`, 'charge');
        if (x === p.x && y === p.y) break;
      }
    }
    if (def.ai === 'shoot' && dist(foe, p) >= 2 && dist(foe, p) <= 6 &&
        lineClear(state, foe.x, foe.y, p.x, p.y)) {
      tiles.set(`${p.x},${p.y}`, 'shot');
    }
    if (def.ai === 'channel' && foe.channel > 0) tiles.set(`${foe.x},${foe.y}`, 'channel');
  }
  return tiles;
}

// The forecast panel: real numbers for the ordinary-encounter choice.
export function forecast(state) {
  const p = state.player;
  const seen = visible(state);
  const foes = region(state).foes
    .filter((f) => f.hp > 0 && seen.has(`${f.x},${f.y}`))
    .sort((a, b) => dist(a, p) - dist(b, p));
  if (!foes.length) {
    return [{ label: 'SCOUT', text: 'No foe in sight. Gates (+) lead to the next region; gear gates the hazard named in the clue.' }];
  }
  const foe = foes[0];
  const def = FOES[foe.kind];
  const lines = [{ label: 'FOE', text: `${def.name} ${foe.hp}/${foe.maxHp} HP, ${dist(foe, p)} tiles away. Intent: ${def.intent}.` }];
  const strike = strikeDamage(state, foe);
  lines.push({ label: 'STRIKE', text: `bump to hit for ${strike}${strike >= foe.hp ? ', which kills it' : `, leaving it at ${foe.hp - strike}`}.` });
  lines.push({ label: 'GUARD (G)', text: `halves its ${foe.dmg} dmg to ${Math.floor(foe.dmg / 2)}, counters 2 adjacent.` });
  const push = hasGear(state, 'rope') ? 2 : 1;
  lines.push({ label: 'SHOVE (V)', text: `push ${push} tile${push > 1 ? 's' : ''}; wall/hazard behind = 3 dmg + stun${foe.kind === 'slime' ? ', no split' : ''}.` });
  lines.push({ label: 'DASH (Shift+dir)', text: `2 tiles, 3 stamina (have ${p.stamina}); exits the red line.` });
  if (p.stones > 0) lines.push({ label: 'THROW (F)', text: `stone for 3 damage at range, ${p.stones} left; no counterattack.` });
  if (p.scrolls > 0) lines.push({ label: 'SCROLL (R)', text: `storm: 4 damage and stun to all ${foes.length} foe(s) in sight.` });
  return lines;
}

export function applyAction(state, action) {
  if (state.phase === 'dead' || state.phase === 'won') return state;
  const p = state.player;
  if (state.pendingSwap) {
    if (action.type === 'swap' && p.gear[action.index]) {
      const dropped = p.gear[action.index];
      p.gear[action.index] = state.pendingSwap.gearId;
      region(state).items = region(state).items.filter((it) => it !== state.pendingSwap);
      region(state).items.push({ kind: 'gear', gearId: dropped, x: p.x, y: p.y });
      log(state, `Swapped ${GEAR[dropped].name} for ${GEAR[state.pendingSwap.gearId].name}. The dropped piece stays here.`);
      state.pendingSwap = null;
      endTurn(state);
    } else if (action.type === 'cancel') {
      log(state, `You leave the ${GEAR[state.pendingSwap.gearId].name} where it lies.`);
      state.pendingSwap = null;
    }
    return state;
  }
  if (action.type === 'move' || action.type === 'dash') {
    const { dx, dy } = action;
    p.facing = dx > 0 ? 'e' : dx < 0 ? 'w' : dy > 0 ? 's' : 'n';
    const steps = action.type === 'dash' ? 2 : 1;
    if (action.type === 'dash') {
      if (p.stamina < 3) { log(state, 'Too winded to dash (needs 3 stamina). Guard or wait to recover.'); return state; }
      p.stamina -= 3;
    }
    for (let s = 0; s < steps; s++) {
      const nx = p.x + dx; const ny = p.y + dy;
      const foe = foeAt(state, nx, ny);
      if (foe) {
        foe.alerted = true;
        hurtFoe(state, foe, strikeDamage(state, foe), 'You strike');
        break;
      }
      const feature = featureAt(state, nx, ny);
      if (feature && feature.kind === 'curse-stone') {
        const dmg = hasGear(state, 'bell') ? 6 : 3;
        feature.hp -= dmg;
        log(state, `You strike the curse stone for ${dmg}. (${Math.max(0, feature.hp)}/6)`);
        if (feature.hp <= 0) {
          feature.done = true;
          state.stonesBroken++;
          log(state, `Curse stone broken (${state.stonesBroken}/3).`);
          if (state.stonesBroken >= 3) completeObjective(state, 'The curse breaks. The pass answers by changing.');
        }
        break;
      }
      if (!walkable(state, nx, ny)) {
        if (s === 0) log(state, `Blocked by ${TILES[tileAt(region(state), nx, ny)]?.name || 'rock'}.`);
        break;
      }
      p.x = nx; p.y = ny;
      if (tryGate(state, nx, ny)) break;
      if (feature) checkQuestFeature(state, feature);
      hazardOnEnter(state, p.x, p.y, dx, dy);
      pickupAt(state);
      if (state.pendingSwap) break;
    }
    endTurn(state);
    return state;
  }
  if (action.type === 'guard') {
    p.guarding = true;
    p.stamina = Math.min(p.maxStamina, p.stamina + 2);
    log(state, 'You guard: incoming damage halved, counter for 2, +2 stamina.');
    endTurn(state);
  } else if (action.type === 'wait') {
    log(state, 'You wait and listen to the wind.');
    endTurn(state);
  } else if (action.type === 'shove') {
    const [dx, dy] = DIRS[p.facing];
    const foe = foeAt(state, p.x + dx, p.y + dy);
    if (!foe) { log(state, 'Nothing to shove in the way you face. Move toward a foe first.'); return state; }
    foe.alerted = true;
    const push = hasGear(state, 'rope') ? 2 : 1;
    let moved = 0;
    for (let s = 0; s < push; s++) {
      const nx = foe.x + dx; const ny = foe.y + dy;
      if (walkable(state, nx, ny) && !foeAt(state, nx, ny)) { foe.x = nx; foe.y = ny; moved++; }
      else break;
    }
    const behind = tileAt(region(state), foe.x + dx, foe.y + dy);
    const hazard = TILES[behind]?.hazard || TILES[tileAt(region(state), foe.x, foe.y)]?.hazard;
    if (moved < push || hazard) {
      foe.stun = 1;
      hurtFoe(state, foe, 3, 'Your shove slams');
      log(state, `The ${FOES[foe.kind].name} is stunned for a turn.`);
    } else {
      log(state, `You shove the ${FOES[foe.kind].name} back ${moved} tile(s), buying space.`);
    }
    endTurn(state);
  } else if (action.type === 'throw') {
    if (p.stones <= 0) { log(state, 'No stones left.'); return state; }
    const seen = visible(state);
    const target = region(state).foes
      .filter((f) => f.hp > 0 && seen.has(`${f.x},${f.y}`) && dist(f, p) <= 6 && lineClear(state, p.x, p.y, f.x, f.y))
      .sort((a, b) => dist(a, p) - dist(b, p))[0];
    if (!target) { log(state, 'No foe in stone range with a clear line.'); return state; }
    p.stones--;
    target.alerted = true;
    hurtFoe(state, target, 3, 'Your thrown stone hits');
    endTurn(state);
  } else if (action.type === 'potion') {
    if (p.potions <= 0) { log(state, 'No potions left.'); return state; }
    if (p.hp >= p.maxHp) { log(state, 'Already at full health; the potion stays corked.'); return state; }
    p.potions--;
    p.hp = Math.min(p.maxHp, p.hp + 10);
    log(state, `You drink a potion. HP ${p.hp}/${p.maxHp}.`);
    endTurn(state);
  } else if (action.type === 'food') {
    if (p.food <= 0) { log(state, 'No food left. Hunger will bite.'); return state; }
    p.food--;
    p.hunger = Math.min(100, p.hunger + 45);
    log(state, `You eat trail food. Hunger ${p.hunger}/100.`);
    endTurn(state);
  } else if (action.type === 'scroll') {
    if (p.scrolls <= 0) { log(state, 'No storm scrolls left.'); return state; }
    const seen = visible(state);
    const targets = region(state).foes.filter((f) => f.hp > 0 && seen.has(`${f.x},${f.y}`));
    if (!targets.length) { log(state, 'No foe in sight; the scroll stays rolled.'); return state; }
    p.scrolls--;
    log(state, 'You read the storm scroll. Thunder walks the pass.');
    for (const foe of targets) { foe.stun = 1; hurtFoe(state, foe, 4, 'Storm lightning hits'); }
    endTurn(state);
  }
  return state;
}

export function outcome(state) {
  const p = state.player;
  return {
    phase: state.phase,
    quest: QUESTS[state.questKind].title,
    seed: state.seedName,
    turns: state.turn,
    kills: p.kills,
    regionsVisited: state.visited.size,
    gear: p.gear.map((g) => GEAR[g].name),
    cause: state.cause,
    objectiveDone: state.objectiveDone,
  };
}
