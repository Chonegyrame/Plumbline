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

// ---------- units ----------
//
// The QUESTION fixes the unit; the player types a bare number. But a typed
// unit of the same dimension is tolerated and converted ("0.5 tonnes" on a kg
// question = 500), because punishing "500 kg" on a kg question would be
// pedantry. A unit of the WRONG dimension is refused loudly — on a log-scored
// ladder a silent kg/tonne misread is a 3-orders-of-magnitude error that has
// nothing to do with estimation skill.
//
// Same philosophy as the magnitude table above: deterministic lookup only.
// Factors convert TO the dimension's base unit.
const UNIT_TABLES = {
  mass: { // base: kg
    mg: 1e-6, milligram: 1e-6, milligrams: 1e-6,
    g: 1e-3, gram: 1e-3, grams: 1e-3,
    kg: 1, kilogram: 1, kilograms: 1, kilo: 1, kilos: 1,
    ton: 1e3, tons: 1e3, tonne: 1e3, tonnes: 1e3, 'metric ton': 1e3, 'metric tons': 1e3,
    lb: 0.4536, lbs: 0.4536, pound: 0.4536, pounds: 0.4536,
  },
  length: { // base: m
    mm: 1e-3, millimetre: 1e-3, millimetres: 1e-3, millimeter: 1e-3, millimeters: 1e-3,
    cm: 1e-2, centimetre: 1e-2, centimetres: 1e-2, centimeter: 1e-2, centimeters: 1e-2,
    m: 1, metre: 1, metres: 1, meter: 1, meters: 1,
    km: 1e3, kilometre: 1e3, kilometres: 1e3, kilometer: 1e3, kilometers: 1e3,
    mile: 1609.344, miles: 1609.344,
    ft: 0.3048, foot: 0.3048, feet: 0.3048,
  },
  time: { // base: s
    s: 1, sec: 1, secs: 1, second: 1, seconds: 1,
    min: 60, mins: 60, minute: 60, minutes: 60,
    h: 3600, hr: 3600, hrs: 3600, hour: 3600, hours: 3600,
    day: 86400, days: 86400,
    week: 604800, weeks: 604800,
    month: 2629800, months: 2629800,
    yr: 31557600, yrs: 31557600, year: 31557600, years: 31557600,
    decade: 315576000, decades: 315576000,
    century: 3155760000, centuries: 3155760000,
  },
  volume: { // base: litre
    ml: 1e-3, millilitre: 1e-3, millilitres: 1e-3, milliliter: 1e-3, milliliters: 1e-3,
    cl: 1e-2,
    l: 1, litre: 1, litres: 1, liter: 1, liters: 1,
    'm³': 1e3, m3: 1e3, 'cubic metre': 1e3, 'cubic metres': 1e3, 'cubic meter': 1e3, 'cubic meters': 1e3,
    'km³': 1e12, km3: 1e12, 'cubic kilometre': 1e12, 'cubic kilometres': 1e12,
    'cubic kilometer': 1e12, 'cubic kilometers': 1e12,
    gallon: 3.785, gallons: 3.785,
  },
  area: { // base: m²
    'm²': 1, m2: 1, 'square metre': 1, 'square metres': 1, 'square meter': 1, 'square meters': 1,
    ha: 1e4, hectare: 1e4, hectares: 1e4,
    'km²': 1e6, km2: 1e6, 'square kilometre': 1e6, 'square kilometres': 1e6,
    'square kilometer': 1e6, 'square kilometers': 1e6,
  },
};

const UNIT_REVERSE = {};
for (const dim in UNIT_TABLES) {
  for (const alias in UNIT_TABLES[dim]) {
    UNIT_REVERSE[alias] = { dim, factor: UNIT_TABLES[dim][alias] };
  }
}

// Single letters stay MAGNITUDES ("2m" = 2 million — the input's own promise)
// unless the question's own dimension claims them ("500 m" on a metres
// question is metres). Deterministic either way, and the echo confirms.
const MAG_LETTERS = new Set(['k', 'm', 'b', 't', 'q']);

function unitFor(token, canonDim) {
  if (canonDim && UNIT_TABLES[canonDim] &&
      Object.prototype.hasOwnProperty.call(UNIT_TABLES[canonDim], token)) {
    return { dim: canonDim, factor: UNIT_TABLES[canonDim][token] };
  }
  if (MAG_LETTERS.has(token)) return null;
  return Object.prototype.hasOwnProperty.call(UNIT_REVERSE, token) ? UNIT_REVERSE[token] : null;
}

export function resolveUnit(unitStr) {
  if (!unitStr) return null;
  const s = String(unitStr).toLowerCase().trim();
  return Object.prototype.hasOwnProperty.call(UNIT_REVERSE, s) ? UNIT_REVERSE[s] : null;
}

const stripPlural = (s) => String(s).toLowerCase().trim().replace(/s$/, '');

// Full-fat answer parse: number + optional magnitude words + optional unit,
// converted into the question's canonical unit.
// Returns { value } on success, { error } for a readable-but-wrong unit,
// null for input that isn't a usable amount at all.
export function parseAnswer(raw, canonicalUnit) {
  if (raw == null) return null;
  let s = String(raw).toLowerCase().trim();
  if (!s) return null;

  // Peel space-separated trailing words ("2 million tonnes" -> ["million","tonnes"])
  const tail = [];
  let m;
  while ((m = s.match(/[\s  ]([a-z°%²³/.]+)$/))) {
    tail.unshift(m[1]);
    s = s.slice(0, s.length - m[0].length).trim();
    if (!/\d/.test(s)) return null; // words but no number left — not an amount
  }
  // Peel letters attached straight onto the number ("500kg", "2m", "7%")
  m = s.match(/^(.*?\d)([a-z°%²³/]*)$/);
  if (!m) return null;
  if (m[2]) tail.push(m[2]);
  s = m[1];

  // Numeric head — same rules as parseAmount (comma-decimal, separators, exponent)
  if (/^-?\d+,\d{1,2}$/.test(s)) s = s.replace(',', '.');
  s = s.replace(/[,\s  ]/g, '');
  let n;
  if (/^-?\d*\.?\d+e[+-]?\d+$/.test(s)) n = Number(s);
  else if (/^-?\d*\.?\d+$/.test(s)) n = parseFloat(s);
  else return null;
  if (!isFinite(n) || n <= 0) return null;

  const canon = resolveUnit(canonicalUnit);
  const canonDim = canon ? canon.dim : null;

  // The unit, if any, sits at the END of the tail. Try two words ("square
  // kilometres"), then one.
  let unit = null;
  if (tail.length >= 2) {
    const two = tail.slice(-2).join(' ');
    unit = unitFor(two, canonDim);
    if (unit) tail.length -= 2;
  }
  if (!unit && tail.length >= 1) {
    const one = tail[tail.length - 1];
    const u = unitFor(one, canonDim);
    if (u) { unit = u; tail.length -= 1; }
    else if (!canon && canonicalUnit &&
        (one === String(canonicalUnit).toLowerCase().trim() ||
         stripPlural(one) === stripPlural(canonicalUnit))) {
      // dimensionless canonical unit ("people", "%", "km/h") typed back verbatim
      unit = { dim: null, factor: 1 };
      tail.length -= 1;
    }
  }

  // Whatever words remain must all be magnitudes ("2 million" -> 1e6)
  let mult = 1;
  for (const tok of tail) {
    const f = lookupSuffix(tok);
    if (f == null) {
      // an unreadable word — if it LOOKS like a known unit of another
      // dimension, say so precisely; otherwise it's just unparseable
      const other = UNIT_REVERSE[tok];
      if (other) return { error: 'that reads as ' + tok + ' — this question asks for ' + canonicalUnit };
      return null;
    }
    mult *= f;
  }

  let value = n * mult;
  if (unit) {
    if (canon) {
      if (unit.dim !== canon.dim) {
        return { error: 'that unit doesn’t fit — this question asks for ' + canonicalUnit };
      }
      value = value * unit.factor / canon.factor;
    } else if (unit.dim !== null) {
      return { error: 'just the number — this one’s counted in ' + canonicalUnit };
    }
  }

  return isFinite(value) && value > 0 ? { value } : null;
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
