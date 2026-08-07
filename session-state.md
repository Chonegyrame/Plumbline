# Session State

Last updated: 2026-08-07 (**IT IS AN ONLINE GAME** — the "Duel a Friend" card is live: send
a link and play a real 1v1, each of you watching the other lock in. See "Session log —
2026-08-07 (part 2)". The 08-06 state below is still current for content and the reveal.)
Branch: main (first commit d4d786d — full working state snapshotted 2026-07-21)

Last updated: 2026-08-06 (**RAISE-HANG FIX + THE QUESTION-REVIEW PLAYBOOK.** Later
session, same day. Two things shipped and PUSHED: the raise offer no longer hangs the
match, and there's a new git-saved review tool for accept/deny/**unsure**-ing every
question, with free-text comments. Gustav started his review pass. See "Session log —
2026-08-06 (later)" directly below; the charge header follows it.)
Branch: main · HEAD `7a374dc` · working tree clean · **pushed to origin/main ✅** — the
long-standing "not yet pushed" backlog (the charge, the scoring fixes) is now all on
GitHub too. Repo: github.com/Chonegyrame/Plumbline.

---

**Earlier 2026-08-06** (**THE CHARGE + THE TUNING RIG + 76 SCORING BUGS.** Everything
through 2026-08-05 is now COMMITTED. Reveal has an anticipation phase
scaled to the blow. Camera is two shots. Real navbar. `?dev` tuning rig with camera
sliders, card-style switcher and reveal rehearsal. 76 questions were silently asking for
a rescaled answer — all fixed, validator guards all three phrasings. See
"Session log — 2026-08-06" further below.)

## ⇒ START HERE — 2026-08-06

### Session log — 2026-08-06 (later) — RAISE FIX + THE REVIEW PLAYBOOK

**The raise offer no longer hangs the match** (`50d843a`). The bug from the last handoff's
"STILL OPEN": when the BOT raised and it was on the player to respond, the HUD installed
Accept/Fold with **no timer**, and `respondRaise()` is the only thing that resolves the
OFFERED state — so not clicking sat in `PHASE.RAISE` forever. Fix: the offer now runs its
own countdown (reuses the `#rbar` bar) and **auto-folds** on expiry — the bounded outcome,
not an auto-doubled hit. Gated `!spectator`, like the declare window's auto-pass;
`match.js` now carries `windowMs` on the `raise_offered` event. **Loads clean; the fold
path itself is still Gustav's to test by hand** (needs bot-raises-you-pass, non-scriptable).

**THE QUESTION-REVIEW PLAYBOOK** (`cfe45bd`, `7a374dc`) — `tools/review/`. A local tool to
go through every question one at a time and mark it **accept / unsure / deny** + a
free-text comment. Sectioned like the game: Reasoning (299) + the 8 GK categories = 885.
- **Run:** `npm run review` → http://localhost:5273. Zero-dependency Node server
  (`tools/review/server.mjs`) + a single-file UI (`tools/review/index.html`).
- **The save IS a git-tracked file**: `content/review/decisions.json`, keyed by question id
  → `{verdict, comment, updatedAt}`. Autosaves atomically on every change. That's the whole
  point — it's the pause/resume state AND what Claude reads back. Cross-machine via
  `git pull` / push (one file; don't review on both machines at once). Reads the question
  files LIVE, so content edits show on refresh.
- Keys: `A` accept · `U` unsure (amber) · `D` deny · `S` clear · `←/→` nav · `C` comment.
  The `unsure` filter chip = the "come back later" bucket. Export/Import = manual JSON
  backup only, NOT needed (the file already autosaves).
- **Gustav's review pass STARTED: 11 done** (num-001..011 — 6 accept, 4 unsure, 1 reject).
  His `num-001` note, "just write total weight, in kilograms otherwise good", is a pending
  edit to apply. He confirmed `gk-history-003` (Ottoman 1299→1922) is pure subtraction —
  exactly the "prompt states its own inputs" FAIL; the ~45 arithmetic-only questions are
  now visible and gettable in the tool.
- **When Gustav says the review is far enough: read `decisions.json`**, then act — retire
  the rejects, apply the "change this" comments, mine "more like this" for new questions,
  and re-pass the `unsure` bucket with him.

### ⚠ Carried-over open items (still Gustav's calls)
- **Reasoning-round timer** — he wants it LONGER; never gave the number. Current is
  `words × 400ms + ANSWER_MS(5000)` in `match.js`. Options offered: +3s (`ANSWER_MS=8000`),
  +5s (`10000`), or reasoning-pool-only. **Not applied — awaiting his number.**
- Fold-path hand test (above). Card style / typography / reveal camera / judge shadow /
  health rails — all still parked; see the charge handoff below.

---

**Run it (the game):** `npm run dev --prefix arena` → http://localhost:5173/**?dev** ← the
`?dev` is the point. See CLAUDE.md "How to run" for the rig.

### What Gustav needs to do next
1. **Send screenshots + judge the charge.** Reload, start a match, press `fatal` in the
   panel. Judge whether the anticipation lands. Then tune the REVEAL camera shot (still
   at my defaults 7/25/−4.5 — he only dialled the answering shot). My read: it can come
   in a lot, since it no longer has to serve the answering phase too.
2. **The judge shadow is TOO SUBTLE — known, admitted, not yet fixed.** It's implemented
   and firing, but the additive gather glow washes it out and it sits on already-bright
   floor. Needs: darker, repositioned, and arriving BEFORE the glow rather than with it.
   The crowd + gather carry the moment without it, so judge the idea first.
3. **Card style: he left it on `b` — Court glass.** Never confirmed whether that's a
   decision or where the radio happened to sit. ASK. If it's a decision, make it the
   default and delete styles a/c.
4. **Typography (#5) — needs his call**, blocked on nothing else. Verdict voice: a
   high-contrast SERIF (recommended — every quiz game uses a friendly sans; a serif makes
   a screenshot unmistakable, and the gavel/court theme argues for it) vs a heavy
   geometric sans (safer, sportier). Instrument + human voices reuse the existing sans.
5. **Health rails (#6) — parked by his call.** Numbers loud, bars quiet, the drain is the
   event. Fold into the typography pass.
6. **Character feel — parked.** He wants "rounded, animated, not just blobs" but has
   never seen them at a readable size until today. Re-judge now.

### Session log — 2026-08-06

**Committed the whole 08-04/05 backlog first** (`dfcf9c3` content · `e75a9e2` engine +
reveal · `79cd081` docs). It had been sitting uncommitted for two days.

**THE CHARGE (`25f8e01`) — Gustav's design call, and the big one.**
His insight: the reveal dumped everything at the gavel, so there was nothing to *wait*
for. He proposed a "magician channelling spells" whose spell tier telegraphs the damage
before you know who takes it. **The mechanic was right; the costume was rejected** — a
wizard fights the court framing already built (truth column = evidence, gavel = sentence),
and mixing genres is the "nobody chose anything" failure. He agreed and picked the
in-theme version.
- Information is now split in TIME: how big → then who. Since damage IS the gap between
  answers, a big charge means "one of us nailed it and one of us didn't", felt by both
  players simultaneously, neither knowing which they are.
- Three instruments, **symmetric by construction** (leaning either way leaks the answer):
  **the gather** (light drawn INTO the landing point, contracting as it brightens),
  **the crowd** (stands fall to near-black, breathing speeds up — a crowd going quiet
  beats a crowd going loud, and it was already modelled and idle), **the judge** (astral
  judge-god seen ONLY as a floor shadow — the reveal camera looks down, so a figure big
  enough to swing this gavel would sit above the frame forever).
- **Elastic: ~0.2s graze → ~2.1s haymaker.** Deliberate. Ten-round matches can't afford
  ceremony every round; the contrast is what makes a big one land. All `hud.js` BEAT
  values now measure from the END of the charge.
- **Staged answers**: yours lands ~560ms before theirs, so there's a real window where you
  know your own error but not whether it won. Layout reserved via `visibility`.
- ⚠ **Suspense has a shelf life.** Spectacular for ten matches, infuriating by the
  hundredth. The near-zero floor for small gaps is the mitigation; a skip may be needed.

**Camera: two shots, not one** (`07e6cf5`). One framing used to serve the whole round,
framed wide so a fatal fly-off stayed on screen — every round paid in character
legibility for a once-a-match moment. Now ANSWER (close, low) and REVEAL (wide, pulls
back on the gather — the widening is the intake of breath). Gustav dialled the answering
shot himself: **4.1 / 14.4 / −1.1**, baked in.
**Correction worth keeping:** my first fix was "make the characters bigger". Gustav
rejected it correctly — scaling a 1 m blob on a 50 m arena makes the stadium look like a
paddling pool. It was always a camera problem.

**The `?dev` tuning rig** (`07e6cf5`, `98e4fa4`) — `arena/dev-panel.js`, dynamically
imported so it never enters a player's bundle. Camera sliders (live, no transition, so
they track the pointer), card-style switcher, and **rehearse the reveal**. The rehearsal
exists because the first version only MOVED the camera — judging a framing built to hold
a gavel drop and a body flying off the rim, against an empty floor, is impossible. It
drives the arena only, not the HUD.

**76 SCORING BUGS — prompts that silently rescaled the answer.**
Both found by *looking at the running game*, not by reading data. Worth remembering for
the review pass: playing it finds what reading it doesn't.
- Round 1 (`07e6cf5`, 16): "…its area, **in millions of** square kilometres?" with
  `unit: "km²"` and an absolute answer.
- Round 2 (`25f8e01`, 60 — ~7% of the bank): "**How many million tonnes** of crude steel…"
  revealing as "1.9B tonnes". Different phrasing, my round-1 regex missed it entirely.
- In every case `unit` and `answer` were CORRECT. The prompt was the liar. A player who
  answers as written is 10⁶ out on a ladder scored in orders of magnitude.
- `gk-culture-065` had `(answer in km)` bolted on by hand — hit once before, patched
  once, never recognised as a pattern.
- `validate-gk.mjs` now rejects all three phrasings. Its old check tested the `unit`
  FIELD, which was necessary but not sufficient — that's why 76 got through.
- Tools: `fix-scaled-prompts.mjs`, `fix-rescaling-prompts.mjs`.

**Content: the derivation rule got two new teeth** (`1d87b14`, `2972851`, both in
CLAUDE.md as "The two ways a question fakes the chain"):
1. **The prompt states its own inputs** → arithmetic, not estimation. "It is not a maths
   test" (Gustav). Purest case: **15 of history.json's 70 questions were ONE template** —
   two dates in parentheses, subtract them. The history was inside the brackets. Fixed by
   deleting the dates; accept_ranges widened ~±25-30% since you now recall from memory.
2. **The chain runs through a unit nobody can picture** — Gustav's objection to my Sahara
   fix, and he was right. A hectare is a definition you know or don't. **Precise test: a
   unit only matters if it's an INPUT to the chain or the ANSWER's unit; if it cancels
   it's harmless** (num-045 divides hectares by hectares). If load-bearing: drop it, or
   define it inline in six words — `gk-earth-055` already did this correctly.
- `tools/audit-givens.mjs` screens for prompts supplying their own inputs. **Measured
  10.4%, NOT systemic** — I guessed "systemic" first and was wrong by 4×. Read the
  buckets, never the count: model names ("747-400"), "4K", and inline unit definitions
  all trip it.
- **~45 genuinely arithmetic-only questions REMAIN** (77 at 2+ givens, minus ~15 false
  positives and those fixed). Each needs a judgment call: strip the givens, or retire.

**Also fixed:** ASCII units (`1dd5d89`) — `m^3`/`km^2` resolve to NOTHING in `parse.js`'s
tables, so those questions had unit-tolerant input **silently switched off**. 38 fields
normalised; `km³` added to the volume table (was never there); 44/44 parser cases.
**Navbar** — `X Y Z W D` replaced with real raised 3D tiles. Labels are stand-ins; the
SHAPE was the decision.

### ⚠ STILL OPEN (nothing here is done)
- **The raise offer can HANG the match.** `hud.js:239` — `raise_offered` calls
  `clearRaiseTimer()` and installs Accept/Fold with **no replacement timer**. The declare
  window auto-passes (`hud.js:223`); the offer never resolves itself. Don't click and the
  match sits forever. Real defect, small fix, not yet done.
- Judge shadow too subtle (above). Reveal camera untuned. Card style unconfirmed.
  Typography undecided. Health rails parked. Character feel parked.
- **~45 arithmetic-only questions**, and the bigger unmeasured risk: trivia-wearing-a-
  lab-coat among the 711 zero-given questions. Not script-detectable; needs judgment.
- **Nothing in the bank is `verified: true`.** None of it is ranked-legal.
- Match length still 10.8 rounds avg — Gustav deferred, "always something I can tweak later".
- Sound port from `prototype/duel.html` still queued.

---

Last updated: 2026-08-05 (**THE BINARY CUT + THE REVEAL MOMENT.** One answer format now:
numeric closest-wins — all 583 binary/higher-lower/MC questions converted to fermi or
retired (playable bank: 885, 100% fermi). Real mode-select UI (Rationality / GK /
Spectate / locked Friend-duel slot). Unit-tolerant answer parsing. **The reveal moment is
BUILT** — five beats, astral-gavel verdict, hitstop/shake/shockwave, all impact-scaled.
See "Session log — 2026-08-04/05" + `PLAN.md`. NOT YET COMMITTED.)
Branch: main (first commit d4d786d — full working state snapshotted 2026-07-21;
synced to origin/main 244636c; this session's work is uncommitted in the working tree)

## Session log — 2026-08-04/05 — THE BINARY CUT + REAL MODES

**The decision (Gustav's, research-backed): CUT all binary questions — and with them
higher/lower and multiple-choice, which share the same Brier-with-confidence structure.
ONE answer format survives: numeric, closest wins.** Full decision record in `PLAN.md`;
core rationale now also in CLAUDE.md's locked decisions. The research that drove it
(two agents: prior art + closed-form math, both reports in this session's transcript):
binary's per-round skill signal-to-noise is ~0.33 vs numeric's ~0.67 (4 binary rounds =
1 numeric round of information); at 25% of rounds binaries carried ~60% of match damage
variance; the honest-50% slider guarantees 2500 (a zero-variance disengagement refuge);
under knockout incentives optimal play corrupts the slider toward extremes
(Lichtendahl & Winkler 2007); and NO mass-market game has ever shipped a confidence
slider — mass-market confidence is always stakes (Wits & Wagers chips, Final Jeopardy,
På spåret's clue ladder), which Plumbline already has: **the Raise IS the confidence
mechanic now.** Gustav explicitly likes keeping confidence-as-stakes + the Raise.

### Content: 583 questions converted or retired (4 parallel agents, wrote-as-they-went)
- **Playable bank is now 100% fermi: 299 reasoning + 586 GK = 885 questions.**
- GK (was 800): 128 converted, 214 retired → 586. Reasoning: binary 98 converted/7 retired,
  seed 10/2, higher-lower 51/9 → 299 (numeric 120 + binary-file 98 + HL 51 + seed 30).
- Retired questions are NOT deleted: verbatim + `retired_reason` in
  `content/questions/retired/` (232 entries, 11 files).
- Converted questions keep their ids/positions. Pre-existing fermi content verified
  untouched (agents diffed against HEAD). All conversions are STILL `verified:false`,
  `status:"draft"` — Gustav's review + source pass still owed on everything.
- Agents flagged ~35 weak/borderline conversions by id in their reports (this session's
  transcript) — worth eyeballing first in review.
- The old "binary true/false skew" open decision is DEAD — superseded by the cut.
- **New invariant: units are UNSCALED** ("people", never "million people") — scaled units
  make typed input ambiguous ("37 million" on a million-people question). Answers are
  absolute; magnitude shorthand ("37m") does the typing work. `tools/normalize-units.mjs`
  rewrote 100 questions mechanically; `validate-gk.mjs` now rejects scaled units.
- 7 pre-existing culture questions had degenerate accept_ranges ([12,12], one [0,4]) —
  widened to ±1 bands per the file's own convention.
- `tools/validate-gk.mjs` REWRITTEN for the fermi-only contract (the old 100-per-file /
  format-mix / true-false-balance checks are gone with the world they validated).
  `tools/review-gk.html` regenerated — 586 questions. ✅ ALL GOOD as of this write.

### Engine: pools + fermi-only serving
- `questions.js`: two pools — `reasoning` (numeric+binary+hl+seed files) and `gk` (8 GK
  files). `pickRounds(count, seed, {pool, formats})`; **formats defaults to `['fermi']`**.
  `bankStats(pool)`. Binary/HL scoring code stays in `scoring.js`, dormant deliberately.
- `match.js`: `pool` option passed through to pickRounds.
- `hud.js`: shows a category chip (from `categories.js` names) when the question has one
  (GK pool); binary/HL input paths still exist but are never served.

### Unit-tolerant answer input (`parse.js` + hud wiring)
The question fixes the unit; the player types a bare number. NEW: a typed same-dimension
unit converts deterministically ("0.5 tonnes" on a kg question → 500; "3 days" on hours
→ 72); wrong-dimension input gets a red echo message and no lock-in, never a guess.
Lookup tables only (mass/length/time/volume/area) — same no-NLP philosophy as scoring.
Pinned collisions: bare `k` suffix = thousand ALWAYS; the word `kilo` = kg on mass
questions only; single letters (k/m/b/t/q) stay magnitudes unless the question's own
dimension claims them ("8849m" on a metres question = metres, "500 m" on a people
question = 500 million). **`tools/test-parse.mjs` (new) — 40 cases; run after ANY touch
of parse.js.** The old inline 15-case check is superseded.

### Shell: real mode select (arena/index.html + main.js)
Play → four cards: **Rationality Duel** (reasoning pool vs bot) · **General Knowledge**
(gk pool vs bot) · **Spectate** (the bot-vs-bot attract loop) · **Duel a Friend**
(locked, "coming soon" chip — the Phase-4 slot). Fixed a latent replay bug (the replay
event passed a FUNCTION as match opts; now lastMatchOpts restarts the same mode, fresh
seed). Verified live end-to-end: GK round played vs bot with category chip; Rationality
served a converted HL question with its unit in the input; locked card ignores clicks.
`.claude/launch.json` added (`arena` config) so the app opens in the browser pane.

### ⚠ BALANCE CONSEQUENCE — matches are longer now (needs Gustav's call)
All-fermi removed binary's ±5000 swings. Re-measured (`tools/sim-balance.mjs`, now
FORMATS=['fermi']): **average knockout round 10.8** (was 8.3), avg damage/round 1,557
(was 2,001), still 100% knockouts, max single round = the 3000 cap. Options measured:
DAMAGE_CURVE 0.42 → 9.9 avg · 0.35 → 9.2 · reaching ~8.3 needs ~0.25 (flattens closeness
sensitivity) or a higher fermi DAMAGE_CAP. **Not applied — the damage numbers are
Gustav's.** Note: longer matches also burn ~30% more questions/day per player.

### THE REVEAL MOMENT — BUILT (2026-08-05, later the same session)
Gustav unparked it and added the design key: **an astral GAVEL delivers the verdict.**
Theme decision that preceded it: he floated retheming the arena (Roman sand /
Olympus court / pickable maps) and accepted the counter — no retheme before signal;
the current arena already reads as the god-court (truth descends, loser cast into the
void); skins parked as post-signal cosmetics. The gavel completes that framing:
truth column = EVIDENCE, gavel = SENTENCE.

Five beats, replacing the old all-at-once fade + 900ms setTimeout:
1. **Gather** — world hushes (crowd lights dim, ribbon stills), both blobs brace.
2. **Truth** — column slams centre; the truth NUMBER stamps on the card on the frame
   the column reaches full height (arena → DOM callback, not a parallel timer).
3. **Answers** — scores count up (rAF ticker), then the off-by money lines stamp.
4. **Sentence** — the gavel (procedural: violet core, gold rims, emissive handle)
   materializes above centre, cocks, falls hard. CONTACT FRAME = `match.applyDamage()`
   runs inside the arena's onStrike callback → damage number, health-rail drain,
   hitstop (55–100ms), trauma²-screenshake-with-roll, expanding gold shockwave ring,
   floor burst, and the loser's launch are all ONE instant.
5. **Settle** — reasoning fades in; gavel bounces once and dissolves.
**Fatal:** camera swings to the doomed side + 750ms slow-mo (timeScale 0.45) while
they go over the rim. **`impact = r.damage/3000` scales everything** (hitstop, shake,
shockwave, burst) — a graze taps, a haymaker rocks the frame.

Implementation notes (all presentation; engine untouched):
- ONE clock: hitstop freezes `clockTime` (dt=0) so shaders/blobs/columns/camera hold
  the impact frame together; DOM unaffected. Shake applied AFTER lookAt/controls so
  the roll survives; static during hitstop by construction.
- Beat timings in `hud.js` `BEAT = {truth:250, scores:950, off:1450, verdict:1700,
  why:3050}` — strike lands ≈2.55s after reveal (gavel appear/cock/fall = 0.85s in
  `G_*` constants, main.js). ALL tuning dials in those two places.
- `prefers-reduced-motion`: gavel/hitstop/shake/slow-mo all skip; instant reveal.
- Demo driver needed NO change — it advances on the damage EVENT, which now fires at
  gavel contact.
- New CSS: `.rslot` (layout reserved via visibility, arrives per-beat), `stampIn`.

**VERIFIED live (spectate loop):** full beat order correct; strike applies damage
label + rail drain on the same sample; zero console errors across multiple rounds.
**NOT yet eyeballed: the FATAL cinematic** (camera swing + slow-mo + result card) —
automation timers are throttled, so watch a knockout by hand (mode: Spectate, wait
~2 matches; console logs `[demo] match N — KNOCKOUT`).

### NEXT UP
1. **Gustav eyeballs the reveal** (Spectate or a played match) and tunes: beat
   timings, gavel size/speed, shake amount, hush depth. Then the fatal cinematic.
2. Sound port from `prototype/duel.html` — the reveal beats are natural hook points
   (gather = silence, truth = drop, strike = hit, fatal = fall).
3. Match-length option (keep 10.8 avg / curve tweak / raise fermi cap) — his call.
4. Gustav reviews the 586 in `tools/review-gk.html`; then the apply-back script.
5. Phase 4 when called: friend duel — async invite link (sketch in PLAN.md).
6. Commit this session's work (everything above is uncommitted).

## Session log — 2026-07-29 — GK CONTENT RUN (800 questions)

Gustav's call: the real bottleneck is content, not more engine features. "Fixa frågor till alla
GK-subgenrer, minst 100 per, men de kan inte vara tråkiga." Generated **800 General-Knowledge
questions**, 100 for each of the 8 sub-genres from `arena/game/categories.js` (earth, life,
science, space, history, society, culture, sport). Files: `content/questions/gk/<cat>.json`.

**Answer-type decision this session (the design thread before generation).** GK does NOT use naked
multiple choice. Three types, all reusing the two existing scorers so they drive arena knockback:
1. `fermi` = "closest numeric wins" (the workhorse, ~50%) — engine-playable now.
2. `binary` + confidence (~25%) — engine-playable now.
3. `multiple_choice` + confidence (~25%, new `type`) — for genuinely categorical facts (who/which/
   where) that turn boring as a number. **Engine does NOT consume this type yet** — needs a small
   format addition in `arena/game/` + `tools/review.html` before MC is playable/reviewable.
   Rationale walked through with Gustav: MC-with-single-pick-confidence is the SAME binary Brier
   (outcome = did your pick hit), a proper scoring rule, arena-compatible. Its only cost vs binary
   is luck-variance (the pick has a 1/4 lucky baseline; binary's honest 50% sits on the Brier
   break-even so the coin flip can't move your score). So MC is fine for casual GK, noisier for
   ranked. Naked MC (flat right/wrong, guessing floor) stays barred.

**Standard used:** `content/GK-EDITORIAL-BRIEF.md` (new) — the "what makes a fun vs boring GK
question" research, made operational (inspiration: På spåret / 0-100 / QI). It is to GK what the
derivation rule is to the reasoning ladder. Key bans: naked date recall, memorise-or-nothing
obscurity as tier 1, cultural (US/Western) bias, template fatigue, time-drift.

**Constraints hit:** 70 tier-1 / 30 tier-2 (no tier-3) exact in every file. Format mix ≈50/25/25
(culture skews 43/19/38, allowed). Global-by-default enforced. 8 parallel general-purpose agents,
each wrote to file as it went (the hard rule from the 07-23 recovery), self-validated, and
returned per-file borderline-id flags for Gustav's verification pass.

**Tooling added:** `tools/validate-gk.mjs` (JSON/count/id/tier/format/accept-range checks + binary
true-false balance + MC answer_index distribution), `tools/fix-gk.mjs` (one-off cleanup),
`tools/build-gk-review.mjs` + the generated `tools/review-gk.html` (see review tool below).

**Review tool built + shipped (Gustav's request): `tools/review-gk.html`.** Self-contained —
all 800 questions embedded, no server, just double-click. Navigate ←/→; Accept (A) / Decline (D)
/ clear (S); optional per-question reject note; renders all three types incl. `multiple_choice`
with the correct option marked, plus category/tier/tags/why/source_note. **Decisions autosave to
localStorage so you can close it and resume where you left off** (a "first undecided" button jumps
back to the stall point). Export/Import decisions as JSON for durability across machines/clears.
Filter by decision state or category. Regenerate after any question edit with
`node tools/build-gk-review.mjs`. NOT YET DONE: an apply-back script that writes the exported
decisions (status + note) into the source `content/questions/gk/*.json` — offered, build on request.

**Cleanup already applied (via fix-gk.mjs, re-validated ✅):**
- 5 fermi temperature questions had answer ≤ 0 (negative °C / zero) — invalid for log-scale
  scoring. Reframed 4 as "how many degrees BELOW zero" (positive, stays an estimation question)
  and swapped the water-freezing gimme to boiling point. ids: gk-earth-029, gk-science-017/018,
  gk-space-023/042.
- MC `answer_index` was clustered (science 25/0/0/0, society 24/…) — rebalanced to ~7/6/6/6 per
  file by reordering options (question unchanged; options are a set).

**KNOWN ISSUE STILL OPEN — binary true/false skew.** Binaries are 76–96% "true" in 7 of 8 files
(only culture is balanced at 58%). Exploitable: answer "true" high-confidence = free points on a
ranked ladder. NOT YET FIXED — it needs content rewrite (flip ~half the true claims to false,
keeping them real/checkable) and should be done SURGICALLY (return only the flipped binaries by id,
splice programmatically) so the ~600 non-binary questions are never at risk. Awaiting Gustav's go.

**Fairness status:** every one of the 800 is `verified:false` / `status:"draft"` / `source_url:null`
with a real `source_note` naming where to check. NONE is ranked-legal until Gustav's source pass.
GK content is NOT yet wired into `arena/game/questions.js` (it's a separate mode; wire after review).

**Committed + pushed to origin/main (backup done):**
- `1412d2f` — the 800 GK questions + brief + validate/fix tools
- `ed269bf` — the review page + build script
Desktop and GitHub are in sync at `ed269bf`.

**IMMEDIATE NEXT STEP for the GK thread — one OPEN DECISION for Gustav:**
1. **Binary true/false rebalance** — STILL PENDING his go-ahead. 76–96% "true" in 7 files is
   exploitable on a ranked ladder. Fix = rewrite ~half the true claims to false, kept real/checkable,
   done SURGICALLY (agents return only the flipped binaries by id → splice programmatically → the
   ~600 non-binary questions never at risk → re-run validate-gk.mjs). He was asked; not yet answered.
2. Then Gustav reviews the 800 via `review-gk.html` (on his own time — "en annan dag").
3. Build the apply-back script once he has decisions to apply.
4. Source-verify the ones he approves (`verified:true`) before any ranked use — still owed for ALL 800.

Bigger-picture next steps (unchanged from the 07-25 game thread, still valid): the reveal moment
(parked till Gustav says go), sound port from `prototype/duel.html`, then share card → Supabase
async duel. And eventually: wire GK into a mode + add the `multiple_choice` format to the engine
(`arena/game/` scoring + hud) and to `tools/review.html`.

## ⇒ START HERE (next session pick-up)

**⚡⚡⚡⚡⚡ 2026-08-07 — LIVE 1v1 WORKS. `npm run dev --prefix arena` → Play → box 3 →
name → Create a duel → send the link.** Supabase project `plumbline` created and wired.
Read "Session log — 2026-08-07 (part 2)".

**GUSTAV HAS STILL NOT PLAYED ANY OF THIS.** Everything is verified by tests and browser
automation, never by a human. That is the next thing, and it outranks all building:
1. **Play the bot (mode 1)** — is the duel fun? Dials likely wrong: `MAX_TAIL_MS` 2000,
   `THINK_CEILING_MS` 9000, `RAISE_WINDOW_MS` 5000.
2. **Play a friend (mode 3)** — the actual alpha test.
3. Only then build more.

**Most likely thing to bite in a real playtest: the QUESTIONS.** Zero are `verified: true`,
`pickRounds()` filters on nothing, and the bank still contains questions its own derivation
rule rejects (the ants question is in there and CLAUDE.md names it as a canonical FAIL). If a
match serves three bad questions, that is the bottleneck — not the engine, not the netcode.

**Deferred, in rough order:** knockout camera fix (the fly-off goes to ±28 but the match
camera only covers ~±17, so the game's ONE win condition happens off-screen) → sound
(`prototype/duel.html` has a working assetless synth, never ported) → reveal choreography
(opponent's answer, 900ms silence, then truth on the same frame as the blow) → bot biases →
confidence 60/75/90 buttons instead of the 75%-default slider.

---


**⚡⚡⚡ 2026-07-25 — THE GAME ENGINE EXISTS AND THE LOOP IS PLAYABLE. Read
"Session log — 2026-07-25" first; it supersedes the 07-24 "immediate next step".**

Run it: `npm run dev --prefix arena` → localhost:5173 → Play → box 1.

**NEXT UP, in Gustav's stated order:**
1. **THE REVEAL MOMENT — explicitly PARKED until Gustav says go.** He has seen the current
   version (plain DOM fade) and deliberately deferred it. Do NOT start this unprompted. When
   he calls it: hitstop 60–90ms on a shared clock, trauma²-scaled screenshake with rotation,
   truth column landing on the same frame as the number, camera-as-shot. Build it alone to
   final quality (per the 07-24 frontend research brief).
2. **Sound** — `prototype/duel.html` already has a working assetless Web Audio synth
   (tick/slide/drop/hit/win/lose). Not yet ported. Cheap, big feel payoff.
3. **Knockout path VERIFIED live** (`[demo] match 1 — KNOCKOUT at round 7`). Still not
   eyeballed frame-by-frame: the fall-into-the-void animation and the knockout result card.
   Mode 2 logs a running knockout tally to the console — leave it running and watch.
4. Then: share card → invite-link async duel on Supabase.

**Question curation is DEFERRED by Gustav's explicit call (2026-07-25).** He will pass/fail
every question himself later, once the game has more work in it. Do not spend session time on
it. Known and accepted: the bank contains questions its own derivation rule REJECTS (a live
round served "how many ants are alive on Earth", named in CLAUDE.md as a canonical FAIL), and
nothing in the bank is `verified: true`, so none of it is ranked-legal yet. `pickRounds()` does
not filter on status — that filter is where curation will plug in.

---

**⚡⚡ 2026-07-24 — BUILDING STARTED. Superseded by 07-25 above, kept for context.**
Flipped from planning to building, and re-scoped around Gustav's reframe: **the game is
fundamentally two CHARACTERS getting physically knocked around by how wrong they were** — the
estimation just drives the physics. Characters/movement moved from PARKED → CORE. What now
exists and RUNS (`arena/`, Vite on 5173 via `npm run dev --prefix arena`):
- **Two blob duelists live in the real arena** (`arena/main.js`): gold = you/west (wears a hat),
  steel = opponent/east. Knockback = error: wind-up crouch, hop, squash/stretch, lean; a fatal
  blow throws you off the rim into the void. Procedural three.js — **no Blender needed for a blob.**
- **A shell UI** (`arena/index.html`) Gustav approved ("hell yeahh thats looking good"): landing =
  full-size slowly-spinning arena; 5-item navbar (X/Y/Z/W/D placeholders); a **Play** button →
  **3 placeholder mode boxes (1/2/3)**; clicking a box **zooms the camera into the real arena**
  (dist 56→30); ← back pulls out. The auto-knockback demo is switched OFF (`DEMO_ON=false`) —
  the UI drives the arena now. (All 3 boxes currently do the same thing: zoom. No game logic yet.)
- Throwaway movement testbed at `arena/blob-knockback.html` (bare stage, isolates the blob feel).

**THE STRATEGY (locked this session): SHIP FOR SIGNAL, don't polish.** Get a thin playable +
shareable slice in front of ~20 real people fast — that's the only real answer to "is this worth
it." Named Gustav's recurring pattern (start-for-money → doubt hits early, before any real
signal); the fix is cheap real-world signal, NOT more polish or quitting. Frame: a high-variance
lottery ticket that's genuinely fun to build. Motion fluidity is ~20% of its ceiling and
improvable, but it's the visual rabbit hole — **do NOT sink weeks into it now.**

**IMMEDIATE NEXT STEP:** make mode box **"1" actually start a round** — port the scoring from
`prototype/duel.html` (`fermiScore` / `brierScore`), show a DOM question/input/timer HUD over the
zoomed arena, and drive the blob knockback from the REAL error. That's the first playable slice
(solo vs a scripted/bot opponent). Then: HP over ~10 rounds → result + share card → thin
invite-link multiplayer on Supabase. Stay in Vite/three for the solo prototype; move to Next.js
only when accounts/networking arrive.

The 2026-07-23 3-category model and its open decisions (band scoring, launch wedge) are STILL
LIVE. Two research briefs were produced this session (Supabase realtime backend; frontend
game-feel/stack) — load-bearing conclusions captured in "Session log — 2026-07-24".

---

**⚡ NEW DIRECTION (2026-07-23):** focus pivoted OFF visuals/characters and onto game
mechanics + structure (Gustav's call — he tends to rabbit-hole on visuals). The big output is
a **3-category game model** (Common Knowledge / Reasoning-Estimation / Gamified-novel) — read
**"Session log — 2026-07-23"** below; it supersedes "characters" as the live thread. Top open
decisions: (1) the launch wedge — which category ships first, (2) band scoring (Option A?).
The scoring curve itself is settled and ready to build once those two are pinned.

**Where we are (visuals):** the arena VISUAL CONCEPT is done and Gustav-approved. It is a
concept prototype with SCRIPTED FAKE PLAYERS (glowing cells, not characters), no game
logic, no input, no networking. The look/feel/spatial-model is locked; the actual game
is not built yet.

**PARKED — CHARACTERS (was the next step; deprioritized 2026-07-23, not dead).** ⚠️ Ready Player Me (the original
plan) SHUT DOWN 2026-01-31 — Netflix acquired it and killed the public avatar creator + APIs; the
domain no longer resolves. Approach unchanged: load a rigged humanoid → drive it with Mixamo
animation clips (idle/walk/knockback/fall) → the lit-cell paths become real figures; only the avatar
SOURCE moves. Gustav surveyed the live stylized sources (Kenney / Poly.pizza / VRoid / Meshy /
Avaturn — full list in the 2026-07-22 log below) and did not like the look of any right now. He is
leaning toward a CUSTOM character, possibly built in BLENDER (maybe with Claude's help). Nothing
chosen yet. KEY ENABLER: Mixamo's auto-rigger accepts ANY humanoid T-pose mesh, so the character can
come from anywhere (Blender included) and still get the Mixamo animation library. The Blender route
needs the Blender MCP bridge connected first (currently NOT — see 2026-07-22 log).

**The flicker bug is FIXED (2026-07-22, confirmed on Gustav's machine — "no glitches").** Root
cause: NaN pixels sprayed fullscreen by the bloom pass. A single NaN fragment from a shader gets
blurred across the whole frame by UnrealBloomPass for ~one frame, then clears when the view
shifts — which is why it was intermittent, view-dependent, and SILENT in the console (never a
`context LOST` or `frame stall`, so the diagnostic split never fired and the research workflow
found nothing). None of the ranked hypotheses below (two-copies, dual-GPU, driver, TDR) was the
cause. Two NaN sources found and guarded in `arena/main.js`:
1. Floor grid shader divided by `fwidth()`, which can be 0 → `0.0/0.0` = NaN. Now `max(fwidth, 1e-5)`.
2. Beam / truth-column shader did `pow(1.0 - abs(dot(...)), n)` whose base can go slightly negative
   from float error → `pow(neg, n)` = NaN. Now `pow(max(0.0, ...), n)`.
Plus a NaN/Inf sanitize clamp on the floor colour before it reaches bloom. The context-loss and
frame-stall instrumentation is left in `main.js` as a tripwire in case anything regresses.

### The flicker bug — what's known (2026-07-21) — RESOLVED 2026-07-22
> **RESOLVED (2026-07-22):** the actual cause was NaN→bloom (see START HERE above). None of the
> causes ranked in this section was it — this is kept only as the investigation trail.

- **Baseline symptom:** intermittent ~0.1s near-fullscreen black flash while viewing/orbiting.
- **A bad fix made it WORSE, now REVERTED:** setting `EffectComposer` renderTarget1/2.samples=4
  (offscreen MSAA) caused full black screens for 3+ SECONDS = almost certainly Windows TDR
  driver resets from the added GPU bandwidth. That change is reverted; do NOT reintroduce
  MSAA-on-composer-target on this machine.
- **Leading baseline causes (unconfirmed, ranked):**
  1. TWO copies rendering at once — during the session both the Chrome tab AND the desktop
     app's embedded Chromium pane ran the same heavy scene on one GPU. The preview pane copy
     is now closed. This alone may have been it.
  2. Dozens of Vite hot-reloads each spawning a fresh WebGL context (Chrome kills oldest) —
     a dev-only artifact, gone in normal use.
  3. Dual-GPU laptop (Intel iGPU + discrete) switching adapters mid-frame — check
     `chrome://gpu`; if two GPUs, pin Chrome to one via Windows Graphics settings.
  4. Stale GPU driver + Chrome compositor under bloom load.
- **Cheap code-side hardening not yet tried if it persists:** lower `UnrealBloomPass` cost or
  DPR cap; guard the floor ShaderMaterial against NaN (fwidth edge cases); confirm no per-frame
  material recompiles. Try these only if the console says `frame stall`, not `context LOST`.
- Fixes already applied and kept: `frustumCulled=false` on the crowd + shard InstancedMeshes
  (they could blink out when arena center left the frustum); shards shrunk/pushed deeper.

## ⚡ THE RAISE — BUILT AND WORKING (2026-07-25)

Gustav chose it and closed the question: *"lets fix raise properly and keep it at that."*
**ONE outplay mechanic. Not two. Do not add the challenge or call-your-shot on top.**

### Gustav's correction, recorded because it was right
An earlier claim that the physical knockback is a structural differentiator was **overstated
and Gustav pushed back correctly**: it's presentation, not mechanics — nothing about the
knockback changes what a player *does* on a turn. A quiz game with a health bar is still a
quiz game. What actually differentiates Plumbline is the SCORING MODEL (scored on how wrong,
in orders of magnitude; confidence is part of the answer; un-googleable by construction).
Don't reach for the visuals as a design argument again.

### How it plays
1. Question, both answer, both lock in. **Nothing is revealed** — not the truth, not the
   opponent's answer, not their confidence.
2. A ~5s window opens. Either player may **Raise**.
3. Both raised -> round plays at 2x, no fold offered. Neither raised -> normal.
   Exactly one raised -> the other must **Accept** (2x) or **Fold**.
4. A fold does NOT score the round; the folder eats a fixed cost and the raiser takes nothing.
5. Then reveal and damage, at whatever stake resulted.

### Why it doesn't break the calibration claim (the load-bearing reason)
The bluff lives in the RAISE ACTION, never in the confidence slider. Brier stays a proper
scoring rule — honest confidence is still the score-maximising play — so the ladder keeps
measuring calibration. **Any future mechanic must preserve this.** If a mechanic makes
misreporting confidence profitable, it silently converts the ladder into poker.

The information structure that makes it interesting: at the window you know roughly how good
YOUR answer was but not theirs; they know theirs plus the single fact that you raised.

### Where it lives (decided)
**Everywhere, not ranked-only, and NOT tied to difficulty tiers.** Tiers control which
questions you get, not which rules apply (CLAUDE.md: tiers are "for morale, not fairness"). If
casual played by different rules, nobody practising there would be practising the real game.
Instead it's **hidden for a new player's first few matches** so the base loop is learned first
(`raiseEnabled` option on `createMatch`). The daily challenge is solo, so it has no raise.

### Numbers (tunable in `raise.js`)
- `RAISE_MULT` 2 · `FOLD_FRACTION` 0.25 of the format's damage cap · `RAISE_WINDOW_MS` 5000
- Fold cost: 750 fermi / 1,500 binary
- **Take point 63.9%** — accept unless you're more than ~64% sure you lost. `takePoint()`
  derives this; the maths is in the file. Both actions stay live at this value. Too near 50%
  and everyone folds constantly; too high and folding is never right and a raise is a free hit.
- Bot policy in `raise.js` (`botShouldRaise` / `botShouldAccept`): judges **its own answer
  only** — same information a human has. Raises when confident, bluffs ~12% scaled by skill.
  It never peeks at the opponent's answer or the truth; that would make it unbeatable rather
  than readable.

### Files
`arena/game/raise.js` (new, pure logic + bot policy) · `match.js` (PHASE.RAISE, `declareRaise`,
`respondRaise`, `settleRaise`, `baseDamage` kept separate from final `damage`) · `bot.js`
(`wantsToRaise`/`acceptsRaise` + `qualityOf`) · `hud.js` (window, offer, resolution banner) ·
`demo.js` (the ghost plays the raise too, so mode 2 exercises it) · `index.html` (styles).

### Verified live
Demo produced *"Both raised — this round played for double"* and the round scored at 2x.
**NOT yet observed: the FOLD path**, and a player-side raise (browser-automation latency
exceeds the 5s window, so I can't click in time — Gustav should test this by hand).
**KNOWN GAP: `tools/sim-balance.mjs` does NOT model the raise**, so the measured 8.3-round
average is now optimistic — doubled rounds will shorten matches somewhat. Re-measure before
tuning anything else.

---

## Session log — 2026-08-07 (part 3) — THE MERGE

⚠ **This session started on a STALE base.** Local `main` was at `f0081f0`, seventeen commits
behind `origin/main`. All of the 08-07 work below was built without the GK content run, the
binary cut, THE REVEAL, the two-phase camera, or the 08-06 raise fix. Discovered only when the
push was rejected. **Next session: `git fetch` and check before building anything.**

Consequences, all now resolved on branch `online-duel`:
- **The raise hang was fixed twice.** `50d843a` (08-06) fixed it in the HUD with an auto-FOLD;
  this session fixed it in the ENGINE with an auto-ACCEPT. **Gustav's auto-fold wins** — it is
  the version that can be explained to a player (*never take a hit you did not agree to*), and
  auto-doubling a round on someone who was not there to consent can end a match. The counter-
  argument is recorded in `raise.js` so it is not re-litigated: folding is a certain loss, so a
  dropped frame now costs real health, and accepting is the percentage play by the take point.
  Bounded-and-explicable beat optimal-but-surprising. The DECISION moved into the engine
  (`OFFER_TIMEOUT_CHOICE`); the HUD bar is display-only.
  **Balance note: matches got LONGER** (8 → 11 rounds in the soak) because a fold deals
  `FOLD_FRACTION` instead of a doubled round. Re-measure before tuning anything.
- **THE REVEAL survived intact and won.** This session had moved `applyDamage` into the engine
  on a 900ms timer, which would have pre-empted the charge/verdict beats. The choreography
  applies damage itself, inside the arena's contact-frame callback, so the number, the shake
  and the launch are one instant — that frame-accuracy is the whole point. The engine's timer
  is now a **liveness backstop at 8s**: `applyDamage` is idempotent, so the view wins and the
  backstop only fires if the view is broken, torn down or absent.
- **`pool` adopted** — `createMatch` passes it to `pickRounds`, so online duels can pick the
  reasoning or GK bank the same way the bot modes do.
- **The "Duel a Friend" card was already there, marked `locked` / "coming soon".** Unlocked and
  wired to the lobby.
- Their `lastMatchOpts` replay fix kept over this session's (it restarts the same MODE).
- `pickRounds` defaults to **fermi only**, so the per-format work here (bot `FORMAT_MS`,
  binary/higher-lower HUD paths, the 2:1 damage caps) is correct but largely dormant.

**Re-verified after the merge:** 27/27 engine assertions, 11/11 two-client wire assertions,
clean Vite build. The only test that failed was this session's own assertion that an unanswered
offer ACCEPTS — updated to assert FOLD.

---

## Session log — 2026-08-07 (part 2) — LIVE 1v1 OVER THE WIRE

**Mode 3 is a real online duel.** Host creates a room, sends a link, friend opens it, both
play the same questions at the same time and see each other lock in. Verified in two browser
tabs and by a two-client headless test against the real Supabase channel.

### Gustav's calls
- **LIVE, not a challenge link.** An earlier recommendation to build the cheap async
  "ghost" version (record your match, friend plays your recording) was **rejected**:
  *"it should basically be live match, he should see when i answer and vice versa."* Correct
  call — watching each other answer IS the tell mechanic, and a recording only half-delivers
  it. The recorder/ghost idea is dropped, not parked.
- Alpha's purpose is to find out whether the game is fun before investing in rank/accounts.
  Gustav explicitly accepted iterating on engine and logic as it goes rather than pre-planning.

### The architecture, and why it is this small
**There is no game server.** Scoring is closed-form and deterministic (CLAUDE.md: no AI in
scoring), so two clients given the same seed and the same pair of answers compute
byte-identical damage without consulting anyone. Supabase is a **message pipe**, not a
referee. Three message kinds: `answer` (+lockMs), `raise`, `response`.

**Proved, not assumed** — the headless two-client test asserts both sides independently
computed damage **2846 vs 2846**, mirrored losers, and mirrored scores.

### Built
- **`arena/game/net.js`** — Supabase client, room codes (no 0/O/1/I/L), invite link, the
  channel and the handshake. Joiner repeats `hello` until answered, because channel
  subscription has no ordering guarantee and a one-shot hello that lands early is a silently
  dead room. Host replies to every hello but starts once.
- **`createRemoteOpponent`** in `opponent.js` — note how much smaller it is than the bot: no
  timers, no policy, no opinions. It forwards. It feeds the peer's actions IN via
  `receiveOpponent*` and puts the local player's actions OUT by listening to `local_action`.
- **`local_action`** event on the engine — everything the player just did, in wire form. Kept
  deliberately SEPARATE from `you_locked`/`you_declared`, which are information-free so a
  local bot can react to your pacing without ever seeing your choice. A future opponent
  cannot accidentally read what it must not know by listening to the wrong event.
- **`timings.autoNextMs`** — online matches advance themselves. There is no shared Next
  button, and two players clicking independently would drift apart within a round.
- **Lobby UI** (mode box 3 → "duel a friend"): name field, Create a duel, copyable link,
  waiting state. `?m=CODE` in the URL jumps straight to a prefilled join screen.
- `newSupabaseClient()` alongside the singleton — two clients in one process (a test driving
  both sides) must not share, because supabase-js returns the same channel object per topic
  and the second subscriber inherits the first's already-subscribed channel and throws.

### Supabase project — CREATED
**`plumbline` · ref `erhdrdpqpzhtdrwjbqjr` · eu-north-1 (Stockholm) · free tier.**
URL `https://erhdrdpqpzhtdrwjbqjr.supabase.co`. Publishable key is inlined in `net.js` with a
`VITE_SUPABASE_URL` / `VITE_SUPABASE_KEY` env override, so a fresh clone and a Vercel deploy
both work with no setup. **No tables, no RLS, no schema** — broadcast only. Nothing is stored.
⚠ Free-tier projects PAUSE after ~a week idle. A link sent on Friday can be dead the next
weekend. Both of Gustav's older projects are INACTIVE right now for exactly this reason.

### Verified
- **11/11 two-client wire assertions** against the real channel: handshake, shared seed, name
  exchange, same question drawn, locks crossing both directions, identical damage, mirrored
  losers, lock times intact.
- **27/27 engine assertions still green** after the refactor.
- **Two live browser tabs**: host created room `HUEE3`, joiner opened `?m=HUEE3`, both landed
  in the same match on the same question, rails read GUSTAV vs FRIEND, and the raise window
  showed `you 27.5s · Friend 15.2s`. Build clean.

### KNOWN AND ACCEPTED FOR ALPHA — do not build a ladder on this
- **Each client reports its own answer and its own time.** Two friends cannot meaningfully
  cheat each other; anyone with devtools could. 
- **The whole question bank, answers included, is in the JS bundle.**
- **No reconnect.** Close the tab and the match is gone. Presence-leave surfaces "your
  opponent left" and returns to the lobby.
- No rematch button online (it would need both to agree).
- The fix for the first three is one job: questions move server-side and a Postgres function
  becomes the referee. `net.js` carries this warning in its header.

---

## Session log — 2026-08-07 — THE OPPONENT ANSWERS ON ITS OWN CLOCK

Gustav's calls this session (asked as design questions, answered before any code):
1. **Reveal order** — the opponent's answer lands FIRST, then a beat, then yours, then the
   truth. The feeling wanted is *"that's way off… isn't it?"* then confirmation or humiliation.
   **NOT BUILT YET** — this is step 5.
2. **Opponent presence** — you must see that they haven't answered yet, and see when they do,
   **with the time taken**. Built.
3. **Both locked with time left → advance immediately.** No dead air. Built.
4. **The Raise stays the only outplay mechanic**, but the bot gets human biases so it thinks
   badly rather than rolls dice badly. Biases NOT built (step 7); the belief layer they'll
   hang off IS built.
5. **Next push = the duel moment**, not Supabase, not the draft, not the post-match card.

### What was built (steps 1 and 2 of the plan)

**1. The opponent is now asynchronous.** It used to fabricate its answer *synchronously at the
instant the player submitted* (`drawBotAnswer` called from inside `submit`). There was no
opponent to watch and nothing to wait for — the game rolled a dice the moment you committed.
Now the answer is drawn at `round_start`, held privately, and only the FACT of being finished
is published after the bot's own thinking time.
- New events: `opponent_locked` / `you_locked`, both carrying `{ ms, waiting }`.
- New state: `state.pending {you,opp}` and `state.lockMs {you,opp}`. The round resolves in a
  new `resolveRound()` only when both are true. `submit()` now COMMITS your half and returns
  null while the opponent is still thinking.
- `PHASE.LOCKED` is real at last — it was set and overwritten one statement later, and the
  `locked` event had no subscribers.
- **This is multiplayer refactor step 2.** The engine no longer cares *who* the opponent is:
  a bot on a timer and a human over a wire look identical to it.

**2. Timers moved out of the view and into the engine.**
- **THE HANG IS FIXED.** The offer branch (opponent raised, you must Accept/Fold) had *no
  clock at all* — `hud.js` cleared the only running timer when the offer arrived and nothing
  replaced it. A player who never clicked left the match parked in `PHASE.RAISE` forever.
  `OFFER_WINDOW_MS = 3500` now runs in the engine.
- **An expired offer defaults to ACCEPT, not fold.** Folding costs a guaranteed 25% of the cap,
  so fold-on-timeout charges a certain price for a dropped frame; accepting is also the
  percentage play by the 63.9% take point. **Inaction must never be the strategically
  distinctive choice** — if timing out beat acting, the optimal line becomes "stall".
- Both windows are engine-owned; the HUD bars are display-only. A clock is a RULE.
- All engine timers live in one `timers` Set; `destroy()` and `endMatch()` cancel every one.
  Same for the HUD's own beats (the reveal's `applyDamage` timeout and the Next button), which
  previously survived teardown and leaked into the next match on "← back".

**3. The bot forms a BELIEF about its own answer** (`bot.appraise`, called once per round).
Deliberately NOT the true quality: `belief = trueQ × insight + (1−insight) × hunch`, insight
0.45 novice / 0.70 steady / 0.85 sharp. Everything downstream — when it locks, whether it
raises, whether it folds — reads this one number, so the bot holds one consistent opinion.
- **This fixed a real information leak.** `wantsToRaise`/`acceptsRaise` called `qualityOf()`
  directly, handing the bot its TRUE answer quality — strictly more than a human has at the
  same moment. The bot was quietly cheating at the raise. It is now weaker and readable.
- A bot that knows exactly how good its answer was is both unbeatable and *unreadable* — there
  is no tell to read, only a verdict. It must be able to lock fast and be wrong.

**4. Bot pacing — measured, and a bug caught live.** `pace` is per-preset and **orthogonal to
skill** (Tessellate 0.75 hasty/weakest, Meridian 1.25 deliberate/strongest) so "locked quickly"
never collapses into "is good".
- **Caught in the browser:** reading time scaled unbounded off prompt length, so a 53-word
  question produced a **12-second opponent** — the player locked at 3.0s and watched a static
  card for nine seconds. Fixed with `READ_CAP_MS` 2400 and `THINK_CEILING_MS` 9000.
- Swept 20,000 draws for three properties at once: median ~5s, enough spread to carry
  information, and few enough draws pinned to the ceiling that "locked in · 9.0s" doesn't
  recur visibly. Landed on `THINK_SIGMA` 0.28 → **median 4.9s, p10 3.3s, p90 7.5s, ~3% clipped**,
  and now flat across prompt lengths (was 12s at 53 words, is 4.7s).

**5. HUD.** `Vega is thinking…` → `Vega locked in · 3.2s`; a `locked in at 2.0s — waiting for
Vega…` strip when you commit first; both lock times carried into the raise window
(`you 2.9s · Vega 8.9s`); a drain bar on the offer window; `no call = accept` stated on the card.

**6. `main.js`:** "Play again" called `startMatch(MODES[1])`, passing a FUNCTION where the
options object goes. It worked by accident (destructuring a function yields undefined for every
key, so `createMatch` fell through to defaults that happened to match mode 1) and would have
broken silently the moment mode 1 gained a real option. Now `MODES[1]()`.

### Verified
- **27/27 headless engine assertions green** (harness in the session scratchpad; it stubs only
  the question bank via a Node loader, same principle as `sim-balance.mjs`, and plays the HUD's
  role by calling `applyDamage`/`next` itself).
  The load-bearing one: a **zombie player who submits answers but NEVER touches the raise
  controls plays a full 7-round match to knockout**, with all 3 offers auto-accepting. That is
  the exact scenario that used to hang.
- **Live in Chrome**, full sequence recorded: `Vega is thinking…` (t=3.0s) → `locked in at
  2.0s — waiting for Vega…` (t=6.0s) → raise window with `you 2.0s / Vega 7.0s` (t=11.0s) →
  reveal (t=17.0s). Vite build clean.

### 7. THE WAIT CAP (Gustav's call, added after seeing the 12s bug)
> *"the bot can never answer more than 2 seconds after you, and it can answer before you.
> and then just make like a randomizer with that."*

`MIN_TAIL_MS` 300 / `MAX_TAIL_MS` 2000 in `match.js`. The opponent may finish whenever it
likes BEFORE you — that half is untouched and the tell there is fully honest. But the instant
YOU commit, `capTheWait()` brings its lock forward to a random 0.3–2.0s if its own draw was
going to land later. It only ever SHORTENS a wait; a draw already inside the tail stands.

**Accepted trade-off, recorded so it isn't rediscovered as a bug:** when the cap bites, the
lock time you're shown is partly an artifact of when *you* locked rather than pure
deliberation. It stays honest whenever the opponent finishes first, which at a ~5s median is
the common case against a player who actually reads the question. Waiting is pure dead air —
you have decided, nothing changes on screen — so it was worth paying for.

Measured over 14 matches with the player answering at ~250ms: worst wait **1,609ms**, spread
357–1,609ms, never same-instant.

### Known / deliberately not done
- **Rounds are longer now** — bot think (~5s median) plus the 5s window, plus 3.5s when an
  offer happens. Against an ~8-round match that is real added length. Watch it in playtest;
  `RAISE_WINDOW_MS` 5000 → 4000 is the first dial if it drags.
- **The raise-latency tell is PARKED** ("Vega raised · 0.4s in"), Gustav's call — he wants to
  play some games first before deciding whether a second tell is wanted at all (one may be the
  right number; two tells is a solved puzzle). Deliberately NOT faked: the bot decides at the
  instant the window opens, so it has no latency, and an invented number would be read as
  information while being noise. Full build note sits at the `raise_offered` emit in
  `match.js` — derive latency from `botBelief` exactly as `thinkMs` does, declare on that
  timer inside the window, report the real figure. The lock timer is the working template.
- `applyDamage()` is **still called by the HUD**, not the engine. Fine locally, impossible
  server-authoritative. It's step 5's job (damage lands on the truth frame).
- `tools/sim-balance.mjs` still does not model the raise, so 8.3 rounds remains optimistic —
  and now also ignores the belief change to the raise policy. Re-measure before tuning.
- Not committed.

### ⚠ GUSTAV HAS NOT PLAYED THIS YET (as of 2026-08-07)
Everything above is verified by 27 headless assertions plus one live browser run of the
pre-wait-cap build. **The wait cap itself was never seen in a browser** — the Chrome extension
lost host permission mid-verification and I stopped rather than keep retrying. The cap's
numbers are simulated timing, not eyes on a screen.
**First thing next session: Gustav plays a few rounds.** The dials most likely to need taste
rather than measurement, in order: `MAX_TAIL_MS` (2000), `THINK_CEILING_MS` (9000),
`RAISE_WINDOW_MS` (5000).

### Files touched this session
`arena/game/match.js` · `bot.js` · `raise.js` · `hud.js` · `demo.js` · `arena/index.html` ·
`arena/main.js` · `session-state.md`

---

## Design discussion — 2026-07-25 — DRAFT (pick/ban) + DUEL OUTPLAY MECHANICS
### ⚠ NOTHING HERE IS BUILT INTO THE GAME YET. Gustav asked for this to be written
### down to read later. `categories.js` / `draft.js` exist but are wired to NOTHING.

### Scope (Gustav, confirmed)
Topic categories are for **COMMON-KNOWLEDGE mode only**. Reasoning-estimation is just one
mode and is NOT topic-split — its natural axis is the kind of chain (arithmetic vs
structural/trend, per CLAUDE.md), and most topic questions (music, literature) fail the
derivation rule outright, so topic-splitting the reasoning ladder would create categories
that can't legally be filled.

### The 8 proposed categories
Earth & Geography · Life & Nature · Science & Technology · Space & Astronomy ·
History & Civilisation · Society & Economy · Culture & Arts (music/film/literature/art/
language) · Sport & Games.

### Gustav's draft proposal (2026-07-25) — ADOPT THIS SHAPE
> each player bans one sector · then **3 random sectors are offered to each player** ·
> each picks 1 of their 3 · **questions alternate between the two chosen sectors**

Two properties that make it better than either pure ban or pure pick:
1. **The randomised offer breaks specialisation.** You can't reliably steer into a
   favourite because you only see 3 at random, so no category has to sustain a dedicated
   specialist forever.
2. **Alternating guarantees you face the opponent's sector for half the match.** You can
   never fully dodge what you're weak at, so the ladder keeps measuring general judgment
   rather than speciality.

**OPEN EDGE CASE — not yet decided:** what happens if both players pick the SAME sector?
Then it's 100% that sector. Either allow it (it's a nice "we both want this" moment) or
re-roll the second picker's offer. Needs a call.

### ⚠️ CORRECTION — the "pick costs 8x more content" claim was WRONG
An earlier claim this session that pick-style drafting multiplies the content bill by the
number of categories (9,960 vs 1,245 questions for 30 days) was **badly overstated**. It
came from a worst-case model — "one player picks one category and plays ONLY that forever" —
which no real draft produces. Total consumption is FIXED by how much people play; drafting
only changes the DISTRIBUTION across categories.

Measured, `node tools/sim-draft.mjs` (20,000 matches, deliberately skewed player taste):

| model | hottest category | concentration | hottest cat needs, 30 days |
|---|---|---|---|
| ban-only | 15.6% | 1.2x uniform | 194 |
| **Gustav's 3-of-3** | 23.1% | 1.8x uniform | **288** |
| free-pick | 29.8% | 2.4x uniform | 372 |

Total bank for 30 days is **1,245 in every model**. Drafting is AFFORDABLE. Gustav's
instinct was right and the earlier objection was wrong.

**The real lesson is different: do NOT author evenly across categories.** Under Gustav's
model the tail is barely played — society 5.7%, culture 2.1%, sport 0.9%. Authoring Sport
questions nobody draws is wasted effort under the fairness rule (every question needs a
human source-check). Two consequences:
- **Launch with 4–5 categories, not 8.** The bottom three absorb under 9% combined.
- **Author proportional to real play**, learned from telemetry, not evenly up front.

### Content reality check
Existing bank is 317 questions, but it was authored mostly under the DERIVATION RULE — it
is largely reasoning-mode material. The genuine common-knowledge bank is **closer to empty
than to 317**, so `tools/category-coverage.mjs` numbers are an upper bound and an overcount.
Burn rate: 8.3 rounds/match × 5 matches/day = **42 questions/day per engaged player.**

### GeoGuessr is not the right comparison
Gustav asked how many images GeoGuessr has. No reliable figure found and none invented;
their coverage is 107 countries, all derived from Google Street View. The number isn't the
point — GeoGuessr **samples** a corpus someone else maintains and expands for free, while
Plumbline **authors** every question and then a human must verify it against a real source.
Different content economy entirely.

---

## ⚡ THE CHALLENGE MECHANIC — the sharp problem, and three ways out
### (this is sections "3 and 4" Gustav asked to be saved for later reading)

**Gustav's proposal:** player A answers blind; B sees A's estimate and either gives their own
estimate or "challenges" (claims it's too low/high). His own note: *"en riktning är ett mycket
svagare påstående än en siffra, så utdelningen ska vara mindre. men det roliga är vad den gör
med confidence-skalan, den blir plötsligt ett signalvärde som kan ljuga."*
His two worries: (a) B has information superiority, (b) it breaks the confidence scale.

### Worry (b) is correct and has a precise name: PROPER SCORING RULES
**Brier is a proper scoring rule.** Defining property: *your expected score is maximised by
reporting your TRUE probability.* This is not a nice side effect — it is the entire
mathematical justification for scoring calibration, and the reason a ranked result is
defensible rather than a matter of nerve.

The moment stated confidence ALSO functions as a signal that changes the opponent's decision,
it acquires strategic value separate from its scoring value, and optimal play can involve
misreporting. At that point Brier is still proper **as a formula** but no longer proper **as
played** — the equilibrium moves off honesty, and the ladder quietly stops measuring
calibration and starts measuring poker. That directly contradicts CLAUDE.md's positioning
("calibration", "good judgment"), and it is very hard to walk back once a ladder exists.

Gustav's proposed patch (1 challenge each per round) reduces the FREQUENCY but not the
STRUCTURE — it makes the corruption occasional rather than constant.

**The structural fix: separate the bluffing channel from the scored channel.** If what you
bluff with is not what you're scored on, both survive intact.

### Option A — THE RAISE (recommended)
Straight from backgammon's doubling cube, the canonical mechanic that adds huge strategic
depth without touching how the underlying game is scored.
> Both players lock answers BLIND. Before the reveal, either may **Raise** — doubling the
> round's damage. The opponent must **Accept** (round plays at 2x) or **Fold** (take a small
> fixed hit; the round doesn't score).
- **Zero asymmetry** — both lock blind, both may raise. Gustav's information-superiority
  worry never arises rather than being patched.
- **Brier untouched.** Confidence stays honestly scored; the bluff lives in a separate action.
- **The maths is solved.** Backgammon's take point is ~25% (a 1:3 risk/reward ratio), so this
  can be TUNED rather than guessed.
- **Creates reads** — "he raises every time on geography." That's the duel texture wanted.
- **Fits the arena physically** — the truth column could visibly escalate.
- Cheapest of the three to build and the easiest to explain to a new player.

### Option B — the challenge, restructured so it can't corrupt confidence
Keep the asymmetry, but **confidence is never visible pre-decision**. B sees A's NUMBER only.
B may answer normally, or Challenge ("too high"/"too low"). A correct challenge takes a modest
FIXED amount; a wrong one costs the same — matching Gustav's own "utdelningen ska vara mindre".
Alternate who answers first each round to even the seats.

### Option C — "call your shot" (the floor)
Before answering, optionally declare *"I'll be within 2x."* Correct = bonus, wrong = penalty.
Self-imposed risk, no opponent modelling, no bluffing. Simplest, least outplay.

**Ranking for what Gustav asked for: A > B > C.**

### Built for this discussion (WIRED TO NOTHING — scaffolding only)
- `arena/game/categories.js` — taxonomy + tag→category classifier. Returns `null` rather than
  guessing on ties: a miscategorised question inside a picked category is a broken promise to
  the player. **89 of 317 are unclassified and need a human pass.**
- `arena/game/draft.js` — pick/ban state machine. Runs `ban` / `ban-pick` / `pick`, alternating
  seats with the pick order swapped so neither seat has a structural edge. Smoke-tested.
  **Does NOT yet implement Gustav's 3-of-3 random-offer shape** — that's the next step.
- `tools/category-coverage.mjs` — bank distribution vs the taxonomy.
- `tools/sim-draft.mjs` — category consumption share per draft model (the table above).

---

## Session log — 2026-07-25 — THE GAME ENGINE (mode 1 is playable end to end)

Built the engine and wired it to mode box 1. Verified in Chrome: question → timer → answer →
reveal → damage → next round runs, all three formats render, scoring matches `duel.html`.

### Architecture (the load-bearing decision)
`arena/game/` is **pure engine — no three.js, no DOM**. It emits events; the arena and the HUD
subscribe. That's what lets the same rules later drive a server-authoritative Supabase duel
without a rewrite.
- `scoring.js` — `fermiScore` (5000·e^−|Δlog10|) and `brierScore` (5000·(1−2·(p−o)²)) ported
  VERBATIM from `prototype/duel.html` so the numbers stay the ones Gustav reviewed. Plus
  `offByLine()` ("off by 29.6× high" — the share-card money line) and damage→cells mapping.
- `questions.js` — imports the real bank (285 after de-dupe: 120 fermi / 105 binary / 60
  higher-lower / seed-batch-01). Round selection round-robins formats and caps any tag at 2 per
  match — template diversity is a hard constraint, not a preference. Seeded RNG throughout so a
  match is replayable from a seed (the replay link is a product requirement).
- `bot.js` — 3 presets on one skill dial. **Emits ANSWERS, never scores**, through the identical
  scoring path, so swapping in a real opponent is a transport change not a rules change. Fermi
  error is drawn from a normal in LOG space (σ 1.45 decades novice → 0.25 sharp).
  KNOWN GAP: the bot is *unbiased* (errors centred on truth). Real humans are systematically
  biased — they anchor, they undershoot compounding quantities. A Maia-style per-question-type
  bias would make it feel like it thinks badly rather than rolls dice badly. Not urgent.
- `match.js` — state machine (idle→question→locked→reveal→round_end→match_end), clock, HP,
  death, share grid. Withholds the answer field from the question object until reveal, mirroring
  the RLS rule the real backend needs.
- `hud.js` — DOM card over the arena. Text/input NEVER in WebGL.

### Locked design call (Gustav approved 2026-07-25)
**Position is cumulative — distance from arena centre IS the health bar.** Blobs do NOT reset
between rounds. Round loser eats `|scoreYou − scoreOpp| × multiplier` (×1/×1.5/×2 by round) and
is driven that much further out; reaching the rim = fall into the void = match over.
Consequence Gustav accepted: **only the loser moves each round.** The rejected alternative was
both blobs knocked by their own raw error — more active, but stops being a duel.

### NO ROUND CAP — one win condition only (Gustav, 2026-07-25)
**You play until one duellist goes over the rim. There is no round limit and no points
decision.** Originally shipped with an 8-round cap + "most HP wins" fallback, inherited
unthinkingly from `prototype/duel.html` and grafted onto the rim model without reconciling the
two. Gustav caught it: *"you cant win unless opponent is knocked outside?"* — correct, and the
cap was removed.
`SAFETY_ROUNDS = 30` in `match.js` is **NOT a game rule** — it's a backstop against a
degenerate match that can never resolve (two players answering identically deal 0 damage
forever). If it fires, `endedBySafetyCap` is set and a console warning prints. It should never
fire in practice.

### Balance is now MEASURED, not guessed — `tools/sim-balance.mjs`
`node tools/sim-balance.mjs [rounds] [maxHp] [trials]`. Imports the REAL scoring and REAL bot
(only the question bank is stubbed — scoring never reads the prompt, only the answer), so it
cannot drift from the game. Enabled by moving `rng` out of `questions.js` into `rand.js` so the
bot can be imported without dragging in the JSON bank.
Results, 8,000 matches, steady vs steady, 10k HP, uncapped:
- **100% end in a knockout. Average round 6.1. 98% done by round 11. Nothing past round 13.**
- With the old 8-round cap: 92.1% knockouts, 7.9% points decisions — and in those the "winner"
  was only ahead of an opponent with 15% of the floor left. So the cap was deciding almost
  nothing, which is why removing it cost only 0.3 rounds of average match length.
**CORRECTION for the record:** an earlier claim in this session that knockouts "may be rare
enough that most players never see it" was WRONG and unmeasured — it was inferred from four
screenshots sampled every 10–20s on ~12s rounds. Verified live afterwards:
`[demo] match 1 — KNOCKOUT at round 7 | you 0 vs opp 8123`. Measure before asserting.

### World scale — now fixed to real units (Gustav's call)
Small knockbacks were invisible (a close round ≈ 300 dmg ≈ 0.34 cells ≈ a few pixels). Fix was
**shrink the characters**, not amplify the motion: `ARENA_DIAMETER_M = 50`, `BLOB_HEIGHT_M = 1.0`
in `main.js` derive `BLOB_SCALE`. **Change `BLOB_HEIGHT_M` to resize the characters; nothing else
needs touching.** Hop heights deliberately NOT scaled — they read as bigger arcs on a small body,
which is what made small hits legible. Match camera pulled in to (0,7,25)→(0,−4.5,0), framed to
cover the full floor width so a fatal fly-off happens on screen.

### Round timers — SCALED TO PROMPT LENGTH (revised after Gustav playtested, 2026-07-25)
`timeLimitFor(q)` in `match.js` = **words × 400ms + 5000ms**. Flat timers were wrong: Gustav
hit a 3-sentence prompt that took ~8s just to READ out of a 14s round.
**The original anti-cheat reasoning was partly wrong and is corrected here.** Short rounds were
justified as beating the copy-paste-into-an-LLM loop — but READING TIME PUNISHES ONLY THE
HONEST PLAYER. A cheat doesn't read the prompt, it selects and pastes it. Charging reading time
against the answer clock made the game harder for real players and no harder for a cheat. Per
CLAUDE.md the bar is "credible, not perfect" — tune the clock for the player first.
Dials: `READ_MS_PER_WORD` (400) and `ANSWER_MS` (5000).
WATCH FOR: binary/higher-lower need TWO interactions (pick a side, then set confidence) but get
the same 5s answer budget as typing one number. If the slider feels rushed, `ANSWER_MS` should
become per-format. Related: if everyone leaves the slider at its 75% default the calibration
signal dies — replace it with three one-tap buttons (60/75/90).

### Damage model — REBUILT (Gustav playtested and caught a real bug, 2026-07-25)
**The bug he hit:** 8,000 HP, one confidently-wrong binary, **16,000 damage, instant death.**
Two stacked faults:
1. **The formats were never on the same damage scale.** Fermi scores 0..5000 → max gap 5,000.
   Brier is SIGNED, −5000..+5000 → max gap 10,000. So a yes/no question dealt exactly 2× an
   estimate for no design reason — an artifact of one formula being signed and the other not.
2. **A single round could exceed the whole health pool** (max was 10,000 gap × 2 multiplier =
   20,000 vs a 10,000 bar), which makes the cumulative-position mechanic meaningless.
NOTE for future reference — three terms that got conflated and confused everyone including me:
**score** (what a player earns) ≠ **gap** (difference between the two) ≠ **damage** (what the
loser takes). Gustav's "max is 5k" was right about the SCORE. Damage was the gap, then doubled.

**The model now:** normalise each format's gap to 0..1, curve it, scale by a per-format cap.
- `MAX_GAP` = { fermi 5000, binary/hl 10000 } — the honest range of each formula
- `DAMAGE_CAP` = { fermi 3000, binary/hl 6000 } — Gustav's numbers. The 2:1 ratio is KEPT
  deliberately: being confidently wrong on a binary should hurt ~2× a sloppy estimate. Both sit
  under MAX_HP so nothing one-shots a full bar.
- `DAMAGE_CURVE` = 0.5. **Do not remove this.** Max gaps are rare, so a LINEAR map left the
  ordinary round doing ~10% of a bar and matches ran 16.5 rounds. An exponent below 1 lifts the
  middle of the range without touching the ceiling.
- **Multiplier is now FLAT (×1).** Gustav: *"i dont want dmg to increase as rounds go on doesnt
  make sense."* `multiplier()` kept as a function returning 1 so callers don't change if
  revisited. The ×N chip is gone from the HUD.

**Measured (8,000 matches, `node tools/sim-balance.mjs 40 10000 8000`):**
average damage 2,001/round · largest single round 5,814 (58% of a bar) · 100% knockouts ·
**average knockout round 8.3**.
Dead end worth not re-walking: lowering MAX_HP to shorten matches REINTRODUCES one-shots (at
3,000 HP a 5,631 round is 188% of the bar). The curve is the right lever, not the health pool.

### Number entry — `arena/game/parse.js` (2026-07-25)
Gustav: typing raw zeroes for large Fermi answers is unreadable and error-prone — and an
off-by-one-zero typo is a full decade of error in a game scored on decades.
- **Accepts magnitude shorthand**: `2m`, `2 million`, `500k`, `1.5b`, `2e6`, `2 000 000`.
  Deterministic lookup table + one regex, ~25 lines. NO NLP, NO embeddings — for the same
  reason scoring has no AI: a disputed ANSWER PARSE damages trust exactly as much as a
  disputed score. (Gustav asked directly whether this needed vectors. It does not.)
- **Autofills space-separated thousands as you type** — the player never types a separator.
  `GROUP_SEP` is a single constant if commas are ever wanted instead.
- **Echo line under the field** reads back the parsed value + magnitude label
  ("2 000 000 litres · 2 million"), so a mistyped magnitude is caught BEFORE lock-in.
- **English short scale ONLY.** Swedish *biljon* is 10¹² but English *billion* is 10⁹ — a
  silent 1000× locale mismatch would be catastrophic on a ladder scored in magnitudes.
- **Comma disambiguation**: a lone comma followed by 1–2 digits is a decimal point (`1,5` →
  1.5, the Swedish convention Gustav uses); anything else is a thousands separator and is
  discarded (`2,000` → 2000). Nobody groups thousands in twos, so the rule is unambiguous.
- 15/15 parser cases pass; re-run the check in the 2026-07-25 log if `parse.js` is touched.

### Bugs found and fixed while testing
- **The reveal card covered the entire arena** — it grew downward and swallowed the screen, so
  the knockback (the whole point) was invisible. Now the card SHRINKS on reveal: input controls
  removed outright, question collapses to 2 dimmed lines, capped at 56vh.
- **Two camera systems fought for `camera.position` every frame** — the shell's zoom dolly and
  the broadcast cut. Dolly now yields while `camAnim` is active or controls are disabled.
- `cutToShot()` generalised to take a pos/target so the match shot differs from the demo shot.
- Health rails were invisible against the halo ring (brightest thing on screen) — own backing pill.

### Demo / attract mode — mode box 2 (added 2026-07-25)
`arena/game/demo.js`. Two bots duel each other on the REAL arena, forever. **Not a separate
fake path** — it drives the same `createMatch()` engine with a second bot standing in for the
player, so real questions, real scoring, real cumulative knockback. If the demo looks wrong,
the game is wrong. It doubles as a physics soak test.
- Preset pairing rotates each re-rack (`presets[n%3]` vs `presets[(n+2)%3]`, which can never
  collide), so the attract loop isn't the same duel twice.
- Beats: 2.2–4.2s "thinking" (always clamped to beat the clock — a timeout would read as a
  bug), 4.2s to sit in the tableau after damage, 5.2s after the result before re-racking.
- The demo bot reads the answer from `match.state.question`, NOT from the public question
  object — the engine's withhold-until-reveal rule stays intact.
- `hud.js` gained `opts.spectator`: same card and same events, but inputs are replaced by a
  pulsing "both duellists are answering…" strip, no Next button (the driver advances), no
  share/replay buttons on the result card. `opts.youName` labels the left rail with the bot.
- Verified: 3 full matches cycled cleanly, no console errors, cumulative knockback plainly
  visible (a losing blob walks steadily toward its rim over a match).

### Still rough (known, not yet fixed)
- Reveal is a plain DOM fade — PARKED by Gustav, see START HERE.
- No sound.
- Fatal fly-off and the result card have not been observed running.
- Testing note: browser-automation round trips exceed the 14s timer, so a bot-driven test will
  time out mid-round. That is the harness being slow, not a bug — the timeout path scores
  correctly (binary no-answer = 2,500 = brier at p=0.5).

## Session log — 2026-07-24 — BUILDING: blobs in the real arena + shell UI

Flipped from planning to building. Gustav pushed back (correctly) on earlier "it's nearly a
playable game" framing: the scoring/timer/reveal exist only as code in `prototype/duel.html`, he'd
never seen them run, and the visuals he HAD seen looked bad. Re-grounded honestly.

### Gustav's reframe (the load-bearing product shift)
The game is **two characters physically knocked around by how wrong they were**; estimation drives
the physics. Consequences:
- Character + movement is now CORE, not parked polish.
- **Cosmetics (hats/skins) are a monetization lever.** Technical enabler: rig the character with
  **named anchors (head, hands) from day one** — skip that and every future cosmetic needs manual
  refitting (the thing that kills solo-dev cosmetic catalogues).
- On his "5000 hp = 5000 incremental bounces" worry: the granular position mapping is the EASY
  part (position is a float — effectively infinite resolution); 1 HP is sub-pixel, so per-HP
  bounces are pointless. Right model: damage dealt **per round** (a visible animated lurch),
  cumulative position = total HP lost, off the rim = dead. That's what got built.

### Built this session
- **Blob character, procedural three.js** (no Blender). Pipeline explained: a Blender character
  carries into the game as one **`.glb`** (mesh + materials + rig/armature + clips in one file);
  three.js loads it; POSITION is driven by game code, LIFE by bones/procedural; cosmetics parent
  to bone anchors. **Blender MCP is NOT connected this session** (tools absent — matches the old
  "bridge never finished" note), so procedural is the path until a custom non-blob character is
  wanted.
- **Blobs integrated into the real arena** (`arena/main.js`, additive — arena dressing untouched):
  `makeBlob()` (body/eyes/mitts/optional hat; hierarchy char→facing→bodyPivot so squash scales
  from the ground and the hat rides the head), plus `knockBlob` / `homeBlob` / `updateBlobs`.
  Wired into the existing demo's error values; a fatal blow makes the blob fall into the void
  (replaced the abstract sphere `spawnFaller`, now unused).
- **Shell UI** (`arena/index.html` overlay + `main.js` wiring): `DEMO_ON=false`; landing spins at
  full size (dist 56); navbar 5 placeholders; Play → 3 mode boxes → click zooms to dist 30; back
  pulls out. A camera dolly was added to the frame loop (lerps toward `targetDist` while
  auto-rotating).
- **Tooling:** all 3D prototypes now served by the arena's own Vite (`npm run dev --prefix arena`,
  5173). Movement testbed lives at `arena/blob-knockback.html`.

### Research produced this session (2 background agents — value is in these takeaways)
**Backend (Supabase realtime duel):**
- Transport = **Broadcast**, specifically **"Broadcast from the Database"** (a Postgres trigger
  calls `realtime.broadcast_changes()`). **Postgres IS the game server** — RPCs (`join_queue`,
  `start_round`, `submit_answer`) + triggers do the authoritative writes; Presence only for
  liveness; AVOID Postgres Changes (doesn't scale). Dissolves the "no persistent server" problem.
- **Server-authoritative timing** without a server: round writes `server_started_at = now()`;
  `submit_answer` computes elapsed server-side; client-claimed time is never trusted. Matches the
  "credible not perfect" anti-cheat bar.
- Matchmaking = one RPC with `FOR UPDATE SKIP LOCKED`. The opponent's answer is **RLS-gated until
  reveal** and the questions table is never directly client-readable — cheating blocked at the DB.
- Invite links / **async challenges** (two solo runs over a frozen `question_ids` set + a compare
  card) need NO realtime and are the cheapest first ship. Bots via `pg_cron`-scheduled answers,
  casual-only. **Free tier fits a few-hundred-user beta; the first wall is 200 concurrent realtime
  connections** (not messages/DB). Riskiest unknown: broadcast-from-DB latency — measure first.
- **Thinnest V1:** invite-link live duel (no matchmaking/bots/ranked), or async first (even cheaper).

**Frontend (game feel / stack):**
- **2D and 3D are the same game at two fidelities** — the arena's radial-error floor == the 2D log
  axis. Don't choose; layer. DOM game shell + arena as the persistent 3D stage behind it.
- **Build the REVEAL moment first, alone, to final quality** before breadth. Juice = sequencing,
  not decoration: silence before impact, 60–90ms hitstop (share one clock with the shader),
  trauma²-scaled screenshake WITH a little rotation, shadow-before-object, camera-as-shot.
- Stack: **GSAP** (now 100% free incl. all plugins) for the reveal timeline; Motion for the shell;
  keep text/input in the DOM (never WebGL); keep the reveal moment OUT of React (no setState mid-
  animation). NumberFlow for ticking numbers; `@vercel/og` for share images.
- **Share card:** the viral vector is a **plain-text/emoji grid** (Wordle's real trick) carrying
  the "off by 29.6×" money line; plus an OG image and a deterministic **replay link**.
- The 2D prototype's navy+brass skin IS the AI-slop fingerprint — the mechanic was never the
  problem; commit to the arena's violet/gold world.

### Housekeeping / caveats
- Two background dev servers were left running (Vite 5173; a redundant python `http.server` on
  8777) — harmless, die on shutdown.
- Blobs don't cast shadows (arena never enabled `shadowMap`; left as-is given the flicker history).
- `.claude/` is untracked (local Claude Code dir) — not committed.
## Session log — 2026-07-23 (content run) — RECOVERY + FORMAT EXPANSION

**Recovered a lost batch.** A prior session (`ae47e0f5`) fanned out 7 Sonnet agents to generate
binary questions but NEVER wrote them to a file — output lived only in that session's context and
vanished when it closed (this is what Gustav saw "disappear"). Recovered all 105 from the subagent
transcripts on disk and filed them as `content/questions/questions-binary.json` (ids binary-013..117,
tiers 33/43/29). **Lesson, now a hard rule: generation runs MUST write to a file as they go, never
return-only.** The new run below does exactly that.

**Format expansion (this run).** Gustav's steer: a whole mode of pure yes/no is repetitive, and he
correctly spotted higher/lower is mechanically the same as binary (same Brier scoring). So we widened
formats. Generated 180 new questions via 6 file-writing agents, all held to the derivation rule,
global-by-default, template-diverse:
- `content/questions/questions-numeric.json` — **120 Fermi / type-a-number** estimates (num-001..120,
  tiers 34/52/34). THIS is the format that actually adds variety + is the reasoning moat.
- `content/questions/questions-higher-lower.json` — **60 comparison** duels (hl-001..060, tiers
  19/24/17).
- 16 total questions auto-flagged `review-carefully` from the agents' own honesty: `borderline-derivation`
  (lean on a memorized magnitude), `arguable-winner` (contestable comparison margin — fairness risk),
  or `time-sensitive` (margin drifts with the calendar). Each keeps its original id in a `gen_id` field.
- Review pages (self-contained, data embedded, open straight into the A/R/S flow):
  `tools/review-batch-02.html` (binary), `tools/review-numeric.html`, `tools/review-higher-lower.html`.
  `review.html` was patched to render the new `higher_lower` type.

**Bank now:** seed-batch-01 (32 mixed) + 105 binary + 120 numeric + 60 higher/lower = **~317 questions**
toward Gustav's ~300 starting target for the estimation mode. All `verified:false`, `status:draft` —
none ranked-eligible until source-checked per the fairness rule.

### Confidence-bet scoring — explained to Gustav (was a gap in his mental model)

Binary/higher-lower isn't a bare YES/NO — you pick a side AND a confidence %, scored by Brier:
`5000 · (1 − 2·(p − outcome)²)`, range [−5000, +5000]. Worked table (confidence in your pick →
points if right / if wrong): 50%→ +2500/+2500 · 60%→ +3400/+1400 · 75%→ +4375/−625 · 90%→
+4900/−3100 · 100%→ +5000/−5000. So confident+right = max reward, confident+wrong = max punishment
(10k swing), ~75% is where being wrong starts to cost. This is the calibration skill and it's
ungameable (no confidence level is free money). The review tool shows the flat answer only because
you're judging questions, not playing — the confidence layer is a play-time mechanic.

## Session log — 2026-07-23 — GAME STRUCTURE (the big one)

**Focus pivot (Gustav's call).** Deliberately steered OFF visuals/characters this session —
Gustav: "i have a tendency of getting hooked on visuals and ui so i want to focus on the real
engine this time." This session was pure game-design / product thinking: *what IS this game.*
Characters/Blender is PARKED (not dead — see 2026-07-22 log).

### The headline output: a 3-category game structure (Gustav's model)

The project is no longer "a Fermi estimation duel." It's a duel platform with **three main
categories, each its own thing, walled off so it never becomes a soup:**

1. **Common Knowledge** — factual/trivia questions, "closest answer wins" numeric format (e.g.
   birth years, dates, quantities). SUB-CATEGORIES (History, Science, Geography, …), each with
   its OWN rank, PLUS an overall Common-Knowledge rank. Short timers.
   ROLE = **acquisition** (wide, accessible, mass-appeal front door). Market caveat: this is a
   RED OCEAN (Trivia Crack, Sporcle, HQ) — accessible but not a differentiator on its own.
2. **Reasoning / Estimation** — the original Fermi + binary + weird out-of-the-box stuff.
   Longer timers (you need time to derive). ROLE = **the moat / the brand** — this is the
   "real and empty" niche the research identified, i.e. the actual opportunity. It's what makes
   this "for how you think" and not "just another trivia app."
3. **Gamified / novel** — least defined, most novel, potentially the eventual MAIN SELLING
   POINT / the thing people share. Home for the outwit mechanics (pick-from-bank, below),
   higher/lower duels, bluff/economy ideas. Deferred, but flagged as possibly-the-star.

**Per-category role overlay (keep in head):** CK = acquisition, Reasoning = moat, Gamified =
virality. Different jobs → different timers, different cheat postures, different content.

### Key design principles established this session

- **The real wall is "dispute-proof vs not," NOT "ranked vs casual."** (Correction to an earlier
  oversimplification.) Multiple RANKED ladders are fine — chess has bullet/blitz/rapid. Anything
  symmetric + verifiable-answer + formula-scored can be its own ranked ladder. Only subjective/
  asymmetric content (free-write outwit) is barred from ranked.
- **Timer length is a PER-CATEGORY lever — both anti-cheat AND feel.** Common Knowledge → very
  short (3–5s): recall is instant if you know it, so extra time only helps cheaters; short timer
  = anti-cheat + fun buzzer feel. Reasoning → longer: you need time to derive.
- **Anti-cheat standard is "credible, not perfect"** (already in CLAUDE.md; reaffirmed as the bar
  that makes trivia-ranked acceptable). Short timer kills ~99% (casual manual Googling). A
  purpose-built bot (OCR→LLM→autotype) beats any timer — but nothing stops those on any trivia,
  so the defence there is STATISTICAL DETECTION, which is *easier* in trivia: human knowledge is
  spiky (nail some, whiff others), so perfect + fast + broad-domain = obviously a bot. Trivia is
  easier to cheat AND easier to detect → roughly cancels. Rankable with eyes open.

### Trivia questions — the debate and where it landed

Gustav raised: "what year was Hitler born, closest wins" — viable? He suspects concrete factual
questions may be MORE broadly appreciated than the weird estimation stuff he started with.
- Verdict: **viable as a game, probably more popular, but raw single-fact trivia** (a) measures
  recall not reasoning (off-brand for a "how you think" product), (b) is culturally biased (a
  global ladder on Western-history facts hands geography/education edges — *worse* than the
  US-centric estimation problem, because you can't reason your way into a fact you don't know),
  and (c) is the most cheatable content that exists. → Belongs in the **Common-Knowledge**
  category, NOT the reasoning ladder. Consistent with the CLAUDE.md derivation rule.
- **The bridge format (important):** fact-ANCHORED but reasoning-SHAPED / compound questions.
  Example: "How many years before the first Moon landing was Hitler born?" (1969 − 1889 = 80).
  Needs two facts + arithmetic → not a single lookup, cheat-resistant, and rewards partial
  knowledge. Keeps the satisfying "I sort of know this" feel while restoring a reasoning chain.
  CLAUDE.md already reserved a "common-knowledge ladder" for exactly this instinct.

### The pick / "weaponize the bank" mechanic (gamified-category seed)

Gustav's "make your opponent's question" idea, refined into something that survives ranked:
- You DON'T write your opponent's question — you PICK it from the verified bank (hit them where
  they're weak, choose the brutal tier). Outwit fantasy intact, every question still fair/verified.
- Gustav's extension: both players see the same pool (e.g. 4 questions); each picks which one the
  opponent must answer.
- **Fairness fix (required):** since players then answer DIFFERENT questions, raw scores aren't
  comparable. Score each answer as a **percentile vs everyone who has ever faced that question**,
  then compare the two percentiles. Makes "I fed you your weakest" a real, fair edge.
- Deeper later: a limited number of "hard picks," a confidence-bet economy, drafting. The kind of
  thing that could make category 3 the standout.

### Scoring engine recon (did NOT build yet — pivoted to structure first)

The scoring curve is already prototyped and consistent across `prototype/duel.html`
(`fermiScore` / `brierScore`, ~line 308), `prototype/reveal.html`, and the "decided" duel format:
- **Fermi:** `5000 · e^(−err)`, err = |log10(guess) − log10(answer)|. Spot-on 5000 · 1 order 1839
  · 2 orders 677 · 3 orders 249.
- **Binary:** `5000 · (1 − 2·(p − outcome)²)`, range [−5000, +5000].
- **Damage** = score gap × round multiplier (×1 r1–2, ×1.5 r3–4, ×2 r5+).
- **ONE OPEN QUESTION (band scoring):** SCHEMA.md says "inside accept_range = full marks"; the
  prototype ignores the band and scores pure exp from the single answer value. Recommended
  **Option A** (band = full marks; err measured from the nearest band edge, 0 inside) as the
  fairness-safe choice, with the corollary that ranked bands must be TIGHT (≤ ~½ order wide) or
  good players perpetually draw. NOT YET CONFIRMED by Gustav — decide before building the engine.
  (Explained orders-of-magnitude + the band trade-off to Gustav in plain English this session.)

### Ideas parked / noted (don't re-derive next time)

- **Bots for cold-start** — needed to fill matchmaking when few real players are online. For
  estimation, NO real AI required: a bot of skill S answers with an error sampled from a
  distribution that narrows as S rises. Deterministic, free, on-brand. Triples as matchmaking
  filler + practice/onboarding opponent + a way to calibrate the rating curve *before* real
  players exist.
- **Friend-challenge links** (async, Wordfeud / Chess.com style) — the viral/distribution loop.
  Explicitly LATER, just noted.
- **Higher/lower** guessing duel — clean (symmetric, verifiable) → ranked-eligible.
- **Bounded percentage** answers — still on the table.

### OPEN DECISIONS (for next session)

1. **The launch wedge — which category ships first.** Can't build all three at once; the content
   bottleneck multiplies per category. Recommendation: lead the BRAND with Reasoning/Gamified
   (the empty-niche moat = the actual opportunity), use Common Knowledge as the wide accessible
   on-ramp. Do NOT lead with CK alone (red ocean = "just another trivia app"). Gustav's call.
2. **Band scoring** — confirm Option A vs pure-exp (above), then the engine is unblocked.
3. Whether/when to graduate this 3-category model from session-state into CLAUDE.md — it's the
   kind of "locked product decision" that belongs there, once actually locked.

## Session log — 2026-07-22

**Git + offsite backup (DONE).** The repo had zero commits — captured the full working state as the
initial commit (`d4d786d`), then created a PRIVATE GitHub repo and pushed. Remote:
https://github.com/Chonegyrame/Plumbline (local/remote verified in sync). Future saves: just
`git commit` + `git push` (GitHub sign-in cached via Windows Credential Manager, won't re-prompt).
Two-folder quirk this session: it opened with cwd = `jobb saker` and plumbline as an ADDED working
directory — so run git/npm against the plumbline path explicitly, or open plumbline on its own next
time for a clean session.

**Flicker bug — FIXED (`1a1a75b`).** Root cause NaN→bloom (full writeup in the RESOLVED section
above). Guarded two shader NaN sources in `arena/main.js` (floor `fwidth` divide; beam/column `pow`
of a possibly-negative base) plus a sanitize clamp before bloom. Confirmed on Gustav's machine ("no
glitches"). Note for future graphics debugging: the in-app browser preview pane could NOT reproduce
it — it runs hidden/throttled with a 0×0 canvas and screenshots of heavy WebGL time out, so
GPU-visual bugs must be tested in Gustav's real Chrome.

**Characters — researched, direction left open.** RPM dead (above). Live stylized sources surveyed so
we don't re-research next time:
- Kenney "Blocky Characters" (kenney.nl) — CC0, rigged, Wii/Mii-blocky.
- Poly.pizza (poly.pizza) — free low-poly people, GLB/FBX.
- itch.io low-poly character packs — free, rigged, various body types.
- VRoid Studio (vroid.com) — free desktop app, make-your-own stylized avatar (anime-leaning), VRM/GLB.
- Meshy / Tripo (meshy.ai) — AI text→3D character, then auto-rig.
- Sketchfab — browse "stylized rigged character" (mind per-model licenses).
- Avaturn (avaturn.me) — realistic selfie→GLB, Mixamo-compatible (if realism is ever wanted).
Gustav didn't like any of these looks right now → leaning toward a CUSTOM character in Blender.
BLENDER-PATH PREREQUISITE: the Blender MCP bridge is NOT connected (addon not installed; known
Win11 + Blender 5.1 timeout issue). It must be set up before any "Claude builds it in Blender" work.
Gustav has Blender 5.1 installed.

## MAJOR PIVOT — visual direction is now the 3D light colosseum

Gustav rejected both 2D prototypes ("standard AI slop") and the BOB & WIRE flat direction.
Reference he supplied: GeoGuessr's 3D-avatar + glossy game-UI XP screen. The build that
finally landed: a procedural Three.js floating arena — **he approved it enthusiastically.**

Live prototype: `arena/` — Vite + Three.js. Run: `npm run dev --prefix arena` (port 5173,
launch.json name "arena"). All procedural, zero art assets, ~700 lines.

**The arena:** floating platform in a violet void, grid floor, three stepped crowd tiers
(~2,700 instanced silhouettes, twinkling phone lights, deliberate empty seats), a 360° LED
ribbon board between tiers 1–2 (canvas texture, scrolling player names — future ad space),
a banderoll band between tiers 2–3, floodlight masts, halo rings, light beams, dust, stars.
Exposure tuned to Gustav's pick (brighter than my instinct — his call, it works).

**THE SPATIAL MODEL (locked, Gustav's design):**
- **Truth ALWAYS lands dead center.** The plumb line falls plumb. Fixed, symmetric stage.
- **The arena floor is an ERROR space, not a value space.** One cell = half an order of
  magnitude of error. Gustav's insight: a shared value-axis reads as favouring whichever
  side truth lands on; what matters is the DIFF between players' errors.
- **You own the west half, opponent the east.** The center blast knocks each player outward
  into their own half — distance thrown = own error. Gap between the two = round result.
- **Persistence:** locked answers stay lit (gold = you, steel blue = opponent), truth cells
  pulse red until the next round wipes. Red is truth-only — magenta was dropped as the
  opponent colour because bloom made it indistinguishable from red.
- **Death = knocked past the rim** and falling into the void below the floating island
  (Gustav's idea). Fatal knockback simply doesn't stop at the edge. Demo: first cycle after
  load always shows one death fall; ~28% of cycles thereafter.
- Over/undershoot direction is NOT shown in the arena (only magnitude); it belongs in the
  HUD (e.g. "truth 55,000 — you said 8,000, 6.9× under"). Optional ▲▼ badge later.
- Value-line info (actual numbers) lives in HUD + LED ribbon, not floor geometry.
- **Broadcast camera (locked):** the game is watched fighting-game style, never first-person.
  Each round the camera cuts to THE SHOT — side-on, you always left, opponent always right,
  truth column center — holds through blast + tableau (~5s), then releases to free orbit
  between rounds. Implemented and verified in the demo. Gustav confirmed he understands and
  approves the model.

**Demo loop (every ~10s):** round wipe → 0.9s hold → red truth column slams center (stands
~5.5s, slow burn-off) → shockwave ripple → both players blasted outward cell-by-cell →
marks sit readable until next wipe.

**Next agreed step: characters.** [⚠️ Ready Player Me shut down 2026-01-31 — see START HERE for the
pivot to Mixamo/Avaturn.] Approach unchanged: load a rigged humanoid (`.glb` or FBX) in Three.js →
Mixamo clips (walk/idle/knockback/fall) → the lit-cell paths become actual figures. The avatar must
use the standard humanoid rig Mixamo targets.
Blender's role deferred to cosmetics only (custom hats etc. on the head bone). Blender MCP
bridge currently NOT connected (addon not installed; known Win11+Blender 5.1 timeout issue).

## Earlier session log (2D era — mechanics still canonical, aesthetics superseded)

## What this is

Plumbline — a web-first 1v1 reasoning/estimation duel game. "GeoGuessr, but for how you
think." Two players get the same question, estimate an answer, and are scored on how close
their reasoning got them. Ranked ladder, hidden-until-earned rating, shareable result card.

See `CLAUDE.md` for the locked product decisions.

## Session log — 2026-07-21

### Research (completed)

Ran 5 parallel Sonnet research agents covering the market, competitive landscape,
monetization, competitiveness psychology, and scoring feasibility. Output is a full
viability brief published as an artifact:
https://claude.ai/code/artifact/bf901a22-5c5d-49ea-af39-360956f83ea3

Load-bearing conclusions:

- **The niche is real and empty.** Estimation/calibration tools exist (Quantified Intuitions,
  The Estimation Game, Metaculus, Manifold) but are microscopic — the flagship calibration
  trainer gets ~90 visitors/month. Nobody has attached a ranked duel + status + streamer loop
  to estimation. That intersection is the whole opportunity.
- **The genre monetizes hugely with a competitive status loop** (GeoGuessr ~$45M/yr at ~40%
  margin; Chess.com ~$150M/yr, 88% subscriptions) and **dies without one** (HQ Trivia, QuizUp —
  massive engagement, no money model, both dead).
- **Subscription, not ads.** At small scale subscription earns ~7× more per user. Ads only
  matter above ~100M MAU. Threshold for "real money" is roughly 100K engaged MAU.
- **Never claim to measure or improve IQ.** Lumosity paid a $2M FTC settlement for that
  framing. Elevate survived by rebranding to "cognitive fitness" and avoiding the word.
- **Biggest risk is distribution/cold-start**, not product. Share-card and watchable duels
  are core V1 scope, not polish.
- **Scoring feasibility:** numeric/Fermi and yes-no-with-confidence are GREEN (closed-form,
  no AI). Free-text is YELLOW (hybrid embedding + LLM judge, launch unranked). EQ/video is
  RED (no defensible ground truth). Question generation is the permanent bottleneck.

### Decisions locked (by Gustav, this session)

- Platform: **web-first**. Stack: **Next.js + Supabase** (free tiers, $0 infra through beta;
  no self-run backend — cost was the deciding factor).
- Monetization to pursue: **subscription-led, ads as a later free-tier-only layer**.
- **EQ mode dropped from beta** entirely.
- **Scoring must not depend on AI.** Confirmed this is satisfied: V1 (Fermi + binary) is pure
  arithmetic — log-scale error and Brier score. Embeddings only arrive with free-text in a
  later, unranked phase.
- Every question must have a defined right answer. Refined to: Fermi answers are **a sourced
  value plus an accepted band**, never a bare number.
- Difficulty tiers scale with rank — noted this is for **morale, not fairness** (both duellists
  see the same question, so difficulty is symmetric; tiering exists so beginners don't churn).
- Question bank target: **~1,000 for beta**, generated then human-approved by Gustav.

### Built this session

```
plumbline/
├── CLAUDE.md                          locked product decisions + fairness rule
├── session-state.md                   this file
├── .gitignore
├── content/
│   ├── SCHEMA.md                      question schema, rules, scoring definitions
│   └── questions/seed-batch-01.json   32 seed questions
└── tools/review.html                  zero-dependency review tool (A/R keyboard flow)
```

- **Question schema** defined: id, type, tier, prompt, unit, answer, accept_range,
  answer_bool, reasoning, source_note, source_url, verified, status, tags, review_note.
- **Fairness rule** written into CLAUDE.md: nothing enters the ranked pool without a checked
  `source_url` and `verified: true`. Draft questions are casual/unranked only.
- **Seed batch 01**: 32 questions (20 Fermi, 12 binary; tiers 1/2/3 = 8/15/9). Validated —
  no duplicate IDs, no Fermi answer falling outside its own accept band.
- **Review tool**: loads a batch, approve/reject/skip by keyboard, captures reject notes,
  displays live accept rate, exports the reviewed JSON.

### Known caveats

- **All 32 questions are `verified: false` with `source_url: null`.** Answer values were
  written from model knowledge and have NOT been source-checked. Approving a question means
  "good question," not "confirmed number" — two separate gates by design.
- **Three questions were deliberately planted as rejects** to test the review gate, tagged
  `review-carefully`: `fermi-020` (Empire State paint — facade area is unsourceable),
  `binary-007` (blue whale tongue vs elephant — answer flips on male vs female elephant),
  `binary-008` (lungs vs tennis court — contested in the literature, 70 m² vs 100–140 m²).

## Phase 0 results — Fermi half reviewed, 2026-07-21

Gustav reviewed the 20 Fermi questions in chat (convention: no comment = acceptable).

**Rough accept rate: ~30% strong, ~60% usable.** Mid-range → tune generation before scaling.
This is the good outcome: the tuning target was identified in one batch rather than after 800.

**The finding — the derivation rule.** Every rejected question failed the same way, and it is
now written into `CLAUDE.md` as the primary editorial standard: inputs must be common
knowledge or player-estimable; questions hinging on a single memorized magnitude are trivia
wearing a lab coat and belong in the (later) common-knowledge mode.

- Liked: F-010 (total human mass), F-013 (lifetime drinking water), F-020 (paint), plus the
  uncommented F-001/002/004. All are chain-of-estimable-inputs questions.
- Rejected: F-019 (McDonald's, "bad"), F-017 (cars — googleable), F-011 (piano tuners, too
  specific), and unease about F-005 (ants) / F-006 (trees) / F-007 (DNA) as knowledge-gated.
- Lukewarm: F-008, F-009, F-012, F-014, F-016, F-018.

**Planted-reject outcome:** Gustav *liked* `fermi-020`, which was flagged as a plant. Both
were right — it is an excellent question with no defensible answer. This validated the
two-gate design (good question and verifiable answer are independent) and is now documented
in CLAUDE.md as a corollary. `binary-007` and `binary-008` not yet reached.

**Anti-cheat raised by Gustav** (prompted by F-017 being trivially googleable). Conclusion
written into CLAUDE.md: an LLM does Fermi well, so question design cannot defeat cheating —
short round timers (15–25s) are the primary defence, plus symmetry, high-rank statistical
detection, and accepting that casual play runs on good faith.

**Still pending:** Gustav is reviewing the 12 binary questions. Assessment offered and
accepted: the binary/confidence mode may be the *stronger* format — comparison questions
(e.g. B-004, paper stack vs ISS) draw only on common knowledge, resist search because nobody
has written that specific comparison down, and score with Brier, which is ungameable.

## Phase 0 results — binary half reviewed, 2026-07-21

**Binary accept rate: ~3 clear keeps of 12, ~50% salvageable. Combined batch ≈ 30% strong.**
Confirms "tune generation before scaling," now with four concrete levers.

- **Keep:** B-001 (stars vs sand), B-004 (paper stack vs ISS), **B-010 (concrete since 2000 —
  rated best question in the whole batch)**.
- **Maybe:** B-002 (LA — but it collapses to one division), B-005 (Texas/Manhattan — works but
  very US-niche), B-011 (Sun's mass — wants a banded answer, see below).
- **Reject:** B-003 (gold in oceans — gated on knowing gold dissolves), B-007 (planted; Gustav
  agreed it is weak, suggested a more obvious contrast e.g. blue whale heart), B-008 (planted;
  "bad"), B-009 (third "people fit inside X" — template fatigue), B-012 (**broken, see below**).

### B-012 was genuinely defective — not a taste call

`binary-012` (grain of sand closer in mass to a bacterium or a human) is ambiguous *and* had a
wrong answer key. On a log scale sand sits 9 orders above a bacterium but only 7.8 below a
human, so it is closer to the **human**; on a linear scale it is obviously closer to the
bacterium. The shipped answer said "bacterium" while the reasoning text spelled out 7.8 < 9 and
concluded the opposite. Ambiguous scope + contradictory key is the exact failure mode that
destroys trust in a ranked ladder. Caught by Gustav reporting confusion. Rule added to
CLAUDE.md: both endpoints of any "closer to" comparison must be unambiguous.

### New findings written into CLAUDE.md

1. **Two legal archetypes** — arithmetic chains and structural/trend chains. B-010 established
   the second one; Gustav rates it highest.
2. **The acceleration trap** — best archetype-2 questions are ones where "recent dominates" is
   *wrong*. Canonical: "are more than half of all humans who ever lived alive today?" (No, ~7%.)
3. **Global by default** — batch 01 was heavily US-centric; flagged by Gustav as handing US
   players an unearned edge. Now a hard generation constraint.
4. **Template diversity** — a hard constraint, not a preference. Repetition is what killed
   HQ Trivia.

### Open format proposal: bounded percentage answers

Gustav proposed multiple choice for B-011 (options 3 / 24 / 81 / 99%). Counter-proposed and
pending his decision: keep the intent but ask for the percentage as a **typed number**, scored
on error. Preserves the full ordering, removes the 25% guessing floor (guess-luck is variance
indistinguishable from skill on a ladder), avoids answer-key debate. Cost: one new answer type
(bounded 0–100, linear or log-odds error rather than log-error) in the scoring engine.

## Duel format — decided 2026-07-21

**Relative-damage HP model, adapted from GeoGuessr Duels.** Both players answer the same
question simultaneously; the worse answer takes damage equal to the score gap.

- Round score: `5000 × e^(−err)` where `err = |log10(guess) − log10(answer)|`.
  Spot on 5000 · 1 order off 1839 · 2 orders 677 · 3 orders 249 · 4 orders 92.
  The curve shape matters: perfect→10×-off costs 3161 points, but 3-orders→4-orders costs
  only 157. Precision at the top decides duels; flailing at the bottom doesn't differentiate.
- Damage = score gap × round multiplier (1.0 rounds 1–2, 1.5 rounds 3–4, 2.0 rounds 5+).
- Binary rounds use Brier and may go **negative** — a confidently wrong answer hands over a
  huge swing. Intentional: overconfidence is the flaw the game exists to punish.

**Key consequence: relative damage dissolves the difficulty-fairness problem.** A brutal
question that leaves both players two orders off does almost nothing. You only bleed when the
opponent reasoned better on the same question at the same moment. Difficulty tiering is now
purely about whether a round *feels* fun — enforced by the scoring rather than by curation.

**Modes (Gustav chose 10 rounds):**
- **Standard** — 10 rounds, ~20,000 health. Ranked. Ten rounds is the typical length; death
  before round 10 is real but uncommon. Health bar for feel, round count for measurement.
- **Blitz** — 5 rounds, ~10,000 health. Quick/casual.

## Post-MVP candidate: the skip ("safe") mechanic

Gustav's idea, explicitly flagged as not-for-initial-build. Bail on a question and take a
fixed damage amount instead of playing it.

**Why it fits:** recognising that you have no basis for an estimate *is* the skill — knowing
what you don't know is metacognition, the purest form of what the game claims to measure. It
is thematically load-bearing, not merely a comfort feature.

**The calibration that decides it:** set the cost at roughly the **median damage of a bad
round** (~2,000). Cheaper and skipping becomes the dominant strategy and the game turns into
a skip-management puzzle; more expensive and nobody uses it. At the median it functions as
**insurance, not escape** — expected damage unchanged, tail risk capped. Limit to 1–2 per
duel so it stays a moment rather than a habit.

**Deeper variant for later — range answers.** Let players submit `[low, high]` instead of a
point estimate: narrow range = high reward / high risk, wide range = guaranteed small score.
Continuous "safeing" with no button, and literally how professional calibration training works
(90% confidence intervals). Makes the real skill legible — good players' ranges contain the
answer at the rate they claim. **Cost:** slower to enter under a 20s timer and harder to grasp
in a first game. Verdict: skip button for fast modes, ranges as an advanced/ranked variant.

## Content bottleneck math

At 5 rounds/duel, 1,000 questions = 200 unique duels. A tester doing 5 duels/day burns
25 questions/day and exhausts the bank in ~40 days. 1k is right for closed beta, thin for
public launch. Curation is a permanent standing cost, not a launch task.

## Build phases

- **Phase 0 — validate the question pipeline (CURRENT, awaiting Gustav's review).**
- **Phase 1 — question schema + review tooling.** Done.
- **Phase 2 — scoring engine.** Pure functions, unit-tested. Log-error + Brier. No AI.
  Can be built in parallel — has no dependency on the question bank.
- **Phase 3 — duel loop.** Next.js + Supabase realtime, matchmaking, rounds, hidden rating.
- **Phase 4 — share card + spectator view.** The distribution engine.

## What comes next

1. Gustav reviews seed batch 01 and reports the accept rate + what he rejected and why.
   - 60%+ → scale toward 1,000 questions
   - 35–60% → tune generation first
   - under 35% → generation approach is wrong, fix before producing more
2. Source-verify approved questions (`verified: true`) before any ranked use.
3. Build the scoring engine (Phase 2).

## Open questions

- Final product name ("plumbline" is a working name).
- Duel format: rounds per duel, timer length, HP-style or cumulative points.
- Whether the daily challenge (free-tier funnel) ships with V1 or immediately after.
