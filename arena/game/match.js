// Plumbline — the match state machine.
//
// This is the game engine proper. It owns rounds, the clock, HP, and death,
// and it knows NOTHING about three.js or the DOM. It emits events; the arena
// and the HUD subscribe. That separation is the point: the same engine drives
// the 3D arena, a 2D fallback, and (later) a server-authoritative duel where
// the timer comes from Postgres instead of performance.now().

import {
  roundDamage, cellsForDamage, evaluateAnswer, truthOf,
  MAX_HP, RIM_CELLS,
} from './scoring.js';
import { pickRounds } from './questions.js';
import {
  RAISE_STATE, RAISE_MULT, RAISE_WINDOW_MS, OFFER_WINDOW_MS,
  RAISE_TIMEOUT_CHOICE, OFFER_TIMEOUT_CHOICE,
  foldCost, resolveStake,
} from './raise.js';

// A LIVENESS BACKSTOP — not the pacing.
//
// The reveal choreography in hud.js applies damage itself, from inside the
// arena's contact-frame callback, so the number, the shake and the launch land
// on one instant. That frame-accuracy is the entire point of the charge and
// verdict beats, and the engine must not pre-empt it. Those beats run to ~3.8s
// in the worst case (a long charge on a big hit).
//
// But applyDamage is the ONLY REVEAL -> ROUND_END transition, so a view that
// never calls it parks the match forever — which is exactly how the old raise
// hang felt. This timer guarantees the match outlives a broken, torn-down or
// absent view. applyDamage no-ops unless the phase is still REVEAL, so whoever
// arrives first wins and this is normally dead weight.
const REVEAL_TO_DAMAGE_MS = 8000;

// A beat to watch the fall before the match is called.
const FATAL_TO_END_MS = 1400;

// Round timers are the PRIMARY anti-cheat (CLAUDE.md): make the round shorter
// than the copy-paste-into-an-LLM loop, which costs ~15-20s.
// ---------- the clock ----------
//
// The timer SCALES WITH PROMPT LENGTH. A flat timer charges the player for the
// question author's verbosity: a three-sentence prompt can eat 8 seconds of a
// 14-second round before you've thought about anything.
//
// This also corrects a mistake in the original anti-cheat reasoning. Short
// rounds were justified as beating the copy-paste-into-an-LLM loop — but
// READING TIME PUNISHES ONLY THE HONEST PLAYER. A cheat doesn't read the
// question, it selects and pastes it. Charging reading time against the answer
// clock made the game harder for real players and no harder at all for a
// cheat. Per CLAUDE.md the bar is "credible, not perfect"; the clock is tuned
// for the player first.
export const READ_MS_PER_WORD = 400;   // ~150 wpm — unfamiliar quantitative text
export const ANSWER_MS = 5000;         // thinking + entering, on top of reading

export function timeLimitFor(q) {
  const words = String(q.prompt || '').trim().split(/\s+/).filter(Boolean).length;
  return words * READ_MS_PER_WORD + ANSWER_MS;
}

export const PHASE = {
  IDLE: 'idle',
  QUESTION: 'question',   // clock running, input live
  LOCKED: 'locked',       // YOUR answer is in; the opponent is still thinking
  RAISE: 'raise',         // both locked, stakes on the table, nothing revealed
  REVEAL: 'reveal',       // truth lands, blobs take the blow
  ROUND_END: 'round_end', // damage applied, "next" available
  MATCH_END: 'match_end',
};

// There is ONE win condition: your opponent goes over the rim. No round cap,
// no points decision. Measured over 8,000 simulated matches (tools/sim-balance.mjs):
// 100% end in a knockout, average round 6.1, 98% done by round 11, nothing past 13.
//
// SAFETY_ROUNDS is NOT a game rule — it's a backstop against a degenerate match
// that can never resolve (two players answering identically deal 0 damage
// forever). It sits far beyond any real match; if it ever fires, something is
// wrong and `endedBySafetyCap` says so.
const SAFETY_ROUNDS = 30;

export function createMatch(opts = {}) {
  const {
    seed = (Math.random() * 1e9) | 0,
    formats,
    pool = 'reasoning',   // which question bank this mode draws from
    // The Raise is part of the game EVERYWHERE, not a ranked-only rule — if
    // casual played by different rules, nobody practising there would be
    // practising the real game. It's hidden for a new player's first few
    // matches instead, so the base loop is learned first.
    raiseEnabled = true,
    // WHO IS IN THE OTHER CHAIR. A controller (see opponent.js) — bot, recorded
    // ghost, or remote peer. The engine only ever learns what it publishes.
    // Omitted means an inert opponent that never answers, which is only useful
    // in tests; real callers always pass one.
    opponent = null,
    // The clock, injectable so a server deadline can drive rounds instead of
    // this machine's monotonic timer. Everything time-related goes through it.
    now = () => performance.now(),
    timings = {},
  } = opts;

  const revealToDamageMs = timings.revealToDamageMs ?? REVEAL_TO_DAMAGE_MS;
  const fatalToEndMs = timings.fatalToEndMs ?? FATAL_TO_END_MS;
  // ONLINE ONLY. Offline, the player clicks "Next round" and the game waits.
  // Online there are two players and no shared button — if each advanced on
  // their own click the two clients would drift apart within a round. So an
  // online match advances itself on a fixed beat, identically on both screens.
  // null = wait for next() to be called (the offline default).
  const autoNextMs = timings.autoNextMs ?? null;

  // `pool` picks the bank (reasoning vs general knowledge); the bot is gone
  // from in here entirely and arrives as an injected opponent controller.
  const questions = pickRounds(SAFETY_ROUNDS, seed, { formats, pool });

  const listeners = new Map();
  const emit = (evt, payload) => {
    (listeners.get(evt) || []).forEach((fn) => fn(payload));
    (listeners.get('*') || []).forEach((fn) => fn({ type: evt, ...payload }));
  };

  const state = {
    seed,
    phase: PHASE.IDLE,
    idx: -1,
    question: null,
    rounds: null,          // no fixed length — the match runs until someone dies
    you: { hp: MAX_HP, damage: 0, cells: 0, dead: false, name: 'You' },
    opp: { hp: MAX_HP, damage: 0, cells: 0, dead: false, name: (opponent && opponent.name) || 'Opponent' },
    log: [],           // 'w' | 'l' | 'd' per round — this IS the share grid
    timeLeft: 1,
    startedAt: 0,
    lastRound: null,
    winner: null,
    // Who has committed this round. The round cannot resolve until both are
    // true — that is the whole of the async-opponent change.
    pending: { you: false, opp: false },
    // How long each side took, in ms. Public information: it is shown to the
    // player and it feeds the raise read. It is NEVER scored.
    lockMs: { you: null, opp: null },
  };

  let timerId = null;
  let oppAnswer = null;    // whatever the controller sent; not read until resolve
  let playerAnswer = null;

  // ---------- timers ----------
  // Every timer the engine owns lives here so teardown can kill all of them.
  // Timers that outlive their match are not cosmetic: a stale callback fires
  // into a destroyed closure and mutates a match nobody is playing any more.
  const timers = new Set();
  function later(ms, fn) {
    const id = setTimeout(() => { timers.delete(id); fn(); }, ms);
    timers.add(id);
    return id;
  }
  function cancel(id) { if (id) { clearTimeout(id); timers.delete(id); } }
  function cancelAll() { timers.forEach(clearTimeout); timers.clear(); }

  // ---------- clock ----------
  function startClock() {
    stopClock();
    const limit = timeLimitFor(state.question);
    state.startedAt = performance.now();
    timerId = setInterval(() => {
      const elapsed = performance.now() - state.startedAt;
      state.timeLeft = Math.max(0, 1 - elapsed / limit);
      emit('tick', { timeLeft: state.timeLeft, msLeft: Math.max(0, limit - elapsed) });
      if (state.timeLeft <= 0) {
        stopClock();
        emit('timeout', {});
        submit(null); // no answer = the worst possible answer, not a free pass
      }
    }, 50);
  }
  function stopClock() { if (timerId) { clearInterval(timerId); timerId = null; } }

  // ---------- rounds ----------
  function nextRound() {
    if (state.you.dead || state.opp.dead) return endMatch();
    state.idx++;
    if (state.idx >= questions.length) return endMatch(true); // safety cap only

    state.question = questions[state.idx];
    state.phase = PHASE.QUESTION;
    state.timeLeft = 1;
    state.lastRound = null;
    oppAnswer = null;
    playerAnswer = null;
    state.pending = { you: false, opp: false };
    state.lockMs = { you: null, opp: null };

    const limitMs = timeLimitFor(state.question);

    // The engine no longer produces the opponent's answer — it waits to be
    // told. The controller decides in private and calls receiveOpponentAnswer()
    // when it is ready, which is exactly what a network message does.
    emit('round_start', {
      idx: state.idx,
      question: publicQuestion(state.question), // answer withheld until reveal
      limitMs,
    });
    startClock();
  }

  // ---------- committing ----------
  // One side has committed. The round resolves only when both have.
  //
  // Order matters and both orders are real: the opponent can finish while you
  // are still typing (you see them waiting), or you can finish first and watch
  // them think. Neither side's clock is affected by the other's.
  function lockIn(side, ms) {
    if (state.phase !== PHASE.QUESTION && state.phase !== PHASE.LOCKED) return;
    if (state.pending[side]) return;

    state.pending[side] = true;
    state.lockMs[side] = ms == null ? Math.round(now() - state.startedAt) : ms;

    emit(side === 'you' ? 'you_locked' : 'opponent_locked', {
      side,
      ms: state.lockMs[side],
      // Whether the round is now waiting on the other side. The HUD uses this
      // to decide between "locked, waiting" and "straight on to the stakes".
      waiting: !(state.pending.you && state.pending.opp),
    });

    if (state.pending.you && state.pending.opp) resolveRound();
  }

  // What the client is allowed to see while the clock is running. Mirrors the
  // RLS rule the real backend will enforce: no answer field reaches the player
  // before they lock in.
  function publicQuestion(q) {
    const { answer, acceptRange, answerBool, answerKey, valueA, valueB, reasoning, sourceNote, ...safe } = q;
    return safe;
  }

  // ---------- submit ----------
  // `answer` shapes:
  //   fermi         -> { value: Number }
  //   binary        -> { choice: 'yes'|'no', confidence: 0.5..0.99 }
  //   higher_lower  -> { pick: 'a'|'b', confidence: 0.5..0.99 }
  //   null          -> timed out
  // Submitting no longer resolves the round — it commits YOUR half of it. The
  // round resolves in resolveRound(), when the opponent is in too.
  function submit(answer) {
    if (state.phase !== PHASE.QUESTION) return null;
    stopClock();
    state.phase = PHASE.LOCKED;
    playerAnswer = answer;
    lockIn('you');
    // For transport. See the note on `local_action` below.
    emit('local_action', { kind: 'answer', round: state.idx, answer, ms: state.lockMs.you });
    return state.lastRound; // null while the opponent is still thinking
  }

  // ---------- local_action ----------
  //
  // Everything the PLAYER just did, in a form something else can put on a wire.
  // The online controller subscribes to this and broadcasts; the peer receives
  // it and feeds it into their engine through receiveOpponent*.
  //
  // It exists as its own event, separate from `you_locked` / `you_declared`,
  // because those are deliberately information-free: they say only THAT you
  // acted, so a local bot can react to your pacing without ever seeing your
  // choice. Keeping the two apart means a future opponent cannot accidentally
  // read what it must not know just by listening to the wrong event.

  // ---------- the opponent's inputs ----------
  // The only three ways anything outside the engine can act for the opponent.
  // A bot on a timer, a replayed recording and a websocket message all arrive
  // through exactly these, which is what keeps them interchangeable.
  function receiveOpponentAnswer(answer, ms) {
    if (state.pending.opp) return;
    if (state.phase !== PHASE.QUESTION && state.phase !== PHASE.LOCKED) return;
    oppAnswer = answer ?? null;
    lockIn('opp', ms);
  }

  // Both sides are committed. Score them, work out the blow, and put the
  // stakes on the table.
  function resolveRound() {
    const q = state.question;
    const you = evaluateAnswer(q, playerAnswer);
    const opp = evaluateAnswer(q, oppAnswer);

    emit('locked', { you: you.display, elapsedMs: state.lockMs.you });

    const { damage, loser, cap } = roundDamage(you.score, opp.score, q.format);
    const result = {
      idx: state.idx,
      question: q,
      truth: truthOf(q),
      you: { ...you, answer: playerAnswer },
      opp: { ...opp, answer: oppAnswer },
      baseDamage: damage,   // before any raise multiplier
      damage,
      loser,
      damageCap: cap,
      elapsedMs: state.lockMs.you,
      lockMs: { ...state.lockMs },
      timedOut: playerAnswer === null,
      raise: null,
    };
    state.lastRound = result;

    // THE RAISE WINDOW. Both answers are locked and NOTHING is revealed — not
    // the truth, not the opponent's answer, not their confidence. All either
    // side knows is how good they think their own answer was, plus how long
    // the other took. That asymmetry is the entire game here.
    if (raiseEnabled) return openRaise(result);

    state.phase = PHASE.REVEAL;
    emit('reveal', result);
    scheduleDamage();
    return result;
  }

  // ---------- the raise ----------
  let raiseState = null;
  let raiseTimerId = null;

  function openRaise(result) {
    state.phase = PHASE.RAISE;
    const cap = result.damageCap;
    // NEITHER side's declaration is known yet. The opponent used to be decided
    // synchronously here, the instant the window opened — fine against a local
    // bot, impossible across a wire. Both are now awaited, and whoever has not
    // declared when the window expires is treated as having passed.
    raiseState = {
      status: RAISE_STATE.OPEN,
      you: null,          // 'raise' | 'pass'
      opp: null,
      raiser: null,
      outcome: 'none',
    };

    emit('raise_window', {
      idx: state.idx,
      windowMs: RAISE_WINDOW_MS,
      multiplier: RAISE_MULT,
      foldCost: foldCost(cap),
      damageCap: cap,
      yourAnswer: result.you.display,
      lockMs: { ...state.lockMs },
    });

    // The window is the engine's, not the view's. Not deciding is a pass.
    cancel(raiseTimerId);
    raiseTimerId = later(RAISE_WINDOW_MS, () => {
      raiseTimerId = null;
      if (raiseState.you === null) raiseState.you = RAISE_TIMEOUT_CHOICE;
      if (raiseState.opp === null) raiseState.opp = RAISE_TIMEOUT_CHOICE;
      settleDeclarations();
    });
    return result;
  }

  // Player declares during the window. 'raise' or 'pass'.
  function declareRaise(choice) {
    if (state.phase !== PHASE.RAISE || !raiseState) return null;
    if (raiseState.status !== RAISE_STATE.OPEN) return null;
    if (raiseState.you !== null) return null;
    raiseState.you = choice === 'raise' ? 'raise' : 'pass';
    // Lets the opponent's controller stop dawdling — see opponent.js. It is
    // told only THAT you declared, never which way.
    emit('you_declared', {});
    emit('local_action', { kind: 'raise', round: state.idx, choice: raiseState.you });
    return settleDeclarations();
  }

  // Opponent declares. Same rules, opposite chair.
  function receiveOpponentRaise(choice) {
    if (state.phase !== PHASE.RAISE || !raiseState) return null;
    if (raiseState.status !== RAISE_STATE.OPEN) return null;
    if (raiseState.opp !== null) return null;
    raiseState.opp = choice === 'raise' ? 'raise' : 'pass';
    return settleDeclarations();
  }

  // Runs on every declaration; does nothing until both are in.
  function settleDeclarations() {
    if (raiseState.you === null || raiseState.opp === null) return { pending: true };
    cancel(raiseTimerId);
    raiseTimerId = null;

    const y = raiseState.you, o = raiseState.opp;
    if (y === 'raise' && o === 'raise') return settleRaise('mutual', null);
    if (y === 'pass' && o === 'pass') return settleRaise('none', null);

    // Exactly one raised — the other must answer it.
    raiseState.raiser = y === 'raise' ? 'you' : 'opp';
    raiseState.status = RAISE_STATE.OFFERED;

    // THE OFFER TIMER. Without it this branch hangs forever — it is the bug
    // that used to park a match in PHASE.RAISE with no clock and no exit.
    cancel(raiseTimerId);
    raiseTimerId = later(OFFER_WINDOW_MS, () => {
      raiseTimerId = null;
      if (raiseState.raiser === 'you') receiveOpponentResponse(OFFER_TIMEOUT_CHOICE);
      else respondRaise(OFFER_TIMEOUT_CHOICE);
    });

    if (raiseState.raiser === 'you') {
      // It is on the opponent now. Its controller answers via receiveOpponentResponse.
      emit('raise_offer_sent', {
        to: 'opp',
        multiplier: RAISE_MULT,
        damageCap: state.lastRound.damageCap,
        foldCost: foldCost(state.lastRound.damageCap),
        windowMs: OFFER_WINDOW_MS,
      });
      return { pending: true };
    }

    emit('raise_offered', {
      by: 'opp',
      multiplier: RAISE_MULT,
      foldCost: foldCost(state.lastRound.damageCap),
      windowMs: OFFER_WINDOW_MS,

      // ---- PARKED (Gustav, 2026-08-07): the raise-latency tell ----
      // "Vega raised · 0.4s into the window". A snap raise and a three-second
      // one read completely differently, and if bluffs are drawn from the fast
      // tail a snap raise stays genuinely ambiguous between conviction and
      // nerve — which is the point of having it at all.
      //
      // The DATA now exists: since the raise became two-sided, the opponent
      // declares on a real clock inside the window (opponent.js) rather than
      // instantly, so an honest latency could be measured and reported here.
      // Still not shown, by Gustav's call — he wants to play some games first
      // and decide whether a second tell is wanted at all. One may be the right
      // number; two tells is a solved puzzle.
    });
    return { pending: true };
  }

  // Player answers the opponent's raise: 'accept' or 'fold'.
  function respondRaise(choice) {
    if (state.phase !== PHASE.RAISE || !raiseState) return null;
    if (raiseState.status !== RAISE_STATE.OFFERED) return null;
    if (raiseState.raiser !== 'opp') return null;   // not your call to make
    cancel(raiseTimerId);
    raiseTimerId = null;
    const c = choice === 'fold' ? 'fold' : 'accept';
    emit('local_action', { kind: 'response', round: state.idx, choice: c });
    return settleRaise(c, 'you');
  }

  // Opponent answers the player's raise.
  function receiveOpponentResponse(choice) {
    if (state.phase !== PHASE.RAISE || !raiseState) return null;
    if (raiseState.status !== RAISE_STATE.OFFERED) return null;
    if (raiseState.raiser !== 'you') return null;
    cancel(raiseTimerId);
    raiseTimerId = null;
    return settleRaise(choice === 'fold' ? 'fold' : 'accept', 'opp');
  }

  function settleRaise(outcome, responder) {
    cancel(raiseTimerId);
    raiseTimerId = null;
    raiseState.status = RAISE_STATE.RESOLVED;
    raiseState.outcome = outcome;
    const r = state.lastRound;
    const stake = resolveStake(outcome, r.damageCap);

    r.raise = {
      outcome,
      raiser: raiseState.raiser,
      responder,
      multiplier: stake.multiplier,
      scored: stake.scored,
    };

    if (stake.scored) {
      r.damage = Math.round(r.baseDamage * stake.multiplier);
    } else {
      // A fold doesn't score the round at all — the folder just eats the cost.
      r.damage = stake.foldCost;
      r.loser = responder === 'you' ? 'you' : 'opp';
      r.folded = true;
    }

    state.phase = PHASE.REVEAL;
    emit('reveal', r);
    scheduleDamage();
    return r;
  }

  // ---------- damage ----------
  //
  // ENGINE-OWNED. This used to be called by the HUD, from a setTimeout, and it
  // is the only REVEAL -> ROUND_END transition and the only writer of the share
  // log — so a view that failed to call it parked the match, and a view that
  // called it early rewrote the scoreboard. A server-authoritative build can
  // never let a client choose when damage lands.
  //
  // It is now scheduled by the engine when the reveal is emitted, and the view
  // subscribes to `damage` instead of causing it. `revealToDamageMs` is
  // injectable so the reveal choreography can move the blow onto the exact
  // frame the truth column hits without the timing living in the HUD.
  function scheduleDamage() {
    later(revealToDamageMs, applyDamage);
  }

  function applyDamage() {
    const r = state.lastRound;
    if (!r || state.phase !== PHASE.REVEAL) return null;

    const target = r.loser === 'you' ? state.you : state.opp;
    target.damage += r.damage;
    target.hp = Math.max(0, MAX_HP - target.damage);
    target.cells = cellsForDamage(target.damage);
    target.dead = target.damage >= MAX_HP;

    state.log.push(r.damage === 0 ? 'd' : r.loser === 'opp' ? 'w' : 'l');
    state.phase = PHASE.ROUND_END;

    const payload = {
      loser: r.loser,
      damage: r.damage,
      you: { ...state.you },
      opp: { ...state.opp },
      fatal: target.dead,
      rimCells: RIM_CELLS,
    };
    emit('damage', payload);
    // Going over the rim IS the loss condition, and the only one. Death ends
    // the match on the spot — but not before the blow has been seen, so the
    // presentation layer gets a beat to play the fall.
    if (target.dead) later(fatalToEndMs, () => endMatch(false));
    else if (autoNextMs != null) later(autoNextMs, nextRound);
    return payload;
  }

  function endMatch(bySafetyCap) {
    if (state.phase === PHASE.MATCH_END) return;
    stopClock();
    cancelAll();   // nothing pending outlives the match
    state.phase = PHASE.MATCH_END;
    const byKnockout = state.you.dead || state.opp.dead;
    // The HP comparison only ever runs in the degenerate safety-cap case.
    const won = state.opp.dead ? true : state.you.dead ? false : state.you.hp > state.opp.hp;
    state.winner = won ? 'you' : 'opp';
    state.byKnockout = byKnockout;
    if (bySafetyCap) console.warn('[plumbline] match hit the ' + SAFETY_ROUNDS + '-round safety cap — this should not happen');
    emit('match_end', {
      winner: state.winner,
      byKnockout,
      endedBySafetyCap: !!bySafetyCap,
      you: { ...state.you },
      opp: { ...state.opp },
      log: state.log.slice(),
      seed: state.seed,
      roundsPlayed: state.log.length,
      shareGrid: shareGrid(),
    });
  }

  // Wordle's actual trick: a plain-text grid that pastes anywhere. This is the
  // viral vector, not the OG image.
  function shareGrid() {
    const glyph = { w: '🟨', l: '⬛', d: '⬜' };
    const cells = state.log.map((x) => glyph[x] || '⬜').join('');
    const head = 'Plumbline ' + (state.winner === 'you' ? 'W' : 'L') +
      ' · ' + state.log.filter((x) => x === 'w').length + '/' + state.log.length;
    const best = bestLine();
    return head + '\n' + cells + (best ? '\n' + best : '');
  }

  function bestLine() {
    // The money line: your single best round, quoted in the game's own terms.
    let best = null;
    for (const entry of history) {
      if (!best || entry.you.score > best.you.score) best = entry;
    }
    return best ? '"' + (best.you.line || '') + '"' : '';
  }

  const history = [];
  on('reveal', (r) => history.push(r));

  function on(evt, fn) {
    if (!listeners.has(evt)) listeners.set(evt, []);
    listeners.get(evt).push(fn);
    return () => off(evt, fn);
  }
  function off(evt, fn) {
    const l = listeners.get(evt);
    if (l) listeners.set(evt, l.filter((f) => f !== fn));
  }

  // Teardown must be total. A destroyed match with a live timer still fires
  // its callback into a dead closure — the classic symptom is the previous
  // match's damage landing on the new one after a "← back".
  function destroy() {
    stopClock();
    cancelAll();
    if (opponent && opponent.detach) opponent.detach();
    listeners.clear();
  }

  const api = {
    state, on, off, destroy, now,
    start: nextRound,
    next: nextRound,

    // ---- the player's inputs ----
    submit,
    declareRaise,        // 'raise' | 'pass' during the window
    respondRaise,        // 'accept' | 'fold' when the opponent has raised

    // ---- the opponent's inputs ----
    // The complete surface a controller may touch. A bot, a replayed recording
    // and a websocket message all arrive through these three and nothing else.
    receiveOpponentAnswer,
    receiveOpponentRaise,
    receiveOpponentResponse,

    // The full question INCLUDING the answer key. Only an opponent controller
    // that must generate an answer may read this, and in a networked build that
    // code runs on the server. Everything the player sees goes through
    // publicQuestion() instead.
    currentQuestion: () => state.question,

    get history() { return history.slice(); },
  };

  // The controller subscribes here, after every listener hook exists but before
  // the first round — nothing has been emitted yet, so it cannot miss anything.
  if (opponent && opponent.attach) opponent.attach(api);

  return api;
}
