// Plumbline — demo / attract mode.
//
// This is NOT a separate fake path. It runs the REAL match engine with a
// second bot standing in for the player, so whatever you see here is exactly
// what the game does: real questions, real scoring, real cumulative knockback.
// If the demo looks wrong, the game is wrong.

import { createMatch } from './match.js';
import { makeBot } from './bot.js';
import { takePoint } from './raise.js';

// Beats between events. Slower than a played round on purpose — nobody is
// reading the question, they're watching two blobs get hit.
const THINK_MIN = 2200, THINK_MAX = 4200;
const AFTER_DAMAGE = 4200;   // sit in the tableau before moving on
const AFTER_MATCH = 5200;    // let the result breathe, then re-rack

export function createDemo({ arena, hud, onMatch, seed }) {
  let match = null;
  let stopped = false;
  const timers = new Set();
  const tally = { matches: 0, knockouts: 0 };

  const wait = (ms, fn) => {
    const id = setTimeout(() => { timers.delete(id); if (!stopped) fn(); }, ms);
    timers.add(id);
    return id;
  };
  const clearAll = () => { timers.forEach(clearTimeout); timers.clear(); };

  // The demo's "player" is just another bot. Skill is varied per match so the
  // attract loop isn't the same duel every time.
  let n = 0;
  function rack() {
    if (stopped) return;
    const matchSeed = ((seed || 1) + n * 7919) >>> 0;
    const presets = ['novice', 'steady', 'sharp'];
    const youPreset = presets[n % 3];
    const oppPreset = presets[(n + 2) % 3];
    n++;

    if (match) match.destroy();
    match = createMatch({ seed: matchSeed, botPreset: oppPreset });

    // stand-in for the human side
    const ghost = makeBot(youPreset, matchSeed ^ 0x9e3779b9);

    match.on('round_start', ({ question, limitMs }) => {
      const delay = Math.min(
        THINK_MIN + ((matchSeed >> 3) % (THINK_MAX - THINK_MIN)),
        limitMs - 900 // always beat the clock; a timeout would read as a bug
      );
      wait(delay, () => {
        const q = fullQuestion(match, question);
        if (!q) return;
        if (q.format === 'fermi') match.submit(ghost.answerFermi(q));
        else if (q.format === 'binary') match.submit(ghost.answerBinary(q));
        else match.submit(ghost.answerHigherLower(q));
      });
    });

    // The ghost plays the raise too, so the demo exercises the real mechanic
    // rather than skipping past it. It judges only its OWN answer, same as a
    // human at the window.
    match.on('raise_window', ({ damageCap }) => {
      wait(900 + ((matchSeed >> 5) % 900), () => {
        const own = match.state.lastRound && match.state.lastRound.you;
        match.declareRaise(ghost.wantsToRaise(own) ? 'raise' : 'pass');
      });
    });

    match.on('raise_offered', () => {
      wait(1100, () => {
        const r = match.state.lastRound;
        const own = r && r.you;
        const takePt = takePoint(r.damageCap, r.damageCap * 0.45);
        match.respondRaise(ghost.acceptsRaise(own, takePt) ? 'accept' : 'fold');
      });
    });

    match.on('damage', (d) => {
      if (d.fatal) return; // match_end takes it from here
      wait(AFTER_DAMAGE, () => match.next());
    });

    // Soak-test instrumentation: how often does a match actually end at the
    // rim vs. run out of rounds? Open balance question — see session-state.
    match.on('match_end', (m) => {
      tally.matches++;
      if (m.byKnockout) tally.knockouts++;
      console.log('[demo] match ' + tally.matches + ' — ' +
        (m.byKnockout ? 'KNOCKOUT at round ' + m.roundsPlayed : 'points decision after ' + m.roundsPlayed) +
        ' | you ' + Math.max(0, m.you.hp) + ' vs opp ' + Math.max(0, m.opp.hp) +
        ' | knockouts so far ' + tally.knockouts + '/' + tally.matches);
      wait(AFTER_MATCH, rack);
    });

    if (onMatch) onMatch(match, { youName: ghost.name });
    match.start();
  }

  // The engine deliberately withholds the answer from the public question
  // object (that's the anti-cheat rule). The demo bot needs it, so it reaches
  // into the engine's own state rather than the engine leaking it to clients.
  function fullQuestion(m, publicQ) {
    const q = m.state.question;
    return q && q.id === publicQ.id ? q : null;
  }

  rack();

  return {
    stop() {
      stopped = true;
      clearAll();
      if (match) { match.destroy(); match = null; }
    },
    get match() { return match; },
  };
}
