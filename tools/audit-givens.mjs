// audit-givens.mjs — how many questions hand the player their own inputs?
//
// The derivation rule says every input must be common knowledge or player-estimable.
// A prompt that STATES its inputs passes that rule on a technicality while collapsing
// the round to arithmetic: "The Sahara covers 9.2 million km². How many 0.7-hectare
// pitches tile it?" is a division problem, not an estimation.
//
// This is a heuristic screen, not a verdict. It counts numeric magnitudes embedded in
// the PROMPT (not the answer) and buckets by how many, so a human can see the shape of
// the problem and spot-check the buckets. Usage: node tools/audit-givens.mjs [--list N]
//
// KNOWN FALSE POSITIVES — read the buckets, never the count:
//   - model names and event names: "Boeing 747-400", "the 50 m freestyle", "4K"
//   - inline unit definitions, which CLAUDE.md actively recommends: gk-culture-071's
//     "hectares — squares of 100 m by 100 m" scores 2 givens and is correct as written
//   - givens that CANCEL: "10 million hectares/year vs 550 million hectares" needs no
//     unit knowledge at all, because the unit appears on both sides of the division
// A question is only guilty when its givens are load-bearing inputs to the chain.

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// fileURLToPath, not url.pathname — the repo path contains spaces and non-ASCII.
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const QDIR = join(ROOT, 'content', 'questions');

// A "given" is a magnitude the prompt volunteers: a bare number, a number with a scale
// word, or a number with a unit. Years in prose ("since 2000") and small counts ("two
// players") are not givens in the arithmetic sense, so they are filtered out below.
const NUM = /(\d[\d\s.,]*)\s*(million|billion|trillion|thousand|bn|m\b|k\b)?/gi;
const SCALE = { thousand: 1e3, k: 1e3, million: 1e6, m: 1e6, billion: 1e9, bn: 1e9, trillion: 1e12 };

function givensIn(prompt) {
  const out = [];
  for (const m of prompt.matchAll(NUM)) {
    const raw = m[1].replace(/[\s,]/g, '');
    let v = parseFloat(raw);
    if (!isFinite(v)) continue;
    const scale = m[2] ? SCALE[m[2].toLowerCase()] : 1;
    if (scale) v *= scale;
    // Filter noise: bare years (1500-2100), and small integers that are almost always
    // prose ("one", "3 sentences") rather than a quantity to compute with.
    const isYear = scale === 1 && v >= 1500 && v <= 2100 && Number.isInteger(v);
    if (isYear) continue;
    if (v < 10 && scale === 1 && !/[.,]/.test(m[1])) continue;
    out.push(m[0].trim());
  }
  return out;
}

const files = [];
for (const f of readdirSync(QDIR)) {
  if (f.endsWith('.json')) files.push(join(QDIR, f));
}
for (const f of readdirSync(join(QDIR, 'gk'))) {
  if (f.endsWith('.json')) files.push(join(QDIR, 'gk', f));
}

const buckets = { 0: [], 1: [], 2: [], '3+': [] };
let total = 0;

for (const path of files) {
  const raw = JSON.parse(readFileSync(path, 'utf8'));
  const qs = Array.isArray(raw) ? raw : raw.questions || [];
  for (const q of qs) {
    if (q.type !== 'fermi') continue;
    const prompt = q.prompt || q.text || '';
    const g = givensIn(prompt);
    const key = g.length >= 3 ? '3+' : String(g.length);
    buckets[key].push({ id: q.id, prompt, givens: g, file: path.split(/[\\/]/).pop() });
    total++;
  }
}

console.log(`\n${total} fermi questions across ${files.length} files\n`);
const rows = [
  ['0 givens', 'nothing stated — pure derivation', buckets[0].length],
  ['1 given', 'one anchor supplied, rest is yours', buckets[1].length],
  ['2 givens', 'likely a two-input arithmetic problem', buckets[2].length],
  ['3+ givens', 'the prompt is doing the estimating', buckets['3+'].length],
];
for (const [k, note, n] of rows) {
  const pct = ((n / total) * 100).toFixed(1).padStart(5);
  console.log(`  ${k.padEnd(10)} ${String(n).padStart(4)}  ${pct}%   ${note}`);
}

const arith = buckets[2].length + buckets['3+'].length;
console.log(`\n  => ${arith} (${((arith / total) * 100).toFixed(1)}%) supply 2+ of their own inputs.\n`);

const listN = process.argv.includes('--list')
  ? Number(process.argv[process.argv.indexOf('--list') + 1]) || 10
  : 0;
if (listN) {
  for (const key of ['2', '3+']) {
    console.log(`--- ${key} givens — first ${listN} ---`);
    for (const q of buckets[key].slice(0, listN)) {
      console.log(`\n[${q.id}] (${q.file})  givens: ${q.givens.join(' | ')}`);
      console.log(`  ${q.prompt}`);
    }
    console.log('');
  }
}

// --json dumps the full 2+ set for a rewrite pass.
if (process.argv.includes('--json')) {
  const all = [...buckets[2], ...buckets['3+']];
  console.log('\n' + JSON.stringify(all, null, 2));
}
