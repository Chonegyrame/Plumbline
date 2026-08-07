// Parser check — run `node tools/test-parse.mjs` after ANY touch of
// arena/game/parse.js. Covers the original magnitude cases plus the
// unit-tolerance layer added 2026-08-05.
import { parseAmount, parseAnswer } from '../arena/game/parse.js';

let pass = 0, fail = 0;
const eq = (a, b) => (a == null || b == null ? a === b : Math.abs(a - b) < Math.max(1e-9, Math.abs(b) * 1e-9));

function amount(raw, want) {
  const got = parseAmount(raw);
  check(`parseAmount(${JSON.stringify(raw)})`, got, want, eq(got, want));
}
function answer(raw, unit, want) {
  const r = parseAnswer(raw, unit);
  const got = r && r.value != null ? r.value : null;
  check(`parseAnswer(${JSON.stringify(raw)}, ${JSON.stringify(unit)})`, got, want, eq(got, want));
}
function answerErr(raw, unit) {
  const r = parseAnswer(raw, unit);
  const ok = !!(r && r.error);
  check(`parseAnswer(${JSON.stringify(raw)}, ${JSON.stringify(unit)}) -> error`, r && (r.error || r.value), '<error>', ok);
}
function check(label, got, want, ok) {
  if (ok) { pass++; return; }
  fail++;
  console.error(`FAIL ${label}: got ${JSON.stringify(got)}, wanted ${JSON.stringify(want)}`);
}

// ---- original magnitude behaviour (must never regress) ----
amount('2m', 2e6);
amount('2 million', 2e6);
amount('500k', 5e5);
amount('1.5b', 1.5e9);
amount('2e6', 2e6);
amount('2 000 000', 2e6);
amount('2,000', 2000);      // comma as thousands separator
amount('1,5', 1.5);         // comma as decimal (Swedish habit)
amount('2 mill', 2e6);      // unambiguous prefix
amount('200 bil', 2e11);
amount('3 tril', 3e12);
amount('millon', null);     // typo — reject, never guess
amount('-5', null);
amount('0', null);
amount('', null);

// ---- unit tolerance: same dimension converts, canonical is implied ----
answer('500', 'kg', 500);
answer('500 kg', 'kg', 500);
answer('500kg', 'kg', 500);
answer('0.5 tonnes', 'kg', 500);
answer('2 million tonnes', 'kg', 2e9);
answer('500 kilo', 'kg', 500);          // the WORD kilo = kg on a mass question
answer('500k', 'kg', 5e5);              // bare k suffix = thousand, ALWAYS
answer('3 days', 'hours', 72);
answer('2 weeks', 'days', 14);
answer('80 years', 'years', 80);
answer('1.5 km', 'metres', 1500);
answer('8849m', 'metres', 8849);        // single letter yields to the question's dimension
answer('500 m', 'people', 5e8);         // ...but stays a magnitude elsewhere
answer('2,5 tonnes', 'kg', 2500);
answer('7%', '%', 7);
answer('7', '%', 7);
answer('37 people', 'people', 37);      // dimensionless unit typed back verbatim
answer('300 km/h', 'km/h', 300);
answer('2 000 000', 'litres', 2e6);
answer('3 square kilometres', 'km²', 3);
answer('banana', 'kg', null);

// ---- cubic volume (km³ added 2026-08-06 alongside the ASCII-unit fix) ----
// The bank used to carry "m^3" / "km^2", which resolve to NOTHING in the unit
// tables — so those questions silently lost unit tolerance entirely. Content is
// normalised to real glyphs; these lock the behaviour in.
answer('500 litres', 'm³', 0.5);
answer('2.5 m³', 'litres', 2500);
answer('1 km³', 'litres', 1e12);
answer('3 cubic kilometres', 'km³', 3);

// ---- wrong dimension / wrong unit: refuse loudly, never guess ----
answerErr('500 kilo', 'litres');
answerErr('500 litres', 'kg');
answerErr('7 litres', '%');
answerErr('3 hours', 'metres');

console.log(fail === 0 ? `OK — ${pass}/${pass} parser cases pass` : `${fail} FAILURES (${pass} passed)`);
process.exit(fail === 0 ? 0 : 1);
