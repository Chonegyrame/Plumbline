// Plumbline — the Raise.
//
// The one outplay mechanic (Gustav, 2026-07-25: "lets fix raise properly and
// keep it at that"). Modelled on backgammon's doubling cube, chosen because it
// adds a genuine read-your-opponent decision WITHOUT touching how the round is
// scored.
//
// That last part is the whole point. Brier is a proper scoring rule — your
// expected score is maximised by reporting your true confidence — and that is
// the entire justification for calling this a calibration ladder. If players
// bluffed WITH the confidence slider, honest reporting would stop being
// optimal and the ladder would quietly start measuring poker instead. So the
// bluff lives in a separate action: the raise. Confidence stays honest.
//
// The information structure that makes it interesting: when you raise you know
// roughly how good YOUR answer was, but not theirs. The responder knows theirs,
// plus the single fact that you raised. Neither knows who actually won.

export const RAISE_MULT = 2;

// Folding costs a fraction of what the round could have cost. Expressed
// against the format's damage cap so a binary fold hurts proportionally more
// than a fermi fold, matching the fact that a binary round is worth more.
export const FOLD_FRACTION = 0.25;

export const RAISE_WINDOW_MS = 5000;

// The OFFER sub-window: one player has raised and the other must answer it.
// This timer did not exist. The HUD cleared the only running clock the moment
// the offer appeared, so a player who never clicked left the match parked in
// PHASE.RAISE forever — no clock, no fallback, no exit, on the most common
// raise branch. Both windows are now owned by the engine, because a clock is
// a RULE, not a decoration: a view-owned timer cannot survive being moved to
// a server, and a display hiccup must never change what the game does.
export const OFFER_WINDOW_MS = 3500;

// What inaction means.
//
// An expired raise window is a PASS — passing is the null action, so doing
// nothing does nothing.
//
// An expired offer is a FOLD (Gustav, 2026-08-06). This was argued both ways
// and his call stands, because it is the one that can be explained to a player:
// **never take a hit you did not agree to.** Auto-accepting doubles the stakes
// on someone who was not there to consent, and a doubled round can end a match;
// auto-folding costs a known, bounded FOLD_FRACTION of the cap.
//
// The case against, recorded so it isn't re-litigated from scratch: folding is
// a certain loss, so a dropped frame or a second's hesitation now costs real
// health, and by the take point below (~64%) accepting is the better call more
// often than not — so the default is the percentage-losing play. Both true.
// Bounded-and-explicable beat optimal-but-surprising.
export const RAISE_TIMEOUT_CHOICE = 'pass';
export const OFFER_TIMEOUT_CHOICE = 'fold';

export const RAISE_STATE = {
  OPEN: 'open',        // both may raise
  OFFERED: 'offered',  // one raised, the other must answer
  RESOLVED: 'resolved',
};

export function foldCost(damageCap) {
  return Math.round(damageCap * FOLD_FRACTION);
}

// Resolve a completed raise interaction into the stake the round plays for.
//   'none'    nobody raised            -> 1x, round scores normally
//   'mutual'  both raised              -> 2x, no fold offered (both wanted it)
//   'accept'  one raised, other took   -> 2x
//   'fold'    one raised, other folded -> round does NOT score; folder eats a
//                                         fixed cost and the raiser takes none
export function resolveStake(outcome, damageCap) {
  switch (outcome) {
    case 'mutual':
    case 'accept':
      return { multiplier: RAISE_MULT, scored: true, foldCost: 0 };
    case 'fold':
      return { multiplier: 0, scored: false, foldCost: foldCost(damageCap) };
    default:
      return { multiplier: 1, scored: true, foldCost: 0 };
  }
}

// ---------- the decision maths ----------
//
// Only the round's LOSER takes damage, so the swing between accepting and
// folding is symmetric around a 50% chance of losing. Let p = your probability
// of losing the round, D = expected damage, F = fold cost.
//
//   accept -> expected swing against you = 2D(2p - 1)
//   fold   -> swing against you = F
//
// Accept is correct while 2D(2p-1) < F, i.e.  p < 0.5 + F/(4D).
//
// This is the number to tune against: it says how confident you must be that
// you're LOSING before folding becomes right. Too close to 0.5 and everyone
// folds constantly; too high and folding is never correct and the raise is
// a free hit. Somewhere near 0.65 keeps both actions live.
export function takePoint(damageCap, expectedDamage) {
  const F = foldCost(damageCap);
  const D = expectedDamage || damageCap * 0.4;
  return 0.5 + F / (4 * D);
}

// ---------- bot policy ----------
//
// The bot knows its own answer's quality (it generated the error), but not the
// player's — exactly the same information a human has. It raises when its own
// answer looks strong, and bluffs occasionally so it can't be read perfectly.
//
// selfQuality: 0..1, how good the bot believes its own answer is.
export function botShouldRaise(selfQuality, rand, aggression = 0.5) {
  const honest = selfQuality > 0.72;                 // genuinely confident
  const bluff = rand() < 0.12 * aggression;          // occasional pure bluff
  if (honest) return rand() < 0.55 + 0.3 * aggression;
  return bluff;
}

export function botShouldAccept(selfQuality, rand, takePt) {
  // The bot's estimate of losing, from its own answer quality alone.
  const pLose = 1 - selfQuality;
  // A little noise so it isn't a perfectly readable threshold machine.
  return pLose < takePt + (rand() - 0.5) * 0.08;
}
