// Validate the GK question bank — fermi-only era (2026-08-04 binary cut).
// Run: node tools/validate-gk.mjs
//
// The old version enforced the generation-run contract (100/file, 50/25/25
// format mix, binary true/false balance). That world is gone: every playable
// question is type "fermi" now; binary/MC/HL live only under
// content/questions/retired/. This validator enforces the fermi contract.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '..', 'content', 'questions', 'gk');
const retiredDir = join(here, '..', 'content', 'questions', 'retired');

const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
const allIds = new Set();
let grandTotal = 0;
let anyFail = false;

for (const f of files) {
  const problems = [];
  let arr;
  try {
    arr = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  } catch (e) {
    console.log(`\n${f}: ❌ INVALID JSON — ${e.message}`);
    anyFail = true;
    continue;
  }
  if (!Array.isArray(arr)) {
    console.log(`\n${f}: ❌ not a JSON array`);
    anyFail = true;
    continue;
  }

  const tiers = {};
  const seen = new Set();

  for (const q of arr) {
    if (!q.id) problems.push('missing id');
    if (seen.has(q.id)) problems.push(`dup id in file: ${q.id}`);
    seen.add(q.id);
    if (allIds.has(q.id)) problems.push(`dup id across files: ${q.id}`);
    allIds.add(q.id);

    tiers[q.tier] = (tiers[q.tier] || 0) + 1;

    if (!q.prompt) problems.push(`${q.id}: no prompt`);
    if (q.verified !== false) problems.push(`${q.id}: verified should be false (nothing is ranked-legal pre-source-check)`);
    if (q.status !== 'draft') problems.push(`${q.id}: status should be draft`);
    if (![1, 2, 3].includes(q.tier)) problems.push(`${q.id}: bad tier ${q.tier}`);

    // fermi-only is the contract now
    if (q.type !== 'fermi') {
      problems.push(`${q.id}: type "${q.type}" — only fermi is playable; binary/MC/HL belong in retired/`);
      continue;
    }
    if (!(typeof q.answer === 'number' && isFinite(q.answer) && q.answer > 0)) {
      problems.push(`${q.id}: answer must be a number > 0 (log-scale scoring), got ${JSON.stringify(q.answer)}`);
    }
    if (!Array.isArray(q.accept_range) || q.accept_range.length !== 2) {
      problems.push(`${q.id}: accept_range must be [lo, hi]`);
    } else {
      const [lo, hi] = q.accept_range;
      if (!(lo > 0 && hi > lo)) problems.push(`${q.id}: accept_range [${lo}, ${hi}] not 0 < lo < hi`);
      else if (!(lo <= q.answer && q.answer <= hi)) problems.push(`${q.id}: answer ${q.answer} outside accept_range [${lo}, ${hi}]`);
    }
    if (!q.unit) problems.push(`${q.id}: fermi question with no unit`);
    // Scaled units make typed input ambiguous ("37 million" on a
    // million-people question) — units must be UNSCALED, answers absolute.
    // node tools/normalize-units.mjs <file> fixes these mechanically.
    else if (/^(thousand|million|billion|trillion)\b/i.test(q.unit)) {
      problems.push(`${q.id}: SCALED unit "${q.unit}" — run normalize-units.mjs`);
    }
    // The unit FIELD being clean is necessary but not sufficient: the scale can
    // hide in the PROMPT instead ("...its area, in millions of square
    // kilometres?" with unit "km²"). A player who follows the prompt is then
    // wrong by 10^6 on a ladder scored in decades. Caught live 2026-08-06 after
    // 15 of these shipped past the unit-field check.
    else if (/\bin\s+(hundreds|thousands|millions|billions|trillions)\s+of\b/i.test(q.prompt || '')
          || /\bhow\s+many\s+(hundred|thousand|million|billion|trillion)\s/i.test(q.prompt || '')
          || /\b(answer|express)\s+(it\s+)?in\s+(hundred|thousand|million|billion|trillion)s?\b/i.test(q.prompt || '')) {
      problems.push(`${q.id}: prompt asks for a SCALED answer but unit is "${q.unit}" — the player will be off by orders of magnitude`);
    }
  }

  grandTotal += arr.length;
  const tierStr = Object.keys(tiers).sort().map((t) => `t${t}:${tiers[t]}`).join(' ');
  if (problems.length) {
    anyFail = true;
    console.log(`\n${f}: ❌ ${arr.length} questions (${tierStr})`);
    problems.slice(0, 20).forEach((p) => console.log(`   - ${p}`));
    if (problems.length > 20) console.log(`   … and ${problems.length - 20} more`);
  } else {
    console.log(`${f}: ✅ ${arr.length} fermi questions (${tierStr})`);
  }
}

// retired files: just structural sanity — valid JSON, each entry has a reason
if (existsSync(retiredDir)) {
  let retiredTotal = 0;
  for (const f of readdirSync(retiredDir).filter((x) => x.endsWith('.json')).sort()) {
    try {
      const arr = JSON.parse(readFileSync(join(retiredDir, f), 'utf8'));
      const missing = arr.filter((q) => !q.retired_reason).length;
      retiredTotal += arr.length;
      console.log(`retired/${f}: ${arr.length} entries${missing ? ` — ⚠ ${missing} missing retired_reason` : ''}`);
      if (missing) anyFail = true;
    } catch (e) {
      console.log(`retired/${f}: ❌ INVALID JSON — ${e.message}`);
      anyFail = true;
    }
  }
  console.log(`retired total: ${retiredTotal}`);
}

console.log(`\n${anyFail ? '❌ PROBLEMS FOUND' : '✅ ALL GOOD'} — ${grandTotal} playable GK questions across ${files.length} files`);
process.exit(anyFail ? 1 : 0);
