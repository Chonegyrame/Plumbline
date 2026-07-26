// Seeded RNG, shared by the question picker and the bot.
//
// Lives in its own module so the bot can be imported (and simulated) without
// dragging in the whole question bank. Determinism is a product requirement,
// not a convenience: a match has to be replayable from a share link.

export function rng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}
