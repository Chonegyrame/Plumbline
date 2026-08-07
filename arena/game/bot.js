// Plumbline — the scripted opponent.
//
// The bot produces ANSWERS, never scores. It goes through the exact same
// scoring path the player does, so (a) the numbers can't drift apart, and
// (b) swapping it for a real opponent over Supabase is a transport change,
// not a rules change.
//
// Casual only, always. Per CLAUDE.md the ranked ladder is human-vs-human.

import { rng } from './rand.js';
import { botShouldRaise, botShouldAccept } from './raise.js';

// skill 0..1. The dial is "how many decades off is a typical answer" and
// "how well-calibrated is the confidence", which is exactly what the game
// measures — so the bot is beatable in the same terms the player is scored in.
//
// insight 0..1 — how accurately the bot judges its OWN answer. See appraise().
// pace   ~0.75..1.25 — a multiplier on thinking time, and deliberately
//        ORTHOGONAL TO SKILL. If the sharpest bot were also the fastest,
//        "locked quickly" would just mean "is good", the tell would collapse
//        into a strength readout, and reading it would be trivial. Meridian is
//        the strongest and the SLOWEST; Tessellate is the weakest and snappiest.
export const BOT_PRESETS = {
  novice: { name: 'Tessellate', skill: 0.25, insight: 0.45, pace: 0.75 },
  steady: { name: 'Vega', skill: 0.55, insight: 0.70, pace: 1.00 },
  sharp: { name: 'Meridian', skill: 0.8, insight: 0.85, pace: 1.25 },
};

// Baseline deliberation per format, on top of reading time. A number takes
// longer to commit to than a side of a yes/no.
const FORMAT_MS = { fermi: 2600, binary: 1500, higher_lower: 1800 };

// Pacing dials for the opponent's clock. These bound the WAIT — the worst case
// is a player who answers instantly and then has nothing to do but watch.
//
// Swept over 20,000 draws for three properties at once: a median around 5s,
// enough spread that lock time still carries information, and few enough draws
// pinned to the ceiling that "locked in · 9.0s" doesn't recur visibly (~3%).
// Measured: median 4.9s, p10 3.3s, p90 7.5s.
const READ_CAP_MS = 2400;       // most reading the bot is ever credited with
const THINK_SIGMA = 0.28;       // lognormal spread — the "not a metronome" dial
const THINK_CEILING_MS = 9000;  // absolute cap on "thinking…"

// Box-Muller — a normal draw, so the bot's errors cluster near typical and
// occasionally blow up. A uniform bot feels robotic; this one has bad rounds.
function normal(rand) {
  const u = Math.max(rand(), 1e-9), v = Math.max(rand(), 1e-9);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function makeBot(preset = 'steady', seed = 7) {
  const cfg = BOT_PRESETS[preset] || BOT_PRESETS.steady;
  const rand = rng(seed);
  const skill = cfg.skill;
  const insight = cfg.insight ?? 0.7;
  const pace = cfg.pace ?? 1;

  return {
    name: cfg.name,
    preset,
    skill,
    pace,

    // Fermi: error is drawn in LOG space, which is the space the game scores in.
    // sigma runs ~1.3 decades at novice down to ~0.28 at sharp.
    answerFermi(q) {
      const sigma = 1.45 - skill * 1.2;
      const decades = normal(rand) * sigma;
      const value = q.answer * Math.pow(10, decades);
      return { value: Math.max(value, 1e-9) };
    },

    // Binary: a skilled bot is right more often AND sizes its confidence to
    // match. A weak bot is both wrong more and overconfident about it.
    answerBinary(q) {
      const pRight = 0.5 + skill * 0.42;
      const correct = rand() < pRight;
      const chose = correct ? q.answerBool : !q.answerBool;
      const conf = clampConf(0.55 + skill * 0.22 + normal(rand) * 0.11);
      return { choice: chose ? 'yes' : 'no', confidence: conf };
    },

    answerHigherLower(q) {
      const pRight = 0.5 + skill * 0.42;
      const correct = rand() < pRight;
      const pick = correct ? q.answerKey : q.answerKey === 'a' ? 'b' : 'a';
      const conf = clampConf(0.55 + skill * 0.22 + normal(rand) * 0.11);
      return { pick, confidence: conf };
    },

    // ---------- what the bot thinks of its own answer ----------
    //
    // Called ONCE per round, right after the bot answers. Everything the bot
    // does afterwards — when it locks, whether it raises, whether it folds —
    // reads from this one number, so the bot holds a single consistent opinion
    // of its own answer instead of re-rolling a fresh one per decision.
    //
    // It is deliberately NOT the true quality. A bot that knows exactly how
    // good its answer was would only ever raise when genuinely ahead, which is
    // both unbeatable and unreadable — there'd be no tell to read, just a
    // verdict. Real players misjudge their own answers, and that misjudgement
    // is the thing a player learns to exploit.
    //
    // insight is how much of the truth gets through; the remainder is noise
    // centred on "that felt about average". So the bot can lock fast and be
    // wrong (which is exactly when a tell-reader deserves to be punished for
    // trusting the tell) or stall and be right.
    appraise(ownEval) {
      const trueQ = qualityOf(ownEval);
      const hunch = 0.5 + normal(rand) * 0.2;
      return clamp01(trueQ * insight + (1 - insight) * hunch);
    },

    // How long the bot sits on its answer before showing it is done.
    //
    // This is now a TELL the player can see, so it must be principled rather
    // than random: pure noise is unreadable, and perfect correlation with
    // accuracy is a free-money button. It keys off `belief` (what the bot
    // THINKS of its answer), which is itself imperfect — that's what keeps the
    // read honest but fallible.
    //
    // `limitMs` already encodes prompt length (words × READ_MS_PER_WORD +
    // ANSWER_MS, in match.js), so deriving reading time from it keeps the bot
    // proportional to the player without duplicating that formula here.
    thinkMs(q, belief, limitMs) {
      // Reading time is CAPPED. Left uncapped this scaled straight off prompt
      // length, and a 53-word question produced a 12-second opponent: the
      // player locked at 3.0s and then watched a static card for nine seconds.
      // Long prompts should not buy the opponent extra deliberation.
      const reading = Math.min(limitMs * 0.22, READ_CAP_MS);
      const base = reading + (FORMAT_MS[q.format] || 1800);
      const conviction = Math.exp(-0.55 * (belief - 0.5)); // sure = quicker
      const jitter = Math.exp(normal(rand) * THINK_SIGMA); // never metronomic
      const ms = base * pace * conviction * jitter;
      // Always beat the clock — locking at the buzzer reads as a bug — and
      // never exceed THINK_CEILING_MS, which is the longest anyone should ever
      // sit watching "thinking…" after they have already committed.
      const ceiling = Math.min(THINK_CEILING_MS, Math.max(1200, limitMs - 400));
      return Math.round(Math.max(900, Math.min(ms, ceiling)));
    },

    // If the player commits first, the opponent must not leave them sitting
    // there. This is a PACING rule, not a thinking rule — hence a plain random
    // draw rather than anything derived from belief. See MAX_TAIL_MS in
    // match.js for why it only ever shortens the wait, never lengthens it.
    tailMs(minMs, maxMs) {
      return Math.round(minMs + rand() * (maxMs - minMs));
    },

    // ---------- the raise ----------
    // The bot judges its OWN answer only — exactly the information a human has
    // at the raise window. It never peeks at the opponent's answer or at the
    // truth, because that would make it unbeatable rather than readable.
    //
    // Both of these take the BELIEF, not the evaluation. They used to call
    // qualityOf() directly, which handed the bot its true answer quality —
    // strictly more information than a human has at the same moment, and the
    // one place the opponent was quietly cheating.
    wantsToRaise(belief) {
      return botShouldRaise(belief, rand, skill);
    },
    acceptsRaise(belief, takePt) {
      return botShouldAccept(belief, rand, takePt);
    },
  };
}

// Map an evaluated answer to a 0..1 sense of "how good do I think that was".
// Derived from the score the bot's own answer earned, normalised per format —
// which is what a player intuits when they think "I nailed that one".
function qualityOf(ev) {
  if (!ev) return 0.5;
  if (typeof ev.decades === 'number') {
    // fermi: within ~0.3 decades feels great, beyond ~2 feels hopeless
    return clamp01(1 - (ev.decades - 0.2) / 1.8);
  }
  // binary / higher-lower: right and confident feels great, wrong feels awful
  if (ev.correct === true) return clamp01(0.55 + (ev.p ?? 0.6) * 0.45);
  if (ev.correct === false) return clamp01(0.45 - (ev.p ?? 0.6) * 0.4);
  return 0.5;
}
const clamp01 = (v) => Math.max(0, Math.min(1, v));

const clampConf = (c) => Math.max(0.5, Math.min(0.97, c));
