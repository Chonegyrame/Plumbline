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
export const BOT_PRESETS = {
  novice: { name: 'Tessellate', skill: 0.25 },
  steady: { name: 'Vega', skill: 0.55 },
  sharp: { name: 'Meridian', skill: 0.8 },
};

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

  return {
    name: cfg.name,
    preset,
    skill,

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

    // How long the bot "takes" — used to stagger the reveal so it reads as an
    // opponent thinking, not a lookup. Never used for scoring.
    thinkMs(limitMs) {
      return Math.round(limitMs * (0.35 + rand() * 0.45));
    },

    // ---------- the raise ----------
    // The bot judges its OWN answer only — exactly the information a human has
    // at the raise window. It never peeks at the opponent's answer or at the
    // truth, because that would make it unbeatable rather than readable.
    wantsToRaise(ownEval) {
      return botShouldRaise(qualityOf(ownEval), rand, skill);
    },
    acceptsRaise(ownEval, takePt) {
      return botShouldAccept(qualityOf(ownEval), rand, takePt);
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
