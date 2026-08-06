// fix-scaled-prompts.mjs — one-off. Removes "in millions of X" phrasing from
// prompts whose canonical unit is plain X.
//
// The bug: `unit` and `answer` are stored correctly and unscaled, and the input
// chip shows the unscaled unit — but the PROMPT tells the player to answer in
// millions. Follow the prompt and you are wrong by 10^6, in a game scored on
// orders of magnitude. The player did nothing wrong; the question did.
//
// This is the invariant CLAUDE.md already states ("units are UNSCALED — the
// answer is absolute and magnitude shorthand does the rest"). validate-gk.mjs
// enforced it on the `unit` field only, which is why 15 of these survived: the
// unit fields were all already correct.
//
// Usage: node tools/fix-scaled-prompts.mjs [--dry]

import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const QDIR = join(ROOT, 'content', 'questions');
const DRY = process.argv.includes('--dry');

// Explicit per-id rewrites. Several prompts needed reflowing rather than a
// clause deletion ("Its area, in millions of square kilometres, is roughly?"),
// so this is a table, not a regex.
const FIX = {
  'binary-026': "What is the total length of the world's submarine telecommunications cables in service?",
  'binary-074': "What is Russia's total land area?",
  'binary-078': 'What is the surface area of the Caspian Sea?',
  'binary-079': 'What is the area of the Amazon rainforest?',
  'binary-101': "What is the total volume of water in all of Earth's oceans?",
  'binary-108': 'What is the surface area of the Pacific Ocean?',
  'binary-109': "What is Australia's total land area?",
  'num-093': 'Roughly how many times does the human heart beat, in total, across all living humans combined, in a single day?',
  'num-098': 'Roughly how much physical cash — all banknotes and coins in circulation worldwide, across every currency — exists right now?',
  'binary-009': 'Packed shoulder to shoulder with no gaps at all, what total volume would all 8 billion humans occupy?',
  'gk-earth-006': "The Sahara is the world's largest hot desert. Roughly what area does it cover?",
  'gk-earth-012': "The Caspian Sea is the largest enclosed body of water on Earth — technically the world's biggest lake. Roughly what area does it cover?",
  'gk-space-028': 'How old is the universe?',
  'gk-space-029': 'How old is our Sun?',
  'gk-space-043': 'The universe is 13.8 billion years old, yet the observable universe is far wider than 13.8 billion light-years because space itself has stretched. Roughly what is its radius?',
  // Found by the validate-gk.mjs guard rather than the original sweep: the
  // sweep's regex wanted [a-z] after "of" and this one reads "in millions of
  // °C". Worth remembering — the narrow scan missed what the broad check saw.
  'gk-space-049': "The Sun's surface is thousands of degrees, but its heart is far more extreme. Roughly how hot is the Sun's core?",
};

const files = [];
for (const f of readdirSync(QDIR)) if (f.endsWith('.json')) files.push(join(QDIR, f));
for (const f of readdirSync(join(QDIR, 'gk'))) if (f.endsWith('.json')) files.push(join(QDIR, 'gk', f));

const seen = new Set();
let changed = 0;

for (const path of files) {
  const raw = JSON.parse(readFileSync(path, 'utf8'));
  const qs = Array.isArray(raw) ? raw : raw.questions || [];
  let dirty = false;
  for (const q of qs) {
    const next = FIX[q.id];
    if (!next || q.prompt === next) continue;
    console.log(`[${q.id}]  unit "${q.unit}"  answer ${q.answer}`);
    console.log(`  -  ${q.prompt}`);
    console.log(`  +  ${next}\n`);
    q.prompt = next;
    seen.add(q.id);
    dirty = true;
    changed++;
  }
  if (dirty && !DRY) writeFileSync(path, JSON.stringify(raw, null, 2) + '\n', 'utf8');
}

const missing = Object.keys(FIX).filter((id) => !seen.has(id));
if (missing.length) {
  console.error(`ABORT — ids not found or already fixed: ${missing.join(', ')}`);
  if (changed === 0) process.exit(1);
}
console.log(`${changed} prompt(s) rewritten${DRY ? ' (dry run — nothing written)' : ''}.`);
