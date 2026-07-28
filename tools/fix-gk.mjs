// One-off cleanup pass on the generated GK batch.
//   (a) repair the 5 negative/zero-valued fermi temperature questions
//   (b) rebalance multiple_choice answer_index so the correct option is not
//       clustered on one position (agents left e.g. science 25/0/0/0).
// Reordering an MC's options never changes the question — options are a set.
// Run: node tools/fix-gk.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '..', 'content', 'questions', 'gk');

// (a) Surgical fixes to the invalid-fermi temperature questions, by id.
const FERMI_FIXES = {
  'gk-earth-029': {
    prompt: 'The coldest natural temperature ever recorded on Earth was in Antarctica. Roughly how many degrees below zero was it, in °C?',
    unit: '°C below zero', answer: 89.2, accept_range: [80, 95],
    reasoning: '−89.2 °C at Vostok Station, Antarctica, in 1983 — about 89 degrees below zero. Cold enough that boiling water thrown into the air freezes before it lands.',
  },
  'gk-science-017': {
    prompt: 'At what temperature, in °C, does water boil at sea level?',
    unit: '°C', answer: 100, accept_range: [95, 105],
    reasoning: '100 °C at sea level, by definition of the Celsius scale. Up a high mountain the thinner air lowers the pressure and water boils well below 100°.',
  },
  'gk-science-018': {
    prompt: 'Absolute zero is the coldest temperature possible — the point where atoms stop jiggling. How many degrees below zero is it, in °C?',
    unit: '°C below zero', answer: 273, accept_range: [268, 280],
    reasoning: 'About 273 degrees below zero (−273.15 °C). You can approach it but never reach it; the coldest labs get within a billionth of a degree.',
  },
  'gk-space-023': {
    prompt: 'Out on the frozen edge of the solar system, roughly how many degrees below zero does Pluto’s surface get, in °C?',
    unit: '°C below zero', answer: 230, accept_range: [205, 245],
    reasoning: 'About 230 degrees below zero (−230 °C) — cold enough that the nitrogen and methane in its thin air freeze onto the ground as frost.',
  },
  'gk-space-042': {
    prompt: 'The empty space between galaxies glows faintly with the afterheat of the Big Bang. Roughly how many degrees below zero is deep space, in °C?',
    unit: '°C below zero', answer: 270, accept_range: [265, 273],
    reasoning: 'About 270 degrees below zero (−270 °C) — just 2.7 degrees above absolute zero. That faint warmth is the cosmic microwave background, the cooled-down echo of the Big Bang.',
  },
};

const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
let fermiFixed = 0;
let filesTouched = 0;

for (const f of files) {
  const path = join(dir, f);
  const arr = JSON.parse(readFileSync(path, 'utf8'));
  let touched = false;

  // (a) fermi repairs
  for (const q of arr) {
    if (FERMI_FIXES[q.id]) {
      Object.assign(q, FERMI_FIXES[q.id]);
      fermiFixed++;
      touched = true;
    }
  }

  // (b) MC answer_index rebalance — round-robin the correct position.
  let mcSeen = 0;
  for (const q of arr) {
    if (q.type !== 'multiple_choice') continue;
    if (!Array.isArray(q.options) || q.options.length !== 4) continue;
    const target = mcSeen % 4;
    mcSeen++;
    const cur = q.answer_index;
    if (cur === target) continue;
    const correct = q.options[cur];
    // move the correct option to `target`, shifting the displaced one back
    q.options.splice(cur, 1);
    q.options.splice(target, 0, correct);
    q.answer_index = target;
    touched = true;
  }

  if (touched) {
    writeFileSync(path, JSON.stringify(arr, null, 2) + '\n');
    filesTouched++;
  }
}

console.log(`Fermi temperature questions repaired: ${fermiFixed}/5`);
console.log(`Files rewritten: ${filesTouched}`);
