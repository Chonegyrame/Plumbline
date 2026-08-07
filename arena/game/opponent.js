// Plumbline — opponent controllers.
//
// THE SEAM. The engine does not know what is sitting in the opponent's chair.
// It publishes what happened and exposes three inputs — an answer, a raise
// declaration, a response to a raise — and something outside drives them.
//
// That "something" is a controller. There are three of them, eventually:
//
//   createBotOpponent   a local bot on timers          (here, today)
//   createGhostOpponent a recorded human, replayed     (the challenge link)
//   createRemoteOpponent a live peer over Supabase     (the real online duel)
//
// All three are the same shape to the engine, so swapping them is a data-source
// change and never a rules change. Nothing below is allowed to reach into the
// engine and mutate it; a controller may only call the three receive* methods,
// exactly as a network message would.
//
// The bot is the only controller that gets to read the answer key
// (`match.currentQuestion()`), because it has to generate an answer. In a
// networked build the equivalent code runs on the server, where reading the
// answer is not a leak. See match.js `publicQuestion`.

import { makeBot } from './bot.js';
import { evaluateAnswer } from './scoring.js';
import { takePoint } from './raise.js';

// Matches the engine's own estimate; used only to size the bot's take point.
const EXPECTED_DAMAGE_FRAC = 0.45;

// ---------- the wait cap ----------
//
// The opponent may finish whenever it likes BEFORE you — that's the tell, and
// it is untouched. But once YOU have committed it has at most MAX_TAIL_MS left.
// Waiting is the one genuinely dead part of an asynchronous opponent: you have
// decided, nothing on screen moves, and you are simply held.
//
// This only ever SHORTENS a wait; a draw already landing inside the tail stands.
//
// It lives HERE, in the bot controller, and not in the engine — because it is a
// property of this opponent, not a rule of the game. You cannot hurry a human,
// and the remote controller must not pretend otherwise.
const MIN_TAIL_MS = 300;    // never the same instant — that reads as scripted
const MAX_TAIL_MS = 2000;   // the longest you can ever be left waiting

// The bot's raise decision needs a duration too, or the stakes would resolve
// the instant you clicked. Shorter than the answer tail: deciding whether to
// double is a smaller thought than producing an estimate.
const RAISE_MIN_MS = 500, RAISE_MAX_MS = 2600;
const RAISE_TAIL_MIN_MS = 250, RAISE_TAIL_MAX_MS = 1100;

export function createBotOpponent(opts = {}) {
  const { preset = 'steady', seed = 7 } = opts;
  const bot = makeBot(preset, seed);

  let match = null;
  let offs = [];
  const timers = new Set();

  const later = (ms, fn) => {
    const id = setTimeout(() => { timers.delete(id); fn(); }, Math.max(0, ms));
    timers.add(id);
    return id;
  };
  const cancel = (id) => { if (id) { clearTimeout(id); timers.delete(id); } };
  const cancelAll = () => { timers.forEach(clearTimeout); timers.clear(); };

  // Per-round working state. `belief` is formed ONCE and reused by every
  // decision in the round, so the bot holds one consistent opinion of its own
  // answer rather than re-rolling a fresh one per choice.
  let answer = null, belief = 0.5, roundStartedAt = 0;
  let lockTimer = null, lockAt = 0, locked = false;
  let raiseTimer = null, raiseAt = 0, declared = false;

  function resetRound() {
    cancel(lockTimer); cancel(raiseTimer);
    lockTimer = raiseTimer = null;
    answer = null; belief = 0.5; locked = false; declared = false;
    lockAt = raiseAt = 0;
  }

  function attach(m) {
    match = m;

    offs.push(m.on('round_start', ({ limitMs }) => {
      resetRound();
      const q = m.currentQuestion();
      if (!q) return;
      roundStartedAt = m.now();

      // Decide NOW, in private. Only the FACT of being finished is published,
      // later, on the bot's own clock.
      answer = q.format === 'fermi' ? bot.answerFermi(q)
        : q.format === 'binary' ? bot.answerBinary(q)
        : bot.answerHigherLower(q);
      belief = bot.appraise(evaluateAnswer(q, answer));

      lockAt = bot.thinkMs(q, belief, limitMs);
      lockTimer = later(lockAt, commitAnswer);
    }));

    // The player committed. Cap how much longer they can be left waiting.
    offs.push(m.on('you_locked', ({ ms }) => {
      if (locked || !lockTimer) return;
      if (lockAt <= ms + MAX_TAIL_MS) return;   // already lands in time
      cancel(lockTimer);
      lockAt = ms + bot.tailMs(MIN_TAIL_MS, MAX_TAIL_MS);
      lockTimer = later(lockAt - elapsed(), commitAnswer);
    }));

    offs.push(m.on('raise_window', ({ windowMs }) => {
      declared = false;
      cancel(raiseTimer);
      // Decide on its own clock, inside the window. Leaves room for a future
      // raise-latency tell without inventing one now — the timing is real.
      raiseAt = bot.tailMs(RAISE_MIN_MS, Math.min(RAISE_MAX_MS, windowMs - 400));
      raiseTimer = later(raiseAt, commitDeclaration);
    }));

    // The player declared first; don't leave them holding.
    offs.push(m.on('you_declared', () => {
      if (declared || !raiseTimer) return;
      cancel(raiseTimer);
      raiseTimer = later(bot.tailMs(RAISE_TAIL_MIN_MS, RAISE_TAIL_MAX_MS), commitDeclaration);
    }));

    // The player raised and it is on the bot to take it or fold.
    offs.push(m.on('raise_offer_sent', ({ damageCap }) => {
      const takePt = takePoint(damageCap, EXPECTED_DAMAGE_FRAC * damageCap);
      later(bot.tailMs(RAISE_TAIL_MIN_MS, RAISE_TAIL_MAX_MS), () => {
        if (!match) return;
        match.receiveOpponentResponse(bot.acceptsRaise(belief, takePt) ? 'accept' : 'fold');
      });
    }));
  }

  const elapsed = () => (match ? match.now() - roundStartedAt : 0);

  function commitAnswer() {
    if (!match || locked) return;
    locked = true; lockTimer = null;
    match.receiveOpponentAnswer(answer, Math.round(elapsed()));
  }

  function commitDeclaration() {
    if (!match || declared) return;
    declared = true; raiseTimer = null;
    match.receiveOpponentRaise(bot.wantsToRaise(belief) ? 'raise' : 'pass');
  }

  return {
    name: bot.name,
    preset,
    bot,                     // exposed for tools/sims; the engine never reads it
    attach,
    detach() {
      cancelAll();
      offs.forEach((off) => { try { off(); } catch { /* listener already gone */ } });
      offs = [];
      match = null;
    },
  };
}

// ---------------------------------------------------------------------------
// A REAL PERSON, over the wire.
//
// Note how much smaller this is than the bot. It has no opinions, no timers and
// no policy — it forwards. Everything that made the bot complicated (deciding
// when to lock, what to believe, whether to raise) is a human on the other end.
//
// It does two jobs at once, which is the only asymmetry with the bot: it feeds
// the peer's actions IN via receiveOpponent*, and it puts the local player's
// actions OUT on the wire by listening for `local_action`.
export function createRemoteOpponent({ room, name }) {
  let match = null;
  let offs = [];

  return {
    name: name || 'Opponent',

    attach(m) {
      match = m;

      // OUT — whatever the player just did goes on the wire verbatim.
      offs.push(m.on('local_action', ({ kind, round, answer, ms, choice }) => {
        if (kind === 'answer') room.send('answer', { round, answer, ms });
        else if (kind === 'raise') room.send('raise', { round, choice });
        else if (kind === 'response') room.send('response', { round, choice });
      }));
    },

    // IN — called by the room when a message lands. Guarded on round index:
    // a message from a round we have already left is stale and must not be
    // applied to the current one. Cheap insurance against reordering.
    receive(kind, payload) {
      if (!match) return;
      if (payload.round != null && payload.round !== match.state.idx) return;
      if (kind === 'answer') match.receiveOpponentAnswer(payload.answer ?? null, payload.ms);
      else if (kind === 'raise') match.receiveOpponentRaise(payload.choice);
      else if (kind === 'response') match.receiveOpponentResponse(payload.choice);
    },

    detach() {
      offs.forEach((off) => { try { off(); } catch { /* already gone */ } });
      offs = [];
      match = null;
    },
  };
}
