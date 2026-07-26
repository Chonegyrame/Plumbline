// Which draft model actually drains the question bank, and how unevenly?
//
// The fear with pick/ban is that players steer into a favourite category and
// drain it while the rest sit unused — forcing every pickable category to
// independently sustain a specialist. This simulates category CONSUMPTION
// share under each draft model, which is what decides the content bill.
//
//   node tools/sim-draft.mjs [matches]

import { CATEGORY_IDS } from '../arena/game/categories.js';

const MATCHES = Number(process.argv[2] || 20000);
const N = CATEGORY_IDS.length;

// Worst realistic case: players are NOT uniform. Popularity is skewed, and
// most players share roughly the same favourites. If a model survives this it
// survives a flatter distribution trivially.
const POPULARITY = [0.30, 0.20, 0.15, 0.12, 0.09, 0.07, 0.05, 0.02]; // sums to 1
const favourite = (r) => {
  let x = r(), acc = 0;
  for (let i = 0; i < N; i++) { acc += POPULARITY[i]; if (x < acc) return i; }
  return N - 1;
};
// People ban what they're worst at — assume that's roughly the inverse of taste.
const hated = (r) => {
  let x = r(), acc = 0;
  for (let i = N - 1; i >= 0; i--) { acc += POPULARITY[i]; if (x < acc) return i; }
  return 0;
};

function rand(seed) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; };
}

function pickFrom(list, fav, r) {
  if (list.includes(fav)) return fav;
  // otherwise take the most popular thing on offer
  return list.slice().sort((a, b) => POPULARITY[b] - POPULARITY[a])[0];
}

// Each model returns the per-category share of a match's questions.
const MODELS = {
  // each player bans one; questions drawn uniformly from what's left
  'ban-only': (r) => {
    const banned = new Set([hated(r), hated(r)]);
    const pool = CATEGORY_IDS.map((_, i) => i).filter((i) => !banned.has(i));
    const share = new Array(N).fill(0);
    for (const i of pool) share[i] = 1 / pool.length;
    return share;
  },

  // Gustav's model: ban one each, then each is OFFERED 3 at random and picks
  // one; the match alternates questions between the two chosen sectors.
  'gustav-3of3': (r) => {
    const banned = new Set([hated(r), hated(r)]);
    const pool = CATEGORY_IDS.map((_, i) => i).filter((i) => !banned.has(i));
    const share = new Array(N).fill(0);
    for (const seat of [0, 1]) {
      const offer = [];
      const bag = pool.slice();
      for (let k = 0; k < 3 && bag.length; k++) offer.push(bag.splice((r() * bag.length) | 0, 1)[0]);
      share[pickFrom(offer, favourite(r), r)] += 0.5; // alternating = half each
    }
    return share;
  },

  // unrestricted pick: each takes their favourite outright, alternating
  'free-pick': (r) => {
    const share = new Array(N).fill(0);
    share[favourite(r)] += 0.5;
    share[favourite(r)] += 0.5;
    return share;
  },
};

console.log('');
console.log('  Category CONSUMPTION share over ' + MATCHES.toLocaleString() +
  ' matches, skewed player taste');
console.log('  (uniform would be ' + (100 / N).toFixed(1) + '% each)');
console.log('');

for (const [name, fn] of Object.entries(MODELS)) {
  const r = rand(12345);
  const total = new Array(N).fill(0);
  for (let m = 0; m < MATCHES; m++) {
    const s = fn(r);
    for (let i = 0; i < N; i++) total[i] += s[i];
  }
  const sum = total.reduce((a, b) => a + b, 0);
  const pct = total.map((t) => (t / sum) * 100);
  const hottest = Math.max(...pct);
  console.log('  ' + name.padEnd(13) +
    'hottest category ' + hottest.toFixed(1) + '%' +
    '   concentration ' + (hottest / (100 / N)).toFixed(1) + 'x uniform');
  console.log('    ' + pct.map((p, i) => CATEGORY_IDS[i].slice(0, 4) + ' ' + p.toFixed(1)).join(' · '));
  console.log('    bank needed for 30 days (1 245 questions consumed):');
  console.log('      hottest category needs ' + Math.ceil((hottest / 100) * 1245).toLocaleString() +
    '   ·   all 8 together ' + '1 245');
  console.log('');
}
