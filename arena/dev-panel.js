// dev-panel.js — a tuning rig, not a feature. Loaded ONLY when the URL carries
// ?dev, so it can never reach a player.
//
// Two things live here because both are decisions that can't be settled in
// prose or from screenshots:
//   1. Camera framing — drag the answer and reveal shots until they feel right.
//   2. Card style — flip between candidate treatments against the real scene.
//
// When the numbers are settled, hit "copy values", paste them back, and this
// file goes away.

const STORE = 'plumbline.dev.v1';

export function mountDevPanel(arena) {
  if (!arena || !arena._dev) return;
  const dev = arena._dev;

  const saved = load();
  if (saved.shots) {
    for (const which of ['answer', 'reveal']) {
      const s = saved.shots[which];
      if (!s) continue;
      dev.shots[which].pos.set(s.px, s.py, s.pz);
      dev.shots[which].tgt.set(s.tx, s.ty, s.tz);
    }
  }

  const root = document.createElement('div');
  root.id = 'devpanel';
  root.innerHTML = shell();
  document.body.appendChild(root);
  injectStyles();

  // ---------- card style ----------
  const CARD_STYLES = [
    ['a', 'Panel', 'what ships today — flat dark card, 1px grey border, uniform radius'],
    ['b', 'Court glass', 'violet glass lit from above, gold hairline, cut corners'],
    ['c', 'Dissolved', 'no box at all — type on a vignette, floating in the world'],
  ];
  const styleWrap = root.querySelector('#dpStyles');
  styleWrap.innerHTML = CARD_STYLES.map(([id, name, note]) =>
    `<label class="dp-style"><input type="radio" name="dpcard" value="${id}">
       <span><b>${name}</b><i>${note}</i></span></label>`).join('');
  const applyCard = (id) => {
    document.body.classList.remove('cardstyle-a', 'cardstyle-b', 'cardstyle-c');
    document.body.classList.add('cardstyle-' + id);
    save({ card: id });
  };
  styleWrap.addEventListener('change', (e) => applyCard(e.target.value));
  const startCard = saved.card || 'a';
  applyCard(startCard);
  styleWrap.querySelector(`input[value="${startCard}"]`).checked = true;

  // ---------- camera ----------
  // Height/distance/target-height rather than raw x/y/z: those are the three
  // things you actually feel, and x stays 0 because the shot is symmetric.
  const AXES = [
    ['py', 'height', 1, 22, 0.1, (s) => s.pos, 'y'],
    ['pz', 'distance', 6, 46, 0.1, (s) => s.pos, 'z'],
    ['ty', 'aim height', -10, 6, 0.1, (s) => s.tgt, 'y'],
  ];
  let live = 'answer';

  const camWrap = root.querySelector('#dpCam');
  camWrap.innerHTML = AXES.map(([key, label, min, max, step]) =>
    `<div class="dp-row">
       <label>${label}</label>
       <input type="range" id="dp_${key}" min="${min}" max="${max}" step="${step}">
       <output id="dpo_${key}"></output>
     </div>`).join('');

  function syncInputs() {
    const s = dev.shots[live];
    for (const [key, , , , , pick, axis] of AXES) {
      const v = pick(s)[axis];
      root.querySelector('#dp_' + key).value = v;
      root.querySelector('#dpo_' + key).textContent = v.toFixed(1);
    }
  }
  camWrap.addEventListener('input', (e) => {
    const key = e.target.id.replace('dp_', '');
    const spec = AXES.find((a) => a[0] === key);
    if (!spec) return;
    const [, , , , , pick, axis] = spec;
    const v = parseFloat(e.target.value);
    pick(dev.shots[live])[axis] = v;
    root.querySelector('#dpo_' + key).textContent = v.toFixed(1);
    dev.apply(live);          // no transition — the shot tracks the pointer
    persistShots();
  });

  root.querySelectorAll('.dp-tab').forEach((b) => {
    b.addEventListener('click', () => {
      live = b.dataset.shot;
      root.querySelectorAll('.dp-tab').forEach((x) => x.classList.toggle('on', x === b));
      dev.preview(live);
      syncInputs();
    });
  });

  root.querySelectorAll('.dp-rehearse button').forEach((b) => {
    b.addEventListener('click', () => {
      // A rehearsal always plays into the reveal shot, so switch the sliders to
      // it — otherwise you tune the answering framing while watching the wide one.
      live = 'reveal';
      root.querySelectorAll('.dp-tab').forEach((x) => x.classList.toggle('on', x.dataset.shot === 'reveal'));
      syncInputs();
      dev.rehearse(b.dataset.hit);
    });
  });

  root.querySelector('#dpCopy').addEventListener('click', () => {
    const f = (v) => Number(v.toFixed(1));
    const s = dev.shots;
    const text =
      `const ANSWER_POS = new THREE.Vector3(0, ${f(s.answer.pos.y)}, ${f(s.answer.pos.z)});\n` +
      `const ANSWER_TGT = new THREE.Vector3(0, ${f(s.answer.tgt.y)}, 0);\n` +
      `const MATCH_POS  = new THREE.Vector3(0, ${f(s.reveal.pos.y)}, ${f(s.reveal.pos.z)});\n` +
      `const MATCH_TGT  = new THREE.Vector3(0, ${f(s.reveal.tgt.y)}, 0);\n` +
      `// card style: ${document.body.className.match(/cardstyle-(\w)/)?.[1] || '?'}`;
    navigator.clipboard?.writeText(text);
    console.log('%c[dev] camera values\n' + text, 'color:#e8b64c');
    const btn = root.querySelector('#dpCopy');
    btn.textContent = 'copied — also in console';
    setTimeout(() => { btn.textContent = 'copy values'; }, 1800);
  });

  root.querySelector('#dpReset').addEventListener('click', () => {
    localStorage.removeItem(STORE);
    location.reload();
  });
  root.querySelector('#dpHide').addEventListener('click', () => {
    root.classList.toggle('folded');
  });

  syncInputs();

  function persistShots() {
    const s = dev.shots;
    save({
      shots: {
        answer: { px: 0, py: s.answer.pos.y, pz: s.answer.pos.z, tx: 0, ty: s.answer.tgt.y, tz: 0 },
        reveal: { px: 0, py: s.reveal.pos.y, pz: s.reveal.pos.z, tx: 0, ty: s.reveal.tgt.y, tz: 0 },
      },
    });
  }
}

function shell() {
  return `
    <header>
      <b>dev</b>
      <button id="dpHide" title="fold">–</button>
    </header>
    <div class="dp-body">
      <h4>camera</h4>
      <div class="dp-tabs">
        <button class="dp-tab on" data-shot="answer">answering</button>
        <button class="dp-tab" data-shot="reveal">reveal</button>
      </div>
      <p class="dp-hint">pick a shot, drag, watch the arena. start a match so the
        blobs are seated — the framing only makes sense with them in it.</p>
      <div id="dpCam"></div>
      <h4>rehearse the reveal</h4>
      <p class="dp-hint">runs the real sequence — gather, pull-back, truth
        column, gavel, impact — at the framing above. impact scales everything,
        so judge the wide shot on a FATAL: that is the one it has to hold.</p>
      <div class="dp-rehearse">
        <button data-hit="graze">graze</button>
        <button data-hit="solid">solid</button>
        <button data-hit="haymaker">haymaker</button>
        <button data-hit="fatal" class="fatal">fatal</button>
      </div>
      <h4>question card</h4>
      <div id="dpStyles"></div>
      <div class="dp-foot">
        <button id="dpCopy">copy values</button>
        <button id="dpReset" class="ghost">reset</button>
      </div>
    </div>`;
}

function load() {
  try { return JSON.parse(localStorage.getItem(STORE)) || {}; } catch { return {}; }
}
function save(patch) {
  const next = Object.assign(load(), patch);
  try { localStorage.setItem(STORE, JSON.stringify(next)); } catch { /* private mode */ }
}

function injectStyles() {
  const css = `
  #devpanel{position:fixed;right:14px;top:64px;width:268px;z-index:99;
    background:rgba(18,14,34,.94);border:1px solid rgba(232,182,76,.34);
    border-radius:10px;color:#e9e4f5;font:12px/1.4 ui-sans-serif,system-ui,sans-serif;
    box-shadow:0 18px 44px rgba(0,0,0,.5);backdrop-filter:blur(8px)}
  #devpanel header{display:flex;align-items:center;justify-content:space-between;
    padding:7px 10px;border-bottom:1px solid rgba(232,182,76,.2)}
  #devpanel header b{letter-spacing:.16em;text-transform:uppercase;font-size:10px;color:#e8b64c}
  #devpanel header button{background:none;border:0;color:#9a92b5;cursor:pointer;font-size:15px;line-height:1}
  #devpanel.folded .dp-body{display:none}
  .dp-body{padding:9px 10px 11px}
  #devpanel h4{margin:9px 0 5px;font-size:10px;letter-spacing:.15em;text-transform:uppercase;color:#9a92b5;font-weight:600}
  #devpanel h4:first-child{margin-top:0}
  .dp-tabs{display:flex;gap:5px;margin-bottom:6px}
  .dp-tab{flex:1;padding:5px;border-radius:6px;cursor:pointer;font-size:11px;
    background:rgba(255,255,255,.05);border:1px solid transparent;color:#c9c2df}
  .dp-tab.on{background:rgba(232,182,76,.16);border-color:rgba(232,182,76,.5);color:#f5e9c9}
  .dp-hint{margin:0 0 8px;font-size:10.5px;color:#8b83a6;line-height:1.35}
  .dp-row{display:grid;grid-template-columns:58px 1fr 34px;align-items:center;gap:6px;margin-bottom:5px}
  .dp-row label{font-size:10.5px;color:#9a92b5}
  .dp-row input[type=range]{width:100%;accent-color:#e8b64c}
  .dp-row output{font-size:10.5px;color:#e8b64c;text-align:right;font-variant-numeric:tabular-nums}
  .dp-style{display:flex;gap:7px;align-items:flex-start;padding:5px 6px;border-radius:6px;cursor:pointer}
  .dp-style:hover{background:rgba(255,255,255,.04)}
  .dp-style input{margin-top:2px;accent-color:#e8b64c}
  .dp-style span{display:block}
  .dp-style b{display:block;font-size:11.5px;font-weight:600;color:#e9e4f5}
  .dp-style i{display:block;font-style:normal;font-size:10px;color:#8b83a6;line-height:1.3;margin-top:1px}
  .dp-rehearse{display:grid;grid-template-columns:1fr 1fr;gap:5px}
  .dp-rehearse button{padding:6px 4px;border-radius:6px;cursor:pointer;font-size:11px;
    background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.12);color:#c9c2df;
    transition:background .15s,border-color .15s,color .15s}
  .dp-rehearse button:hover{background:rgba(232,182,76,.16);border-color:rgba(232,182,76,.5);color:#f5e9c9}
  .dp-rehearse button.fatal{border-color:rgba(226,92,92,.45);color:#f0b4b4}
  .dp-rehearse button.fatal:hover{background:rgba(226,92,92,.2);border-color:rgba(226,92,92,.75);color:#ffd9d9}
  .dp-foot{display:flex;gap:6px;margin-top:10px}
  .dp-foot button{flex:1;padding:6px;border-radius:6px;cursor:pointer;font-size:11px;
    background:#e8b64c;border:0;color:#241a08;font-weight:600}
  .dp-foot button.ghost{background:rgba(255,255,255,.07);color:#c9c2df}
  `;
  const tag = document.createElement('style');
  tag.textContent = css;
  document.head.appendChild(tag);
}
