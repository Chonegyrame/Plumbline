// Plumbline — the wire.
//
// Two browsers, one Supabase Realtime channel, three kinds of message. That is
// the whole of the online alpha.
//
// WHY THERE IS NO GAME SERVER HERE. The scoring engine is closed-form and
// deterministic — no AI, no randomness, no lookups (CLAUDE.md, "V1 scoring uses
// NO AI"). Give two clients the same seed and the same pair of answers and they
// compute byte-identical damage without consulting anyone. So Supabase is a
// message pipe, not a referee, and there is no server-side game loop to write.
//
// WHAT THAT COSTS, stated plainly because it must not be forgotten:
//   - Each client reports its OWN answer and its OWN time. Two friends testing
//     whether the game is fun cannot meaningfully cheat each other; a ranked
//     ladder built this way could be beaten by anyone who opens devtools.
//   - The whole question bank, answers included, is in the JS bundle.
//   - There is no reconnect. Close the tab and the match is gone.
// All three are fine for an alpha and none of them are fine for a ladder. The
// fix for all three is the same and it is a real job: questions move server
// side, and a Postgres function becomes the referee. Do not ship a rating
// system on top of this file.

import { createClient } from '@supabase/supabase-js';

// Publishable key — designed to be public and safe in a client bundle; it grants
// nothing beyond what RLS allows. Inlined with an env override so a fresh clone
// and a Vercel deploy both work without setup.
const SUPABASE_URL = import.meta.env?.VITE_SUPABASE_URL || 'https://erhdrdpqpzhtdrwjbqjr.supabase.co';
const SUPABASE_KEY = import.meta.env?.VITE_SUPABASE_KEY || 'sb_publishable_uCu-KDG1WX9SsJjTVjiJ0Q_hu4BA1Ds';

const clientOpts = { realtime: { params: { eventsPerSecond: 20 } } };

// A fresh, independent client. Each browser tab needs exactly one, but two
// clients in ONE process (a test harness driving both sides of a duel) must not
// share: supabase-js hands back the same channel object for the same topic, so
// the second subscriber would inherit the first's already-subscribed channel
// and throw. Hence the singleton is a convenience, not the only way in.
export function newSupabaseClient() {
  return createClient(SUPABASE_URL, SUPABASE_KEY, clientOpts);
}

let client = null;
export function supabase() {
  if (!client) client = newSupabaseClient();
  return client;
}

// Room codes are typed and read aloud, so no 0/O or 1/I/L.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function newRoomCode(len = 5) {
  const buf = new Uint32Array(len);
  crypto.getRandomValues(buf);
  return Array.from(buf, (n) => ALPHABET[n % ALPHABET.length]).join('');
}

export function roomLink(code) {
  const u = new URL(window.location.href);
  u.hash = '';
  u.search = '?m=' + encodeURIComponent(code);
  return u.toString();
}

export function roomFromUrl() {
  const m = new URLSearchParams(window.location.search).get('m');
  return m ? m.toUpperCase().trim() : null;
}

// ---------------------------------------------------------------------------
// A room. Both sides call this; `host` decides who picks the seed.
//
// Handshake, deliberately dumb so it cannot deadlock:
//   joiner  --hello-->  host          (repeated until answered)
//   host    --start-->  joiner        (seed + names; host replies to every
//                                      hello, but only starts once)
// A repeated hello is how the joiner survives arriving before the host is
// listening — there is no ordering guarantee on channel subscription, and a
// one-shot hello that lands early is a silently dead room.
export function createRoom({ code, host, name, client: given, onPeer, onStart, onMessage, onLeave }) {
  const sb = given || supabase();
  const channel = sb.channel('plumbline-' + code, {
    config: { broadcast: { self: false }, presence: { key: host ? 'host' : 'guest' } },
  });

  let started = false;
  let helloTimer = null;
  let peerName = null;
  const send = (event, payload) => channel.send({ type: 'broadcast', event, payload });

  channel.on('broadcast', { event: 'hello' }, ({ payload }) => {
    peerName = payload?.name || 'Opponent';
    if (!host) return;
    if (onPeer) onPeer(peerName);
    // Reply every time — a duplicate start is harmless, a missed one is fatal.
    send('start', { seed: startSeed(), hostName: name, guestName: peerName });
    if (!started) {
      started = true;
      if (onStart) onStart({ seed: startSeed(), youAreHost: true, peerName });
    }
  });

  channel.on('broadcast', { event: 'start' }, ({ payload }) => {
    if (host || started) return;
    started = true;
    stopHello();
    peerName = payload?.hostName || 'Opponent';
    if (onPeer) onPeer(peerName);
    if (onStart) onStart({ seed: payload.seed, youAreHost: false, peerName });
  });

  ['answer', 'raise', 'response'].forEach((kind) => {
    channel.on('broadcast', { event: kind }, ({ payload }) => {
      if (onMessage) onMessage(kind, payload || {});
    });
  });

  channel.on('broadcast', { event: 'bye' }, () => { if (onLeave) onLeave(); });

  // Presence gives us "they closed the tab" for free.
  channel.on('presence', { event: 'leave' }, () => { if (started && onLeave) onLeave(); });

  let seed = null;
  function startSeed() {
    if (seed == null) seed = (Math.random() * 1e9) | 0;
    return seed;
  }

  function stopHello() { if (helloTimer) { clearInterval(helloTimer); helloTimer = null; } }

  channel.subscribe((status) => {
    if (status !== 'SUBSCRIBED') return;
    channel.track({ name, host: !!host });
    if (host) return;
    send('hello', { name });
    helloTimer = setInterval(() => { if (!started) send('hello', { name }); else stopHello(); }, 700);
  });

  return {
    code,
    send,
    get peerName() { return peerName; },
    leave() {
      stopHello();
      try { send('bye', {}); } catch { /* channel already gone */ }
      sb.removeChannel(channel);
    },
  };
}
