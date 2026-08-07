// fix-date-subtraction.mjs — one-off. Kills the date-subtraction template in history.json.
//
// 15 of history.json's 70 questions were the same shape: two dates printed in the prompt,
// subtract them. That fails on two counts at once — the "knowledge" is supplied by the
// question (so it tests arithmetic, not history), and one template reskinned 15 times in
// one file is the template-fatigue failure CLAUDE.md names as a hard constraint.
//
// The fix is to delete the parenthetical dates. "How many years passed between the fall of
// Constantinople and Columbus reaching the Americas?" now actually asks whether you know
// when those things happened, which is what a general-knowledge ladder is for.
//
// accept_range is widened accordingly: the old ±10% bands assumed both endpoints were
// given. A player recalling two dates from memory carries real error on each, so the bands
// move to roughly ±25-30%. accept_range is editorial metadata (scoring reads `answer`
// only), so this changes the fairness bar for review, not the scoring.
//
// The `reasoning` field is deliberately left alone — it names the dates, and it is shown
// AFTER the round, where stating them is the point.
//
// Usage: node tools/fix-date-subtraction.mjs [--dry]

import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const FILE = join(ROOT, 'content', 'questions', 'gk', 'history.json');
const DRY = process.argv.includes('--dry');

// id -> { prompt, accept_range }. Explicit, not derived: each prompt needed a judgment
// call about what remains unambiguous once its dates are gone.
const FIX = {
  'gk-history-002': {
    prompt: 'From Augustus becoming Rome\'s first emperor to the fall of the last Western emperor, how many years did the Western Roman Empire last?',
    accept_range: [380, 640],
  },
  'gk-history-005': {
    prompt: 'How many years passed between the fall of Constantinople and Columbus reaching the Americas?',
    accept_range: [25, 60],
  },
  'gk-history-007': {
    prompt: 'Roughly how many years before Cleopatra\'s death was the Great Pyramid completed?',
    accept_range: [1900, 3200],
  },
  'gk-history-008': {
    prompt: 'How many years separate Cleopatra\'s death from the Apollo 11 Moon landing?',
    accept_range: [1700, 2300],
  },
  'gk-history-009': {
    prompt: 'How many years passed between Gutenberg\'s printing press and the Apollo 11 Moon landing?',
    accept_range: [420, 650],
  },
  'gk-history-012': {
    // Band stays tighter than the rest: the prompt's own hook tells you the answer is
    // near 100, so "which side of 100, and by how much" is the actual question.
    prompt: 'The Hundred Years\' War between England and France did not actually last exactly a hundred years. How many years did it run?',
    accept_range: [100, 135],
  },
  'gk-history-032': {
    prompt: 'China\'s Han Dynasty, contemporary of the Roman Empire, ruled for roughly how many years?',
    accept_range: [320, 550],
  },
  'gk-history-033': {
    prompt: 'Alexander the Great died having conquered an empire from Greece to India by the age of 32. Roughly how many years ago is that?',
    accept_range: [1900, 2800],
  },
  'gk-history-038': {
    prompt: 'Roughly how many years did the main construction of Notre-Dame de Paris take?',
    accept_range: [120, 250],
  },
  'gk-history-043': {
    prompt: 'From the unification of Egypt to Cleopatra\'s death, roughly how many years did ancient Egyptian civilisation endure as a distinct state?',
    accept_range: [2300, 3700],
  },
  'gk-history-044': {
    prompt: 'How many years separate the completion of the Great Pyramid from the opening of the Roman Colosseum?',
    accept_range: [2000, 3300],
  },
  'gk-history-048': {
    prompt: 'How many years passed between the fall of the Western Roman Empire and the fall of Constantinople, the end of the Eastern Roman Empire?',
    accept_range: [800, 1150],
  },
  'gk-history-052': {
    prompt: 'Teaching at the University of Oxford began before the Aztec Empire even existed. Roughly how many years after Oxford started teaching was the Aztec Empire founded?',
    accept_range: [230, 450],
  },
  'gk-history-064': {
    prompt: 'The Viking Age is usually dated from the raid on Lindisfarne to the Battle of Hastings. How many years did it last?',
    accept_range: [200, 350],
  },
  'gk-history-097': {
    prompt: 'The Reconquista — the campaign to retake the Iberian Peninsula from Muslim rule — ran from the initial conquest to the fall of Granada. How many years is that?',
    accept_range: [600, 950],
  },
};

const raw = JSON.parse(readFileSync(FILE, 'utf8'));
const list = Array.isArray(raw) ? raw : raw.questions;

let changed = 0;
const missing = [];

for (const [id, patch] of Object.entries(FIX)) {
  const q = list.find((x) => x.id === id);
  if (!q) { missing.push(id); continue; }
  if (/\d/.test(patch.prompt.replace(/Apollo 11|age of 32|hundred years|Hundred Years/gi, ''))) {
    console.warn(`  ! ${id}: new prompt still contains a digit — check it by hand`);
  }
  console.log(`${id}`);
  console.log(`  -  ${q.prompt}`);
  console.log(`  +  ${patch.prompt}`);
  console.log(`     range [${q.accept_range}] -> [${patch.accept_range}]  (answer ${q.answer} unchanged)`);
  q.prompt = patch.prompt;
  q.accept_range = patch.accept_range;
  changed++;
}

if (missing.length) {
  console.error(`\nABORT — ids not found: ${missing.join(', ')}`);
  process.exit(1);
}

if (DRY) {
  console.log(`\n[dry run] ${changed} questions would change. Nothing written.`);
} else {
  writeFileSync(FILE, JSON.stringify(raw, null, 2) + '\n', 'utf8');
  console.log(`\n${changed} questions rewritten in ${FILE}`);
}
