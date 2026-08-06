// Plumbline — the match state machine.
//
// This is the game engine proper. It owns rounds, the clock, HP, and death,
// and it knows NOTHING about three.js or the DOM. It emits events; the arena
// and the HUD subscribe. That separation is the point: the same engine drives
// the 3D arena, a 2D fallback, and (later) a server-authoritative duel where
// the timer comes from Postgres instead of performance.now().

import {
  fermiScore, brierScore, pickScore, fermiDecades, roundDamage,
  cellsForDamage, offByLine, compact, MAX_HP, RIM_CELLS,
} from './scoring.js';
import { pickRounds } from './questions.js';
import { makeBot } from './bot.js';
import {
  RAISE_STATE, RAISE_MULT, RAISE_WINDOW_MS, foldCost, resolveStake, takePoint,
} from './raise.js';

// Roughly what fraction of a format's cap a typical round actually deals —
// measured at ~2,000 average against caps of 3,000/6,000 (tools/sim-balance.mjs).
// Used only to compute the bot's take point.
const EXPECTED_DAMAGE_FRAC = 0.45;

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
  LOCKED: 'locked',       // answer in, waiting on the opponent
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
    botPreset = 'steady',
    formats,
    pool = 'reasoning',   // which question bank this mode draws from
    // The Raise is part of the game EVERYWHERE, not a ranked-only rule — if
    // casual played by different rules, nobody practising there would be
    // practising the real game. It's hidden for a new player's first few
    // matches instead, so the base loop is learned first.
    raiseEnabled = true,
  } = opts;

  const bot = makeBot(botPreset, seed ^ 0x5f3759df);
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
    opp: { hp: MAX_HP, damage: 0, cells: 0, dead: false, name: bot.name },
    log: [],           // 'w' | 'l' | 'd' per round — this IS the share grid
    timeLeft: 1,
    startedAt: 0,
    lastRound: null,
    winner: null,
  };

  let timerId = null;
  let botAnswer = null;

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
    botAnswer = null;

    emit('round_start', {
      idx: state.idx,
      question: publicQuestion(state.question), // answer withheld until reveal
      limitMs: timeLimitFor(state.question),
    });
    startClock();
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
  function submit(answer) {
    if (state.phase !== PHASE.QUESTION) return;
    stopClock();
    state.phase = PHASE.LOCKED;

    const q = state.question;
    const elapsedMs = performance.now() - state.startedAt;
    const oppAns = drawBotAnswer(q);

    const you = evaluate(q, answer);
    const opp = evaluate(q, oppAns);

    emit('locked', { you: you.display, elapsedMs });

    const { damage, loser, cap } = roundDamage(you.score, opp.score, q.format);
    const result = {
      idx: state.idx,
      question: q,
      truth: truthOf(q),
      you: { ...you, answer },
      opp: { ...opp, answer: oppAns },
      baseDamage: damage,   // before any raise multiplier
      damage,
      loser,
      damageCap: cap,
      elapsedMs,
      timedOut: answer === null,
      raise: null,
    };
    state.lastRound = result;

    // THE RAISE WINDOW. Both answers are locked and NOTHING is revealed — not
    // the truth, not the opponent's answer, not their confidence. All either
    // side knows is how good they think their own answer was. That asymmetry
    // is the entire game here.
    if (raiseEnabled) return openRaise(result);

    state.phase = PHASE.REVEAL;
    emit('reveal', result);
    return result;
  }

  // ---------- the raise ----------
  let raiseState = null;

  function openRaise(result) {
    state.phase = PHASE.RAISE;
    const cap = result.damageCap;
    raiseState = {
      status: RAISE_STATE.OPEN,
      you: null,          // 'raise' | 'pass'
      opp: null,
      raiser: null,
      outcome: 'none',
    };
    // The bot decides at the same moment the player does; neither sees the
    // other's choice first, so there's no seat advantage.
    raiseState.opp = bot.wantsToRaise(result.opp) ? 'raise' : 'pass';

    emit('raise_window', {
      idx: state.idx,
      windowMs: RAISE_WINDOW_MS,
      multiplier: RAISE_MULT,
      foldCost: foldCost(cap),
      damageCap: cap,
      yourAnswer: result.you.display,
    });
    return result;
  }

  // Player declares during the window. 'raise' or 'pass'.
  function declareRaise(choice) {
    if (state.phase !== PHASE.RAISE || !raiseState) return null;
    if (raiseState.status !== RAISE_STATE.OPEN) return null;
    raiseState.you = choice === 'raise' ? 'raise' : 'pass';

    const y = raiseState.you, o = raiseState.opp;
    if (y === 'raise' && o === 'raise') return settleRaise('mutual', null);
    if (y === 'pass' && o === 'pass') return settleRaise('none', null);

    // Exactly one raised — the other must answer it.
    raiseState.raiser = y === 'raise' ? 'you' : 'opp';
    raiseState.status = RAISE_STATE.OFFERED;

    if (raiseState.raiser === 'you') {
      // bot responds
      const takePt = takePoint(state.lastRound.damageCap, EXPECTED_DAMAGE_FRAC * state.lastRound.damageCap);
      const accepts = bot.acceptsRaise(state.lastRound.opp, takePt);
      return settleRaise(accepts ? 'accept' : 'fold', 'opp');
    }
    emit('raise_offered', {
      by: 'opp',
      multiplier: RAISE_MULT,
      foldCost: foldCost(state.lastRound.damageCap),
      windowMs: RAISE_WINDOW_MS,   // the offer needs its own clock, same as the declare window
    });
    return { pending: true };
  }

  // Player answers the opponent's raise: 'accept' or 'fold'.
  function respondRaise(choice) {
    if (state.phase !== PHASE.RAISE || !raiseState) return null;
    if (raiseState.status !== RAISE_STATE.OFFERED) return null;
    return settleRaise(choice === 'fold' ? 'fold' : 'accept', 'you');
  }

  function settleRaise(outcome, responder) {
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
    return r;
  }

  function drawBotAnswer(q) {
    if (botAnswer) return botAnswer;
    if (q.format === 'fermi') botAnswer = bot.answerFermi(q);
    else if (q.format === 'binary') botAnswer = bot.answerBinary(q);
    else botAnswer = bot.answerHigherLower(q);
    return botAnswer;
  }

  // ---------- evaluation ----------
  function evaluate(q, answer) {
    if (q.format === 'fermi') {
      const v = answer && answer.value > 0 ? answer.value : null;
      const score = v === null ? 0 : fermiScore(v, q.answer);
      return {
        score,
        decades: v === null ? Infinity : fermiDecades(v, q.answer),
        display: v === null ? 'no answer' : compact(v) + (q.unit ? ' ' + q.unit : ''),
        line: v === null ? 'no answer' : offByLine(v, q.answer),
        raw: v,
      };
    }
    if (q.format === 'binary') {
      if (!answer) return { score: brierScore(0.5, q.answerBool ? 1 : 0), display: 'no answer', line: 'no answer', p: 0.5, correct: false };
      const p = answer.choice === 'yes' ? answer.confidence : 1 - answer.confidence;
      const outcome = q.answerBool ? 1 : 0;
      const correct = (answer.choice === 'yes') === q.answerBool;
      return {
        score: brierScore(p, outcome),
        display: answer.choice.toUpperCase() + ' · ' + Math.round(answer.confidence * 100) + '%',
        line: correct ? 'right, ' + Math.round(answer.confidence * 100) + '% sure' : 'wrong, ' + Math.round(answer.confidence * 100) + '% sure',
        p, correct,
      };
    }
    // higher_lower
    if (!answer) return { score: pickScore(0.5, false), display: 'no answer', line: 'no answer', p: 0.5, correct: false };
    const correct = answer.pick === q.answerKey;
    return {
      score: pickScore(answer.confidence, correct),
      display: (answer.pick === 'a' ? q.optionA : q.optionB) + ' · ' + Math.round(answer.confidence * 100) + '%',
      line: correct ? 'right, ' + Math.round(answer.confidence * 100) + '% sure' : 'wrong, ' + Math.round(answer.confidence * 100) + '% sure',
      p: answer.confidence, correct,
    };
  }

  function truthOf(q) {
    if (q.format === 'fermi') return { text: compact(q.answer) + (q.unit ? ' ' + q.unit : ''), value: q.answer };
    if (q.format === 'binary') return { text: q.answerBool ? 'YES' : 'NO', value: q.answerBool };
    return { text: (q.answerKey === 'a' ? q.optionA : q.optionB), value: q.answerKey };
  }

  // ---------- damage ----------
  // Called by the presentation layer at the moment the truth column lands, so
  // the number and the physical blow happen on the same frame.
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
    if (target.dead) setTimeout(() => endMatch(false), 1400);
    return payload;
  }

  function endMatch(bySafetyCap) {
    if (state.phase === PHASE.MATCH_END) return;
    stopClock();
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

  function destroy() { stopClock(); listeners.clear(); }

  return {
    state, on, off, destroy,
    start: nextRound,
    next: nextRound,
    submit,
    declareRaise,        // 'raise' | 'pass' during the window
    respondRaise,        // 'accept' | 'fold' when the opponent has raised
    applyDamage,
    get history() { return history.slice(); },
    bot,
  };
}
