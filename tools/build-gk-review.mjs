// Build a self-contained GK review page with all questions embedded.
// Re-run whenever the question files change:  node tools/build-gk-review.mjs
// Output: tools/review-gk.html  (just double-click it — no server needed)
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, basename } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const dir = join(here, '..', 'content', 'questions', 'gk');

const files = readdirSync(dir).filter((f) => f.endsWith('.json')).sort();
const all = [];
for (const f of files) {
  const cat = basename(f, '.json');
  const arr = JSON.parse(readFileSync(join(dir, f), 'utf8'));
  for (const q of arr) all.push({ ...q, category: q.category || cat, _file: f });
}

// Escape so the JSON can live safely inside a <script> tag.
const dataJson = JSON.stringify(all).replace(/</g, '\\u003c');

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Plumbline · GK review</title>
<style>
  :root {
    --bg:#14101f; --panel:#1e1830; --panel2:#272038; --ink:#ece7f5; --dim:#a99fc4;
    --gold:#e7b45a; --steel:#7fa8d8; --green:#5ad19b; --red:#e8637a;
    --line:#372e4d; --accent:#b18aff;
  }
  * { box-sizing:border-box; }
  body { margin:0; background:var(--bg); color:var(--ink);
    font:15px/1.5 system-ui,-apple-system,Segoe UI,Roboto,sans-serif; }
  header { position:sticky; top:0; z-index:5; background:rgba(20,16,31,.94);
    backdrop-filter:blur(8px); border-bottom:1px solid var(--line); padding:10px 16px; }
  .bar { display:flex; align-items:center; gap:12px; flex-wrap:wrap; }
  .bar h1 { font-size:15px; margin:0; font-weight:700; letter-spacing:.2px; }
  .bar h1 span { color:var(--accent); }
  .grow { flex:1; }
  .counts { font-size:13px; color:var(--dim); }
  .counts b { color:var(--ink); }
  .counts .ok { color:var(--green); } .counts .no { color:var(--red); }
  select, button { font:inherit; color:var(--ink); background:var(--panel2);
    border:1px solid var(--line); border-radius:8px; padding:6px 10px; cursor:pointer; }
  button:hover, select:hover { border-color:var(--accent); }
  button:disabled { opacity:.4; cursor:default; }
  .progress { height:5px; background:var(--panel2); border-radius:3px; overflow:hidden; margin-top:8px; }
  .progress i { display:block; height:100%; background:linear-gradient(90deg,var(--accent),var(--gold)); width:0; transition:width .2s; }
  main { max-width:760px; margin:22px auto; padding:0 16px 120px; }
  .meta { display:flex; gap:8px; align-items:center; flex-wrap:wrap; margin-bottom:12px; }
  .tag { font-size:12px; padding:2px 9px; border-radius:20px; background:var(--panel2); color:var(--dim); border:1px solid var(--line); }
  .tag.cat { color:var(--accent); border-color:var(--accent); }
  .tag.t1 { color:var(--green); } .tag.t2 { color:var(--gold); }
  .tag.type { color:var(--steel); }
  .card { background:var(--panel); border:1px solid var(--line); border-radius:16px; padding:26px 26px 22px; }
  .prompt { font-size:22px; line-height:1.35; font-weight:600; margin:0 0 20px; }
  .answer { background:var(--panel2); border:1px solid var(--line); border-radius:12px; padding:14px 16px; margin-bottom:14px; }
  .answer .lbl { font-size:11px; text-transform:uppercase; letter-spacing:.8px; color:var(--dim); margin-bottom:6px; }
  .answer .val { font-size:19px; font-weight:700; color:var(--gold); }
  .answer .val.bool-true { color:var(--green); } .answer .val.bool-false { color:var(--red); }
  .opts { list-style:none; margin:0; padding:0; display:grid; gap:8px; }
  .opts li { padding:10px 14px; border:1px solid var(--line); border-radius:10px; background:var(--panel2); color:var(--dim); }
  .opts li.correct { border-color:var(--green); color:var(--ink); background:rgba(90,209,155,.10); font-weight:600; }
  .opts li.correct::after { content:" ✓ correct"; color:var(--green); font-weight:600; font-size:13px; }
  .reason { color:var(--dim); font-size:14.5px; margin:14px 0 0; padding-top:14px; border-top:1px dashed var(--line); }
  .reason b { color:var(--ink); font-weight:600; }
  .src { color:var(--dim); font-size:12.5px; margin-top:10px; font-style:italic; }
  .note { width:100%; margin-top:14px; background:var(--panel2); color:var(--ink); border:1px solid var(--line);
    border-radius:10px; padding:10px 12px; font:inherit; resize:vertical; min-height:44px; }
  .verdict { margin-top:14px; font-size:13px; }
  .verdict.approved { color:var(--green); } .verdict.rejected { color:var(--red); } .verdict.none { color:var(--dim); }
  footer { position:fixed; bottom:0; left:0; right:0; background:rgba(20,16,31,.96);
    border-top:1px solid var(--line); padding:12px 16px; }
  .foot { max-width:760px; margin:0 auto; display:flex; gap:10px; align-items:center; }
  .btn-big { flex:1; padding:12px; font-weight:700; font-size:15px; }
  .btn-approve { background:rgba(90,209,155,.14); border-color:var(--green); color:var(--green); }
  .btn-reject { background:rgba(232,99,122,.14); border-color:var(--red); color:var(--red); }
  .btn-nav { min-width:52px; }
  .hint { text-align:center; font-size:12px; color:var(--dim); margin-top:8px; }
  kbd { background:var(--panel2); border:1px solid var(--line); border-radius:5px; padding:1px 6px; font-size:11px; }
</style>
</head>
<body>
<header>
  <div class="bar">
    <h1>Plumbline · <span>GK review</span></h1>
    <span class="counts" id="counts"></span>
    <span class="grow"></span>
    <select id="filter" title="Filter">
      <option value="all">All questions</option>
      <option value="undecided">Undecided only</option>
      <option value="approved">Approved</option>
      <option value="rejected">Rejected</option>
    </select>
    <select id="catfilter" title="Category"></select>
    <button id="resume" title="Jump to first undecided">↷ First undecided</button>
    <button id="export" title="Download your decisions">⤓ Export</button>
    <button id="import" title="Load decisions from a file">⤒ Import</button>
    <input type="file" id="importfile" accept="application/json" hidden />
  </div>
  <div class="progress"><i id="pbar"></i></div>
</header>

<main>
  <div class="meta" id="meta"></div>
  <div class="card" id="card"></div>
</main>

<footer>
  <div class="foot">
    <button class="btn-nav" id="prev" title="Previous (←)">←</button>
    <button class="btn-big btn-reject" id="reject">Decline &nbsp;(D)</button>
    <button class="btn-big btn-approve" id="approve">Accept &nbsp;(A)</button>
    <button class="btn-nav" id="next" title="Next (→)">→</button>
  </div>
  <div class="hint">
    <kbd>A</kbd> accept · <kbd>D</kbd> decline · <kbd>S</kbd> clear · <kbd>←</kbd><kbd>→</kbd> move ·
    saves automatically — you can close and continue later · <span id="saved"></span>
  </div>
</footer>

<script>
const QUESTIONS = ${dataJson};
const KEY = 'plumbline-gk-review-v1';

let store = load();
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && s.decisions) return s; } catch (e) {}
  return { decisions: {}, idx: 0, updatedAt: null };
}
function persist() {
  store.updatedAt = new Date().toISOString();
  try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) {}
  document.getElementById('saved').textContent = 'saved ' + new Date().toLocaleTimeString();
}

// ---- view (filtered index list) ----
const $ = (id) => document.getElementById(id);
let view = QUESTIONS.map((_, i) => i);
let pos = 0; // position within view

function buildCatFilter() {
  const cats = [...new Set(QUESTIONS.map((q) => q.category))].sort();
  const sel = $('catfilter');
  sel.innerHTML = '<option value="all">All categories</option>' +
    cats.map((c) => '<option value="' + c + '">' + c + '</option>').join('');
}
function statusOf(q) { return (store.decisions[q.id] || {}).status || 'none'; }

function applyFilter() {
  const f = $('filter').value, c = $('catfilter').value;
  view = QUESTIONS.map((_, i) => i).filter((i) => {
    const q = QUESTIONS[i];
    if (c !== 'all' && q.category !== c) return false;
    const s = statusOf(q);
    if (f === 'undecided') return s === 'none';
    if (f === 'approved') return s === 'approved';
    if (f === 'rejected') return s === 'rejected';
    return true;
  });
  if (!view.length) view = [Math.min(store.idx, QUESTIONS.length - 1)]; // never empty
  pos = 0;
  render();
}

function firstUndecided() {
  const i = QUESTIONS.findIndex((q) => statusOf(q) === 'none');
  return i < 0 ? 0 : i;
}
function gotoGlobal(gi) {
  const p = view.indexOf(gi);
  if (p >= 0) pos = p; else { view = QUESTIONS.map((_, i) => i); $('filter').value = 'all'; $('catfilter').value = 'all'; pos = gi; }
  render();
}

function esc(s) { return String(s == null ? '' : s).replace(/[&<>]/g, (m) => ({ '&':'&amp;','<':'&lt;','>':'&gt;' }[m])); }

function render() {
  const gi = view[pos];
  const q = QUESTIONS[gi];
  store.idx = gi; persist();

  const s = statusOf(q);
  const tierName = q.tier === 1 ? 't1' : 't2';
  $('meta').innerHTML =
    '<span class="tag cat">' + esc(q.category) + '</span>' +
    '<span class="tag ' + tierName + '">tier ' + q.tier + '</span>' +
    '<span class="tag type">' + esc(q.type) + '</span>' +
    (q.tags || []).map((t) => '<span class="tag">' + esc(t) + '</span>').join('') +
    '<span class="grow"></span><span class="tag">' + esc(q.id) + '</span>';

  let ans = '';
  if (q.type === 'fermi') {
    ans = '<div class="answer"><div class="lbl">Answer</div><div class="val">' +
      esc(q.answer) + ' ' + esc(q.unit || '') + '</div>' +
      (q.accept_range ? '<div class="lbl" style="margin-top:8px">Accept range</div><div>' +
        esc(q.accept_range[0]) + ' – ' + esc(q.accept_range[1]) + '</div>' : '') + '</div>';
  } else if (q.type === 'binary') {
    const b = q.answer_bool;
    ans = '<div class="answer"><div class="lbl">Correct answer</div><div class="val ' +
      (b ? 'bool-true' : 'bool-false') + '">' + (b ? 'TRUE' : 'FALSE') + '</div></div>';
  } else if (q.type === 'multiple_choice') {
    ans = '<ul class="opts">' + (q.options || []).map((o, i) =>
      '<li class="' + (i === q.answer_index ? 'correct' : '') + '">' + esc(o) + '</li>').join('') + '</ul>';
  }

  const note = (store.decisions[q.id] || {}).note || '';
  $('card').innerHTML =
    '<p class="prompt">' + esc(q.prompt) + '</p>' + ans +
    (q.reasoning ? '<p class="reason"><b>Why:</b> ' + esc(q.reasoning) + '</p>' : '') +
    (q.source_note ? '<p class="src">Verify: ' + esc(q.source_note) + '</p>' : '') +
    '<textarea class="note" id="note" placeholder="Reason for rejecting / an edit to make (optional)…">' + esc(note) + '</textarea>' +
    '<div class="verdict ' + s + '">' + (s === 'approved' ? '✓ Accepted' : s === 'rejected' ? '✗ Declined' : 'No decision yet') + '</div>';

  $('note').addEventListener('input', (e) => {
    const d = store.decisions[q.id] || { status: 'none' };
    d.note = e.target.value; store.decisions[q.id] = d; persist();
  });

  $('prev').disabled = pos <= 0;
  $('next').disabled = pos >= view.length - 1;
  updateCounts();
}

function updateCounts() {
  const total = QUESTIONS.length;
  let ok = 0, no = 0;
  for (const q of QUESTIONS) { const s = statusOf(q); if (s === 'approved') ok++; else if (s === 'rejected') no++; }
  const done = ok + no;
  $('counts').innerHTML = 'Q <b>' + (view[pos] + 1) + '</b>/' + total +
    ' &nbsp;·&nbsp; <b>' + done + '</b> decided (<span class="ok">' + ok + ' ✓</span> / <span class="no">' + no + ' ✗</span>) &nbsp;·&nbsp; ' +
    (total - done) + ' left';
  $('pbar').style.width = (100 * done / total) + '%';
}

function decide(status) {
  const q = QUESTIONS[view[pos]];
  const d = store.decisions[q.id] || {};
  if (d.status === status) { delete store.decisions[q.id]; if (d.note) store.decisions[q.id] = { status: 'none', note: d.note }; }
  else { d.status = status; store.decisions[q.id] = d; }
  persist();
  // advance to next in view (or stay on last)
  if (pos < view.length - 1) pos++;
  render();
}
function clearDecision() {
  const q = QUESTIONS[view[pos]];
  const d = store.decisions[q.id];
  if (d) { if (d.note) d.status = 'none'; else delete store.decisions[q.id]; persist(); }
  render();
}
function move(delta) { pos = Math.max(0, Math.min(view.length - 1, pos + delta)); render(); }

// ---- export / import ----
$('export').onclick = () => {
  const out = { app: 'plumbline-gk-review', version: 1, exportedAt: new Date().toISOString(),
    decisions: store.decisions };
  const blob = new Blob([JSON.stringify(out, null, 2)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = 'plumbline-gk-review.json'; a.click();
};
$('import').onclick = () => $('importfile').click();
$('importfile').onchange = (e) => {
  const file = e.target.files[0]; if (!file) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const data = JSON.parse(r.result);
      const dec = data.decisions || data;
      if (typeof dec !== 'object') throw new Error('no decisions');
      store.decisions = { ...store.decisions, ...dec };
      persist(); applyFilter();
      alert('Imported ' + Object.keys(dec).length + ' decisions.');
    } catch (err) { alert('Could not read that file: ' + err.message); }
  };
  r.readAsText(file);
};

// ---- wiring ----
$('approve').onclick = () => decide('approved');
$('reject').onclick = () => decide('rejected');
$('prev').onclick = () => move(-1);
$('next').onclick = () => move(1);
$('filter').onchange = applyFilter;
$('catfilter').onchange = applyFilter;
$('resume').onclick = () => gotoGlobal(firstUndecided());

document.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT') return;
  if (e.key === 'a' || e.key === 'A') { e.preventDefault(); decide('approved'); }
  else if (e.key === 'd' || e.key === 'D') { e.preventDefault(); decide('rejected'); }
  else if (e.key === 's' || e.key === 'S') { e.preventDefault(); clearDecision(); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); move(-1); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); move(1); }
});

buildCatFilter();
// resume where left off
view = QUESTIONS.map((_, i) => i);
pos = Math.max(0, QUESTIONS.findIndex((q) => q.id === (QUESTIONS[store.idx] || {}).id));
if (store.updatedAt) document.getElementById('saved').textContent = 'saved ' + new Date(store.updatedAt).toLocaleString();
render();
</script>
</body>
</html>
`;

const outPath = join(here, 'review-gk.html');
writeFileSync(outPath, html);
console.log('Wrote ' + outPath + ' with ' + all.length + ' questions.');
