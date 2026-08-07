# General-Knowledge editorial brief

The standard every GK question is generated against. Written 2026-07-29 for the 800-question
run (100 × 8 sub-genres). This is the "what makes a good vs boring question" research, made
operational. It is the accept/reject test for GK the way the derivation rule is for the
reasoning ladder.

GK's job in the product is **acquisition** — wide, accessible, mass-appeal. So the bar is not
"hard", it's **fun + fair + not-boring**. A boring-but-correct question fails here.

## The three legal answer types (all reuse the existing scorers)

GK does **not** use raw multiple choice with a flat right/wrong. Every type carries a magnitude
so it drives the arena knockback and stays on a proper scoring rule.

1. **Closest-numeric (`type: "fermi"`)** — the workhorse (~50%). Any fact with a number: how
   many, how tall, how far, how old, what year, what %, how heavy. Scored on log-distance from
   the true value; full marks inside `accept_range`. Immediately playable (engine supports it).
2. **Binary + confidence (`type: "binary"`)** — (~25%). True/false, did-X-before-Y. Scored by
   Brier on stated confidence. Immediately playable.
3. **Multiple choice + confidence (`type: "multiple_choice"`)** — (~25%). For genuinely
   *categorical* facts that don't become a number without turning boring (who / which / where).
   Player picks one option AND sets confidence on that pick → same binary-Brier. NOTE: the engine
   does not consume this type yet; it needs a small format addition before it is playable/
   reviewable. Included because the fun mandate needs categorical trivia.

## What makes a GK question FUN (inspiration: På spåret, 0-100, QI, Jeopardy, Trivial Pursuit)

1. **The "no way, really?" factor.** The strongest questions have a surprising answer —
   counterintuitive, a superlative you'd underestimate, something older/bigger/smaller than it
   feels. (0-100 lives on "what % of people…" surprises.) If the answer makes you go "huh," keep it.
2. **A hook, not a lookup.** Frame with a vivid image or a short story, never a dry stem.
   → "A blue whale's heart is so big a small child could crawl through its arteries — roughly
   how much does it weigh?" beats "mass of a blue whale heart in kg".
3. **Everyone has a take.** Best party-quiz questions let even someone who doesn't *know* form an
   opinion and reason toward it (triangulate a distance, estimate a %). Rewards partial knowledge.
   Avoid all-or-nothing facts where you either memorised it or have literally nothing.
4. **Surprising comparisons / temporal shocks.** "Cleopatra lived closer in time to the Moon
   landing than to the building of the Great Pyramid — true or false?" These punch above their
   weight and travel well.
5. **Concrete, human-scale units.** Bananas, elephants, football pitches, double-decker buses,
   Eiffel Towers. Makes magnitudes graspable and fun to picture.
6. **Globally fair by default.** A fact that's fun in Sweden AND Brazil AND Japan. See anti-bias.

## What makes a GK question BORING or BAD (reject these)

1. **Naked date recall.** "What year did WW2 start." No hook, pure memory. The exact failure
   Gustav named. A year question is only allowed if it has a hook or a surprising gap to reason about.
2. **Memorise-or-nothing obscurity.** "Capital of Burkina Faso" as tier 1 — you know it or you
   don't, no reasoning path, no opinion. Push genuinely obscure facts to tier 2, and only if fun.
3. **Ambiguous scope.** Metric vs imperial, which definition, as-of-when. Airtight scope or cut
   it — ambiguity is where fairness disputes are born.
4. **Boring superlatives everyone already knows.** "Tallest mountain?" → Everest, too easy, zero
   surprise. If you use a famous superlative, make the *magnitude* the question ("HOW tall, in m?").
5. **Culturally biased.** Assumes US/Western schooling (American sports, US presidents, Western
   pop culture as the default). A global ladder must not hand one region an unearned edge.
6. **Template fatigue.** 100 "what is the population of X" in a row. Repetition killed HQ Trivia.
   Vary the template, the sub-theme, and the answer type constantly.
7. **Time-sensitive drift.** "Current world record / current population" — drifts with the
   calendar. Prefer stable facts, or bake a year into the prompt ("as of 2024, …").
8. **Googles in one snippet.** Less fatal for casual than for ranked, but prefer the un-obvious
   phrasing and compound facts (two things combined) that resist a straight search.

## Hard generation constraints

- **Difficulty split: 70% tier 1, 30% tier 2. No tier 3.** Tier 1 = a curious general adult has a
  real shot. Tier 2 = you need to know the domain a bit, or reason harder. Morale/matchmaking, not
  fairness (both duellists get the same question).
- **Format mix ≈ 50% numeric / 25% binary / 25% multiple-choice**, adjusted so the fact fits the
  format naturally — never force a categorical fact into a number if it kills the fun.
- **Template + sub-theme diversity is mandatory.** Across 100 questions in a category: ≥12 distinct
  sub-themes, no sub-theme over ~10 questions, no single phrasing template over ~10.
- **Global by default.** Actively spread referents across continents. Flag nothing US/Western-
  default unless it is genuinely globally known.
- **Every numeric answer needs a defensible `accept_range`** (full marks inside). Bands can be
  generous for casual GK but must be real.
- **Answers must be true and checkable.** Write a `source_note` naming where to verify (Guinness,
  UNESCO, CIA World Factbook, the relevant Wikipedia article). `source_url: null`, `verified: false`,
  `status: "draft"` on every question — these are drafts until Gustav passes them.
- **`reasoning` is the reveal payoff** — make it the interesting bit (the "why" / the cool
  context), not a dry restatement of the number.
