// Plumbline — damage-economy simulator.
//
// Answers the question the browser can't: over thousands of matches, how often
// does a duel actually end at the RIM (a knockout) versus running out of
// rounds and being decided on HP (a points decision)?
//
// It imports the REAL scoring and the REAL bot, so it can't drift from the
// game. Only the question bank is stubbed — scoring never looks at the prompt,
// only at the answer, so a synthetic answer is indistinguishable.
//
//   node tools/sim-balance.mjs [rounds] [maxHp] [trials]

import { fermiScore, brierScore, pickScore, roundDamage, DAMAGE_CAP, DAMAGE_CURVE } from '../arena/game/scoring.js';
import { makeBot } from '../arena/game/bot.js';

const ROUNDS = Number(process.argv[2] || 8);
const MAX_HP = Number(process.argv[3] || 10000);
const TRIALS = Number(process.argv[4] || 4000);
const CURVE = Number(process.argv[5] || DAMAGE_CURVE);

// Format mix mirrors pickRounds()'s serving. Since the 2026-08-04 binary cut
// the engine serves fermi ONLY — the old three-format round-robin is kept
// here commented for archaeology.
//   const FORMATS = ['fermi', 'binary', 'higher_lower'];
const FORMATS = ['fermi'];

function playMatch(seed) {
  const a = makeBot('steady', seed);
  const b = makeBot('steady', seed ^ 0x5f3759df);
  let hpA = MAX_HP, hpB = MAX_HP;
  let round = 0;

  for (; round < ROUNDS; round++) {
    const fmt = FORMATS[round % 3];
    let sa, sb;

    if (fmt === 'fermi') {
      const truth = 1e6; // scale is irrelevant — scoring is log-relative
      const q = { answer: truth };
      sa = fermiScore(a.answerFermi(q).value, truth);
      sb = fermiScore(b.answerFermi(q).value, truth);
    } else if (fmt === 'binary') {
      const q = { answerBool: true };
      const ra = a.answerBinary(q), rb = b.answerBinary(q);
      sa = brierScore(ra.choice === 'yes' ? ra.confidence : 1 - ra.confidence, 1);
      sb = brierScore(rb.choice === 'yes' ? rb.confidence : 1 - rb.confidence, 1);
    } else {
      const q = { answerKey: 'a' };
      const ra = a.answerHigherLower(q), rb = b.answerHigherLower(q);
      sa = pickScore(ra.confidence, ra.pick === 'a');
      sb = pickScore(rb.confidence, rb.pick === 'a');
    }

    const { damage } = roundDamage(sa, sb, fmt, CURVE);
    dmgTotal += damage; dmgCount++;
    if (damage > dmgMax) dmgMax = damage;
    if (sa >= sb) hpB -= damage; else hpA -= damage;

    if (hpA <= 0 || hpB <= 0) {
      return { knockout: true, round: round + 1, hpA, hpB };
    }
  }
  return { knockout: false, round, hpA, hpB };
}

let dmgTotal = 0, dmgCount = 0, dmgMax = 0;

let knockouts = 0;
let koRoundSum = 0;
const koByRound = new Array(ROUNDS + 1).fill(0);
let survivorHpSum = 0;

for (let i = 0; i < TRIALS; i++) {
  const r = playMatch((i * 2654435761) >>> 0);
  if (r.knockout) {
    knockouts++;
    koRoundSum += r.round;
    koByRound[r.round]++;
  } else {
    survivorHpSum += Math.min(r.hpA, r.hpB);
  }
}

const pct = (n) => ((n / TRIALS) * 100).toFixed(1) + '%';

console.log('');
console.log('  Plumbline damage economy');
console.log('  ' + ROUNDS + ' rounds max · ' + MAX_HP.toLocaleString() + ' HP · ' + TRIALS.toLocaleString() + ' matches · steady vs steady');
console.log('  damage caps: fermi ' + DAMAGE_CAP.fermi + ' · binary/hl ' + DAMAGE_CAP.binary);
console.log('  ' + '-'.repeat(58));
console.log('  average damage per round : ' + Math.round(dmgTotal / dmgCount).toLocaleString());
console.log('  largest single round seen : ' + dmgMax.toLocaleString() +
  '  (' + ((dmgMax / MAX_HP) * 100).toFixed(0) + '% of a full bar)');
console.log('  knockouts (someone hits the rim) : ' + knockouts.toLocaleString() + '  (' + pct(knockouts) + ')');
console.log('  points decisions (ran out of rounds) : ' + (TRIALS - knockouts).toLocaleString() + '  (' + pct(TRIALS - knockouts) + ')');
if (knockouts) console.log('  average knockout round : ' + (koRoundSum / knockouts).toFixed(1));
if (TRIALS - knockouts) {
  console.log('  avg HP of the loser in a points decision : ' +
    Math.round(survivorHpSum / (TRIALS - knockouts)).toLocaleString() +
    '  (' + ((survivorHpSum / (TRIALS - knockouts) / MAX_HP) * 100).toFixed(0) + '% of the floor left)');
}
console.log('');
console.log('  knockouts by round:');
for (let r = 1; r <= ROUNDS; r++) {
  if (!koByRound[r]) continue;
  const bar = '#'.repeat(Math.round((koByRound[r] / TRIALS) * 160));
  console.log('   r' + String(r).padStart(2) + ' ' + pct(koByRound[r]).padStart(6) + ' ' + bar);
}
console.log('');
