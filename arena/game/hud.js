// Plumbline — the round HUD.
//
// Text and input stay in the DOM, never in WebGL (frontend research brief,
// 2026-07-24). The arena is the stage behind it; this is the shell in front.
// The HUD only ever reads the match's events — it never computes a score.

import { commas } from './scoring.js';
import { parseAmount, formatAmount, magnitudeLabel, isPlainNumeric, reformatWithCaret } from './parse.js';

const el = (tag, cls, html) => {
  const d = document.createElement(tag);
  if (cls) d.className = cls;
  if (html != null) d.innerHTML = html;
  return d;
};

// opts.spectator — demo/attract mode. Same card, same events, but nobody is
// playing: the inputs are replaced by a "thinking" strip and the demo driver
// advances the rounds instead of a Next button.
export function createHud(root, match, arena, opts = {}) {
  const spectator = !!opts.spectator;
  root.innerHTML = '';
  root.classList.remove('hidden');
  root.classList.toggle('spectating', spectator);

  // --- persistent chrome: two health rails, round counter ---
  const top = el('div', 'hud-top');
  top.innerHTML =
    '<div class="rail rail-you"><span class="who">' + (opts.youName || 'You') + '</span>' +
      '<div class="bar"><i id="hpYou"></i></div><b id="hpYouN">10,000</b></div>' +
    '<div class="roundpip"><em>round</em> <span id="rNum">1</span></div>' +
    '<div class="rail rail-opp"><b id="hpOppN">10,000</b>' +
      '<div class="bar"><i id="hpOpp"></i></div><span class="who" id="oppName">Vega</span></div>';
  root.appendChild(top);

  const card = el('div', 'hud-card');
  root.appendChild(card);

  const $ = (id) => root.querySelector('#' + id);
  $('oppName').textContent = match.state.opp.name;

  let locked = false;

  // ---------------- round start ----------------
  match.on('round_start', ({ idx, question }) => {
    locked = false;
    $('rNum').textContent = idx + 1;
    card.className = 'hud-card in';
    card.innerHTML =
      '<div class="qmeta">' +
        '<span class="chip hot">' + formatLabel(question.format) + '</span>' +
        '<span class="chip">Tier ' + question.tier + '</span>' +
      '</div>' +
      '<p class="q">' + question.prompt + '</p>' +
      '<div class="timer" id="tw"><i id="tbar"></i></div>' +
      inputFor(question) +
      '<div class="reveal" id="rev"></div>';
    wireInput(question);
  });

  match.on('tick', ({ timeLeft }) => {
    const bar = $('tbar');
    if (!bar) return;
    bar.style.transform = 'scaleX(' + timeLeft + ')';
    const w = $('tw');
    if (w) w.classList.toggle('warn', timeLeft < 0.3);
  });

  // ---------------- input ----------------
  function formatLabel(f) {
    return f === 'fermi' ? 'Estimate' : f === 'binary' ? 'Yes / No + confidence' : 'Which is greater?';
  }

  function inputFor(q) {
    if (spectator) {
      return '<div class="thinking"><i></i><i></i><i></i>' +
        '<span>both duellists are answering…</span></div>';
    }
    if (q.format === 'fermi') {
      return '<div class="entry">' +
        '<label class="numwrap"><input type="text" id="ans" inputmode="decimal" autocomplete="off" ' +
        'spellcheck="false" placeholder="your estimate — try 2m or 500k">' +
        '<span class="unit">' + (q.unit || '') + '</span></label>' +
        '<button class="go" id="lock" disabled>Lock in</button></div>' +
        '<div class="echo" id="echo"></div>';
    }
    if (q.format === 'binary') {
      return '<div class="binrow">' +
          '<button class="bin" id="optA" aria-pressed="false">YES</button>' +
          '<button class="bin" id="optB" aria-pressed="false">NO</button>' +
        '</div>' + confBlock();
    }
    return '<div class="binrow hl">' +
        '<button class="bin" id="optA" aria-pressed="false">' + q.optionA + '</button>' +
        '<button class="bin" id="optB" aria-pressed="false">' + q.optionB + '</button>' +
      '</div>' +
      (q.metric ? '<div class="metric">compared by ' + q.metric + '</div>' : '') +
      confBlock();
  }

  const confBlock = () =>
    '<div class="confbox">' +
      '<div class="conflab"><span>How sure are you?</span><b id="cv">75%</b></div>' +
      '<input type="range" id="conf" min="50" max="99" value="75">' +
    '</div>' +
    '<div class="entry"><button class="go wide" id="lock" disabled>Lock in</button></div>';

  function wireInput(q) {
    if (spectator) return;
    const btn = $('lock');
    if (q.format === 'fermi') {
      const inp = $('ans');
      const echo = $('echo');
      const val = () => parseAmount(inp.value);

      const refresh = () => {
        // autofill thousands separators as you type — the player never types
        // one. Skipped while the field holds shorthand ("2m"), because
        // regrouping mid-word fights the typist.
        if (isPlainNumeric(inp.value)) {
          const { value, caret } = reformatWithCaret(inp.value, inp.selectionStart ?? inp.value.length);
          if (value !== inp.value) {
            inp.value = value;
            inp.setSelectionRange(caret, caret);
          }
        }
        const v = val();
        btn.disabled = !(v > 0);
        if (v > 0) {
          const label = magnitudeLabel(v);
          echo.textContent = formatAmount(v) + (q.unit ? ' ' + q.unit : '') + (label ? '  ·  ' + label : '');
          echo.classList.add('on');
        } else {
          echo.textContent = inp.value.trim() ? "can't read that — try 2m, 2 million, or 2000000" : '';
          echo.classList.toggle('on', !!inp.value.trim());
          echo.classList.toggle('bad', !!inp.value.trim());
        }
        if (v > 0) echo.classList.remove('bad');
      };

      inp.addEventListener('input', refresh);
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !btn.disabled) doSubmit({ value: val() });
      });
      btn.addEventListener('click', () => doSubmit({ value: val() }));
      setTimeout(() => inp.focus(), 60);
      return;
    }
    let choice = null;
    const set = (v) => {
      choice = v;
      $('optA').setAttribute('aria-pressed', String(v === 'a'));
      $('optB').setAttribute('aria-pressed', String(v === 'b'));
      btn.disabled = false;
    };
    $('optA').addEventListener('click', () => set('a'));
    $('optB').addEventListener('click', () => set('b'));
    $('conf').addEventListener('input', (e) => { $('cv').textContent = e.target.value + '%'; });
    btn.addEventListener('click', () => {
      if (!choice) return;
      const confidence = +$('conf').value / 100;
      doSubmit(q.format === 'binary'
        ? { choice: choice === 'a' ? 'yes' : 'no', confidence }
        : { pick: choice, confidence });
    });
  }

  function doSubmit(answer) {
    if (locked) return;
    locked = true;
    match.submit(answer);
  }

  // ---------------- the raise ----------------
  // Nothing is revealed here. You know only how good YOUR answer felt — that
  // asymmetry is the whole mechanic, so the card must not leak anything.
  let raiseTimer = null;
  const clearRaiseTimer = () => { if (raiseTimer) { clearInterval(raiseTimer); raiseTimer = null; } };

  match.on('raise_window', ({ windowMs, multiplier, foldCost: fc, yourAnswer }) => {
    ['.entry', '.binrow', '.confbox', '.metric', '.timer', '.echo', '.thinking'].forEach((sel) => {
      const n = card.querySelector(sel);
      if (n) n.remove();
    });

    const box = el('div', 'raisebox');
    box.innerHTML =
      '<div class="raise-head"><span>both answers locked</span><b>' + yourAnswer + '</b></div>' +
      '<div class="raise-bar"><i id="rbar"></i></div>' +
      (spectator
        ? '<div class="thinking"><i></i><i></i><i></i><span>stakes…</span></div>'
        : '<div class="raise-actions">' +
            '<button class="go raise" id="doRaise">Raise ×' + multiplier + '</button>' +
            '<button class="ghost" id="doPass">Pass</button>' +
          '</div>' +
          '<div class="raise-note">a raise doubles this round · folding to one costs ' + commas(fc) + '</div>');
    card.appendChild(box);

    if (!spectator) {
      const decide = (choice) => {
        clearRaiseTimer();
        box.querySelector('.raise-actions')?.remove();
        box.querySelector('.raise-note')?.remove();
        match.declareRaise(choice);
      };
      root.querySelector('#doRaise').addEventListener('click', () => decide('raise'));
      root.querySelector('#doPass').addEventListener('click', () => decide('pass'));
    }

    // The window runs itself down; not deciding is the same as passing.
    const t0 = performance.now();
    clearRaiseTimer();
    raiseTimer = setInterval(() => {
      const left = Math.max(0, 1 - (performance.now() - t0) / windowMs);
      const bar = $('rbar');
      if (bar) bar.style.transform = 'scaleX(' + left + ')';
      if (left <= 0) {
        clearRaiseTimer();
        if (!spectator) match.declareRaise('pass');
      }
    }, 50);
  });

  // The opponent raised and it's on you: take it or fold.
  match.on('raise_offered', ({ foldCost: fc, multiplier }) => {
    clearRaiseTimer();
    const box = card.querySelector('.raisebox');
    if (!box) return;
    box.classList.add('offered');
    box.querySelector('.raise-actions')?.remove();
    box.querySelector('.raise-note')?.remove();

    const actions = el('div', 'raise-actions');
    actions.innerHTML =
      '<button class="go raise" id="doAccept">Accept ×' + multiplier + '</button>' +
      '<button class="ghost" id="doFold">Fold · −' + commas(fc) + '</button>';
    box.appendChild(actions);
    box.insertAdjacentHTML('beforeend',
      '<div class="raise-note hot">' + match.state.opp.name + ' raised. they think they have this one.</div>');

    root.querySelector('#doAccept').addEventListener('click', () => { actions.remove(); match.respondRaise('accept'); });
    root.querySelector('#doFold').addEventListener('click', () => { actions.remove(); match.respondRaise('fold'); });
  });

  // ---------------- reveal ----------------
  // Sequencing IS the juice: silence, then the truth lands, then the numbers,
  // then the blow. Never all at once.
  match.on('reveal', (r) => {
    locked = true;
    // The knockback IS the feedback, so the card must SHRINK on reveal, not
    // grow. The input controls are removed outright (your answer is echoed in
    // the score row) and the question collapses to a single line, which keeps
    // the arena and both blobs visible above the card.
    clearRaiseTimer();
    ['.entry', '.binrow', '.confbox', '.metric', '.timer', '.thinking', '.echo', '.raisebox'].forEach((sel) => {
      const n = card.querySelector(sel);
      if (n) n.remove();
    });
    card.classList.add('revealed');

    const rev = $('rev');
    rev.innerHTML =
      (r.raise && r.raise.outcome !== 'none' ? raiseBanner(r) : '') +
      '<div class="truthline"><span>the answer</span><b>' + r.truth.text + '</b></div>' +
      '<div class="scores">' +
        '<div class="sc you"><div class="n" id="scYou">' + commas(r.you.score) + '</div>' +
          '<div class="l">' + r.you.display + '</div><div class="off">' + r.you.line + '</div></div>' +
        '<div class="vs" id="dmgLabel">—</div>' +
        '<div class="sc opp"><div class="n">' + commas(r.opp.score) + '</div>' +
          '<div class="l">' + r.opp.display + '</div><div class="off">' + r.opp.line + '</div></div>' +
      '</div>' +
      '<div class="why">' + r.question.reasoning + '</div>';
    rev.classList.add('on');

    // hand the blow to the arena, then land the damage on the same beat
    if (arena && arena.playReveal) arena.playReveal(r);

    setTimeout(() => {
      const d = match.applyDamage();
      if (!d) return;
      const lbl = $('dmgLabel');
      if (lbl) {
        lbl.textContent = '−' + commas(d.damage);
        lbl.className = 'vs ' + (d.loser === 'opp' ? 'to-opp' : 'to-you');
      }
    }, 900);
  });

  // A one-line account of what the stakes did, so the damage number is never
  // a surprise. "Why did I lose 4,000?" must always have a visible answer.
  function raiseBanner(r) {
    const who = (s) => (s === 'you' ? 'You' : match.state.opp.name);
    const o = r.raise.outcome;
    let text;
    if (o === 'mutual') text = 'Both raised — this round played for double.';
    else if (o === 'accept') text = who(r.raise.raiser) + ' raised · ' + who(r.raise.responder).toLowerCase() + ' accepted. Double stakes.';
    else text = who(r.raise.responder) + ' folded to ' + who(r.raise.raiser).toLowerCase() + '. The round did not score.';
    return '<div class="raise-banner ' + o + '">' + text + '</div>';
  }

  // ---------------- damage / vitals ----------------
  match.on('damage', (d) => {
    paintVitals(d.you, d.opp);
    if (arena && arena.playDamage) arena.playDamage(d);
    if (d.fatal) return;      // the match_end card takes over
    if (spectator) return;    // the demo driver advances the rounds itself
    setTimeout(() => {
      // There's no "last round" any more — you play until someone goes over.
      const actions = el('div', 'actions');
      actions.innerHTML = '<button class="ghost" id="next">Next round →</button>';
      card.appendChild(actions);
      const nb = $('next');
      nb.addEventListener('click', () => { actions.remove(); match.next(); });
      nb.focus();
    }, 1100);
  });

  function paintVitals(you, opp) {
    $('hpYou').style.width = Math.max(0, (you.hp / 10000) * 100) + '%';
    $('hpOpp').style.width = Math.max(0, (opp.hp / 10000) * 100) + '%';
    $('hpYouN').textContent = commas(Math.max(0, you.hp));
    $('hpOppN').textContent = commas(Math.max(0, opp.hp));
  }

  // ---------------- match end ----------------
  match.on('match_end', (m) => {
    const won = m.winner === 'you';
    card.className = 'hud-card endcard in';
    card.innerHTML =
      '<h2 class="verdict ' + (won ? 'win' : 'loss') + '">' + (won ? 'Victory' : 'Defeat') + '</h2>' +
      '<div class="sub">' +
        (m.byKnockout
          ? (won ? m.opp.name + ' went over the edge' : 'you went over the edge') + ' in round ' + m.roundsPlayed
          : m.roundsPlayed + ' rounds · ' + commas(Math.max(0, m.you.hp)) + ' HP standing') +
      '</div>' +
      '<div class="sharegrid">' +
        m.log.map((x, i) => '<div class="sq ' + x + '">' + (i + 1) + '</div>').join('') +
      '</div>' +
      '<div class="sub">' + m.log.filter((x) => x === 'w').length + ' rounds won of ' + m.log.length + '</div>' +
      (spectator ? '' : '<pre class="sharetext" id="shareText">' + m.shareGrid + '</pre>') +
      (spectator
        ? '<div class="sub demo-next">next duel starting…</div>'
        : '<div class="actions">' +
            '<button class="ghost" id="copyShare">Copy result</button>' +
            '<button class="ghost" id="again">Play again</button>' +
          '</div>');
    if (arena && arena.playMatchEnd) arena.playMatchEnd(m);
    if (spectator) return;
    root.querySelector('#copyShare').addEventListener('click', (e) => {
      navigator.clipboard.writeText(m.shareGrid + '\nplumbline · seed ' + m.seed);
      e.currentTarget.textContent = 'Copied ✓';
    });
    root.querySelector('#again').addEventListener('click', () => {
      root.dispatchEvent(new CustomEvent('plumbline:replay', { bubbles: true }));
    });
  });

  return {
    destroy() { root.innerHTML = ''; root.classList.add('hidden'); },
  };
}
