// Plumbline — scoring engine.
//
// NO AI ANYWHERE IN HERE. Closed-form, deterministic, sub-millisecond, and
// auditable in front of the player — see CLAUDE.md "V1 scoring uses NO AI".
// Ported from prototype/duel.html so the numbers stay identical to the ones
// Gustav already reviewed.

export const MAX_SCORE = 5000;
export const MAX_HP = 10000;

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- per-format scores ----------

// Fermi: error is measured in ORDERS OF MAGNITUDE, never in absolute units.
// 1 decade off  -> 5000 * e^-1 = 1839.  2 decades -> 677.  Being 10x wrong on a
// question whose answer is 5x10^11 is exactly as bad as being 10x wrong on 55,000.
export function fermiScore(guess, answer) {
  if (!(guess > 0) || !(answer > 0)) return 0;
  const err = Math.abs(Math.log10(guess) - Math.log10(answer));
  return Math.round(MAX_SCORE * Math.exp(-err));
}

// Log-distance in decades — the number the reveal quotes ("off by 29.6x").
export function fermiDecades(guess, answer) {
  if (!(guess > 0) || !(answer > 0)) return Infinity;
  return Math.abs(Math.log10(guess) - Math.log10(answer));
}

// Brier: outcome 1 = the YES side is true. Goes NEGATIVE past ~85% confidence
// on the wrong side — confidently wrong must cost more than saying "no idea".
export function brierScore(pYes, outcome) {
  const b = Math.pow(pYes - outcome, 2);
  return Math.round(MAX_SCORE * (1 - 2 * b));
}

// higher_lower is a binary underneath: p is the probability mass you put on
// the option you picked, and the "outcome" is whether that option was right.
export function pickScore(pPicked, pickedWasRight) {
  return brierScore(pPicked, pickedWasRight ? 1 : 0);
}

// Damage does NOT escalate with round number (Gustav, 2026-07-25): "i dont
// want dmg to increase as rounds go on doesnt make sense". A round is worth
// what the players' answers were worth, and nothing else. Kept as a function
// so callers don't have to change if that's ever revisited.
export const multiplier = () => 1;

// ---------- score -> physics ----------
//
// The arena floor has RIM_CELLS cells per half. Distance from centre is not a
// separate stat: it IS the health bar. Cumulative damage maps linearly onto the
// floor, and the rim is death.
export const RIM_CELLS = 11;

export function cellsForDamage(totalDamage) {
  return (totalDamage / MAX_HP) * RIM_CELLS;
}

// ---------- damage ----------
//
// THE TWO FORMATS ARE NOT NATURALLY COMPARABLE. Fermi scores run 0..5000, so
// the widest possible gap is 5,000. Brier is SIGNED, −5000..+5000, so its
// widest gap is 10,000. Left raw, a yes/no question dealt exactly twice the
// damage of an estimate for no design reason at all — an artifact of one
// formula being signed and the other not. That was the bug behind a 16,000
// damage round against an 8,000 HP player.
//
// So: normalise each format's gap to 0..1, then scale by a damage ceiling
// chosen PER FORMAT. The 2:1 ratio is kept deliberately — being confidently
// wrong on a binary SHOULD hurt about twice as much as a sloppy estimate —
// but both now sit safely under MAX_HP, so nothing one-shots a full bar.
export const MAX_GAP = { fermi: 5000, binary: 10000, higher_lower: 10000 };
export const DAMAGE_CAP = { fermi: 3000, binary: 6000, higher_lower: 6000 };

// Gap-to-damage is CURVED, not linear. Maximum gaps are rare — two players
// pitted at opposite extremes — so a linear map leaves the ordinary round
// doing ~10% of a health bar and matches drag past 16 rounds. An exponent
// below 1 lifts the middle of the range without touching the ceiling, so
// normal rounds bite and the caps above still hold exactly.
// Tuned with tools/sim-balance.mjs; see session-state for the numbers.
export const DAMAGE_CURVE = 0.5;

export function roundDamage(scoreYou, scoreOpp, format, curve = DAMAGE_CURVE) {
  const span = MAX_GAP[format] || 5000;
  const cap = DAMAGE_CAP[format] || 3000;
  const gap = Math.abs(scoreYou - scoreOpp);
  const t = Math.min(gap / span, 1);
  const dmg = Math.round(Math.pow(t, curve) * cap * multiplier());
  return { damage: dmg, loser: scoreYou >= scoreOpp ? 'opp' : 'you', gap, cap };
}

// ---------- evaluating one answer ----------
//
// Lifted out of match.js so that anything which needs to score an answer can,
// without owning a match: the local bot judging its own answer, a recorded
// ghost being replayed, or a server resolving a round. One implementation, so
// the player and the opponent can never drift onto different scoring paths.
//
// `answer` shapes:
//   fermi         -> { value: Number }
//   binary        -> { choice: 'yes'|'no', confidence: 0.5..0.99 }
//   higher_lower  -> { pick: 'a'|'b', confidence: 0.5..0.99 }
//   null          -> no answer (timed out). NOT a free pass.
export function evaluateAnswer(q, answer) {
  if (q.format === 'fermi') {
    const v = answer && answer.value > 0 ? answer.value : null;
    return {
      score: v === null ? 0 : fermiScore(v, q.answer),
      decades: v === null ? Infinity : fermiDecades(v, q.answer),
      display: v === null ? 'no answer' : compact(v) + (q.unit ? ' ' + q.unit : ''),
      line: v === null ? 'no answer' : offByLine(v, q.answer),
      raw: v,
    };
  }
  if (q.format === 'binary') {
    if (!answer) {
      return {
        score: brierScore(0.5, q.answerBool ? 1 : 0),
        display: 'no answer', line: 'no answer', p: 0.5, correct: false,
      };
    }
    const p = answer.choice === 'yes' ? answer.confidence : 1 - answer.confidence;
    const outcome = q.answerBool ? 1 : 0;
    const correct = (answer.choice === 'yes') === q.answerBool;
    const pct = Math.round(answer.confidence * 100);
    return {
      score: brierScore(p, outcome),
      display: answer.choice.toUpperCase() + ' · ' + pct + '%',
      line: (correct ? 'right, ' : 'wrong, ') + pct + '% sure',
      p, correct,
    };
  }
  // higher_lower
  if (!answer) {
    return {
      score: pickScore(0.5, false),
      display: 'no answer', line: 'no answer', p: 0.5, correct: false,
    };
  }
  const correct = answer.pick === q.answerKey;
  const pct = Math.round(answer.confidence * 100);
  return {
    score: pickScore(answer.confidence, correct),
    display: (answer.pick === 'a' ? q.optionA : q.optionB) + ' · ' + pct + '%',
    line: (correct ? 'right, ' : 'wrong, ') + pct + '% sure',
    p: answer.confidence, correct,
  };
}

// What the truth was, in display terms.
export function truthOf(q) {
  if (q.format === 'fermi') return { text: compact(q.answer) + (q.unit ? ' ' + q.unit : ''), value: q.answer };
  if (q.format === 'binary') return { text: q.answerBool ? 'YES' : 'NO', value: q.answerBool };
  return { text: (q.answerKey === 'a' ? q.optionA : q.optionB), value: q.answerKey };
}

// ---------- formatting ----------

const trim = (x) => {
  const r = Math.round(x * 10) / 10;
  return r % 1 === 0 ? r.toFixed(0) : r.toFixed(1);
};

export function compact(n) {
  const a = Math.abs(n);
  if (!isFinite(a)) return '—';
  if (a >= 1e15) return n.toExponential(1).replace('e+', '×10^');
  if (a >= 1e12) return trim(n / 1e12) + 'T';
  if (a >= 1e9) return trim(n / 1e9) + 'B';
  if (a >= 1e6) return trim(n / 1e6) + 'M';
  if (a >= 1e3) return trim(n / 1e3) + 'K';
  if (a >= 1) return trim(n);
  return n.toPrecision(2);
}

export const commas = (n) => Math.round(n).toLocaleString('en-US');

// "off by 29.6x" / "spot on" — the line the share card is built around.
export function offByLine(guess, answer) {
  if (!(guess > 0) || !(answer > 0)) return 'no answer';
  const ratio = guess > answer ? guess / answer : answer / guess;
  if (ratio < 1.15) return 'spot on';
  const dir = guess > answer ? 'high' : 'low';
  return 'off by ' + (ratio >= 100 ? compact(ratio) : trim(ratio)) + '× ' + dir;
}
