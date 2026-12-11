// Static tables: regions, terrain, gear, foes, quests. No behaviour lives here.

export const REGION_W = 36;
export const REGION_H = 21;

// Nine regions in a 3x3 pass. Region 1 is the trailhead, 9 the summit shrine.
export const REGIONS = [
  { name: 'Trailhead Pines', theme: 'pine', hazard: 'thorn', foe: ['wolf', 'goat'] },
  { name: 'Scree Steps', theme: 'scree', hazard: 'scree', foe: ['goat', 'wolf'] },
  { name: 'Frozen Tarn', theme: 'ice', hazard: 'ice', foe: ['archer', 'wolf'] },
  { name: 'Thorn Hollow', theme: 'thorn', hazard: 'thorn', foe: ['slime', 'wolf'] },
  { name: 'The Narrows', theme: 'rock', hazard: 'scree', foe: ['archer', 'goat', 'cultist'] },
  { name: 'Mist Terraces', theme: 'mist', hazard: 'mist', foe: ['wraith', 'cultist'] },
  { name: 'Deep Snowfield', theme: 'snow', hazard: 'snow', foe: ['wolf', 'wraith'] },
  { name: 'Lantern Dark', theme: 'dark', hazard: 'mist', foe: ['wraith', 'slime', 'cultist'] },
  { name: 'Summit Shrine', theme: 'summit', hazard: 'ice', foe: ['cultist', 'archer'] },
];

export const TILES = {
  '#': { name: 'rock wall', walk: false },
  '.': { name: 'packed trail', walk: true },
  ',': { name: 'snow dust', walk: true },
  '^': { name: 'high ground', walk: true, high: true },
  'o': { name: 'boulder cover', walk: false, cover: true },
  '/': { name: 'scree slope', walk: true, hazard: 'scree' },
  '=': { name: 'black ice', walk: true, hazard: 'ice' },
  '%': { name: 'thorn scrub', walk: true, hazard: 'thorn' },
  ':': { name: 'poison mist', walk: true, hazard: 'mist' },
  '*': { name: 'deep snow', walk: true, hazard: 'snow' },
  '+': { name: 'pass gate', walk: true, gate: true },
  '&': { name: 'avalanche rubble', walk: false },
  'x': { name: 'cracked ice', walk: true, hazard: 'ice' },
  '~': { name: 'meltwater', walk: true, hazard: 'ice' },
};

export const HAZARD_TILE = { scree: '/', ice: '=', thorn: '%', mist: ':', snow: '*' };

// Gear gates danger: each piece neutralises one hazard or opens one decision.
// Carry limit is four, so finding a fifth forces a real swap choice.
export const GEAR = {
  cleats: { glyph: 'c', name: 'Iron Cleats', gates: 'scree', blurb: 'scree cannot slide or cut you' },
  frostboots: { glyph: 'b', name: 'Frost Boots', gates: 'ice', blurb: 'black ice holds your weight' },
  machete: { glyph: 'm', name: 'Thorn Machete', gates: 'thorn', blurb: 'thorn scrub parts, +1 strike' },
  mask: { glyph: 'k', name: 'Resin Mask', gates: 'mist', blurb: 'poison mist cannot reach you' },
  snowshoes: { glyph: 's', name: 'Ash Snowshoes', gates: 'snow', blurb: 'deep snow costs no stamina' },
  lantern: { glyph: 'L', name: 'Storm Lantern', gates: 'dark', blurb: 'sight radius +3, wraiths flinch' },
  rope: { glyph: 'r', name: 'Cliff Rope', gates: 'cliff', blurb: 'shove pushes one tile farther' },
  bell: { glyph: 'B', name: 'Pilgrim Bell', gates: 'curse', blurb: 'curse stones break in one strike' },
};
export const CARRY_LIMIT = 4;

// Ordinary foes, each with a telegraphed intent the player can answer.
export const FOES = {
  wolf: { glyph: 'w', name: 'ridge wolf', hp: 7, dmg: 3, speed: 1, ai: 'flank',
    intent: 'flanks: +2 dmg beside a packmate' },
  goat: { glyph: 'g', name: 'ironhorn goat', hp: 9, dmg: 4, speed: 1, ai: 'charge',
    intent: 'charges in a straight line' },
  archer: { glyph: 'a', name: 'pass archer', hp: 6, dmg: 3, speed: 1, ai: 'shoot',
    intent: 'shoots down an open line, keeps range' },
  slime: { glyph: 'j', name: 'melt slime', hp: 8, dmg: 2, speed: 1, ai: 'split',
    intent: 'splits in two when cut, fears shoves' },
  wraith: { glyph: 'W', name: 'mist wraith', hp: 7, dmg: 4, speed: 1, ai: 'swap',
    intent: 'swaps places after striking' },
  cultist: { glyph: 'C', name: 'bell cultist', hp: 8, dmg: 5, speed: 1, ai: 'channel',
    intent: 'channels two turns, then tolls for 5' },
  beast: { glyph: 'D', name: 'the Pale Beast', hp: 26, dmg: 6, speed: 1, ai: 'charge',
    intent: 'charges, then rakes whatever it pinned' },
};

export const QUESTS = {
  relic: {
    title: 'Recover the relic',
    goal: 'Take the relic from the Summit Shrine (Region 9), then return to the Trailhead gate (Region 1).',
  },
  curse: {
    title: 'Break the curse',
    goal: 'Break the three curse stones in Regions 3, 6 and 9, then return to the Trailhead gate (Region 1).',
  },
  beast: {
    title: 'Drive out the beast',
    goal: 'Slay the Pale Beast lairing in Region 8, then return to the Trailhead gate (Region 1).',
  },
};

export const SUPPLIES = {
  potion: 'heals 10 HP (Q)',
  scroll: 'storm scroll: 4 damage and stun to foes in sight (R)',
  stones: 'throwing stones: 3 damage at range (F)',
  food: 'trail food: +45 hunger (E)',
};

export const RELICS = ['Bell of Embers', 'Crown of Larch', 'Heart of the Tarn', 'Saint of Scree'];
export const CLUE_GEAR = {
  relic: 'frostboots', curse: 'bell', beast: 'lantern',
};
