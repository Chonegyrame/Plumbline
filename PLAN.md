# Plan — 2026-08-04 — Binary cut, real game modes, road to the friend duel

Decision record + build plan from the 2026-08-04 session. Context: research (prior art +
math, see session-state) confirmed Gustav's instinct that binary questions read as coin
flips. Per-round skill signal-to-noise is ~0.33 for binary vs ~0.67 for numeric closeness;
binaries at 25% of rounds carried ~60% of match damage variance; the honest-50% floor is a
dominant disengagement strategy; and no mass-market game has ever shipped a confidence
slider (confidence-as-stakes — chips, wagers, the Raise — is the idiom that works).

## Decisions (Gustav, 2026-08-04)

1. **Cut all binary questions.** Higher/lower and multiple-choice+confidence share the
   same Brier structure and the same verdict. The whole Brier family goes.
2. **Convert, don't just delete.** Most good binaries secretly contain a number
   ("did X exceed Y?" → "how much is X?"). Convert where a numeric core exists; retire
   the rest. Draft quality is fine — Gustav reviews everything later anyway.
3. **"Closest wins" numeric is the one answer format.** Variety comes from *what* you
   estimate (quantities, years, percentages, comparisons-as-numbers), not *how* you answer.
4. **Confidence lives in the Raise** (stakes, not percentages). The slider dies with binary.
5. **Answer input: the question fixes the unit; the player types a bare number.**
   No unit selector — a misclicked unit is a 3-orders-of-magnitude error unrelated to
   estimation skill. Typed units of the right dimension are tolerated and converted
   deterministically; the echo line always confirms in the canonical unit before lock-in.
6. **Superseded:** the pending "flip half the GK binaries to false" rebalance is dead.
   MC engine support (previously on the roadmap) is dead.

## Phase 1 — Content pass (agents, surgical, write-as-they-go)

583 questions in scope: 310 binary + 60 higher_lower + 213 multiple_choice.

- **Convert** to `type: "fermi"` where a numeric core exists: rephrase the prompt to ask
  for the number, set `unit`, numeric `answer` (> 0 — log-scale constraint), draft
  `accept_range`, updated `reasoning`. Converted questions **keep their id** and stay in
  place in their file. `verified: false`, `status: "draft"` — nothing is ranked-legal
  until Gustav's source pass, unchanged.
- **Retire** the irreducibly categorical rest: moved verbatim to
  `content/questions/retired/<source>-retired.json` with a `retired_reason`. Nothing is
  silently deleted.
- The ~534 existing fermi questions are **never touched** (same protocol as the old
  rebalance plan: splice by id, non-targets never at risk).
- After: rewrite `tools/validate-gk.mjs` for the fermi-only reality, re-run, regenerate
  `tools/review-gk.html` (`node tools/build-gk-review.mjs`) so Gustav's review pass sees
  the converted bank.

## Phase 2 — Engine: fermi-only, pools per mode, unit-tolerant input

- `arena/game/questions.js`: import the GK bank alongside the reasoning bank; expose
  **pools** (`reasoning` = numeric+seed batches, `gk` = the 8 GK files);
  `pickRounds(count, seed, { pool, formats })` with formats defaulting to `['fermi']`.
- `arena/game/match.js`: accept `pool` in opts, pass through.
- Binary/HL scoring stays in `scoring.js` (dormant — sim + old prototype reference it);
  the engine just never serves those formats.
- `arena/game/parse.js`: deterministic unit tables per dimension (mass, time, length,
  volume). Same-dimension unit typed → convert to the question's canonical unit; echo
  line reads back in canonical unit; wrong-dimension unit → red echo, no lock-in.
  Explicit rule for the collision: bare `k` suffix on a number = thousand, always;
  the *word* `kilo`/`kilos` = kg, only on mass questions. No NLP — lookup tables only.

## Phase 3 — Mode select UI (this session)

Replace the placeholder 1/2/3 boxes with real mode cards:

| Card | What it does |
|---|---|
| **Rationality Duel** | vs bot, reasoning pool (the moat mode) |
| **General Knowledge** | vs bot, GK pool (the acquisition mode) |
| **Spectate** | the bot-vs-bot attract loop |
| **Duel a Friend** | locked, "coming soon" — seeds the Phase 4 UI slot |

Also: fix the replay handler (currently passes a function as match opts — works only by
accident); replay restarts the same mode with the same opts.

## Phase 4 — Friend duel (LATER — design sketch only, per Gustav)

From the 07-24 backend research, the cheapest real 1v1 is the **async invite link**, no
realtime needed: creator plays a solo run over a frozen `question_ids` set → gets a link →
friend plays the same set → compare card. Supabase: three tables (challenges, runs,
answers), RLS withholds answers until both runs close or expire. Live-realtime duels come
after, using Broadcast-from-Database per the research brief. Not built now; the locked
mode card marks the slot.

## Out of scope / unchanged

The reveal moment stays PARKED (Gustav's call). Sound port still queued. Question
source-verification still owed on the whole bank before ranked.
