/* Módulo 4 — Self-attention: Q, K, V, máscara causal y softmax,
   calculados de verdad sobre embeddings de juguete. */

import { h, svg, fmt } from '../lib/dom.js';
import { panel, dual, hero, insight, quiz, recap, checkpoint, simplified, slider, toggle, stepper, formula } from '../lib/components.js';
import { term } from '../lib/glossary.js';
import { softmax, dot, heatMatrix } from '../lib/viz.js';

/* Frase y embeddings de juguete (4 dims interpretables: animado, función-gramatical, cualidad, acción) */
const TOKENS = ['el', 'gato', 'negro', 'duerme', 'en', 'su', 'cama'];
const EMB = [
  [0.1, 0.9, 0.0, 0.1],  // el
  [0.9, 0.1, 0.3, 0.1],  // gato
  [0.7, 0.2, 0.9, 0.0],  // negro
  [0.8, 0.0, 0.1, 0.9],  // duerme
  [0.0, 0.8, 0.1, 0.2],  // en
  [0.8, 0.6, 0.1, 0.1],  // su  (posesivo que apunta a "gato")
  [0.5, 0.1, 0.2, 0.8],  // cama
];
const DIMS = ['animado', 'gramática', 'cualidad', 'acción'];
const D = 4;

function computeAll({ sharp = 1, useScale = true, useMask = true }) {
  const n = TOKENS.length;
  const scores = EMB.map(q => EMB.map(k => dot(q, k)));
  const scaled = scores.map(row => row.map(v => (useScale ? v / Math.sqrt(D) : v) * sharp));
  const masked = scaled.map((row, i) => row.map((v, j) => (useMask && j > i) ? -Infinity : v));
  const weights = masked.map(row => {
    const finite = row.map(v => v === -Infinity ? -1e9 : v);
    return softmax(finite);
  });
  return { scores, scaled, masked, weights };
}

/* Arcos de atención sobre la tira de tokens */
function arcView(weights, focus, accent) {
  const W = 660, H = 150, y = 118;
  const xs = TOKENS.map((_, i) => 50 + i * ((W - 100) / (TOKENS.length - 1)));
  const kids = [];
  if (focus != null) {
    weights[focus].forEach((w, j) => {
      if (j === focus || w < 0.01) return;
      const x1 = xs[focus], x2 = xs[j];
      const mid = (x1 + x2) / 2, lift = Math.min(Math.abs(x2 - x1) * 0.45, 95);
      kids.push(svg('path', {
        d: `M ${x1} ${y - 14} Q ${mid} ${y - 14 - lift} ${x2} ${y - 14}`,
        fill: 'none', stroke: accent, 'stroke-width': Math.max(w * 9, 0.7),
        opacity: Math.max(w, 0.12), 'stroke-linecap': 'round',
      }));
      kids.push(svg('text', {
        x: mid, y: y - 20 - lift / 2, fill: accent, 'font-size': '10',
        'text-anchor': 'middle', 'font-family': 'monospace', opacity: Math.min(w * 2.5, 1),
      }, fmt(w)));
    });
  }
  TOKENS.forEach((t, i) => {
    const isF = i === focus;
    kids.push(svg('rect', {
      x: xs[i] - 26, y: y - 12, width: 52, height: 26, rx: 7,
      fill: isF ? accent : 'rgba(255,255,255,.06)',
      stroke: isF ? accent : 'rgba(255,255,255,.18)',
    }));
    kids.push(svg('text', {
      x: xs[i], y: y + 5, 'text-anchor': 'middle', 'font-size': '12',
      fill: isF ? '#0b0e14' : '#e8edf7', 'font-weight': isF ? '700' : '400',
      'font-family': 'ui-monospace, monospace',
    }, t));
  });
  return svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': 'Arcos de atención entre tokens' }, kids);
}

export default {
  icon: '🧲',
  title: 'Self-attention: tokens que se miran',
  lede: 'El mecanismo que cambió todo. Cada token pregunta, cada token ofrece, y la información fluye entre ellos con pesos aprendidos. Vas a calcularlo paso a paso y a jugar con sus piezas.',

  render(root, ctx) {
    root.append(hero(this));
    const accent = this.accent;

    /* --- Intuición Q/K/V --- */
    root.append(panel({ icon: '🔍', title: 'Query, Key, Value: la analogía de la búsqueda' },
      dual({
        intuition: h('div', {},
          h('p', {}, 'Imagina que cada token publica un anuncio y a la vez hace una búsqueda:'),
          h('div', { class: 'grid-3' },
            h('div', { class: 'mini-card' }, h('h4', {}, '🙋 Query'), h('p', {}, '"¿Qué busco?" — El token "duerme" busca: ¿quién es mi sujeto? Algo animado, probablemente.')),
            h('div', { class: 'mini-card' }, h('h4', {}, '🏷️ Key'), h('p', {}, '"¿Qué ofrezco como etiqueta?" — "gato" anuncia: soy un sustantivo animado, disponible como sujeto.')),
            h('div', { class: 'mini-card' }, h('h4', {}, '📦 Value'), h('p', {}, '"¿Qué contenido entrego si me eligen?" — Si "duerme" atiende a "gato", recibe el contenido semántico de "gato".'))),
          h('p', {}, 'La afinidad query·key decide ', h('b', {}, 'cuánto'), ' fluye de cada value. Es una búsqueda difusa: no se elige UN token, se mezclan todos, ponderados.'),
        ),
        formal: h('div', {},
          formula('Attention(Q, K, V) = softmax<span style="font-size:17px">(</span><span class="frac"><span>Q K<sup>T</sup></span><span>√d<sub>k</sub></span></span><span style="font-size:17px">)</span> V'),
          h('p', {}, 'Q = XW', h('sub', {}, 'Q'), ', K = XW', h('sub', {}, 'K'), ', V = XW', h('sub', {}, 'V'),
            ' — tres proyecciones lineales ', h('b', {}, 'aprendidas'), ' de los mismos vectores de entrada X. El producto QKᵀ da una matriz n×n de afinidades; ', term('softmax'), ' por fila la convierte en pesos que suman 1; esos pesos mezclan los values.'),
          h('p', {}, 'Se divide por √d', h('sub', {}, 'k'), ' porque el producto punto de vectores de dimensión alta crece con √d: sin esa corrección, softmax se satura y los gradientes mueren.'),
        ),
      }),
    ));

    /* --- Laboratorio principal --- */
    const params = { sharp: 1, useScale: true, useMask: true };
    let step = 3; // empezar mostrando los pesos finales
    let focus = 3;

    const matrixHost = h('div', {});
    const arcHost = h('div', { class: 'stage' });
    const stageNote = h('p', { class: 'stage-hint' }, 'Pasa el cursor por una fila de la matriz (o mira los arcos): fila i = a quién atiende el token i.');

    function render() {
      const { scores, scaled, masked, weights } = computeAll(params);
      const stages = [
        { title: '1 · Scores: Q·Kᵀ', values: scores, mask: null, fmtV: v => fmt(v, 1) },
        { title: '2 · Escalado: ÷√d', values: scaled, mask: null, fmtV: v => fmt(v, 1) },
        { title: '3 · Máscara causal', values: scaled, mask: params.useMask ? TOKENS.map((_, i) => TOKENS.map((_, j) => j > i)) : null, fmtV: v => fmt(v, 1) },
        { title: '4 · Softmax → pesos de atención', values: weights, mask: params.useMask ? TOKENS.map((_, i) => TOKENS.map((_, j) => j > i)) : null, fmtV: v => v < 0.005 ? '·' : fmt(v, 2) },
      ];
      const s = stages[Math.min(step, 3)];
      matrixHost.replaceChildren(heatMatrix({
        rows: TOKENS, cols: TOKENS, values: s.values, masked: s.mask, accent,
        fmtVal: s.fmtV, title: s.title,
        onHover: i => { if (i != null) { focus = i; renderArcs(); } },
      }));
      renderArcs();
    }

    function renderArcs() {
      const { weights } = computeAll(params);
      arcHost.replaceChildren(arcView(weights, focus, accent));
    }

    const pipelineStepper = stepper([
      { title: 'Scores (Q·Kᵀ)', desc: 'Cada query se compara con cada key mediante producto punto. Valores altos = "este token tiene lo que busco". Fíjate: "duerme" puntúa alto con "gato" (busca un sujeto animado).' },
      { title: 'Escalar (÷√d)', desc: 'Los scores se dividen por √d para evitar que softmax se sature. Con d=4, dividimos entre 2. En un modelo real, d=64–128 por cabeza.' },
      { title: 'Máscara causal', desc: 'En generación, un token NO puede mirar al futuro: las celdas por encima de la diagonal se ponen a −∞ (rayadas). "gato" solo ve "el" y a sí mismo. Sin esto, el modelo haría trampa al entrenar.' },
      { title: 'Softmax → mezcla', desc: 'Cada fila se convierte en probabilidades que suman 1. Estos pesos mezclan los values: la salida de cada token es un cóctel ponderado de toda la frase visible. Eso es "contexto inyectado".' },
    ], { onStep: i => { step = i; render(); }, label: 'score → scale → mask → softmax' });

    root.append(panel({
      icon: '🔬', title: 'Laboratorio: la matriz de atención, de verdad',
      sub: 'Calculada en vivo sobre la frase "el gato negro duerme en su cama" con embeddings de juguete de 4 dimensiones.',
    },
      simplified('Q=K=V=embedding (sin proyecciones aprendidas) para que puedas rastrear cada número — un modelo real aprende W_Q, W_K, W_V'),
      pipelineStepper,
      h('div', { class: 'ctl-row' },
        slider({
          label: 'Agudeza de la atención (multiplicador de scores)', min: 0.2, max: 4, step: 0.1, value: 1,
          format: v => `×${fmt(v, 1)}`,
          onInput: v => { params.sharp = v; render(); },
        }),
        toggle({ label: 'Máscara causal', value: true, onChange: v => { params.useMask = v; render(); } }),
        toggle({ label: 'Escalar ÷√d', value: true, onChange: v => { params.useScale = v; render(); } }),
      ),
      matrixHost,
      arcHost,
      stageNote,
      insight('sube la agudeza al máximo: cada token atiende casi a UN solo token (atención dura). Bájala: atiende a todos por igual (sin información). El punto medio es donde vive el matiz — y la red ', h('b', {}, 'aprende'), ' dónde situarse mediante las matrices W.'),
    ));

    /* --- Mini simulador: construye tu query --- */
    const qSliders = [];
    const qBarsHost = h('div', {});
    const qVec = [0.8, 0.0, 0.1, 0.9]; // query inicial = la de "duerme"

    function renderQ() {
      const scores = EMB.map(k => dot(qVec, k) / Math.sqrt(D) * 2.2);
      const w = softmax(scores);
      const mx = Math.max(...w);
      // Ordenar por porcentaje (mayor atención arriba) = "a qué presta atención tu query ahora"
      const rows = TOKENS.map((t, i) => ({ label: t, value: w[i], chosen: w[i] === mx }))
        .sort((a, b) => b.value - a.value);
      // Frase "ponderada por atención": tokens ordenados por cuánto influyen
      const phrase = rows.map(r => `${r.label} (${fmt(r.value * 100, 0)}%)`).join('  ›  ');
      qBarsHost.replaceChildren(
        h('div', { style: { fontSize: '11px', color: 'var(--muted)', marginBottom: '6px' } }, 'A quién atiende tu query, de mayor a menor:'),
        h('div', { class: 'bars' }, rows.map(r =>
          h('div', { class: `bar-row ${r.chosen ? 'chosen' : ''}` },
            h('span', { class: 'bar-label' }, r.label),
            h('div', { class: 'bar-track' }, h('div', { class: 'bar-fill', style: { width: `${r.value * 100 / mx}%` } })),
            h('span', { class: 'bar-val' }, `${fmt(r.value * 100, 0)}%`)))),
        h('div', { style: { marginTop: '10px', fontFamily: 'var(--mono)', fontSize: '12px', color: 'var(--text)', background: 'var(--bg2)', border: '1px solid var(--line-soft)', borderRadius: '8px', padding: '9px 12px' } },
          '🧩 mezcla resultante: ', phrase));
    }

    DIMS.forEach((d, i) => {
      qSliders.push(slider({
        label: `q[${i}] · ¿busco "${d}"?`, min: -1, max: 1, step: 0.1, value: qVec[i],
        format: v => fmt(v, 1),
        onInput: v => { qVec[i] = v; renderQ(); },
      }));
    });

    root.append(panel({
      icon: '🎛️', title: 'Mini simulador: tú eres la query',
      sub: 'Construye a mano el vector query de un token imaginario y observa a quién atendería. Las keys son los embeddings de la frase.',
    },
      h('div', { class: 'grid-2' }, h('div', {}, qSliders), h('div', {}, qBarsHost)),
      h('p', { style: { fontSize: '12.5px', color: 'var(--muted)' } },
        'Prueba: sube "animado" y "acción" a 1 → atiendes a duerme/gato/cama. Sube solo "gramática" → atiendes a el/en/su. Acabas de sentir lo que las matrices W',
        h('sub', {}, 'Q'), ' aprenden a hacer automáticamente.'),
    ));

    root.append(quiz(this.id, [
      {
        q: 'En la atención, el producto query·key determina…',
        options: [
          'el contenido que se transmite entre tokens',
          'cuánta atención presta un token a otro (la afinidad, antes de softmax)',
          'la posición de cada token',
          'el tamaño del vocabulario',
        ],
        answer: 1,
        explain: 'Q·K decide CUÁNTO fluye; V decide QUÉ fluye. Separar afinidad de contenido es el truco central del diseño.',
      },
      {
        q: '¿Para qué sirve la máscara causal?',
        options: [
          'Para acelerar el cálculo',
          'Para impedir que un token use información de tokens futuros, tanto al entrenar como al generar',
          'Para eliminar tokens irrelevantes',
          'Para normalizar los pesos',
        ],
        answer: 1,
        explain: 'Si "gato" pudiera ver "duerme" durante el entrenamiento, predecir el siguiente token sería trampa. La máscara pone −∞ sobre el futuro antes del softmax.',
      },
      {
        q: '¿Por qué se divide entre √d antes del softmax?',
        options: [
          'Para que los pesos sumen 1',
          'Porque el producto punto crece con la dimensión y saturaría el softmax, matando los gradientes',
          'Para reducir memoria',
          'Es una convención sin efecto',
        ],
        answer: 1,
        explain: 'Con d grande, los scores serían enormes → softmax casi one-hot → gradientes ≈ 0. El escalado mantiene la distribución en zona útil.',
      },
      {
        q: 'La salida de la atención para el token i es…',
        options: [
          'el value del token con mayor peso',
          'una suma ponderada de los values de todos los tokens visibles, con los pesos del softmax',
          'su propio embedding sin cambios',
          'la media simple de todos los embeddings',
        ],
        answer: 1,
        explain: 'No se "elige" un token: se mezclan todos los values, ponderados. Por eso la representación resultante es contextual.',
      },
    ]));

    root.append(recap([
      ['Q busca, K anuncia, V entrega', 'Afinidad (Q·K) separada de contenido (V): el diseño clave.'],
      ['score → scale → mask → softmax → mezcla', 'El pipeline exacto, en ese orden, en cada capa y cada cabeza.'],
      ['Causal = sin mirar el futuro', 'Triángulo superior a −∞. Imprescindible para entrenar generación honesta.'],
      ['Salida = cóctel ponderado', 'Cada token sale convertido en mezcla de la frase visible. Contexto inyectado.'],
    ]));

    root.append(checkpoint(this, ctx));
    render();
    renderQ();
  },
};
