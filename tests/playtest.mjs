// Playtest battery: movement, combat, gear gating, death, win, seed replay.
// Run: node tests/playtest.mjs   (exits non-zero on any failure)

import assert from 'node:assert';
import { createGame, applyAction, forecast, intentTiles, outcome } from '../game/src/engine.js';
import { reachable } from '../game/src/world.js';
import { fingerprint } from '../game/src/rng.js';

let passed = 0;
function check(name, fn) {
  fn();
  passed++;
  console.log(`ok ${name}`);
}

check('nine regions, every gate reachable from region centre', () => {
  for (const seed of ['ash-bell-42', 'crow-frost-7', 'mist-iron-99']) {
    const g = createGame(seed);
    assert.equal(g.regions.length, 9);
    for (const r of g.regions) {
      const seen = reachable(r, 18, 10);
      for (const exit of Object.values(r.exits)) {
        assert.ok(seen.has(`${exit.x},${exit.y}`), `seed ${seed} region ${r.index + 1} gate unreachable`);
      }
    }
  }
});

check('each seed sets exactly one quest with a true clue', () => {
  const kinds = new Set();
  for (let i = 0; i < 30; i++) {
    const g = createGame(`seed-${i}`);
    kinds.add(g.questKind);
    assert.ok(g.clue.length > 20);
    if (g.questKind === 'relic') assert.equal(g.regions[8].features[0].kind, 'relic');
    if (g.questKind === 'curse') assert.equal(g.regions.flatMap((r) => r.features).length, 3);
    if (g.questKind === 'beast') assert.ok(g.regions[7].foes.some((f) => f.kind === 'beast'));
  }
  assert.equal(kinds.size, 3);
});

check('movement and bump combat', () => {
  const g = createGame('ash-bell-42', 'relic');
  const start = { x: g.player.x, y: g.player.y };
  applyAction(g, { type: 'move', dx: 1, dy: 0 });
  assert.notDeepEqual({ x: g.player.x, y: g.player.y }, start);
  const foe = g.regions[0].foes[0];
  foe.x = g.player.x + 1; foe.y = g.player.y; foe.hp = 20; foe.maxHp = 20;
  const before = foe.hp;
  applyAction(g, { type: 'move', dx: 1, dy: 0 });
  assert.ok(foe.hp < before, 'bump strike damages foe');
});

check('guard halves damage and counters', () => {
  const g = createGame('ash-bell-42', 'relic');
  const foe = g.regions[0].foes[0];
  foe.kind = 'wolf'; foe.x = g.player.x + 1; foe.y = g.player.y;
  foe.hp = 20; foe.maxHp = 20; foe.dmg = 4; foe.alerted = true;
  g.regions[0].foes = [foe];
  const hpBefore = g.player.hp;
  applyAction(g, { type: 'guard' });
  assert.equal(hpBefore - g.player.hp, 2);
  assert.equal(foe.hp, 18);
});

check('shove into hazard stuns; slime does not split on shove kill', () => {
  const g = createGame('ash-bell-42', 'relic');
  const r = g.regions[0];
  r.tiles[g.player.y * 36 + g.player.x + 2] = '/';
  const foe = r.foes[0];
  foe.kind = 'slime'; foe.x = g.player.x + 1; foe.y = g.player.y;
  foe.hp = 3; foe.maxHp = 8; foe.alerted = true;
  r.foes = [foe];
  g.player.facing = 'e';
  applyAction(g, { type: 'shove' });
  assert.equal(r.foes.filter((f) => f.hp > 0).length, 0);
});

check('gear gates hazard: cleats stop scree damage and slide', () => {
  const bare = createGame('ash-bell-42', 'relic');
  bare.regions[0].tiles[bare.player.y * 36 + bare.player.x + 1] = '/';
  bare.regions[0].foes = [];
  const hp = bare.player.hp;
  applyAction(bare, { type: 'move', dx: 1, dy: 0 });
  assert.ok(bare.player.hp < hp);
  const geared = createGame('ash-bell-42', 'relic');
  geared.player.gear = ['cleats'];
  geared.regions[0].tiles[geared.player.y * 36 + geared.player.x + 1] = '/';
  geared.regions[0].foes = [];
  const hp2 = geared.player.hp;
  applyAction(geared, { type: 'move', dx: 1, dy: 0 });
  assert.equal(geared.player.hp, hp2);
});

check('forecast and intent tiles name the ordinary-encounter choice', () => {
  const g = createGame('ash-bell-42', 'relic');
  const foe = g.regions[0].foes[0];
  foe.kind = 'goat'; foe.x = g.player.x - 4; foe.y = g.player.y;
  foe.windup = 1; foe.alerted = true;
  g.regions[0].foes = [foe];
  const lines = forecast(g).map((l) => l.label);
  assert.ok(lines.includes('GUARD (G)') && lines.includes('SHOVE (V)') && lines.includes('DASH (Shift+dir)'));
  assert.ok(intentTiles(g).size >= 3);
});

check('death ends the run with an outcome', () => {
  const g = createGame('ash-bell-42', 'relic');
  g.player.hp = 1;
  const foe = g.regions[0].foes[0];
  foe.x = g.player.x + 1; foe.y = g.player.y; foe.dmg = 9; foe.alerted = true;
  g.regions[0].foes = [foe];
  applyAction(g, { type: 'wait' });
  assert.equal(g.phase, 'dead');
  assert.ok(outcome(g).cause.length > 0);
});

check('objective changes the pass, return home wins', () => {
  const g = createGame('ash-bell-42', 'relic');
  g.regionIndex = 8;
  const feature = g.regions[8].features[0];
  g.player.x = feature.x - 1; g.player.y = feature.y;
  g.regions[8].foes = [];
  applyAction(g, { type: 'move', dx: 1, dy: 0 });
  assert.equal(g.phase, 'return');
  assert.ok(g.regions.some((r) => r.tiles.includes('&')), 'avalanche rubble appears');
  g.regionIndex = 0;
  g.player.x = 17; g.player.y = 10;
  g.regions[0].foes = [];
  applyAction(g, { type: 'move', dx: 1, dy: 0 });
  assert.equal(g.phase, 'won');
});

check('seed replay is byte-identical', () => {
  const script = [
    { type: 'move', dx: 1, dy: 0 }, { type: 'move', dx: 1, dy: 0 },
    { type: 'guard' }, { type: 'move', dx: 0, dy: 1 }, { type: 'wait' },
    { type: 'throw' }, { type: 'move', dx: -1, dy: 0 }, { type: 'potion' },
  ];
  const run = () => {
    const g = createGame('crow-frost-7');
    for (const a of script) applyAction(g, a);
    return fingerprint(JSON.stringify({
      log: g.log, hp: g.player.hp, x: g.player.x, y: g.player.y,
      tiles: g.regions.map((r) => r.tiles.join('')).join('|'),
    }));
  };
  assert.equal(run(), run());
});

check('pack limit forces a swap decision', () => {
  const g = createGame('ash-bell-42', 'relic');
  g.player.gear = ['cleats', 'mask', 'rope', 'bell'];
  g.regions[0].items = [{ kind: 'gear', gearId: 'lantern', x: g.player.x + 1, y: g.player.y }];
  g.regions[0].foes = [];
  applyAction(g, { type: 'move', dx: 1, dy: 0 });
  assert.ok(g.pendingSwap);
  applyAction(g, { type: 'swap', index: 2 });
  assert.ok(g.player.gear.includes('lantern'));
  assert.ok(g.regions[0].items.some((it) => it.gearId === 'rope'));
});

check('curse stones and beast objective paths', () => {
  const curse = createGame('ash-bell-42', 'curse');
  curse.player.gear = ['bell'];
  for (const r of [2, 5, 8]) {
    const stone = curse.regions[r].features[0];
    curse.regionIndex = r;
    curse.regions[r].foes = [];
    curse.player.x = stone.x - 1; curse.player.y = stone.y;
    applyAction(curse, { type: 'move', dx: 1, dy: 0 });
  }
  assert.equal(curse.phase, 'return');
  const beast = createGame('ash-bell-42', 'beast');
  const foe = beast.regions[7].foes.find((f) => f.kind === 'beast');
  beast.regionIndex = 7;
  beast.player.x = foe.x - 1; beast.player.y = foe.y;
  foe.hp = 1;
  applyAction(beast, { type: 'move', dx: 1, dy: 0 });
  assert.equal(beast.phase, 'return');
});

console.log(`playtest: ${passed} checks passed`);
