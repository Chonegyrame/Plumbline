// fix-ascii-units.mjs — normalise ASCII-math units to real glyphs across the bank.
//
// Not cosmetic. parse.js resolves a question's `unit` against its lookup tables, which
// contain 'm³'/'m3' and 'km²'/'km2' but never 'm^3' or 'km^2'. A question carrying the
// caret form resolves to null, so the question has no known dimension and unit-tolerant
// input is silently disabled on it — typing "500 litres" on an m^3 question does not
// convert. Fixing the glyph repairs the parser and the rendering in one pass.
//
// Usage: node tools/fix-ascii-units.mjs [--dry]

import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const QDIR = join(ROOT, 'content', 'questions');
const DRY = process.argv.includes('--dry');

// Longest first: 'g/cm^3' must win before 'cm^3' would.
const MAP = [
  ['g/cm^3', 'g/cm³'],
  ['g/cm3', 'g/cm³'],
  ['kg/m^3', 'kg/m³'],
  ['kg/m3', 'kg/m³'],
  ['km^2', 'km²'],
  ['km^3', 'km³'],
  ['cm^2', 'cm²'],
  ['cm^3', 'cm³'],
  ['m^2', 'm²'],
  ['m^3', 'm³'],
];

const files = [];
for (const f of readdirSync(QDIR)) if (f.endsWith('.json')) files.push(join(QDIR, f));
for (const f of readdirSync(join(QDIR, 'gk'))) if (f.endsWith('.json')) files.push(join(QDIR, 'gk', f));

function fix(s) {
  if (typeof s !== 'string') return s;
  let out = s;
  for (const [from, to] of MAP) out = out.split(from).join(to);
  return out;
}

let touched = 0;
const log = [];

for (const path of files) {
  const raw = JSON.parse(readFileSync(path, 'utf8'));
  const qs = Array.isArray(raw) ? raw : raw.questions || [];
  let fileChanged = false;

  for (const q of qs) {
    for (const field of ['unit', 'prompt', 'reasoning', 'source_note']) {
      const before = q[field];
      const after = fix(before);
      if (after !== before) {
        if (field === 'unit') log.push(`  ${q.id}  unit  "${before}" -> "${after}"`);
        else log.push(`  ${q.id}  ${field}`);
        q[field] = after;
        fileChanged = true;
        touched++;
      }
    }
  }

  if (fileChanged && !DRY) {
    writeFileSync(path, JSON.stringify(raw, null, 2) + '\n', 'utf8');
  }
  if (fileChanged) log.push(`  -- ${path.split(/[\\/]/).pop()}`);
}

console.log(log.join('\n'));
console.log(`\n${touched} field(s) normalised${DRY ? ' (dry run — nothing written)' : ''}.`);
