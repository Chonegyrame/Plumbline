// Plumbline — the question-review server.
//
// A tiny, zero-dependency local server for going through every question one at
// a time and marking it accept / deny + a free-text comment. The whole point
// that makes this different from tools/review-gk.html (localStorage) is WHERE
// the verdicts live: a single git-tracked JSON file on disk,
// content/review/decisions.json. That file is the save game AND the thing
// Claude reads back. Autosaves on every keystroke-settled change.
//
// Run:  npm run review     (or: node tools/review/server.mjs)
// Then: http://localhost:5273
//
// Cross-machine: it's just a file in the repo. `git pull` on the laptop, run
// this, and you pick up exactly where you left off. Commit/push when you pause.

import { createServer } from 'node:http';
import { readFile, writeFile, rename, mkdir } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';

const __dirname = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(__dirname, '..', '..');                 // repo root
const QDIR = join(ROOT, 'content', 'questions');
const GKDIR = join(QDIR, 'gk');
const DECISIONS_PATH = join(ROOT, 'content', 'review', 'decisions.json');
const INDEX_PATH = join(__dirname, 'index.html');
const PORT = Number(process.env.REVIEW_PORT) || 5273;

// The sections, in the order they'll be reviewed. Reasoning is one section
// (its four source files shown only as a small provenance tag); each GK
// category is its own section — the same shape the game already ships.
const SECTIONS = [
  { id: 'reasoning', label: 'Reasoning', files: [
    { dir: QDIR, file: 'questions-numeric.json',       tag: 'numeric' },
    { dir: QDIR, file: 'questions-binary.json',        tag: 'binary→fermi' },
    { dir: QDIR, file: 'questions-higher-lower.json',  tag: 'h/l→fermi' },
    { dir: QDIR, file: 'seed-batch-01.json',           tag: 'seed' },
  ] },
  { id: 'gk-earth',   label: 'Earth & Geography',  files: [{ dir: GKDIR, file: 'earth.json' }] },
  { id: 'gk-life',    label: 'Life & Nature',      files: [{ dir: GKDIR, file: 'life.json' }] },
  { id: 'gk-science', label: 'Science & Tech',     files: [{ dir: GKDIR, file: 'science.json' }] },
  { id: 'gk-space',   label: 'Space & Astronomy',  files: [{ dir: GKDIR, file: 'space.json' }] },
  { id: 'gk-history', label: 'History',            files: [{ dir: GKDIR, file: 'history.json' }] },
  { id: 'gk-society', label: 'Society & Economy',  files: [{ dir: GKDIR, file: 'society.json' }] },
  { id: 'gk-culture', label: 'Culture & Arts',     files: [{ dir: GKDIR, file: 'culture.json' }] },
  { id: 'gk-sport',   label: 'Sport & Games',      files: [{ dir: GKDIR, file: 'sport.json' }] },
];

function readJsonArray(path) {
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8'));
    return Array.isArray(parsed) ? parsed : (parsed.questions || []);
  } catch (e) {
    console.error('[review] could not read ' + path + ': ' + e.message);
    return [];
  }
}

// Read every question file fresh on each request, so edits to the content show
// up on a page refresh with no restart and no stale embedded copy.
function loadItems() {
  const items = [];
  const sectionMeta = [];
  for (const section of SECTIONS) {
    let count = 0;
    for (const src of section.files) {
      const arr = readJsonArray(join(src.dir, src.file));
      arr.forEach((q, i) => {
        const id = q.id || (src.file + '#' + i);
        items.push({
          id,
          section: section.id,
          sectionLabel: section.label,
          tag: src.tag || null,
          file: src.file,
          type: q.type || null,
          tier: q.tier ?? null,
          prompt: q.prompt || '',
          unit: q.unit || '',
          answer: q.answer ?? null,
          accept_range: q.accept_range || null,
          reasoning: q.reasoning || '',
          source_note: q.source_note || '',
          source_url: q.source_url || null,
          tags: q.tags || [],
        });
        count++;
      });
    }
    sectionMeta.push({ id: section.id, label: section.label, count });
  }
  return { items, sections: sectionMeta };
}

// ---- decisions: in-memory source of truth during a session, mirrored to disk ----
let decisions = {};
let writeChain = Promise.resolve();

async function loadDecisions() {
  try { decisions = JSON.parse(await readFile(DECISIONS_PATH, 'utf8')) || {}; }
  catch { decisions = {}; }
}
function persist() {
  // Serialize writes and write atomically (tmp + rename) so a crash mid-write
  // can never corrupt the save file.
  writeChain = writeChain.then(async () => {
    await mkdir(dirname(DECISIONS_PATH), { recursive: true });
    const tmp = DECISIONS_PATH + '.tmp';
    await writeFile(tmp, JSON.stringify(decisions, null, 2) + '\n');
    await rename(tmp, DECISIONS_PATH);
  }).catch((e) => console.error('[review] write failed:', e.message));
  return writeChain;
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (c) => { data += c; if (data.length > 5e6) req.destroy(); });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}
function json(res, code, obj) {
  res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store' });
  res.end(JSON.stringify(obj));
}

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    const path = url.pathname;

    if (req.method === 'GET' && (path === '/' || path === '/index.html')) {
      const html = await readFile(INDEX_PATH, 'utf8'); // re-read so UI edits need only a refresh
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      return res.end(html);
    }

    if (req.method === 'GET' && path === '/api/data') {
      const { items, sections } = loadItems();
      return json(res, 200, { items, sections, decisions });
    }

    // Update one verdict/comment. Body: { id, verdict?, comment? }.
    if (req.method === 'POST' && path === '/api/decision') {
      const body = JSON.parse(await readBody(req) || '{}');
      if (!body.id) return json(res, 400, { error: 'missing id' });
      const prev = decisions[body.id] || {};
      const entry = {
        verdict: body.verdict === undefined ? (prev.verdict ?? null) : body.verdict,
        comment: body.comment === undefined ? (prev.comment ?? '') : String(body.comment),
        updatedAt: new Date().toISOString(),
      };
      if (entry.verdict == null && !entry.comment) delete decisions[body.id];
      else decisions[body.id] = entry;
      await persist();
      return json(res, 200, { ok: true, id: body.id, entry: decisions[body.id] || null });
    }

    // Bulk replace — used by Import in the UI.
    if (req.method === 'POST' && path === '/api/decisions') {
      const body = JSON.parse(await readBody(req) || '{}');
      if (body && typeof body === 'object') { decisions = body; await persist(); }
      return json(res, 200, { ok: true, count: Object.keys(decisions).length });
    }

    json(res, 404, { error: 'not found' });
  } catch (e) {
    json(res, 500, { error: e.message });
  }
});

await loadDecisions();
server.listen(PORT, () => {
  const decided = Object.keys(decisions).length;
  console.log('\n  Plumbline question review');
  console.log('  → http://localhost:' + PORT);
  console.log('  save file: content/review/decisions.json' + (decided ? '  (' + decided + ' already decided)' : '  (new)'));
  console.log('  autosaves on every change. commit + push when you pause.\n');
});
