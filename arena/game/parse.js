// Plumbline — number entry.
//
// A Fermi answer is a magnitude, and nobody thinks in magnitudes by counting
// zeroes. "2m" and "2 million" must land on 2000000 exactly as reliably as
// typing seven digits, because an off-by-one-zero typo is a full decade of
// error in a game scored on decades.
//
// Deterministic lookup + one regex. No NLP, no model, nothing probabilistic —
// for the same reason the scoring has no AI in it: a disputed ANSWER PARSE
// would damage trust exactly as much as a disputed score.

// English short scale only. DELIBERATE: Swedish "biljon" is 10^12 while
// English "billion" is 10^9. On a ladder scored in orders of magnitude a
// silent 1000x locale mismatch is catastrophic, so we accept one scale and
// echo the parsed value back so the player can always see what we read.
const SUFFIX = {
  k: 1e3, thousand: 1e3, thousands: 1e3,
  m: 1e6, mil: 1e6, million: 1e6, millions: 1e6,
  b: 1e9, bn: 1e9, billion: 1e9, billions: 1e9,
  t: 1e12, trillion: 1e12, trillions: 1e12,
  q: 1e15, quadrillion: 1e15,
};

// Returns a positive Number, or null if the input isn't a usable amount.
export function parseAmount(raw) {
  if (raw == null) return null;
  let s = String(raw).toLowerCase().trim();
  if (!s) return null;

  // The comma is genuinely ambiguous: "2,000" is two thousand to an English
  // typist, "1,5" is one-and-a-half to a Swedish one. Disambiguate by what
  // FOLLOWS it — a single comma trailed by 1-2 digits can only be a decimal
  // point, because nobody groups thousands in twos. Everything else falls
  // through to the thousands-separator strip below.
  if (/^-?\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.');

  // Commas are treated as THOUSANDS separators and discarded — people type
  // them from habit. That rules out comma-as-decimal; the echo covers the
  // misread. Spaces (our own separator) go the same way.
  s = s.replace(/[,\s  ]/g, '');

  // exponent notation: 2e6, 1.5e-3
  if (/^-?\d*\.?\d+e[+-]?\d+$/.test(s)) {
    const v = Number(s);
    return isFinite(v) && v > 0 ? v : null;
  }

  const m = s.match(/^(-?\d*\.?\d+)([a-z]*)$/);
  if (!m) return null;

  const n = parseFloat(m[1]);
  if (!isFinite(n)) return null;

  const suffix = m[2];
  if (!suffix) return n > 0 ? n : null;

  const mult = lookupSuffix(suffix);
  if (mult == null) return null; // unreadable — better to reject than to guess

  const v = n * mult;
  return isFinite(v) && v > 0 ? v : null;
}

// Exact match first, then UNAMBIGUOUS PREFIX: people truncate ("200 bil",
// "2 mill", "3 tril"), and those can only mean one thing. A prefix is accepted
// only when every word it matches resolves to the SAME magnitude — so "bil"
// (billion/billions) is fine, and anything genuinely ambiguous is refused.
//
// Note what this deliberately does NOT do: fuzzy/typo matching. "millon" is
// rejected rather than guessed. On a ladder scored in orders of magnitude, a
// wrong guess between m and b is a 1000x error handed to the player silently —
// far worse than making them retype. The echo shows what we read either way.
function lookupSuffix(s) {
  if (Object.prototype.hasOwnProperty.call(SUFFIX, s)) return SUFFIX[s];
  let found = null;
  for (const word in SUFFIX) {
    if (!word.startsWith(s)) continue;
    const v = SUFFIX[word];
    if (found === null) found = v;
    else if (found !== v) return null; // ambiguous prefix — refuse to guess
  }
  return found;
}

// ---------- display ----------

// Space-separated thousands (SI style), which is what Gustav reads natively.
// Kept as a single constant so switching to commas is a one-character change.
const GROUP_SEP = ' ';

export function groupDigits(digits) {
  return String(digits).replace(/\B(?=(\d{3})+(?!\d))/g, GROUP_SEP);
}

// Format a full number for display: 2000000 -> "2 000 000"
export function formatAmount(v) {
  if (!isFinite(v)) return '';
  if (v !== Math.floor(v)) {
    const [i, f] = String(v).split('.');
    return groupDigits(i) + '.' + f;
  }
  // Beyond ~1e15 the digit string stops being readable; fall back to exponent.
  if (Math.abs(v) >= 1e16) return v.toExponential(2).replace('e+', ' × 10^');
  return groupDigits(v.toFixed(0));
}

// A short magnitude label to cross-check the digits against: "2 million".
const NAMES = [
  [1e15, 'quadrillion'], [1e12, 'trillion'], [1e9, 'billion'],
  [1e6, 'million'], [1e3, 'thousand'],
];
export function magnitudeLabel(v) {
  if (!isFinite(v) || v <= 0) return '';
  for (const [mag, name] of NAMES) {
    if (v >= mag) {
      const n = v / mag;
      const shown = n >= 100 ? Math.round(n) : Math.round(n * 10) / 10;
      return shown + ' ' + name;
    }
  }
  return '';
}

// ---------- live input formatting ----------
//
// Autofills separators as the player types. They never type one themselves.
// If the field contains letters (shorthand like "2m") we leave it alone —
// formatting mid-word would fight the typist.

export function isPlainNumeric(raw) {
  return /^[\d\s.,  ]*$/.test(String(raw));
}

// Reformat `value` and return {value, caret} preserving the caret's position
// RELATIVE TO THE DIGITS, which is the only stable anchor when separator
// count changes underneath it.
export function reformatWithCaret(value, caret) {
  if (!isPlainNumeric(value)) return { value, caret };

  const digitsBefore = (value.slice(0, caret).match(/\d/g) || []).length;
  const cleaned = value.replace(/[,\s  ]/g, '');
  if (!cleaned) return { value: '', caret: 0 };

  const [intPart, ...rest] = cleaned.split('.');
  const grouped = groupDigits(intPart) + (rest.length ? '.' + rest.join('') : '');

  // walk the new string until we've passed the same number of digits
  let seen = 0, pos = grouped.length;
  for (let i = 0; i < grouped.length; i++) {
    if (seen === digitsBefore) { pos = i; break; }
    if (/\d/.test(grouped[i])) seen++;
  }
  if (seen === digitsBefore && pos === grouped.length) pos = grouped.length;

  return { value: grouped, caret: pos };
}
