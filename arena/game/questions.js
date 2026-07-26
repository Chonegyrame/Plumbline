// Plumbline — question bank.
//
// For the solo prototype the whole bank is imported straight into the bundle.
// That is deliberate and temporary: when the Supabase backend lands, the
// questions table is NEVER client-readable (the client would just be handing
// the answer to a cheat), and this module becomes a fetch of one round's
// prompt with the answer withheld until reveal.

import binaryRaw from '../../content/questions/questions-binary.json';
import higherLowerRaw from '../../content/questions/questions-higher-lower.json';
import numericRaw from '../../content/questions/questions-numeric.json';
import seedRaw from '../../content/questions/seed-batch-01.json';

// Normalised shape the engine speaks. Every format collapses to: a prompt, a
// way to score an answer, and a reasoning line to show on reveal.
//   { id, format: 'fermi'|'binary'|'higher_lower', tier, prompt, reasoning,
//     unit?, answer?, acceptRange?, answerBool?, optionA?, optionB?, metric?,
//     answerKey?, valueA?, valueB?, verified }

function normalise(q) {
  const base = {
    id: q.id,
    tier: q.tier || 2,
    prompt: q.prompt,
    reasoning: q.reasoning || '',
    sourceNote: q.source_note || '',
    verified: q.verified === true,
    tags: q.tags || [],
  };
  if (q.type === 'fermi') {
    if (!(q.answer > 0)) return null; // a Fermi answer must be log-scalable
    return { ...base, format: 'fermi', unit: q.unit || '', answer: q.answer, acceptRange: q.accept_range || null };
  }
  if (q.type === 'binary') {
    if (typeof q.answer_bool !== 'boolean') return null;
    return { ...base, format: 'binary', answerBool: q.answer_bool };
  }
  if (q.type === 'higher_lower') {
    if (q.answer !== 'a' && q.answer !== 'b') return null;
    return {
      ...base, format: 'higher_lower',
      optionA: q.option_a, optionB: q.option_b, metric: q.metric || '',
      answerKey: q.answer, valueA: q.value_a, valueB: q.value_b,
    };
  }
  return null;
}

const ALL = [...numericRaw, ...binaryRaw, ...higherLowerRaw, ...seedRaw]
  .map(normalise)
  .filter(Boolean);

// De-dupe by id — seed-batch-01 overlaps the later batches in places.
const BANK = [];
const seenIds = new Set();
for (const q of ALL) {
  if (seenIds.has(q.id)) continue;
  seenIds.add(q.id);
  BANK.push(q);
}

export const bankStats = () => {
  const byFormat = {};
  const byTier = {};
  for (const q of BANK) {
    byFormat[q.format] = (byFormat[q.format] || 0) + 1;
    byTier[q.tier] = (byTier[q.tier] || 0) + 1;
  }
  return { total: BANK.length, byFormat, byTier, verified: BANK.filter((q) => q.verified).length };
};

export { rng } from './rand.js';
import { rng } from './rand.js';

function shuffled(list, rand) {
  const a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Pick a match's questions. Template diversity is a HARD generation constraint
// (CLAUDE.md) — so is not serving the same shape three times in one match.
// Interleave formats and cap repeats of any one tag.
export function pickRounds(count = 8, seed = 1, opts = {}) {
  const rand = rng(seed);
  const formats = opts.formats || ['fermi', 'binary', 'higher_lower'];
  const pools = {};
  for (const f of formats) pools[f] = shuffled(BANK.filter((q) => q.format === f), rand);

  const out = [];
  const tagUse = {};
  const tagCap = 2;

  // Round-robin the formats so no two adjacent rounds feel like the same game.
  let guard = 0;
  while (out.length < count && guard++ < count * 40) {
    for (const f of formats) {
      if (out.length >= count) break;
      const pool = pools[f];
      let picked = null;
      for (let i = 0; i < pool.length; i++) {
        const q = pool[i];
        const hot = q.tags.find((t) => (tagUse[t] || 0) >= tagCap);
        if (hot) continue;
        picked = pool.splice(i, 1)[0];
        break;
      }
      if (!picked && pool.length) picked = pool.shift(); // pool exhausted of fresh tags
      if (!picked) continue;
      picked.tags.forEach((t) => { tagUse[t] = (tagUse[t] || 0) + 1; });
      out.push(picked);
    }
  }
  return out;
}

export function questionById(id) {
  return BANK.find((q) => q.id === id) || null;
}

export default BANK;
