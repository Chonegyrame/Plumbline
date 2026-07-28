// Validate the generated GK question batches.
// Run: node tools/validate-gk.mjs
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '..', 'content', 'questions', 'gk');

const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
if (!files.length) {
  console.log('No GK json files yet in', dir);
  process.exit(0);
}

const allIds = new Set();
let grandTotal = 0;
let anyFail = false;

for (const f of files) {
  const path = join(dir, f);
  const problems = [];
  let arr;
  try {
    arr = JSON.parse(readFileSync(path, 'utf8'));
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
  const formats = {};
  const themes = new Set();
  const seen = new Set();
  let boolTrue = 0;
  let boolFalse = 0;
  const mcIndex = { 0: 0, 1: 0, 2: 0, 3: 0 };

  for (const q of arr) {
    if (!q.id) problems.push('missing id');
    if (seen.has(q.id)) problems.push(`dup id in file: ${q.id}`);
    seen.add(q.id);
    if (allIds.has(q.id)) problems.push(`dup id across files: ${q.id}`);
    allIds.add(q.id);

    tiers[q.tier] = (tiers[q.tier] || 0) + 1;
    formats[q.type] = (formats[q.type] || 0) + 1;
    (q.tags || []).forEach((t) => themes.add(t));

    if (!q.prompt) problems.push(`${q.id}: no prompt`);
    if (q.verified !== false) problems.push(`${q.id}: verified should be false`);
    if (q.status !== 'draft') problems.push(`${q.id}: status should be draft`);

    if (q.type === 'fermi') {
      if (!(q.answer > 0)) problems.push(`${q.id}: fermi answer must be > 0`);
      const r = q.accept_range;
      if (!Array.isArray(r) || r.length !== 2) problems.push(`${q.id}: bad accept_range`);
      else {
        if (r[0] > r[1]) problems.push(`${q.id}: accept_range reversed`);
        if (q.answer < r[0] || q.answer > r[1]) problems.push(`${q.id}: answer ${q.answer} outside band [${r[0]},${r[1]}]`);
      }
      if (!q.unit) problems.push(`${q.id}: fermi missing unit`);
    } else if (q.type === 'binary') {
      if (typeof q.answer_bool !== 'boolean') problems.push(`${q.id}: binary needs answer_bool`);
      else if (q.answer_bool) boolTrue++; else boolFalse++;
    } else if (q.type === 'multiple_choice') {
      if (!Array.isArray(q.options) || q.options.length !== 4) problems.push(`${q.id}: MC needs exactly 4 options`);
      if (typeof q.answer_index !== 'number' || q.answer_index < 0 || q.answer_index > 3) problems.push(`${q.id}: MC bad answer_index`);
      else mcIndex[q.answer_index]++;
    } else {
      problems.push(`${q.id}: unknown type ${q.type}`);
    }
  }

  grandTotal += arr.length;
  const tierPct = arr.length ? Math.round((100 * (tiers[1] || 0)) / arr.length) : 0;
  const status = arr.length === 100 && problems.length === 0 ? '✅' : '⚠️';
  if (status !== '✅') anyFail = true;

  console.log(`\n${f}: ${status} ${arr.length} questions`);
  console.log(`   tiers: t1=${tiers[1] || 0} t2=${tiers[2] || 0} t3=${tiers[3] || 0}  (t1 ${tierPct}%)`);
  console.log(`   formats: fermi=${formats.fermi || 0} binary=${formats.binary || 0} mc=${formats.multiple_choice || 0}`);
  const boolTot = boolTrue + boolFalse;
  const truePct = boolTot ? Math.round((100 * boolTrue) / boolTot) : 0;
  const boolFlag = boolTot && (truePct >= 70 || truePct <= 30) ? '  ⚠️ LOPSIDED' : '';
  console.log(`   binary answer_bool: true=${boolTrue} false=${boolFalse} (${truePct}% true)${boolFlag}`);
  console.log(`   MC answer_index: [0]=${mcIndex[0]} [1]=${mcIndex[1]} [2]=${mcIndex[2]} [3]=${mcIndex[3]}`);
  console.log(`   distinct tags: ${themes.size}`);
  if (problems.length) {
    console.log(`   PROBLEMS (${problems.length}):`);
    problems.slice(0, 25).forEach((p) => console.log(`     - ${p}`));
    if (problems.length > 25) console.log(`     … +${problems.length - 25} more`);
  }
}

console.log(`\n———\nTotal across ${files.length} files: ${grandTotal} questions, ${allIds.size} unique ids.`);
console.log(anyFail ? 'Some files need attention ⚠️' : 'All good ✅');
