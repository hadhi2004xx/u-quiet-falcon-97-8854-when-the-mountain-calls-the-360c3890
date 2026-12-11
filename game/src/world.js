// Pass generation: nine connected region screens in a 3x3 mountain pass.
// Each region is rooms and corridors carved from rock, themed terrain, gates
// on shared edges, and seeded placement of gear, supplies and quest features.

import { REGIONS, REGION_W, REGION_H, HAZARD_TILE } from './data.js';
import { makeRng } from './rng.js';

const W = REGION_W;
const H = REGION_H;
const idx = (x, y) => y * W + x;
const inBounds = (x, y) => x >= 0 && y >= 0 && x < W && y < H;

function carveRoom(tiles, cx, cy, rw, rh, rng) {
  for (let y = cy - rh; y <= cy + rh; y++) {
    for (let x = cx - rw; x <= cx + rw; x++) {
      if (!inBounds(x, y) || x === 0 || y === 0 || x === W - 1 || y === H - 1) continue;
      if (Math.abs(x - cx) === rw && Math.abs(y - cy) === rh && rng.chance(0.6)) continue;
      tiles[idx(x, y)] = rng.chance(0.18) ? ',' : '.';
    }
  }
}

function carveCorridor(tiles, x0, y0, x1, y1, rng) {
  let x = x0;
  let y = y0;
  const horizontalFirst = rng.chance(0.5);
  const stepX = () => { x += Math.sign(x1 - x); if (inBounds(x, y)) tiles[idx(x, y)] = '.'; };
  const stepY = () => { y += Math.sign(y1 - y); if (inBounds(x, y)) tiles[idx(x, y)] = '.'; };
  if (inBounds(x, y)) tiles[idx(x, y)] = '.';
  if (horizontalFirst) { while (x !== x1) stepX(); while (y !== y1) stepY(); }
  else { while (y !== y1) stepY(); while (x !== x1) stepX(); }
}

function scatter(tiles, rng, glyph, count, onlyFloor = true) {
  let placed = 0;
  for (let tries = 0; tries < count * 30 && placed < count; tries++) {
    const x = rng.int(1, W - 2);
    const y = rng.int(1, H - 2);
    const t = tiles[idx(x, y)];
    if (onlyFloor && t !== '.' && t !== ',') continue;
    tiles[idx(x, y)] = glyph;
    placed++;
  }
}

function neighboursOf(regionIndex) {
  const col = regionIndex % 3;
  const row = Math.floor(regionIndex / 3);
  const out = {};
  if (row > 0) out.n = regionIndex - 3;
  if (row < 2) out.s = regionIndex + 3;
  if (col > 0) out.w = regionIndex - 1;
  if (col < 2) out.e = regionIndex + 1;
  return out;
}

function gatePoint(dir, rng) {
  if (dir === 'n') return { x: rng.int(8, W - 9), y: 0 };
  if (dir === 's') return { x: rng.int(8, W - 9), y: H - 1 };
  if (dir === 'w') return { x: 0, y: rng.int(5, H - 6) };
  return { x: W - 1, y: rng.int(5, H - 6) };
}

export function genRegion(seed, regionIndex, questKind) {
  const rng = makeRng(`${seed}:region:${regionIndex}`);
  const def = REGIONS[regionIndex];
  const tiles = new Array(W * H).fill('#');
  const centers = [];
  const roomCount = rng.int(5, 7);
  for (let i = 0; i < roomCount; i++) {
    const cx = rng.int(4, W - 5);
    const cy = rng.int(3, H - 4);
    carveRoom(tiles, cx, cy, rng.int(2, 4), rng.int(1, 3), rng);
    centers.push({ x: cx, y: cy });
  }
  for (let i = 1; i < centers.length; i++) {
    carveCorridor(tiles, centers[i - 1].x, centers[i - 1].y, centers[i].x, centers[i].y, rng);
  }
  // Summit shrine and trailhead get a clear ceremonial room at the centre.
  if (regionIndex === 8 || regionIndex === 0) {
    carveRoom(tiles, W >> 1, H >> 1, 4, 3, rng);
    carveCorridor(tiles, centers[0].x, centers[0].y, W >> 1, H >> 1, rng);
    centers.push({ x: W >> 1, y: H >> 1 });
  }
  const exits = {};
  for (const [dir, to] of Object.entries(neighboursOf(regionIndex))) {
    const gate = gatePoint(dir, rng);
    tiles[idx(gate.x, gate.y)] = '+';
    const inward = {
      x: Math.min(W - 2, Math.max(1, gate.x)),
      y: Math.min(H - 2, Math.max(1, gate.y)),
    };
    if (dir === 'n') inward.y = 1;
    if (dir === 's') inward.y = H - 2;
    if (dir === 'w') inward.x = 1;
    if (dir === 'e') inward.x = W - 2;
    tiles[idx(inward.x, inward.y)] = '.';
    const nearest = centers.reduce((best, c) =>
      (Math.abs(c.x - inward.x) + Math.abs(c.y - inward.y) <
       Math.abs(best.x - inward.x) + Math.abs(best.y - inward.y) ? c : best), centers[0]);
    carveCorridor(tiles, inward.x, inward.y, nearest.x, nearest.y, rng);
    exits[dir] = { x: gate.x, y: gate.y, to };
  }
  // Themed terrain: the region hazard, high ground, boulder cover.
  scatter(tiles, rng, HAZARD_TILE[def.hazard], regionIndex === 0 ? 7 : 16);
  scatter(tiles, rng, '^', 6);
  scatter(tiles, rng, 'o', 5);
  if (def.theme === 'ice' || def.theme === 'summit') scatter(tiles, rng, '~', 5);
  if (def.theme === 'snow') scatter(tiles, rng, ',', 22);
  // Scatter may drop a boulder in a corridor: re-carve the spine (room chain,
  // gate approaches, centre) so every gate stays reachable in every region.
  for (let i = 1; i < centers.length; i++) {
    carveCorridor(tiles, centers[i - 1].x, centers[i - 1].y, centers[i].x, centers[i].y, rng);
  }
  carveRoom(tiles, W >> 1, H >> 1, 2, 1, rng);
  carveCorridor(tiles, centers[0].x, centers[0].y, W >> 1, H >> 1, rng);
  for (const exit of Object.values(exits)) {
    const inward = {
      x: Math.min(W - 2, Math.max(1, exit.x)),
      y: Math.min(H - 2, Math.max(1, exit.y)),
    };
    carveCorridor(tiles, inward.x, inward.y, W >> 1, H >> 1, rng);
    tiles[idx(exit.x, exit.y)] = '+';
  }
  return {
    index: regionIndex, name: def.name, theme: def.theme, hazard: def.hazard,
    tiles, exits, centers, items: [], foes: [], features: [],
    explored: new Array(W * H).fill(false),
  };
}

function freeSpot(region, rng, taken) {
  for (let tries = 0; tries < 400; tries++) {
    const x = rng.int(1, W - 2);
    const y = rng.int(1, H - 2);
    const t = region.tiles[idx(x, y)];
    const key = `${x},${y}`;
    if ((t === '.' || t === ',' || t === '^') && !taken.has(key)) {
      taken.add(key);
      return { x, y };
    }
  }
  return { x: W >> 1, y: H >> 1 };
}

// Gear is seeded into regions before the danger it gates, two pieces early so
// the carry limit bites by mid-pass. Supplies and foes scale with depth.
const GEAR_PLAN = [
  ['cleats', 0], ['machete', 0], ['frostboots', 1], ['lantern', 3],
  ['mask', 4], ['snowshoes', 5], ['rope', 2], ['bell', 6],
];

export function genPass(seed, questKind) {
  const regions = REGIONS.map((_, i) => genRegion(seed, i, questKind));
  const rng = makeRng(`${seed}:placement`);
  for (const region of regions) {
    const taken = new Set();
    region.taken = taken;
    const depth = region.index;
    const foeCount = region.index === 0 ? 2 : 2 + Math.floor(depth / 2);
    for (let i = 0; i < foeCount; i++) {
      const kind = rng.pick(REGIONS[depth].foe);
      const spot = freeSpot(region, rng, taken);
      region.foes.push({ kind, x: spot.x, y: spot.y });
    }
    const supplies = [
      ['potion', rng.int(0, 1)], ['food', rng.int(0, 1)],
      ['stones', rng.int(1, 2)], ['scroll', rng.chance(0.45) ? 1 : 0],
    ];
    for (const [kind, count] of supplies) {
      for (let i = 0; i < count; i++) {
        const spot = freeSpot(region, rng, taken);
        region.items.push({ kind, x: spot.x, y: spot.y });
      }
    }
  }
  for (const [gearId, home] of GEAR_PLAN) {
    const region = regions[home];
    const spot = freeSpot(region, rng, region.taken);
    region.items.push({ kind: 'gear', gearId, x: spot.x, y: spot.y });
  }
  if (questKind === 'relic') {
    regions[8].features.push({ kind: 'relic', x: W >> 1, y: H >> 1, done: false });
  }
  if (questKind === 'curse') {
    for (const r of [2, 5, 8]) {
      const spot = r === 8 ? { x: W >> 1, y: H >> 1 } : freeSpot(regions[r], rng, regions[r].taken);
      regions[r].features.push({ kind: 'curse-stone', x: spot.x, y: spot.y, done: false, hp: 6 });
    }
  }
  if (questKind === 'beast') {
    const spot = freeSpot(regions[7], rng, regions[7].taken);
    regions[7].foes.push({ kind: 'beast', x: spot.x, y: spot.y });
  }
  for (const region of regions) delete region.taken;
  return regions;
}

export function tileAt(region, x, y) {
  if (!inBounds(x, y)) return '#';
  return region.tiles[idx(x, y)];
}

export function setTile(region, x, y, glyph) {
  if (inBounds(x, y)) region.tiles[idx(x, y)] = glyph;
}

// Reachable walkable tiles from a point; the playtest asserts every gate
// of every region is reachable from that region's centre.
export function reachable(region, sx, sy) {
  const seen = new Set([`${sx},${sy}`]);
  const queue = [{ x: sx, y: sy }];
  while (queue.length) {
    const { x, y } = queue.pop();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx;
      const ny = y + dy;
      const key = `${nx},${ny}`;
      if (seen.has(key) || !inBounds(nx, ny)) continue;
      const t = region.tiles[idx(nx, ny)];
      if (t === '#' || t === 'o' || t === '&') continue;
      seen.add(key);
      queue.push({ x: nx, y: ny });
    }
  }
  return seen;
}

// Line of sight by sampling; walls and boulders block, mist shortens sight.
export function computeFov(region, px, py, radius) {
  const seen = new Set();
  for (let y = Math.max(0, py - radius); y <= Math.min(H - 1, py + radius); y++) {
    for (let x = Math.max(0, px - radius); x <= Math.min(W - 1, px + radius); x++) {
      const dist = Math.hypot(x - px, y - py);
      if (dist > radius + 0.4) continue;
      const steps = Math.max(1, Math.ceil(dist * 2));
      let blocked = false;
      for (let s = 1; s < steps; s++) {
        const sx = Math.round(px + ((x - px) * s) / steps);
        const sy = Math.round(py + ((y - py) * s) / steps);
        const t = tileAt(region, sx, sy);
        if (t === '#' || t === 'o') { blocked = true; break; }
      }
      if (!blocked) {
        seen.add(`${x},${y}`);
        region.explored[idx(x, y)] = true;
      }
    }
  }
  return seen;
}
