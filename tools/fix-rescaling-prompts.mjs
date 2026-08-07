// fix-rescaling-prompts.mjs — the second, much larger pass at prompts that
// quietly rescale the answer they ask for.
//
// fix-scaled-prompts.mjs caught the "in millions of X" phrasing (16 questions).
// This catches the far more common "how many million X" form (60), found when a
// live round served "How many million tonnes of crude steel does the world
// produce in a single year?" and revealed the answer as "1.9B tonnes".
//
// The failure: `unit` is "tonnes" and `answer` is absolute (1.9e9), which is
// correct. The prompt asks for millions. A player who answers the question as
// written types 1900 and is scored as 1900 tonnes — six orders of magnitude out,
// on a ladder scored in orders of magnitude. The player did nothing wrong.
//
// The fix is to delete the scale word. The unit chip beside the input already
// states the canonical unit, and magnitude shorthand ("1.9b") does the typing —
// which is exactly the design CLAUDE.md specifies.
//
// Usage: node tools/fix-rescaling-prompts.mjs [--dry]

import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const QDIR = join(ROOT, 'content', 'questions');
const DRY = process.argv.includes('--dry');

const SCALE = '(?:hundred|thousand|million|billion|trillion)';

function rewrite(prompt) {
  let s = prompt;
  // "how many million tonnes" -> "how many tonnes"
  s = s.replace(new RegExp(`\\b(how\\s+many)\\s+${SCALE}\\s+`, 'gi'), '$1 ');
  // "in millions of km²" -> "in km²"  (belt and braces; pass one caught these)
  s = s.replace(new RegExp(`\\bin\\s+${SCALE}s\\s+of\\s+`, 'gi'), 'in ');
  // a hand-patched "(answer in km)" is redundant once the scale word is gone
  s = s.replace(/\s*\((?:answer|answer it)\s+in\s+[^)]+\)\s*/gi, ' ');
  return s.replace(/\s{2,}/g, ' ').trim();
}

const files = [];
for (const f of readdirSync(QDIR)) if (f.endsWith('.json')) files.push(join(QDIR, f));
for (const f of readdirSync(join(QDIR, 'gk'))) if (f.endsWith('.json')) files.push(join(QDIR, 'gk', f));

let changed = 0;
for (const path of files) {
  const raw = JSON.parse(readFileSync(path, 'utf8'));
  const qs = Array.isArray(raw) ? raw : raw.questions || [];
  let dirty = false;
  for (const q of qs) {
    if (q.type !== 'fermi') continue;
    const next = rewrite(q.prompt || '');
    if (next === q.prompt) continue;
    console.log(`[${q.id}]  unit "${q.unit}"  answer ${q.answer}`);
    console.log(`  -  ${q.prompt}`);
    console.log(`  +  ${next}\n`);
    q.prompt = next;
    dirty = true;
    changed++;
  }
  if (dirty && !DRY) writeFileSync(path, JSON.stringify(raw, null, 2) + '\n', 'utf8');
}
console.log(`${changed} prompt(s) rewritten${DRY ? ' (dry run — nothing written)' : ''}.`);
