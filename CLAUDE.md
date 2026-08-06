# Plumbline

## What this is

A web-first 1v1 duel game for reasoning and estimation — "GeoGuessr, but for how you think."
Two players get the same question, estimate an answer, and are scored on how close their
reasoning got them. Ranked ladder, hidden-until-earned rating, shareable result card.

Working name only. Easily renamed.

## Core product decisions (locked)

- **ONE answer format: numeric, closest wins.** (Gustav, 2026-08-04.) Binary yes/no + confidence,
  higher/lower, and multiple-choice are CUT — research showed binary resolves skill ~4× slower
  per round than numeric, its honest-50% floor rewards disengagement, and no mass-market game
  has ever made a confidence slider work. Variety comes from WHAT you estimate (quantities,
  percentages, durations, ratios), never from how you answer. Confidence-as-stakes lives in
  the Raise. Full rationale + phases in `PLAN.md`.
- **V1 scoring uses NO AI.** Log-scale error on the numeric answer. Closed-form,
  deterministic, sub-millisecond, free, auditable in front of the player. This is deliberate:
  a ranked ladder must never be disputable as "the AI graded me wrong."
- **The question fixes the unit; the player types a bare number.** Typed same-dimension units
  are converted deterministically (`parse.js` lookup tables, no NLP); wrong-dimension input is
  refused with a message, never guessed. Units in content are always UNSCALED ("people", never
  "million people") — the answer is absolute and magnitude shorthand ("37m") does the rest.
- **Embeddings are Phase 2+**, only for free-text answers, and free-text launches **unranked**.
- **EQ / video mode is out of scope** for beta. If it ever ships it's a casual plurality mode
  ("what did most players say?"), never a scored ladder — no defensible ground truth.
- **Never claim to measure or improve IQ.** Frame as a skill you climb. Lumosity paid $2M to
  the FTC for the other framing. Language: "sharp thinking", "calibration", "good judgment".
- **Monetization: subscription-led** (~$5/mo) gating the ranked ladder. Free tier keeps the
  daily challenge + casual duels forever. Ads are a free-tier-only, at-scale afterthought.
  Never take away something that was free.

## The fairness rule (non-negotiable)

A question may not enter the **ranked** pool unless it has:
1. An answer value, AND
2. A defensible `accept_range`, AND
3. A real, checked `source_url`, AND
4. `verified: true` set by a human who checked the source.

One viral "this question was rigged" moment attacks the premise of a reasoning-branded
product, not just a feature. Fairness is existential here, not a nice-to-have.

## The derivation rule (the editorial standard for the rationality mode)

Derived from Gustav's review of seed batch 01, 2026-07-21. This is the primary accept/reject
test for any rationality-mode question.

> **Every input must be common knowledge or player-estimable. If the answer hinges on one
> specific memorized magnitude, reject it.**

Test to apply: *could a sharp person who knows nothing about this particular topic build a
chain of reasoning to within an order of magnitude?* If no → reject.

- **PASS** — total mass of all humans (population × average body mass), litres of drinking
  water in a lifetime (L/day × days), mass of water in a pool (volume × density), paint to
  cover a surface (area ÷ coverage per litre). Every input is knowable or estimable, and the
  answer is the product of a chain. The skill is building the chain and not dropping a link.
- **FAIL** — trees on Earth (3 trillion), ants on Earth (2×10¹⁶), McDonald's locations
  (42,000), cars in the world (1.5bn), cells in a body, metres of DNA per cell. There is no
  chain to these. You either memorized the magnitude or you guess blind, and the "reasoning"
  is theatre. **This is trivia wearing a lab coat** — the exact failure the research flagged
  as fatal to a reasoning-branded ladder.

Fact-anchored questions are not worthless — they belong in the **common-knowledge mode**
(a separate ladder, Phase 3+), never in the rationality ladder.

### The two legal archetypes

Both satisfy the derivation rule; they differ in the *kind* of chain.

1. **Arithmetic chain** — multiply/divide known or estimable quantities without dropping a
   link. (Lifetime drinking water, total human mass, paint to cover a surface.) The skill is
   carrying the unit chain to the end.
2. **Structural / trend chain** — reason about the *shape* of a system or of history rather
   than compute. (`binary-010`, concrete poured since 2000: accelerating growth means the
   recent slice dominates the whole.) Inputs are still non-memorized — "China built
   enormously", "urbanisation compounds" — so the rule holds. Gustav rates this archetype
   highest: "way more out of the box... requires weird estimation thinking."

Strongest questions in archetype 2 are ones where the acceleration intuition is a **trap**.
Canonical example: *are more than half of all humans who ever lived alive today?* Answer is
**no** (~7%). It punishes pattern-matching and rewards actual reasoning.

### The two ways a question fakes the chain

Derived from Gustav's review of live rounds, 2026-08-06. Both of these pass the derivation
rule on a technicality — the inputs *are* available — while deleting the skill the rule
exists to protect. Both are easy to write by accident, especially when converting a
question from another format.

**1. The prompt states its own inputs.** If every number needed is printed in the question,
the player isn't estimating, they're calculating. **This is not a maths test** (Gustav,
2026-08-06). The tell is a prompt with two parenthesised magnitudes and one operation
between them.

- **FAIL** — *"The Sahara covers about 9.2 million km². Roughly how many football pitches
  (about 0.7 hectares each) would it take to tile it?"* One division, both operands
  supplied.
- **FAIL, purest form** — *"How many years passed between the fall of Constantinople (1453)
  and Columbus reaching the Americas (1492)?"* The history is inside the parentheses; the
  player does `1492 − 1453`. `history.json` contained **15** of these on one template.
- **PASS** — the same questions with the numbers deleted. *"How many football pitches would
  tile the Sahara?"* now requires estimating a desert and a pitch. Identical shape,
  restored skill.

Screen for it with `node tools/audit-givens.mjs` — it buckets prompts by how many
magnitudes they volunteer. It is a heuristic (model numbers like "747-400" trip it), so
read the buckets, don't trust the count.

**2. The chain runs through a unit the player can't picture.** A hectare is not estimable —
it is a definition you know or don't, and no reasoning recovers you. Same for acres,
megatons, BTU, nautical miles, parsecs. This also skews by geography, which trips the
global-by-default constraint.

The precise test — a unit is only a problem when it is an **input to the chain** or the
**answer's unit**:

- **Harmless — it cancels.** *"10 million hectares cleared per year; the Amazon is 550
  million hectares; how long?"* Hectares appear on both sides. You never need the
  definition.
- **Broken — it's load-bearing.** `num-032`'s own reasoning reads "× 100 ha/km², then ÷
  0.7". Knowing that conversion *is* the question.
- **Fixed in six words — define it inline.** `gk-earth-055`: *"One hectare of Amazon
  rainforest — a square just 100 m on a side — can hold more tree species than entire
  continents."* The gate is gone and the question is untouched, because the hectare isn't
  what's being estimated.

Prefer units with a mental image: metres, minutes, people, football pitches, swimming
pools. Reach for a technical unit only when it is the answer's unit and the question
defines it.

### Generation constraints (hard requirements, not preferences)

- **Global by default.** Seed batch 01 was heavily US-centric (LA, Texas/Manhattan, McDonald's,
  Empire State, Chicago, Grand Canyon). On a global ladder this hands American players an
  unearned edge on a game that claims to measure reasoning. Use worldwide referents; prefer
  landmarks with published metric dimensions.
- **Template diversity is a generation constraint.** Batch 01 used "how many people fit inside
  X" three times and it read as stale by the third. A bank of 1,000 that is really 12 templates
  × 80 reskins dies of repetition — this is how HQ Trivia went.
- **Both "closer to" endpoints must be unambiguous.** See `binary-012` below.

### Corollary: good question ≠ verifiable answer

These are two independent gates. `fermi-020` (paint on the Empire State Building) is an
excellent question by the derivation rule — pure chain, un-googleable, real geometry — and
still fails, because no authoritative source publishes the building's facade area. When a
question passes gate one and fails gate two, **keep the shape and swap the target** to
something with published dimensions.

## Anti-cheat posture

An LLM is good at Fermi estimation. Question design cannot defeat this — a model derives as
well as it recalls. The defence is time, not cleverness.

- **Short round timers (15–25s) are the primary anti-cheat.** Copy → paste → read → type back
  costs ~15–20s. Make the round shorter than the cheat loop. This also happens to be the
  product fantasy: snap judgment under pressure.
- **Symmetry helps.** Both players get the same question at the same instant; cheating only
  wins if the opponent isn't.
- **Statistical detection at high ranks** (Phase 5+). Consistently near-perfect calibration
  across many orders of magnitude, delivered fast, is itself a signal.
- **Casual runs on good faith; ranked is defended.** Chess.com staffs a whole anti-cheat team
  and still fights this daily. Ranked needs to be *credible*, not perfect.

## Conventions

- Difficulty tiers exist for **morale, not fairness** — both duellists get the same question,
  so a brutal question is symmetric. Tiering stops beginners feeling stupid and churning.
- Fermi "correct answer" always means **a sourced value plus an accepted band**, never a
  single exact number.
- Every question stores a `reasoning` field — shown after the round. Losing must read as
  "you anchored too high", never as "you are dumb."

## Stack

- Next.js + TypeScript, deployed on Vercel
- Supabase — Postgres, auth, realtime (realtime drives the duel loop)
- Both on free tiers through beta; target infra cost through beta is $0

## How to run

- Game: `npm run dev --prefix arena` → http://localhost:5173 → Play → pick a mode.
- **Tuning rig: http://localhost:5173/?dev** — camera sliders (answering + reveal
  shots, live, persisted to localStorage, "copy values" emits paste-ready constants),
  question-card style switcher, and **rehearse the reveal** (graze / solid / haymaker /
  fatal) which runs the full charge → truth → gavel → impact chain on demand. Start a
  match first, or the framing has nothing in it. Dynamically imported, so it is never
  in a player's bundle. Delete `arena/dev-panel.js` and its import in `main.js` when the
  numbers are settled.
- Parser tests: `node tools/test-parse.mjs` (run after ANY touch of `arena/game/parse.js`).
- GK question review: double-click `tools/review-gk.html` (self-contained; regenerate after
  content edits with `node tools/build-gk-review.mjs`).
- Older reasoning-bank review: `tools/review.html`, load a batch from `content/questions/`.
