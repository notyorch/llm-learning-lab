/* Componentes reutilizables de la app: paneles, controles, quiz,
   stepper, doble capa intuición/formalismo, checkpoints, toasts… */

import { h, fmt } from './dom.js';
import * as state from './state.js';

/* ---------- Toast ---------- */
export function toast(msg, cls = '') {
  const t = h('div', { class: `toast ${cls}` }, msg);
  document.getElementById('toast-layer').append(t);
  setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity .4s'; }, 2600);
  setTimeout(() => t.remove(), 3100);
}

export function announceBadges(badges) {
  badges.forEach((b, i) => setTimeout(() => toast(`${b.icon} Insignia: ${b.name}`, 'badge-toast'), i * 600));
}

/* ---------- Panel de sección ---------- */
export function panel({ icon = '◆', title, sub = null }, ...kids) {
  return h('section', { class: 'panel' },
    h('h3', {}, h('span', { class: 'ico', 'aria-hidden': 'true' }, icon), title),
    sub && h('p', { class: 'sub' }, sub),
    ...kids,
  );
}

/* ---------- Doble capa: intuición / formalismo ---------- */
export function dual({ intuition, formal }) {
  const paneI = h('div', { class: 'dual-pane' }, intuition);
  const paneF = h('div', { class: 'dual-pane' }, formal);
  paneF.style.display = 'none';
  const bI = h('button', { class: 'active', onclick: () => sel(0) }, '👁 Ver intuición');
  const bF = h('button', { onclick: () => sel(1) }, 'ƒ Ver formalismo');
  function sel(i) {
    bI.classList.toggle('active', i === 0);
    bF.classList.toggle('active', i === 1);
    paneI.style.display = i === 0 ? '' : 'none';
    paneF.style.display = i === 1 ? '' : 'none';
  }
  return h('div', { class: 'dual' }, h('div', { class: 'dual-tabs', role: 'tablist' }, bI, bF), paneI, paneF);
}

/* ---------- Slider con etiqueta y valor en vivo ---------- */
export function slider({ label, min, max, step = 1, value, format = v => String(v), onInput }) {
  const valEl = h('span', { class: 'ctl-val' }, format(value));
  const input = h('input', { type: 'range', min, max, step, value, 'aria-label': label });
  const paint = () => {
    const pct = ((input.valueAsNumber - min) / (max - min)) * 100;
    input.style.setProperty('--fill', `${pct}%`);
  };
  input.addEventListener('input', () => {
    valEl.textContent = format(input.valueAsNumber);
    paint();
    onInput?.(input.valueAsNumber);
  });
  paint();
  const root = h('div', { class: 'ctl-slider' },
    h('div', { class: 'ctl-head' }, h('span', {}, label), valEl),
    input,
  );
  root.set = v => { input.value = v; valEl.textContent = format(input.valueAsNumber); paint(); };
  root.get = () => input.valueAsNumber;
  return root;
}

/* ---------- Toggle ---------- */
export function toggle({ label, value = false, onChange }) {
  let on = value;
  const root = h('button', {
    class: `ctl-toggle ${on ? 'on' : ''}`, role: 'switch', 'aria-checked': String(on),
    style: { background: 'none', border: 0, padding: 0, font: 'inherit' },
    onclick: () => {
      on = !on;
      root.classList.toggle('on', on);
      root.setAttribute('aria-checked', String(on));
      onChange?.(on);
    },
  }, h('span', { class: 'track' }, h('span', { class: 'thumb' })), label);
  root.get = () => on;
  return root;
}

/* ---------- Segmented control ---------- */
export function segmented(options, onChange, initial = 0) {
  const btns = options.map((opt, i) =>
    h('button', { class: i === initial ? 'active' : '', onclick: () => sel(i) }, opt));
  function sel(i) {
    btns.forEach((b, j) => b.classList.toggle('active', j === i));
    onChange(i);
  }
  return h('div', { class: 'seg', role: 'tablist' }, btns);
}

/* ---------- Botón ---------- */
export function btn(label, onclick, cls = '') {
  return h('button', { class: `btn ${cls}`, onclick }, label);
}

/* ---------- Cajas semánticas ---------- */
export function insight(...content) {
  return h('div', { class: 'insight' }, h('span', { class: 'ic', 'aria-hidden': 'true' }, '💡'),
    h('div', {}, h('b', {}, 'Insight clave: '), ...content));
}

export function simplified(note = 'modelo simplificado para aprendizaje') {
  return h('span', { class: 'simplified' }, '⚠ ', note);
}

export function formula(html, note = null) {
  return h('div', {},
    h('div', { class: 'formula', html }),
    note && h('p', { class: 'formula-note' }, note));
}

export function caseBox({ tag = 'Caso real', title, body }) {
  return h('div', { class: 'case-box' },
    h('div', { class: 'case-tag' }, tag),
    h('h4', {}, title),
    h('p', {}, ...(Array.isArray(body) ? body : [body])));
}

/* ---------- Stepper paso a paso ---------- */
export function stepper(steps, { onStep = null, label = 'Paso a paso' } = {}) {
  let i = 0;
  const dots = steps.map((_, j) => h('span', {
    class: 'sdot', role: 'button', 'aria-label': `Paso ${j + 1}`,
    onclick: () => go(j),
  }));
  const title = h('div', { class: 'stepper-title' });
  const desc = h('div', { class: 'stepper-desc' });
  const prev = btn('← Anterior', () => go(i - 1), 'small');
  const next = btn('Siguiente →', () => go(i + 1), 'small primary');

  function go(j) {
    if (j < 0 || j >= steps.length) return;
    i = j;
    dots.forEach((d, k) => {
      d.classList.toggle('done', k < i);
      d.classList.toggle('now', k === i);
    });
    title.textContent = `${i + 1}/${steps.length} · ${steps[i].title}`;
    desc.replaceChildren();
    const d = steps[i].desc;
    if (typeof d === 'string') desc.textContent = d;
    else desc.append(d);
    prev.disabled = i === 0;
    next.disabled = i === steps.length - 1;
    onStep?.(i, steps[i]);
  }

  const root = h('div', { class: 'stepper' },
    h('div', { class: 'stepper-head' },
      h('span', { style: { fontSize: '11px', color: 'var(--faint)', textTransform: 'uppercase', letterSpacing: '.1em', fontWeight: '700' } }, label),
      h('div', { class: 'stepper-dots' }, dots)),
    title, desc,
    h('div', { class: 'stepper-nav' }, prev, next),
  );
  root.go = go;
  go(0);
  return root;
}

/* ---------- Quiz con feedback inmediato ---------- */
export function quiz(moduleId, questions, { onDone = null, title = 'Mini quiz' } = {}) {
  let answered = 0, score = 0;
  const scoreBox = h('div', { class: 'quiz-score', style: { display: 'none' } });

  const qEls = questions.map((q, qi) => {
    const explainEl = h('div', { class: 'quiz-explain', style: { display: 'none' } }, q.explain);
    const optBtns = q.options.map((opt, oi) =>
      h('button', { class: 'quiz-opt', onclick: () => pick(oi) }, opt));

    function pick(oi) {
      optBtns.forEach(b => b.disabled = true);
      const ok = oi === q.answer;
      optBtns[oi].classList.add(ok ? 'correct' : 'wrong');
      if (!ok) optBtns[q.answer].classList.add('reveal');
      explainEl.style.display = '';
      if (ok) score++;
      answered++;
      if (answered === questions.length) finish();
    }

    return h('div', { class: 'quiz-q' },
      h('div', { class: 'qtext' }, h('span', { class: 'qnum' }, `Q${qi + 1}`), q.q),
      h('div', { class: 'quiz-opts' }, optBtns),
      explainEl);
  });

  function finish() {
    state.setQuiz(moduleId, score, questions.length);
    scoreBox.style.display = '';
    const pct = score / questions.length;
    scoreBox.textContent = pct === 1
      ? `🎯 ${score}/${questions.length} — ¡Perfecto!`
      : pct >= 0.6
        ? `✅ ${score}/${questions.length} — Bien. Revisa las explicaciones de los fallos.`
        : `🔁 ${score}/${questions.length} — Vuelve a explorar los visuales de arriba antes de continuar.`;
    onDone?.(score, questions.length);
  }

  return h('div', { class: 'quiz' },
    h('h3', { style: { margin: '0 0 14px', fontSize: '15px' } }, `📝 ${title}`),
    qEls, scoreBox);
}

/* ---------- Predicción antes de probar ---------- */
export function predict({ question, options, answer, reveal }) {
  const revealEl = h('div', { class: 'quiz-explain', style: { display: 'none' } }, reveal);
  const btns = options.map((opt, i) => h('button', {
    class: 'quiz-opt',
    onclick: () => {
      btns.forEach(b => b.disabled = true);
      btns[i].classList.add(i === answer ? 'correct' : 'wrong');
      if (i !== answer) btns[answer].classList.add('reveal');
      revealEl.style.display = '';
    },
  }, opt));
  return h('div', { class: 'predict' },
    h('div', { class: 'ptag' }, '🔮 Predice antes de probar'),
    h('div', { class: 'qtext' }, question),
    h('div', { class: 'quiz-opts' }, btns),
    revealEl);
}

/* ---------- Sistema de pistas ---------- */
export function hint(text) {
  const body = h('div', { class: 'hint-body', style: { display: 'none' } }, text);
  const b = btn('💬 Pista', () => {
    body.style.display = body.style.display === 'none' ? '' : 'none';
  }, 'small');
  return h('div', { class: 'hint-box' }, b, body);
}

/* ---------- Recap visual ---------- */
export function recap(items) {
  return panel({ icon: '🧭', title: 'Recap visual', sub: 'Lo esencial de este módulo, en 20 segundos.' },
    h('div', { class: 'recap' },
      items.map(([t, d]) => h('div', { class: 'recap-item' }, h('b', {}, t), d))));
}

/* ---------- Checkpoint de módulo + navegación ---------- */
export function checkpoint(module, { prev = null, next = null, onComplete = null } = {}) {
  const doneNote = h('div', { class: 'done-note', style: { display: state.isComplete(module.id) ? '' : 'none' } },
    '✔ Módulo completado');
  const completeBtn = btn('Marcar módulo como completado ✓', () => {
    if (state.complete(module.id)) {
      doneNote.style.display = '';
      completeBtn.style.display = 'none';
      toast('✔ Checkpoint guardado');
      onComplete?.();
    }
  }, 'primary');
  if (state.isComplete(module.id)) completeBtn.style.display = 'none';

  const nav = h('div', { class: 'module-nav' },
    prev ? btn(`← ${prev.title}`, () => { location.hash = `#/m/${prev.n}`; }) : h('span'),
    next ? btn(`${next.title} →`, () => { location.hash = `#/m/${next.n}`; }, 'primary') : h('span'));

  return h('section', { class: 'panel checkpoint' },
    h('h3', {}, '🚩 Checkpoint de comprensión'),
    h('p', { class: 'sub' }, 'Si pudiste responder el quiz y explicar el visual principal con tus palabras, este módulo es tuyo.'),
    completeBtn, doneNote, nav);
}

/* ---------- Hero de módulo ---------- */
export function hero(module) {
  return h('div', { class: 'module-hero' },
    h('span', { class: 'kicker' }, `${module.icon} Módulo ${module.n}`),
    h('h2', {}, module.title),
    h('p', { class: 'lede' }, module.lede));
}

/* ---------- Barras de probabilidad reutilizables ---------- */
export function probBars(rows) {
  // rows: [{label, value (0..1), cut?, chosen?, color?}]
  const max = Math.max(...rows.map(r => r.value), 1e-9);
  return h('div', { class: 'bars' }, rows.map(r =>
    h('div', { class: `bar-row ${r.cut ? 'cut' : ''} ${r.chosen ? 'chosen' : ''}` },
      h('span', { class: 'bar-label' }, r.label),
      h('div', { class: 'bar-track' },
        h('div', { class: 'bar-fill', style: { width: `${(r.value / max) * 100}%`, background: r.color || '' } })),
      h('span', { class: 'bar-val' }, `${fmt(r.value * 100, 1)}%`))));
}
