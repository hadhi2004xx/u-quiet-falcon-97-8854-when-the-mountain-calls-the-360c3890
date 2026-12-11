// Seeded randomness. Every run, region and foe derives from one seed string,
// so a seed replays byte for byte and a screenshot state is reproducible.

export function hashSeed(text) {
  let h = 2166136261 >>> 0;
  const s = String(text);
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function makeRng(seedText) {
  let state = hashSeed(seedText) || 2654435769;
  const next = () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    int(lo, hi) { return lo + Math.floor(next() * (hi - lo + 1)); },
    pick(list) { return list[Math.floor(next() * list.length)]; },
    chance(p) { return next() < p; },
    shuffle(list) {
      const a = list.slice();
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    },
    fork(label) { return makeRng(`${seedText}::${label}`); },
  };
}

// Stable fingerprint of a replay log, used by the determinism test.
export function fingerprint(text) {
  return hashSeed(text).toString(16).padStart(8, '0');
}

export function seedWord(seedText) {
  const words = ['ash', 'bell', 'crow', 'drift', 'ember', 'frost', 'gale', 'horn',
    'iron', 'juniper', 'keel', 'larch', 'mist', 'north', 'onyx', 'pine'];
  const rng = makeRng(`word:${seedText}`);
  return `${rng.pick(words)}-${rng.pick(words)}-${rng.int(10, 99)}`;
}
