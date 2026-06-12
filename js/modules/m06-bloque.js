/* Módulo 6 — El bloque transformer: ensamblar atención + residual + norm + MLP. */

import { h, svg } from '../lib/dom.js';
import { panel, dual, hero, insight, quiz, recap, checkpoint, slider, stepper, formula, btn } from '../lib/components.js';
import { term } from '../lib/glossary.js';

/* Diagrama SVG del bloque con nodos resaltables y un "paquete" animable */
function blockDiagram() {
  const W = 360, H = 560;
  const nodes = [
    { id: 'in', y: 30, label: 'x (tokens con contexto previo)', color: '#94a1ba', w: 250 },
    { id: 'ln1', y: 110, label: 'LayerNorm', color: '#fbbf24', w: 150 },
    { id: 'mha', y: 185, label: 'Multi-Head Attention', color: '#a78bfa', w: 210 },
    { id: 'add1', y: 260, label: '⊕ residual (x + atención)', color: '#34d399', w: 220 },
    { id: 'ln2', y: 335, label: 'LayerNorm', color: '#fbbf24', w: 150 },
    { id: 'mlp', y: 410, label: 'MLP (feed-forward)', color: '#fb923c', w: 200 },
    { id: 'add2', y: 485, label: '⊕ residual (x + MLP)', color: '#34d399', w: 220 },
    { id: 'out', y: 545, label: 'salida → siguiente bloque', color: '#94a1ba', w: 250 },
  ];
  const cx = 175;
  const kids = [];
  // espina central
  kids.push(svg('line', { x1: cx, y1: 30, x2: cx, y2: 545, stroke: 'rgba(255,255,255,.2)', 'stroke-width': 2 }));
  // arcos residuales
  const resArc = (y1, y2, id) => svg('path', {
    id: `arc-${id}`,
    d: `M ${cx} ${y1} C ${cx + 150} ${y1 + 20}, ${cx + 150} ${y2 - 20}, ${cx} ${y2}`,
    fill: 'none', stroke: '#34d399', 'stroke-width': 2, 'stroke-dasharray': '6 5', opacity: 0.7,
  });
  kids.push(resArc(58, 252, 'r1'));
  kids.push(resArc(288, 477, 'r2'));
  kids.push(svg('text', { x: cx + 122, y: 158, fill: '#34d399', 'font-size': '10.5', 'font-family': 'monospace' }, 'autopista'));
  kids.push(svg('text', { x: cx + 122, y: 172, fill: '#34d399', 'font-size': '10.5', 'font-family': 'monospace' }, 'residual'));
  // nodos
  for (const n of nodes) {
    kids.push(svg('rect', {
      id: `node-${n.id}`, x: cx - n.w / 2, y: n.y - 17, width: n.w, height: 34, rx: 9,
      fill: 'rgba(255,255,255,.05)', stroke: n.color, 'stroke-width': 1.5,
    }));
    kids.push(svg('text', {
      x: cx, y: n.y + 4, 'text-anchor': 'middle', fill: '#e8edf7', 'font-size': '12',
    }, n.label));
  }
  // paquete animado
  kids.push(svg('circle', { id: 'pkt', cx, cy: 30, r: 7, fill: '#22d3ee', opacity: 0 }));
  return svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'img', 'aria-label': 'Diagrama del bloque transformer' }, kids);
}

const STEP_NODE = ['in', 'ln1', 'mha', 'add1', 'ln2', 'mlp', 'add2', 'out'];

export default {
  icon: '🧱',
  title: 'El bloque transformer, ensamblado',
  lede: 'Ya tienes todas las piezas: atención, normalización, residuales y un MLP. Un LLM no es más que este bloque repetido decenas de veces. Míralo respirar.',

  render(root, ctx) {
    root.append(hero(this));

    const diagram = blockDiagram();
    const detail = h('div', { class: 'mini-card', style: { minHeight: '120px' } },
      h('p', {}, 'Usa el paso a paso (o ▶) para seguir el viaje de los datos por el bloque.'));

    function highlight(stepIdx) {
      STEP_NODE.forEach((id, i) => {
        const el = diagram.querySelector(`#node-${id}`);
        if (!el) return;
        el.setAttribute('fill', i === stepIdx ? 'rgba(34,211,238,.18)' : 'rgba(255,255,255,.05)');
        el.setAttribute('stroke-width', i === stepIdx ? '2.5' : '1.5');
      });
      const pkt = diagram.querySelector('#pkt');
      const ys = [30, 110, 185, 260, 335, 410, 485, 545];
      if (pkt) { pkt.setAttribute('opacity', '1'); pkt.setAttribute('cy', ys[stepIdx]); }
    }

    const steps = [
      { title: 'Entrada x', desc: 'Llegan los vectores de los tokens (embedding + posición, o la salida del bloque anterior). Forma: [n tokens × d dims].' },
      { title: 'LayerNorm', desc: 'Cada vector se re-escala a media 0 y varianza 1 (con ganancia y sesgo aprendidos). Sin esto, tras 30+ capas los valores explotan o se desvanecen. Es el "regulador de voltaje" del bloque.' },
      { title: 'Multi-Head Attention', desc: 'La ÚNICA pieza donde los tokens se comunican entre sí. Cada token absorbe contexto de los anteriores (Módulos 4 y 5).' },
      { title: '⊕ Residual 1', desc: 'A la salida de la atención se le SUMA la entrada original: x + Attn(LN(x)). La atención no reemplaza la información: la enriquece. Y el gradiente tiene una autopista directa hacia atrás.' },
      { title: 'LayerNorm 2', desc: 'Otra estabilización antes del MLP. (En los modelos modernos la norma va ANTES de cada subcapa: "pre-LN", como aquí.)' },
      { title: 'MLP (feed-forward)', desc: 'Dos capas lineales con no-linealidad: d → 4d → d. Procesa cada token POR SEPARADO, sin mirar a los demás. Aquí vive ~2/3 de los parámetros; se le atribuye gran parte del "conocimiento" factual.' },
      { title: '⊕ Residual 2', desc: 'De nuevo: salida = entrada + MLP(LN(x)). Cada bloque solo añade un "delta" de refinamiento sobre la autopista residual.' },
      { title: 'Salida', desc: 'Mismos n tokens, misma dimensión d, pero cada vector ahora es más contextual y abstracto. Listo para el siguiente bloque… ×N veces.' },
    ];

    const stp = stepper(steps, { onStep: i => { highlight(i); detail.replaceChildren(h('h4', {}, steps[i].title), h('p', {}, steps[i].desc)); } });

    let playing = null;
    const playBtn = btn('▶ Flujo automático', () => {
      if (playing) { clearInterval(playing); playing = null; playBtn.textContent = '▶ Flujo automático'; return; }
      let i = 0;
      playBtn.textContent = '⏸ Parar';
      playing = setInterval(() => {
        stp.go(i);
        i++;
        if (i >= steps.length) { clearInterval(playing); playing = null; playBtn.textContent = '▶ Flujo automático'; }
      }, 1500);
    }, 'small');

    root.append(panel({
      icon: '🫀', title: 'Diagrama vivo del bloque',
      sub: 'Dos subcapas (atención y MLP), cada una envuelta en norm + residual. Esto es TODO el secreto arquitectónico de un LLM.',
    },
      h('div', { class: 'grid-2', style: { alignItems: 'start' } },
        h('div', { class: 'stage' }, diagram),
        h('div', {}, stp, h('div', { style: { textAlign: 'center', margin: '8px 0' } }, playBtn), detail)),
    ));

    /* --- Por qué residual y norm --- */
    root.append(panel({ icon: '🛣️', title: 'Las dos piezas "aburridas" que lo hacen posible' },
      dual({
        intuition: h('div', { class: 'grid-2' },
          h('div', { class: 'mini-card' }, h('h4', {}, '⊕ Conexión residual'), h('p', {}, 'Imagina editar un documento: nadie reescribe todo en cada revisión; se hacen cambios sobre lo que ya hay. x + f(x) significa "conserva lo anterior, añade tu mejora". Sin esto, entrenar 80 capas sería como el teléfono descompuesto: la señal original se perdería.')),
          h('div', { class: 'mini-card' }, h('h4', {}, '⚖️ LayerNorm'), h('p', {}, 'Cada bloque suma cosas → los números tienden a crecer. LayerNorm los re-centra antes de cada subcapa, como un regulador de voltaje que evita que el circuito se queme o se apague.')),
        ),
        formal: h('div', {},
          formula('h = x + MHA(LN(x))<br>out = h + MLP(LN(h))', 'Formulación pre-LN (GPT-2 en adelante). El original de 2017 usaba post-LN, menos estable a gran profundidad.'),
          formula('LN(x) = γ ⊙ <span class="frac"><span>x − μ</span><span>σ</span></span> + β', 'μ, σ calculados por token sobre sus d dimensiones; γ, β aprendidos. Variante moderna común: RMSNorm (sin centrado).'),
          h('p', {}, 'El residual hace que el gradiente fluya con un término identidad (∂out/∂x incluye I), evitando el desvanecimiento. Profundidades de 30–120 bloques solo son entrenables gracias a esto.'),
        ),
      }),
      insight('la atención mueve información ', h('b', {}, 'entre'), ' tokens; el MLP procesa ', h('b', {}, 'dentro'), ' de cada token. Comunicación y computación, alternadas N veces. Memoriza esta frase: es la mejor compresión del transformer que existe.'),
    ));

    /* --- Apilar bloques --- */
    const stackInfo = h('div', { class: 'grid-3', style: { marginTop: '10px' } });
    function renderStack(n) {
      const desc = n <= 4 ? 'patrones locales: sintaxis básica, concordancias' :
        n <= 12 ? 'frases y relaciones: correferencias, semántica composicional' :
          n <= 40 ? 'abstracción alta: razonamiento multi-paso, conocimiento factual, estilo' :
            'modelos frontera: composición profunda de habilidades (y mucho costo)';
      stackInfo.replaceChildren(
        h('div', { class: 'mini-card' }, h('h4', {}, 'Bloques apilados'), h('div', { class: 'big' }, `×${n}`)),
        h('div', { class: 'mini-card' }, h('h4', {}, 'Qué emerge a esta profundidad'), h('p', {}, desc)),
        h('div', { class: 'mini-card' }, h('h4', {}, 'Referencias reales'), h('p', {}, 'GPT-2: 12–48 · Llama-3 70B: 80 · Los vectores se refinan gradualmente: capas tempranas = sintaxis, tardías = semántica y tarea. (Tendencia observada, no regla estricta.)')));
    }
    renderStack(32);

    root.append(panel({
      icon: '🗼', title: 'Apilar: de bloque a modelo',
      sub: 'Un LLM = embedding → N × bloque → proyección final a vocabulario. Eso es todo el plano arquitectónico.',
    },
      slider({ label: 'Número de bloques (profundidad)', min: 1, max: 96, value: 32, format: v => `${v} capas`, onInput: renderStack }),
      stackInfo,
    ));

    root.append(quiz(this.id, [
      {
        q: '¿Cuál es la única pieza del bloque donde los tokens intercambian información?',
        options: ['El MLP', 'LayerNorm', 'La atención multi-cabeza', 'La conexión residual'],
        answer: 2,
        explain: 'El MLP procesa cada token aisladamente; norm y residual tampoco cruzan tokens. Toda la comunicación pasa por la atención.',
      },
      {
        q: '¿Qué aporta la conexión residual x + f(x)?',
        options: [
          'Reduce el número de parámetros',
          'Preserva la información original y da al gradiente un camino directo, haciendo entrenables las redes profundas',
          'Aumenta el tamaño del vocabulario',
          'Sustituye a la máscara causal',
        ],
        answer: 1,
        explain: 'Cada bloque añade un "delta" sobre la autopista residual. Sin ella, ni la señal ni el gradiente sobrevivirían a 80 capas.',
      },
      {
        q: '¿Dónde está la mayoría de los parámetros de un bloque transformer?',
        options: ['En la atención', 'En el MLP (feed-forward), ≈ 2/3 del total', 'En las LayerNorm', 'En los embeddings posicionales'],
        answer: 1,
        explain: 'El MLP expande d → 4d → d: dos matrices enormes por bloque. La evidencia de interpretabilidad sugiere que gran parte del conocimiento factual vive ahí.',
      },
    ]));

    root.append(recap([
      ['Bloque = atención + MLP', 'Comunicación entre tokens, luego computación por token. Envuelto en norm + residual.'],
      ['Residual = autopista', 'x + f(x): conserva lo anterior, añade refinamiento. Hace posible la profundidad.'],
      ['LayerNorm = regulador', 'Estabiliza valores antes de cada subcapa (pre-LN en modelos modernos).'],
      ['LLM = bloque × N', 'Embedding → N bloques → proyección a vocabulario. No hay más misterio estructural.'],
    ]));

    root.append(checkpoint(this, ctx));
    highlight(0);
  },
};
