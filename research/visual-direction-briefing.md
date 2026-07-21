# PLUMBLINE — VISUAL DIRECTION & TOOLING BRIEFING

---

## 1. THE VERDICT

**Art direction: BOB & WIRE — the hanging workshop.** Unanimous across three independent judges (32/40, 30/40, 31/40 — no other direction won a single panel).

You play as a **Bob**: a weighted plumb-bob character with a face, hanging on a string, clamped onto a taut measuring line. That line is the logarithmic scale. Gravity is the physics and the theme — a plumb line finds truth by hanging perfectly still, so a calibrated guess hangs dead-vertical and a panicking one swings. The true answer is a red iron weight that falls out of frame and **hits the line**, sending a travelling wave that physically flings the worse player off it. The distance you get thrown *is* the damage number.

It won because it is the only direction where **the avatar and the game mechanic are the same object**. The Bob's nib is what marks your guess. That means the cosmetic you sold is on screen at the single highest-attention frame of every round — which is the entire precondition for a cosmetics economy working at all. HIGH STRIKER explicitly parks its characters at the *sides* so they don't occlude digits. OCHE's portrait bust never touches the lane. ERRATA declines a character almost entirely. ASSAY BENCH sells you an inanimate brass clamp with no face.

Second: cosmetic slots fall out of the object's own geometry (knot, string, nib, body, finish). Every slot has exactly one anchor point and one z-order. **Registration** — the thing that actually kills solo-dev cosmetic catalogues, where item 40 no longer lines up with the rig — is solved structurally instead of with cleanup labour. Item 60 costs what item 6 cost.

**One structural amendment, adopted from the runner-up analysis: the axis runs VERTICAL.** A plumb line hangs. Values increase downward, the red weight falls down the column and strikes, the shockwave travels down the line and throws the Bobs off it laterally. This is thematically exact (the product is named after a hanging instrument and will finally look like one), it inverts the horizontal number line every competitor uses, and critically it makes **portrait mobile the native orientation** — which is a full second art pass and second reveal choreography that three of the five directions had to budget for and this one now doesn't.

**Core tool: GSAP.** Not a game engine. Not Rive (yet). Not Pixi, Phaser, Three or Babylon.

GSAP went **100% free including every formerly-paid Club plugin on 2025-04-30** when Webflow took over — SplitText, Flip, DrawSVG, MorphSVG, Physics2D, InertiaPlugin, GSDevTools, ScrollSmoother. Verified: `https://gsap.com/pricing/`, npm `gsap@3.15.0` published 2026-04-13, zero dependencies, all nine plugin files confirmed present in the public tarball. This is the single most consequential fact for this project, because SplitText + Flip + Physics2D + GSDevTools are *precisely* the four tools this direction needs, and eighteen months ago they cost $149/yr.

**Correction to carry forward:** the widely-quoted "26.7 KB gzip" is the npm main entry only (core + CSSPlugin). Plugins are separate imports. Measured from the tarball: SplitText 3.6 KB, Flip 9.5 KB, MorphSVG 9.3 KB. **Budget ~40 KB gzip** for core + SplitText + Flip. Never import `dist/all.js` — that's 185 KB gzip. License is not restriction-free either: `https://gsap.com/standard-license` bars using GSAP to build a competing visual animation builder. Irrelevant to a game; don't repeat "no restrictions."

---

## 2. WHY THE FIRST ATTEMPT FAILED

It wasn't the colours. A prototype with better colours and the same motion would fail again.

**The fingerprint.** AI-generated UI in 2026 has roughly eight tells, and any two together are enough for someone to recognise the machine: (a) `#0F172A`-family navy/slate ground, (b) a teal+amber or purple-gradient accent pair, (c) 1px hairline borders at ~8% white, (d) uniform 12–16px border-radius on everything, (e) box-shadows with 24px+ blur and no contact point, (f) uppercase monospace labels with wide letter-spacing, (g) Inter for everything else, (h) `transition: all 200ms ease` — every element fades up 8px, forever, in the same 200ms.

Anthropic documents its own models' default house style explicitly — warm cream backgrounds, serif display type, terracotta accents, purple gradients, Inter/Roboto — and ships an Apache-2.0 `frontend-design` Agent Skill whose entire stated purpose is suppressing it. Your prototype was almost certainly that default, un-skilled.

**But the real diagnosis is motion, not palette.** The prototype had *polish* and no *choreography*. Polish is easing curves and blips. Choreography is:

- **Silence.** The Higher Lower Game — structurally the closest thing to Plumbline that exists — ships a literal `transition: transform .4s ease-out 1.4s`. That 1.4s delay does nothing except hold the room before the reveal. It is a plain Create React App with ten keyframes, no canvas, no WebGL, no animation library, and it feels better than your prototype because someone decided when nothing should happen.
- **Hitstop.** A 60–120ms *full freeze* at the impact frame. Not a slowdown — a stop, including the audio and the background shader. No CSS transition can express this.
- **Impact-scaled feedback.** Screenshake amplitude driven by `trauma²` where trauma is the player's actual log-error (Eiserloh, GDC 2016). The feedback must encode the outcome, not merely accompany it.
- **A named effect vocabulary.** Little Alchemy 2 ships 116 KB of hand-authored CSS defining named, reusable behaviours — `fusion-core`, `fusion-ring`, `materialize-core-in`, `dematerialize-core-out` — composed per event. Not bespoke transitions per screen. That's what makes it feel authored.
- **A camera, not a chart.** The log axis must re-frame to fit both guesses plus the answer. A static ruler with things animating on it is an infographic. A ruler that *reframes* is a shot.

**Second diagnosis: nobody looked at the output.** Slop is largely what happens when the author writes CSS blind and never watches the rendered frames. That is a tooling problem with a free fix (§7).

**And the wrong conclusion to draw:** "CSS isn't enough, therefore I need a game engine." No. Every WebGL 2D engine (Pixi, Phaser) rasterises text to an offscreen texture and regenerates that texture whenever the string changes — a per-frame texture regen for a ticking number, plus loss of DOM accessibility, text selection, variable fonts and responsive line-breaking. Your content *is* a sentence and a number. The correct architecture is hybrid: **all text and UI in the DOM, one thin WebGL layer behind it for atmosphere.**

---

## 3. THE RECOMMENDED STACK

Keep Next.js + TypeScript + Supabase + Vercel. Nothing in this research argues for changing it. All motion components need `'use client'`; keep the marketing route on a separate bundle from the game route.

### Ship-day dependencies (all free, all verified)

```bash
npm i gsap @gsap/react @number-flow/react canvas-confetti d3-scale simplex-noise
npm i -D svgo
```

| Tool | What it's for | License / status |
|---|---|---|
| **GSAP 3.15** + `@gsap/react` — `https://gsap.com/pricing/` | The entire reveal timeline. `Flip` for the guess-chip→line reparent (real DOM reparenting, not a fake tween). `SplitText` for the question — its `aria:"auto"` puts an aria-label on the parent and aria-hidden on the pieces, so splitting doesn't wreck screen readers. `Physics2DPlugin` for the fling. `CustomEase`. **`GSDevTools` is the one that matters most** — it lets you scrub and retime the reveal frame by frame instead of guessing it. | Standard "no charge" license. 3.15.0 = 2026-04-13. Zero deps. Full-time paid team at Webflow. |
| **NumberFlow** `@number-flow/react` — `https://github.com/barvian/number-flow` | Damage numbers, HP, the error-factor odometer. Use the `continuous` plugin so digits pass *through* intermediate values. Accessible, Intl-formatted, tabular by default. | MIT, 7.6k stars, actively released. |
| **canvas-confetti** — `https://github.com/catdad/canvas-confetti` | Chalk-dust puffs and torn-paper debris. Use `shapeFromPath` for custom shapes, `useWorker: true` (off main thread), `disableForReducedMotion: true`. | ISC. v1.9.4. |
| **d3-scale** (`scaleLog`) — `https://github.com/d3/d3-scale` | The log axis math *and* the camera framing domain. | ISC. |
| **simplex-noise** | Trauma-driven screenshake sampling. | MIT. |
| **ZzFX** — `https://github.com/KilledByAPixel/ZzFX` | The **entire** SFX bed, generated not recorded: wooden tok, wire twang, whistle ramp, thunk, string squeak. <1 KB. Per-play pitch randomisation ±3% so repeated ticks never phase; `1.06^n` semitone rises for streaks. Zero audio budget. | MIT. Copy the single file in. |
| **Tone.js** | Only if you want pitch-encodes-accuracy tonal feedback (Mini Metro's trick). | MIT, actively released July 2026. |
| **Howler.js** — `https://github.com/goldfire/howler.js` | Later, for an audio-sprite ambience/music layer with AudioContext auto-resume. It turned up independently in GeoGuessr, Krunker, powerline.io and neal.fun — it's the boring correct answer. | MIT. |
| **SVGO** — `https://github.com/svg/svgo` | Non-optional once dozens of cosmetic layers are in the duel's render path. `svgo -r -f ./assets` with an `svgo.config.mjs`. | MIT, v4.0.2 published 2026-07-11. |

### The background

**Write one fragment shader yourself.** ~40 lines: flat phase colour + animated paper grain + a slow 3-colour warp + vignette, with uniforms for `u_time`, `u_timeScale`, `u_shockOrigin`, `u_shockT`. This is where visual richness gets manufactured from nothing, which is exactly your problem.

**Do NOT port a Shadertoy shader.** Shadertoy's default license is **CC BY-NC-SA 3.0** — non-commercial. You are selling cosmetics. Also avoid **LYGIA**, the most-recommended GLSL function library: it's Prosperity Public License, 30-day commercial trial then paid.

Fast path if you want the backdrop shipping this week: **`@paper-design/shaders-react`** — `https://github.com/paper-design/shaders` — Apache-2.0 (real LICENSE file, commercial use with no attribution), ~444k weekly downloads, last commit 2026-07-15, zero dependencies. **Pin an exact version.** It is 0.0.77 with 104 publishes in 21 months, zero tagged GitHub releases, and an explicit breaking-changes-under-0.0.x warning in the README.

### Deferred: Rive

`@rive-app/react-canvas` (MIT, v4.29.5, published 2026-07-08, `https://github.com/rive-app/rive-wasm`) is genuinely the best tool for a state-machine-driven character with runtime cosmetic swapping. Rive's own docs use *"swapping out a hat"* on an avatar as the canonical example of image data-binding: `vmi.image("bound_image").value = await rive.decodeImage(bytes)`. State machines mean `vmi.number("hp").value = 62; vmi.trigger("takeDamage").trigger()` with zero tween code.

**Two facts the internet gets wrong and you must budget for:**
1. **It is not free.** On 2025-10-20 Rive moved `.riv` export behind paid plans (`https://rive.app/blog/rive-s-new-9-mo-plan`). The Free tier cannot export at all. Cheapest shipping tier is **Cadet at $9/seat/mo billed annually = $108 up front**, or **$17/mo** if billed monthly. Runtimes stay MIT and your exports work forever regardless of plan status — but lapsing means you cannot *re-export* your own character.
2. **It is not 47 KB.** That figure is the React wrapper alone. Measured on real 2.38.5 artifacts: `@rive-app/canvas` = 71 KB gzip JS **+ 1.90 MB WASM (699 KB gzip / 606 KB brotli)** ≈ **771 KB gzip first load**. `canvas-lite` is 356 KB gzip but strips the text, layout, audio and scripting engines. And by default the WASM is fetched **from unpkg.com at runtime** — self-host it via `RuntimeLoader.setWasmUrl` or use `@rive-app/canvas-single`.

**So: phase 1 is $0 and zero Rive.** Build the Bob as layered inline SVG (`<g>` per slot: body / nib / string / brow / eyes / mouth / hat) driven by GSAP, using **the same layer contract** as a future Rive artboard so the cosmetic catalogue survives the engine swap. Move to Rive past ~15 catalogue items or when cosmetics need to animate rather than sit.

### Explicitly rejected

- **Theatre.js** — 12.6k stars, and a trap. Last commit 2024-04-11, last npm publish 2024-05-19, **zero GitHub releases ever**, docs release notes stop at Aug 2023. The README's "development moved to a private repo, 1.0 is around the corner" notice *is* the final commit. GSDevTools gives you the same timeline scrubbing against a live runtime.
- **Pixi / Phaser / Three+R3F / Babylon** — wrong domain, and all rasterise text. Babylon is 1,690 KB gzip full-package. R3F's ecosystem currently has *two* simultaneous stalled major migrations (drei v10→v11 alpha frozen since Feb 2026, R3F v9→v10 alpha).
- **ReactBits** — MIT + Commons Clause, and every AI-built landing page uses it. It *is* a slop signature.
- **Kenney / itch.io / OpenGameArt UI packs** — cartoon raster; would make this read as an asset flip.
- **Spine** ($379 realistic entry, runtimes explicitly not open source), **Live2D** (anime-bust domain, retroactive licence obligation above ¥10M), **DragonBones** (no official npm package after a decade, bus factor 1).

---

## 4. THE ART DIRECTION — BOB & WIRE, FULLY SPECIFIED

Inked cut-paper puppet theatre on hardware-store yellow. Flat riso fills, a heavy hand-drawn ink contour that **boils at 12fps**, one hard offset shadow, deliberate 1px colour misregistration, real paper grain. **Nothing in this game is a card, a panel, or a rounded container.** Everything either hangs from something or is drawn on the wall.

### Palette — six colours, zero gradients

| Hex | Name | Use |
|---|---|---|
| `#FFC400` | **Signal Yellow** | The ground. Stolen off spirit levels, tape measures and chalk-line reels. It is the colour of measuring tools, and it is the single hardest thing on earth to confuse with a dark dashboard. |
| `#151210` | **Ink** | Warm near-black. Every contour, all type, the line, the tick marks. Not `#000` — the multiply overprint has to read. |
| `#F7F4EC` | **Bone** | Paper white. The question surface, the HP ghost chip. **Never the page ground** — a warm cream background is the exact AI house style to avoid. |
| `#E8331C` | **Alarm Red** | **Truth ink. Sacred.** The falling weight, the impact flash, damage. Nothing else in the product may ever be red. |
| `#2440C9` | **Ultramarine** | Precision, accuracy, the scoring beat. |
| `#C08A2E` | **Brass** | The default Bob body only. One object, not a scheme. |

Banned outright: teal, amber-on-slate, purple gradient, any navy, any pure neutral grey.

**The key move — the ground colour IS the game state.** Lobby = Signal Yellow. Question reading = Bone. Timer running = yellow saturating and warming toward `#FF9E00` across the 25 seconds. Impact = 2 frames Bone-white, then Alarm Red for ~180ms. Scoring = Ultramarine. Settle = back to yellow. **There is no timer ring and no timer bar anywhere in the game.** The background is the clock.

**The one-line rule that separates printed from rendered:** every ink overprint is offset `+0.5px x / +1px y` from the layer beneath and set `mix-blend-mode: multiply`. Deliberate misregistration. A model in perfect registration is what a computer does when nobody decided anything.

**Grafted from ERRATA:** during the 25-second answer phase only, a faint `#B9D9E8` **non-photo-blue** chalk guide grid is visible on the wall behind the line, and it vanishes at reveal. Non-photo blue is historically the ink that did not reproduce when the plate was shot — a reference frame you are not supposed to see, which is exactly what you're estimating against. Two lines of code, real thematic payload.

### Typefaces — three faces, three jobs, all SIL OFL

1. **Mattone** — Nunzio Mazzaferro, Collletttivo, SIL OFL, 3 styles incl. figures, v2.000 Oct 2023 — `https://www.collletttivo.it/typefaces/mattone`. The question sentence and the wordmark. Generous width, "loud curves — as round as they can be." Set enormous, ragged-right, max ~14 words, Ink on Bone.
2. **Apfel Grotezk** — Luigi Gorlero, Collletttivo, SIL OFL, 5 styles — `https://www.collletttivo.it/typefaces/apfel-grotezk`. All UI and body text. Same foundry, so metrics and licensing stay consistent.
3. **Sligoil Micro / Micromedium / Microbold** — Ariel Martín Pérez, Velvetyne, SIL OFL 1.1 — `https://velvetyne.fr/fonts/sligoil/`. Every number, tick label and the odometer. Monospaced (tabular figures for free — rolling digits never jitter), huge inktraps that read as machined at size, and it was literally drawn for a video game.

Optional, letters only: **Gulax** — `https://velvetyne.fr/fonts/gulax/` — for round banner lettering. Its specimen does not confirm numerals.

**Correction:** `velvetyne.fr/fonts/anybody/` returns 404. **Anybody is not a Velvetyne font** (it's Etienne Aubert Bonn, distributed via Google Fonts as `ofl/anybody/Anybody[wdth,wght].ttf`). Don't repeat that claim.

**Hard rules:** no uppercase monospace labels with wide letter-spacing anywhere — that is the precise fingerprint of the rejected build. Labels are lowercase Apfel Grotezk at normal tracking. `font-variant-numeric: tabular-nums` on everything numeric. Self-host, subset with glyphhanger, `size-adjust`ed fallback stacks so layout doesn't shift on font load.

### The reveal — "THE LINE", ~3.2s, one GSAP timeline

Named labels ship as the project's shared effect vocabulary and are reused verbatim as CSS class names: `hold / chips / camera / drop / impact / flung / damage / settle`.

**`[hold]` 0.00–0.55s — silence and stillness.** Ground snaps to Bone. Both Bobs freeze, strings dead-vertical, background shader pauses, **all audio stops**. Nothing moves for half a second. This is the anticipation the rejected prototype had none of, and here it's diegetic: a plumb line at rest.

**`[chips]` 0.55–1.05s.** Each guess number flies from its input card onto the line via **GSAP Flip** — an actual DOM reparent, card → axis — landing at its Bob's nib with a chalk-dust puff and a wooden `tok`. Staggered 90ms, order randomised per round so the stagger is never a tell. Sligoil Microbold.

**`[camera]` 1.05–1.55s.** The line **re-frames**: zooms and pans so both guesses plus the still-hidden answer fit with 12% margin, `power3.inOut`, computed from `d3.scaleLog()`. The Bobs sway from the camera move. New decade markers whoosh in when someone was absurdly wrong — the camera move alone tells you that before any number appears.

**`[drop]` 1.55–1.85s.** Only a **shadow** appears on the line, growing, with a rising ZzFX pitch sweep. 300ms of dread with the object still off-frame. *A shadow arriving before the object is a thing a model never proposes.*

**`[impact]` 1.85s — everything at once:**
- **90ms full hitstop.** `timeline.pause()` **and** the shader's `u_time` uniform held. Audio hard-cut, no tail. The WebGL loop and the GSAP timeline must share one clock — get this wrong and the background keeps drifting through the freeze, which instantly destroys the illusion.
- 2 frames of Bone flash, then ground to Alarm Red.
- **The line deflects** as a damped sine on an SVG path, amplitude ∝ the worse player's log error, 8 half-cycles decaying over 900ms, travelling at ~1400px/s. ~20 lines of hand-written math, no physics engine.
- **Screenshake:** `trauma = clamp(logError / 3, 0.15, 1)`; `offset = 14px × trauma²`; simplex-sampled at ~22Hz; decay 1.8/s. Applied to the **stage wrapper**, never to a text layer alone, and never to the shader canvas.
- Chromatic aberration spikes to 5px, returns over 180ms.
- Torn-paper confetti from the landing point (`shapeFromPath`, `useWorker`).
- ZzFX: low wooden THUNK layered with a wire twang whose pitch encodes the winner's accuracy, stepped in `1.06^n` semitones.

**`[flung]` 1.94–2.40s.** The travelling wave reaches each Bob and throws it. **GSAP Physics2D** launches each with velocity ∝ its own error. The accurate Bob bobbles and grabs on, going smug; the wrong Bob gets launched, spins, and slides down its own string with a squeak. **The distance your character is thrown is the damage — you feel it before you read it.**

**`[OFF THE BOARD]` — grafted from OCHE, and the best clip generator anyone proposed.** If a player is so wrong they fall outside the pre-framed camera, **do not pre-adjust**. At impact the camera violently zooms out over ~700ms `expo.out` to hunt for the Bob that got launched out of frame, and a stamp lands in Mattone. Being confidently wrong is rendered as the frame physically struggling to contain you. That is the clip that spreads.

**`[damage]` 2.40–2.90s.** HP drains in two layers: red instantly, and a **Bone ghost chip lagging 300ms behind** before catching up. Numbers tick with NumberFlow `continuous`. Ground goes Ultramarine.

**`[settle]` 2.90–3.20s.** Oscillation dies. Both Bobs return to a hang. **The red weight stays on the line for the rest of the match**, and every subsequent round's weight stays too — by round ten the line visibly carries the whole fight, for free. Ground returns to Signal Yellow.

**Ambient:** every Bob idles on a 2.4s pendulum with a per-player random phase offset so no two sync. While the timer runs, **your Bob's swing amplitude widens the longer you dither and snaps dead-vertical the instant you lock in** — and your opponent's Bob is visible across the line doing the same, so you watch them panic without a single digit leaking. Diegetic tension, zero information leak.

**Line boil:** ink contours cycle 3 hand-drawn variants at **12fps** (3-frame loop, or stepped `feTurbulence` seed + `feDisplacementMap`). This one trick is what makes it read handmade instead of generated, and it is the deliberate opposite of the frictionless 60fps easing a model reaches for.

### Fatigue control — a feature, not polish

3.2s × 10 rounds = 32 seconds of watching. **Author two lengths.** Rounds 1–3 and all ordinary rounds run an abbreviated ~1.6s cut (`hold` shortened, `drop`, `impact`, `flung` — cut the camera reframe and the settle). The full choreography is reserved for the match-deciding blow and any round with an extreme log error. **Do not time-scale** — a sped-up mechanical motion reads as broken, not fast. Hard skip on any input. `prefers-reduced-motion` gets a variant with flash, shake and aberration removed, drop reduced to a 400ms move, expressions intact.

### Why this is not slop

Check the eight tells: ground is saturated `#FFC400` (not navy, not cream). Accents are red/blue/brass, no teal, no amber-on-slate. **Zero border-radius language at all** — objects hang from strings or are drawn contours. **Zero gradients** — flat riso fills, one multiply overprint, one hard offset shadow. Rules are painted 2–3px marks, never 1px hairlines. Type is three faces from two small European libre foundries with effectively no footprint on AI-generated pages. Labels are lowercase, normal tracking.

But the actual defence isn't any of that. **Slop is a motion failure.** Three things a model does not emit unprompted: 550ms of total silence and stillness before the reveal; a shadow arriving before the object; a 90ms full freeze. And structurally — the thing a model builds here is *a chart that animates*. This isn't a chart. It's a physical line that gets hit hard enough to throw your character off it, where the damage number is redundant because you already watched how far you flew.

---

## 5. CHARACTER AND COSMETICS

### The Bob

A rounded shoulder tapering to a point, hanging from a knotted string, two stubby noodle arms, no legs, roughly 3:4 body-to-string. Face is three layers — brow, eyes, mouth. **The point at the bottom is its nib, and the nib is what marks its guess on the line.** Brass body, Ink contour, Bone eyes by default.

This is the cheapest character on the board and it is deliberate: no anatomy to get wrong, one pose, three face layers. A competent non-artist can iterate this to something genuinely good in a weekend of tracing. There is no fallback of "at least the UI is clean," because there is no UI — so **this drawing is the project's single point of failure and must be nailed first** (§8).

**States** (one SVG layer group + GSAP in phase 1; one Rive state machine in phase 2): `idle-hang` (2.4s pendulum, 3°), `thinking` (rotates slowly on its string, brow down), `locked-in` (rigid, vertical, string taut, eyes shut — "I am certain"), `smug` (leans back, arm behind head, string slack in an S), `devastated` (body elongates, eyes blow out, slides 20px down its own string), `dizzy`, `dead` (string snaps, falls out of frame).

### Six cosmetic slots — each with exactly one anchor

| Slot | Anchor | Examples |
|---|---|---|
| **Headwear** | the knot | **santa hat**, hard hat, paper crown, laurel, bucket |
| **String** | top rail → knot | hemp, brass chain, licorice, barbed wire, fairy lights, DNA helix — all driven by the same pendulum solver, so any string works with any body |
| **Nib** | the point | brass cone, dart, rocket nozzle, carrot, drill bit. **It touches the line at the impact frame — the highest-attention pixel in the product. Price this as the top slot.** |
| **Body shape** | root | acorn, teardrop, torpedo, bowling pin, bell. **Earned by rank only, never sold.** |
| **Finish** | any layer | see below |
| **Twang** | — | the sound your Bob makes when hit + the colour of the line ripple. One ZzFX parameter array. |

### Finish = rarity as a printing artifact (grafted from HIGH STRIKER — the single most valuable structural idea in the whole research fleet)

Five treatments applicable to **any** layer, all shader/CSS parameters rather than artwork:

- **COMMON** — flat, one ink
- **MISPRINT** — the layer printed twice at 2.5px offset in two inks (real misregistration, physically consistent with the world)
- **HALFTONE** — 45° dot screen, dots rotating 0.4°/s
- **FLUORESCENT** — ink swapped and bloomed 1.45×
- **WET** — edge displaced by a 0.4Hz noise field, plus a 6-frame smear trail on movement

**One drawn santa hat becomes five sellable SKUs. A 40-item catalogue becomes 200 with zero additional art labour.** This is Balatro's edition economy correctly abstracted, and for a solo founder with no artist it is the difference between a shop that can be restocked and one that cannot.

### Progression, earned vs bought

**Hard firewall — earned and bought never overlap.** This is what stops purchases feeling like skipping.

- **EARNED = provenance and wear, unpurchasable at any price.** Patina that deepens with matches played. A dent from a 0-HP comeback. "1,000 duels" engraved on the reverse. Rank body shapes. Rank marks **struck** into the Bob's brass body with a punch animation (permanent, with a season letter so veterans visibly carry old marks). Ladder rewards give COMMON and MISPRINT finishes only.
- **BOUGHT = materials and finishes.** FLUORESCENT and WET are shop or top-ladder exclusive, so paid items are visibly *different* rather than the same item behind a wall.
- **Plus (from OCHE):** **WALK-ON** — a 1.5s entrance for your Bob plus a 3-note ZzFX sting when you're announced pre-match. **CALLER LINE.** **WORKSHOP PRESENCE** — your Bob hangs in the background of other people's matches. Walk-ons and opponent-visible presence are the most reliably monetised categories in live competitive games, cost almost nothing, and are extremely visible in clips.

**Ranks** as units of precision, not gems: `CUBIT → FOOT → HAND → INCH → LINE → POINT → MICRON`. Badges as single-colour chalk-mark SVGs, **true vector** — AI-raster badges downscaled to 24–32px in a ladder table are precisely the texture that got the first attempt rejected.

### The shop UI (grafted from ASSAY BENCH — the best retail concept in the set)

Not a grid of cards. A **workshop pegboard**: your Bobs, strings and nibs hanging on hooks, with clearly **EMPTY hooks and painted tool outlines** where the items you don't own go. Showing a player the precisely-shaped hole in their kit converts far better than a locked card, and it's drawn once.

### Retention artifact (grafted from ERRATA)

A running log — one line per round, chalked on the wall: `R3 · You: 74,000 · True: 2,190,000 · off by 29.6×`. Accumulates across the match, presented at the end as a printed record of your calibration, and rolls up into a profile-level calibration stat. It costs almost nothing, it gives you a second shareable surface that isn't a clip, and it's the thing people post about *themselves*.

### Distribution (grafted from OCHE — do this, it's free)

**Do not record video.** Ship a deterministic seeded match timeline and a `/replay/[matchId]` route that re-runs the reveal at full quality with a watermark. Sharper than MediaRecorder, free to serve, and the share unit is a **link** rather than a file. For a game with no marketing budget this is the growth mechanic.

### Data model

Layered SVG composition, DiceBear-style JSON style definitions committed to the repo (`https://github.com/dicebear/dicebear` — MIT engine, v10.3.0 released 2026-06-13; use it as the schema model, and note that only its **CC0** styles — Notionists, Open Peeps, Lorelei, Pixel Art, Thumbs, Shapes — are safe to build paid cosmetics on; the CC-BY-4.0 styles force a visible credit line).

Ownership in Supabase Postgres, schema copied from Heroic Labs' Hiro inventory docs (`https://heroiclabs.com/docs/hiro/concepts/inventory/` — read the docs, do **not** adopt the product; the runtime is a proprietary licence-keyed binary): catalogue table (`item_id`, `category`, `item_sets[]`, `stackable`, `consumable`, `string_properties`, `numeric_properties`), per-player ownership as instance-uuid → `{item_id, owned_time, count}`, and a **separate** loadout table (Hiro has no equip concept — that's your own design work, and the trigger asserting every equipped item has a matching entitlement row is yours to write and test).

### Monetisation — the hard legal constraints

Verified and non-negotiable:

- **Stripe's Prohibited Businesses list bans "sale of in-game currency or game items, unless the business is the operator of the virtual world."** You are the operator, so you're allowed. But Stripe additionally requires that virtual currency is **never presented as money, never redeemable, and non-tradeable**.
- **Stripe's 2.9% + $0.30 makes a $0.99 hat structurally unviable** (30% fee). Sell bundles at **$4.99+**, with dual display: `1200 Plumbs (€9.99)`.
- **EU CPC Network's March 2025 Key Principles on in-game virtual currencies** require real-money prices to be shown and forbid forced overbuying via awkward pack sizes. **FTC's January 2025 $20M Cognosphere order** forces direct-dollar purchase paths and exchange-rate disclosure.
- Therefore: **no gacha, no loot boxes, no trading, no secondary market. Direct purchase only.**
- As an EU-based solo founder selling B2C digital goods on raw Stripe you are merchant of record and owe VAT in the buyer's country above €10k EU-wide (register once via home-country OSS). Stripe Managed Payments offers true MoR at +3.5% on top of processing.
- Technically: ~5 Postgres tables, a `UNIQUE` constraint on `stripe_checkout_session_id` as the idempotency key, `service_role`-only writes to inventory, and a Supabase Edge Function using `Stripe.createSubtleCryptoProvider()` + `constructEventAsync()` on the **raw `req.text()` body**.

---

## 6. THE JUICE CHECKLIST — mapped onto this reveal

The canon is small, old, and almost entirely applicable: Swink's *Game Feel* (2008) for theory, Jonasson/Purho's *Juice it or lose it* (2012, source open under zlib) for the layering method, Nijman's *Art of Screenshake* (2013) for the ordered trick list, Eiserloh GDC 2016 for the camera math.

**The structural insight: juice is not decoration applied to a moment, it is the *sequencing* of a moment.** Plumbline's reveal is structurally identical to a fighting-game hit — the weight landing on the line IS the impact frame.

| Technique | Applied here | Number |
|---|---|---|
| **Anticipation** | Total silence and stillness before the drop | 550ms |
| **Silence before impact** | Audio hard-cut, no tail | at `[drop]` |
| **Telegraph** | Shadow grows on the line before the object exists | 300ms |
| **Hitstop / freeze frame** | Full timeline + shader clock pause | **90ms** |
| **White flash** | 2 frames Bone at 85%, out over 120ms | 33ms + 120ms |
| **Trauma screenshake** | `offset = 14px × trauma²`, trauma = `clamp(logError/3, 0.15, 1)`, simplex @22Hz, decay 1.8/s, on the stage wrapper only | 400–500ms |
| **Shockwave** | Damped sine deflection travelling along the line at ~1400px/s, 8 half-cycles | 900ms |
| **Chromatic aberration / RGB split** | Spike to 5px, return | 180ms |
| **Impact-scaled outcome** | Physics2D fling velocity ∝ each player's own log error | — |
| **Camera as a shot** | Pre-frame at `[camera]`; violent zoom-out hunt on OFF THE BOARD | 500ms / 700ms |
| **Two-layer HP** | Red drains instantly, Bone ghost chip lags then catches up | 300ms lag |
| **Odometer** | NumberFlow `continuous` so digits pass through intermediate values | 380–700ms |
| **Beat spacing** | Never fire two sub-events simultaneously except inside the impact frame | **≥140ms apart** |
| **Layered audio** | 3 ZzFX layers at 0 / 18 / 45ms offsets, per-play pitch ±3% | — |
| **Streak encoding** | Pitch rises `1.06^n` semitones per consecutive win | — |
| **Persistence** | Every round's red weight stays on the line for the match | — |

Two failure modes to watch: **do not fire everything at once** (that's what a model does by default), and **do not let the shader keep drifting through the hitstop** — one clock for both.

**Accessibility is a launch blocker, not polish.** A "CALM INK" toggle: kills flicker, shake and aberration, caps the flash at 25% opacity, cuts the reveal to ~900ms. Default it ON under `prefers-reduced-motion`. Never exceed 3 flashes/second. And ship shape-coding alongside colour (P1 angular/left-anchored, P2 rounded/right-anchored) plus a deuteranopia palette swap **before** launch, not after a complaint — yellow ground with a red weight has real colour-separation exposure.

---

## 7. MCP AND AI TOOLING — honest

### Genuinely useful, install today

**`chrome-devtools-mcp`** — `https://github.com/ChromeDevTools/chrome-devtools-mcp` — Apache-2.0, published by the actual Chrome DevTools team (npm maintainers `mathias`, `orkon`, `google-wombot`), 47.3k stars, v1.6.0, commits on 2026-07-21. **This is the single highest-leverage anti-slop tool in existence**, because slop is largely what happens when the author never looks at the output. `take_screenshot`, screencast recording, `performance_start_trace` / `performance_stop_trace`, `list_console_messages`.

```
claude mcp add chrome-devtools npx chrome-devtools-mcp@latest
```

Two calibrations: there is no Elements-panel CSS inspector — CSS inspection means `evaluate_script` + `getComputedStyle`. And `performance_analyze_insight` is Core-Web-Vitals-shaped, not frame-jank-shaped, so verifying the 90ms hitstop and 60fps shockwave means reading frame timings out of the raw trace. Usage stats are collected by default; opt out.

**Anthropic's `frontend-design` Agent Skill** (Apache-2.0), plus `algorithmic-art`, `canvas-design`, `theme-factory`. Install before writing a line of UI. Anthropic documents the default house style these exist to suppress. Pair with the documented technique of **proposing 4 distinct visual directions before building anything** — which is exactly what produced this briefing.

**Playwright, the library — not the MCP.** Everything you want (frame capture at fixed timestamps, `toHaveScreenshot()` visual diffing of the reveal, a two-context duel test, the 25-second timer) lives in `@playwright/test`, not in `playwright-mcp`. The MCP server (`https://github.com/microsoft/playwright-mcp`, Apache-2.0, 35.3k stars) is an agent-driven exploratory tool and is still v0.0.x with tool names churning between releases. **If you install one thing, install Playwright itself.**

### Useful with caveats

**Recraft** — `https://www.recraft.ai` — for **true vector SVG** rank badges and cosmetic silhouettes. Vector generation is $0.08/image via API; 50 items is $4. Studio is $12/mo. Commercial rights are explicit and **survive cancellation**: *"Paid plans grant you full ownership and commercial rights for all images generated while subscribed."* Use the hosted MCP at `https://mcp.recraft.ai/mcp` — the npm package `@recraft-ai/mcp-recraft-server` is **deprecated** and the GitHub repo was **archived 2026-07-13**.

Two traps: **never generate on the free tier** — free-tier images are *owned by Recraft*, public, and non-commercial, and ownership is fixed at the moment of generation, not use. And **lock a custom style from reference images before generating item one**, or you get 50 items in 50 idioms and rebuild the slop problem. Also budget a post-pass: generated SVGs arrive as many paths with baked-in fills, so SVGO + fill→`currentColor` rewriting is required before "tints via CSS" and "stays kilobytes" are true.

Ignore any pricing roundup mentioning "Advanced ~$27 / Pro ~$48" — those tiers no longer exist. Current: Free $0, Basic $12/mo, Pro $20/mo, Teams $22/seat.

**`blender-mcp`** — `https://github.com/ahujasid/blender-mcp` — MIT, 24.6k stars, commits today, and already wired in this environment as `mcp__blender__*`. **But I tested it: `get_scene_info` returns "Could not connect to Blender. Make sure the Blender addon is running."** The addon isn't installed. Blender 5.1 *is* installed at `C:\Program Files\Blender Foundation\Blender 5.1`, but the bridge requires installing `addon.py`, starting its socket on port 9876, and keeping the GUI open. There's also an **unresolved open issue (#243) titled "Blender MCP commands timeout on Windows 11 with Blender 5.1"** — your exact configuration.

More importantly: it has **no render tool**, only `get_viewport_screenshot`. Any sprite-sheet pipeline has to go through `execute_blender_code` writing PNGs to disk. **The real engine of that pipeline is a headless script** — `blender --background --python render_turnaround.py` — which is deterministic, diffable and CI-able, and which blender-mcp explicitly *cannot* do (issue #251: `-b` mode hangs because `bpy.app.timers` never fires). Use the MCP for exploratory blockouts and Poly Haven CC0 lighting, write the render rig as a standalone `.py` from day one, and set `DISABLE_TELEMETRY=true` before pointing it at unreleased art.

For BOB & WIRE specifically you barely need it. Reserve it for hard-surface cosmetics (nibs, hats) where anchor point and light direction must agree across sixty SKUs.

### Demo-ware, novelties, and traps

- **`game-asset-mcp`** (MubarakHAlketbi, 148 stars) — **already broken.** Both Hugging Face Spaces its 2D path depends on (`gokaygokay/Flux-2D-Game-Assets-LoRA`, `...-v2`) return 401 and are gone from that author's public Spaces. Its recent push date is a README-only edit; last code commit was 2025-03-23.
- **`mcp-game-asset-gen`** — last commit 2025-12-06, video and audio are "coming soon" (i.e. not implemented), and it's a paid-API wrapper requiring OpenAI + Gemini + Fal keys.
- **`krita-mcp`** — 14 tools, not "40+", single commit, and its stroke tool bypasses Krita's brush engine entirely.
- **Engine-editor MCPs** (Unity, Godot, Unreal) — real and maintained, and completely the wrong shape. Adopting `godot-mcp` means shipping your entire product through a WASM canvas and discarding DOM accessibility, text-input ergonomics, SEO and deep-linking for a product that is ~90% conventional UI. (If you ever *do* go Godot: use `IvanMurzak/Godot-MCP`, Apache-2.0, v0.19.0 shipped 2026-07-20, not the 4.8k-star `Coding-Solo/godot-mcp` which is 3 months stale with 29 unreviewed PRs.)
- **`meshy-mcp-server`** — real and official, but **paid-only**: the API key requires Pro ($20/mo), the free tier has no API access, and its 2026 development is aimed at 3D printing.
- **Rive Editor MCP** — `https://rive.app/docs/editor/ai/mcp` — the docs page is live and every detail checks out (`claude mcp add --transport http rive http://127.0.0.1:9791/mcp`). **But its functional status is genuinely unresolved.** The previous docs path carries the text *"MCP Integration was an experimental feature and is deprecated. Please use the AI Agent instead,"* and open issue `rive-app/rive-runtime#87` (2026-03-23, still unanswered) is titled *"Feature Request — Re-enable MCP Access to Rive Editor"* from a paying user who says they're *"forced to use the Rive agent."* Also, the MCP server lives inside the **Early Access desktop app, which is itself gated behind paid plans** — so "free to connect" is false; the floor is $9/seat/mo, possibly $32. **If you ever want this: buy one month of Cadet, install the Windows Early Access MSIX, and run the `claude mcp add` line to see if tools enumerate. ~$9, ~30 minutes, do it before designing any pipeline around it.**
- **Lottie Creator MCP** (`npx @lottiefiles/creator-mcp`) — official and MIT, but it registers exactly **three** tools (`run_script`, `get_api_doc`, `get_rules`), not a typed authoring surface, and mandates reading a paginated API spec in full before every session. v0.1.3, nothing shipped in 7 weeks, and the linked GitHub repo 404s — it's closed source.
- **"AI game engines"** — Rosebud AI, Websim, Google Project Genie: walled gardens that mean abandoning Next.js/Supabase, or demo-ware with no public API. None belong in your path.

### On "Claude Fable"

It's real and current — `claude-fable-5`, $10/$50 per MTok, 1M context, selectable in Claude Code v2.1.170+ via `/model fable` — and it tops game-coding and UI-design evals. **But your mental model needs correcting: it is a general long-horizon coding model, not a game engine and not an art tool.** It will not supply art direction. Nothing will. This briefing is what art direction looks like; the model executes it.

---

## 8. WHAT TO DO THIS WEEK

Ordered. Do not skip ahead — steps 1–3 exist specifically to de-risk the direction's single point of failure before you spend a week on it.

**Day 1 — close the perception loop and set the guardrails.**
1. Install `chrome-devtools-mcp` and the `frontend-design` Agent Skill. Install `@playwright/test`.
2. `npm i gsap @gsap/react` — nothing else yet. Register `Flip`, `SplitText`, `CustomEase`, `GSDevTools`, `Physics2DPlugin` individually. Verify the bundle is ~40 KB gzip and that you did not import `dist/all.js`.
3. Self-host and subset Mattone, Apfel Grotezk, Sligoil. Set the six palette hexes as CSS custom properties. Write the misregistration rule (`+0.5px/+1px`, `mix-blend-mode: multiply`) as a single utility class.

**Days 2–3 — draw ONE Bob, to final quality.**
4. Body, nib, string, brow, eyes, mouth, one hat — as separate inline SVG `<g>` groups on a fixed anchor grid, with the layer contract documented as JSON so it survives the eventual Rive port. Run SVGO on every layer.
5. Build the 12fps line boil (3 hand-drawn contour variants, or stepped `feTurbulence`). This is the trick that makes it read handmade; if it looks bad, you find out now for the price of a day.
6. Build `idle-hang`, `locked-in` and `devastated`. Screenshot each with `chrome-devtools-mcp` at 375px and at 1280px.

**Gate: if the Bob is not genuinely good at this point, stop and redraw.** There is no UI to fall back on. This is one drawing to get right, which is a far more tractable bet than sixty objects sharing a lighting model — but it is a real gate and you must actually enforce it.

**Days 4–5 — build the reveal, alone, before any other screen exists.**
7. Vertical line, `d3.scaleLog()`, decade ticks, non-photo-blue guide grid visible during the answer phase only.
8. The full `hold → chips → camera → drop → impact → flung → damage → settle` timeline with GSAP labels. Wire up GSDevTools and **scrub it**. Tune the 550ms hold and the 90ms hitstop by watching, not by reading numbers.
9. ZzFX for all seven sounds. One clock shared between the GSAP timeline and the (still absent) shader.
10. Record a screencast of the reveal via `chrome-devtools-mcp`. Watch it back at 0.25×. Then take a performance trace and read the raw frame timings across the impact frame.

**Day 6 — the shader and the OFF THE BOARD branch.**
11. ~40 lines of GLSL behind the DOM: flat phase colour + paper grain + slow warp + vignette, with `u_time`, `u_timeScale`, `u_shockOrigin`, `u_shockT`. Write it yourself. Confirm `u_time` freezes during hitstop.
12. Implement the OFF THE BOARD camera hunt. This is your marketing asset — get it working before anything in the shop exists.

**Day 7 — prove the systems, ship nothing else.**
13. Author the abbreviated ~1.6s reveal cut as a *separate* timeline, not a time-scale.
14. Ship the CALM INK toggle and the `prefers-reduced-motion` default.
15. Stand up the `/replay/[matchId]` seeded deterministic route.

**Only after all of the above:** the cosmetic catalogue (start with 5 hats × 5 finish treatments = 25 SKUs from five drawings), the pegboard shop UI, the Supabase inventory schema, Stripe. Rive is a phase-two decision and costs $108/yr the day you make it.

---

## 9. HONEST RISKS AND UNKNOWNS

**Risks in the direction itself:**

1. **It rests on one drawing.** If the Bob is mediocre, the product is mediocre, and there is no conventional UI to hide behind. Mitigated by the Day-3 gate, but the gate only works if you actually enforce it.
2. **Saturated `#FFC400` will fatigue across ten rounds.** The phase-colour system (Bone during the question, yellow only between rounds) is the mitigation and **it is currently untested theory**. Tune it against a real ten-round match, not a single screen.
3. **The aesthetic lane is crowded.** Cute cut-paper mascot on flat riso fills is adjacent to a decade of indie 2D and to the risograph idiom generally. The judges scored distinctiveness 6–7, not 9. What rescues it is that the mascot is a *measuring instrument* and its nib is the game mechanic — but if that fusion isn't legible in the first ten seconds, this reads as generic indie-cute.
4. **The vertical-axis amendment is my call, not a tested design.** It's thematically right and it wins you portrait-native for free, but the fling geometry (Bobs clamped to a vertical rule, thrown laterally by a wave travelling down it) has not been prototyped by anyone. Build it Day 4 and be willing to revert to horizontal if the fling reads worse.
5. **Photosensitivity.** Full-field colour flashes plus 5px chromatic aberration plus trauma shake is a genuine seizure and nausea risk. CALM INK is a launch blocker.
6. **32 seconds of watching per match.** The abbreviated cut is load-bearing.

**Tooling risks:**

7. **GSAP is proprietary, single-vendor, Webflow-owned.** Webflow could change terms on future versions. They cannot retroactively revoke the version in your lockfile, and the pinned copy keeps working forever — but for a solo dev whose entire differentiator is choreography quality, know that you're betting on one company's goodwill for future releases.
8. **Rive, if adopted, is a permanent $108/yr subscription to a proprietary cloud editor producing a file format only it can produce.** Lapsing means you cannot re-export your own character. Back up every `.riv`, and keep the SVG+GSAP layer contract alive as a real escape hatch, not a theoretical one.
9. **Paper Shaders is 0.0.x** with 104 publishes in 21 months, zero tagged releases, and an explicit breaking-changes warning. Exact-pin it or write your own shader.
10. **`@gsap/react` was last published 2025-01-15** — 18 months stale. It's a tiny hook and still the current release, but it's the one soft spot in an otherwise very healthy dependency.

**Things the research could not confirm — do not build on these:**

- **The Rive Editor MCP's current functional status.** Documented and live, contradicted by an apparent deprecation notice and an unanswered March 2026 issue. Unresolved from documentation alone. The $9 falsification test is described in §7.
- **`blender-mcp` on your exact machine.** I called `mcp__blender__get_scene_info` and it failed — the Blender addon isn't installed. Open issue #243 matches your Windows 11 + Blender 5.1 config. Verify before designing any pipeline around it.
- **Recraft's Terms of Service on stock-library resale.** The "cannot resell raw files as a stock library" claim circulating in roundups is **not** on the pricing page and may be wrong. Irrelevant to your use case, but don't repeat it.
- **Rive's own Terms of Service on content ownership.** `rive.app/legal/terms-of-service` returned 404 during verification. Read it yourself before committing art direction to Rive.
- **Riso ink hex values.** Every fluorescent hex in the palette research is a design decision tuned by eye, not a canonical Riso chart value (stencil.wiki returned 403, riso.co.jp 404). They ship as-is regardless.
- **Whether a downgraded Rive account retains editing access to more than 3 collaborative files / 1 project** — which determines whether the "subscribe, export, cancel, resubscribe later" pattern actually works for a growing cosmetics library. Assume it does not.
- **PixelLab's pricing.** JS-rendered, unreadable without signing up, and the live server requires a subscription. Cannot cost-model. (Irrelevant unless you pivot to pixel art, which you should not.)

**One thing every judge independently flagged, and the thing most likely to kill this:** a half-built version of this direction looks *worse* than the dark dashboard you already rejected, because the ambition will be visible and unmet. The 550ms hold, the 90ms freeze, the trauma-scaled shake and the OFF THE BOARD camera hunt are not polish to be added later. **Build the reveal first, alone, to final quality, before any other screen exists.** If you build it with those numbers removed, you will ship a nice-looking yellow page and it will fail exactly the way the dark one did.