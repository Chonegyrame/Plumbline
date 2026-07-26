// How does the CURRENT bank distribute across the proposed categories, and how
// long would each category survive a dedicated player?
//
// This is the number that decides whether pick/ban is affordable. Every
// category a player can steer toward has to independently sustain them.
//
//   node tools/category-coverage.mjs [roundsPerMatch] [matchesPerDay]

import { readFileSync } from 'node:fs';
import { CATEGORIES, categorise } from '../arena/game/categories.js';

const ROUNDS = Number(process.argv[2] || 8.3);   // measured average, sim-balance.mjs
const MATCHES_PER_DAY = Number(process.argv[3] || 5);

const FILES = ['questions-binary', 'questions-higher-lower', 'questions-numeric', 'seed-batch-01'];
const bank = [];
const seen = new Set();
for (const f of FILES) {
  const arr = JSON.parse(readFileSync(new URL(`../content/questions/${f}.json`, import.meta.url), 'utf8'));
  for (const q of arr) { if (!seen.has(q.id)) { seen.add(q.id); bank.push(q); } }
}

const { byCategory, unclassified } = categorise(bank);
const burnPerDay = ROUNDS * MATCHES_PER_DAY;

console.log('');
console.log('  Bank: ' + bank.length + ' questions · ' + ROUNDS + ' rounds/match · ' +
  MATCHES_PER_DAY + ' matches/day = ' + burnPerDay.toFixed(0) + ' questions/day per engaged player');
console.log('  ' + '-'.repeat(72));
console.log('  ' + 'category'.padEnd(26) + 'have'.padStart(6) + '   days if played exclusively');

for (const c of CATEGORIES) {
  const n = byCategory[c.id].length;
  const days = n / burnPerDay;
  const bar = '#'.repeat(Math.min(40, Math.round(n / 4)));
  console.log('  ' + c.name.padEnd(26) + String(n).padStart(6) + '   ' +
    days.toFixed(1).padStart(5) + '  ' + bar);
}
console.log('  ' + 'UNCLASSIFIED'.padEnd(26) + String(unclassified.length).padStart(6) +
  '   <- need a human category pass');
console.log('');

// What would it cost to make every category last N days?
console.log('  To give a single-category player this much fresh content:');
for (const days of [7, 30, 90]) {
  const perCat = Math.ceil(days * burnPerDay);
  console.log('    ' + String(days).padStart(3) + ' days  ->  ' + perCat.toLocaleString() +
    ' per category  ·  ' + (perCat * CATEGORIES.length).toLocaleString() +
    ' total across ' + CATEGORIES.length + ' categories');
}
console.log('');
console.log('  Same target with a BAN-ONLY draft (no pick — questions still drawn');
console.log('  from the whole remaining bank, so there is no per-category floor):');
for (const days of [7, 30, 90]) {
  console.log('    ' + String(days).padStart(3) + ' days  ->  ' +
    Math.ceil(days * burnPerDay).toLocaleString() + ' total');
}
console.log('');
