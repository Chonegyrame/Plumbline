// Kill magnitude-scaled units ("million people", "billion USD") in fermi
// questions: unit becomes the bare noun, answer/accept_range scale up.
//
// WHY (2026-08-05): a scaled unit makes typed input ambiguous — on a
// "million people" question, is "37 million" the value 37 or 37,000,000?
// With unscaled units the ambiguity cannot exist: the answer is absolute,
// the player types "37m", and parse.js + the echo do the rest. Same class
// of decision as English-short-scale-only: one convention, zero locale traps.
//
// Usage: node tools/normalize-units.mjs <file.json> [more files...]
// Rewrites in place. Idempotent (a normalized file has nothing left to match).
import fs from 'node:fs';

const SCALE = { thousand: 1e3, million: 1e6, billion: 1e9, trillion: 1e12 };

// Bare-magnitude units ("billion") carry no noun to keep — the noun comes
// from the prompt, pinned here by id so the script stays deterministic.
const NOUN_OVERRIDES = {
  'gk-life-020': 'neurons',
  'gk-life-046': 'cells',
};

const round = (v) => (Math.abs(v) >= 1000 ? Math.round(v) : v);

let totalChanged = 0;
for (const file of process.argv.slice(2)) {
  const qs = JSON.parse(fs.readFileSync(file, 'utf8'));
  let changed = 0;
  const unresolved = [];
  for (const q of qs) {
    if (q.type !== 'fermi' || !q.unit) continue;
    const m = String(q.unit).match(/^(thousand|million|billion|trillion)\s*(.*)$/i);
    if (!m) continue;
    const s = SCALE[m[1].toLowerCase()];
    let noun = m[2].trim();
    if (!noun) noun = NOUN_OVERRIDES[q.id] || '';
    if (!noun) { unresolved.push(q.id); continue; }
    q.unit = noun;
    q.answer = round(q.answer * s);
    if (Array.isArray(q.accept_range)) q.accept_range = q.accept_range.map((v) => round(v * s));
    changed++;
  }
  if (unresolved.length) {
    console.error(`${file}: bare-magnitude units with no noun override, NOT changed: ${unresolved.join(', ')}`);
    process.exitCode = 1;
  }
  if (changed) fs.writeFileSync(file, JSON.stringify(qs, null, 2) + '\n', 'utf8');
  console.log(`${file}: ${changed} normalized`);
  totalChanged += changed;
}
console.log(`total: ${totalChanged}`);
