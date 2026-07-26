// Plumbline — the pre-match draft (pick / ban).
//
// A ritual before the duel where both players shape what they're about to
// play. Borrowed from MOBA champion drafts and CS/Valorant map veto: the value
// isn't the filtering, it's that you make a READ on your opponent before a
// single question is asked.
//
// Deliberately supports several shapes because the choice between them is a
// CONTENT-BUDGET decision, not a taste one (tools/category-coverage.mjs):
//   'ban'        — each player bans one; draw from everything left. CHEAPEST:
//                  no category needs its own deep bank.
//   'ban-pick'   — each bans one, then each picks one they want emphasised.
//   'pick'       — each picks one; the match is only those. MOST EXPENSIVE:
//                  every pickable category must independently sustain a
//                  player who picks it every single match.
//
// The engine stays out of the argument — it just runs whichever is configured.

import { CATEGORY_IDS } from './categories.js';

export const DRAFT_MODES = {
  ban: { bans: 1, picks: 0 },
  'ban-pick': { bans: 1, picks: 1 },
  pick: { bans: 0, picks: 1 },
};

export const DRAFT_PHASE = {
  BAN: 'ban',
  PICK: 'pick',
  DONE: 'done',
};

// Alternating order so neither seat has a structural edge. In ban phase the
// second banner sees the first ban — that IS the information game — so the
// seats swap for the pick phase to even it out.
export function createDraft(opts = {}) {
  const {
    mode = 'ban',
    pool = CATEGORY_IDS.slice(),
    firstSeat = 'you',
  } = opts;

  const cfg = DRAFT_MODES[mode];
  if (!cfg) throw new Error('unknown draft mode: ' + mode);

  const other = (s) => (s === 'you' ? 'opp' : 'you');

  // Build the turn order up front — it's short, and having it as data makes
  // the whole draft trivially replayable from a seed.
  const order = [];
  for (let i = 0; i < cfg.bans; i++) {
    order.push({ phase: DRAFT_PHASE.BAN, seat: firstSeat });
    order.push({ phase: DRAFT_PHASE.BAN, seat: other(firstSeat) });
  }
  for (let i = 0; i < cfg.picks; i++) {
    order.push({ phase: DRAFT_PHASE.PICK, seat: other(firstSeat) }); // swapped
    order.push({ phase: DRAFT_PHASE.PICK, seat: firstSeat });
  }

  const state = {
    mode,
    step: 0,
    order,
    available: pool.slice(),
    bans: { you: [], opp: [] },
    picks: { you: [], opp: [] },
    phase: order.length ? order[0].phase : DRAFT_PHASE.DONE,
    turn: order.length ? order[0].seat : null,
  };

  const listeners = [];
  const emit = (evt) => listeners.forEach((fn) => fn(evt, snapshot()));

  function snapshot() {
    return JSON.parse(JSON.stringify({
      mode: state.mode, step: state.step, phase: state.phase, turn: state.turn,
      available: state.available, bans: state.bans, picks: state.picks,
    }));
  }

  function legalMoves(seat) {
    if (state.phase === DRAFT_PHASE.DONE) return [];
    if (seat && seat !== state.turn) return [];
    return state.available.slice();
  }

  function choose(seat, categoryId) {
    if (state.phase === DRAFT_PHASE.DONE) return { ok: false, reason: 'draft is over' };
    if (seat !== state.turn) return { ok: false, reason: 'not your turn' };
    if (!state.available.includes(categoryId)) return { ok: false, reason: 'not available' };

    state.available = state.available.filter((c) => c !== categoryId);
    if (state.phase === DRAFT_PHASE.BAN) state.bans[seat].push(categoryId);
    else state.picks[seat].push(categoryId);

    state.step++;
    if (state.step >= order.length) {
      state.phase = DRAFT_PHASE.DONE;
      state.turn = null;
    } else {
      state.phase = order[state.step].phase;
      state.turn = order[state.step].seat;
    }
    emit(state.phase === DRAFT_PHASE.DONE ? 'draft_done' : 'draft_step');
    return { ok: true, ...snapshot() };
  }

  // What the match should actually draw from once the draft resolves.
  //
  // With picks, the match is WEIGHTED toward the picked categories rather than
  // restricted to them. Restricting is what makes a narrow bank run dry, and
  // it also means a player can dodge everything they're weak at — which stops
  // the ladder measuring general judgment and starts it measuring speciality.
  function resolve() {
    const picked = [...state.picks.you, ...state.picks.opp];
    const banned = [...state.bans.you, ...state.bans.opp];
    const allowed = pool.filter((c) => !banned.includes(c));
    return {
      allowed,
      emphasis: picked,          // drawn from more often, not exclusively
      emphasisWeight: 3,         // a picked category is 3x as likely to come up
      banned,
    };
  }

  return {
    get state() { return snapshot(); },
    legalMoves,
    choose,
    resolve,
    on(fn) { listeners.push(fn); return () => listeners.splice(listeners.indexOf(fn), 1); },
    isDone: () => state.phase === DRAFT_PHASE.DONE,
  };
}
