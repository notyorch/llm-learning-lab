/* Módulo 7 — Logits, softmax y sampling: el playground de generación. */

import { h, fmt } from '../lib/dom.js';
import { panel, dual, hero, insight, quiz, recap, checkpoint, simplified, slider, toggle, formula, btn, predict, probBars } from '../lib/components.js';
import { term } from '../lib/glossary.js';
import { softmax } from '../lib/viz.js';
import * as llm from '../lib/llm.js';
import { openConnect } from '../lib/connect.js';

/* Mini-LM de juguete: distribuciones de siguiente token por contexto. */
const LM = {
  __start: { ctx: 'El cielo es', cands: [['azul', 4.0], ['gris', 2.9], ['infinito', 2.3], ['hermoso', 2.1], ['oscuro', 1.7], ['limpio', 1.2], ['enorme', 0.9], ['verde', 0.2], ['sopa', -1.5]] },
  azul: { cands: [['.', 3.4], ['y', 2.6], ['como', 2.3], ['claro', 1.9], ['hoy', 1.5], ['eléctrico', 0.6]] },
  gris: { cands: [['y', 2.9], ['hoy', 2.5], ['.', 2.2], ['plomizo', 1.4], ['como', 1.2]] },
  infinito: { cands: [['.', 3.2], ['y', 2.4], ['como', 1.8], ['arriba', 0.8]] },
  hermoso: { cands: [['.', 3.0], ['hoy', 2.4], ['y', 2.2], ['al', 1.5]] },
  oscuro: { cands: [['.', 3.1], ['esta', 2.5], ['y', 2.0], ['como', 1.6]] },
  limpio: { cands: [['.', 3.3], ['y', 2.3], ['hoy', 1.9]] },
  enorme: { cands: [['.', 3.4], ['y', 2.2]] },
  verde: { cands: [['.', 2.8], ['como', 2.0], ['esmeralda', 1.4]] },
  sopa: { cands: [['.', 3.0], ['de', 1.5]] },
  y: { cands: [['despejado', 2.8], ['brillante', 2.4], ['tranquilo', 2.1], ['frío', 1.6], ['misterioso', 1.1]] },
  como: { cands: [['el', 2.9], ['un', 2.6], ['siempre', 2.0]] },
  el: { cands: [['mar', 3.0], ['acero', 1.8], ['hielo', 1.6]] },
  un: { cands: [['espejo', 2.7], ['lienzo', 2.2], ['sueño', 1.7]] },
  hoy: { cands: [['.', 3.5], ['también', 1.8]] },
  esta: { cands: [['noche', 3.2], ['tarde', 2.4]] },
};
const FALLBACK = { cands: [['.', 5.0]] };

/* Aplica temperatura, top-k y top-p; devuelve [{tok, logit, prob, kept, finalProb}] */
function distribution(cands, { temp, k, kOn, p, pOn }) {
  const logits = cands.map(c => c[1]);
  const probs = softmax(logits, temp);
  let order = cands.map((c, i) => ({ tok: c[0], logit: c[1], prob: probs[i], i }))
    .sort((a, b) => b.prob - a.prob);
  // top-k
  order.forEach((o, rank) => { o.kept = !kOn || rank < k; });
  // top-p (núcleo) sobre los que quedan
  if (pOn) {
    let cum = 0;
    for (const o of order) {
      if (!o.kept) continue;
      if (cum >= p) o.kept = false;
      cum += o.prob;
    }
  }
  const total = order.filter(o => o.kept).reduce((s, o) => s + o.prob, 0);
  order.forEach(o => { o.finalProb = o.kept ? o.prob / total : 0; });
  return order;
}

function sample(dist) {
  let r = Math.random();
  for (const o of dist) {
    if (!o.kept) continue;
    if (r < o.finalProb) return o.tok;
    r -= o.finalProb;
  }
  return dist.find(o => o.kept)?.tok ?? '.';
}

export default {
  icon: '🎲',
  title: 'El siguiente token: logits, softmax y sampling',
  lede: 'Al final del transformer hay una decisión: el modelo puntúa TODO su vocabulario y hay que elegir un token. Temperatura, top-k y top-p son los mandos de esa elección — y vas a girarlos todos.',

  render(root, ctx) {
    root.append(hero(this));

    /* --- De vectores a probabilidades --- */
    root.append(panel({ icon: '📊', title: 'De vector final a probabilidades' },
      dual({
        intuition: h('div', {},
          h('p', {}, 'El último bloque entrega un vector por token. El del ', h('b', {}, 'último token'), ' se proyecta contra el vocabulario entero: una puntuación cruda (', term('logits', 'logits'), ') para cada uno de los ~100k tokens posibles. "azul": 4.0, "gris": 2.9, "sopa": −1.5…'),
          h('p', {}, 'Luego ', term('softmax'), ' convierte esas puntuaciones en porcentajes que suman 100%. Y aquí viene la decisión de diseño más visible de un LLM: ', h('b', {}, '¿elegir siempre el más probable, o sortear?')),
        ),
        formal: h('div', {},
          formula('z = h<sub>último</sub> · W<sub>vocab</sub> ∈ ℝ<sup>|V|</sup> &nbsp;&nbsp;&nbsp; p<sub>i</sub> = <span class="frac"><span>e<sup>z<sub>i</sub>/T</sup></span><span>Σ<sub>j</sub> e<sup>z<sub>j</sub>/T</sup></span></span>', 'T = temperatura. T→0: argmax (determinista). T=1: distribución "fiel" del modelo. T>1: aplanada.'),
          h('p', {}, term('top-k'), ': conserva solo los k tokens más probables. ', term('top-p'), ' (núcleo): conserva el conjunto más pequeño cuya probabilidad acumulada ≥ p — se adapta a la confianza del modelo: pocas opciones cuando está seguro, muchas cuando duda. Tras filtrar, se renormaliza y se muestrea.'),
        ),
      }),
    ));

    /* --- Playground --- */
    const params = { temp: 1.0, k: 4, kOn: false, p: 0.9, pOn: false };
    let generated = [];
    let lastChosen = null;
    let done = false;

    const sentence = h('div', { class: 'formula', style: { fontSize: '16px', textAlign: 'left' } });
    const barsHost = h('div', {});
    const statusNote = h('p', { class: 'stage-hint' });

    function currentNode() {
      if (generated.length === 0) return LM.__start;
      const last = generated[generated.length - 1];
      return LM[last] || FALLBACK;
    }

    function renderPlayground() {
      const ctxText = 'El cielo es ' + generated.join(' ');
      sentence.innerHTML = `«El cielo es <span class="hl">${generated.join(' ')}</span>▌»`;
      if (done) sentence.innerHTML = `«El cielo es <span class="hl">${generated.join(' ')}</span>» ✅ (apareció el token de fin: ".")`;
      const dist = distribution(currentNode().cands, params);
      barsHost.replaceChildren(probBars(dist.map(o => ({
        label: o.tok === '.' ? '"."' : o.tok,
        value: o.kept ? o.finalProb : o.prob,
        cut: !o.kept,
        chosen: o.tok === lastChosen,
      }))));
      const cut = dist.filter(o => !o.kept).length;
      statusNote.textContent = done
        ? 'Generación terminada. Pulsa Reiniciar para probar otros parámetros.'
        : `Distribución para el siguiente token${cut ? ` · ${cut} candidatos eliminados por top-k/top-p (en gris)` : ''} · las barras muestran la probabilidad final renormalizada`;
    }

    function step(greedy = false) {
      if (done) return;
      const dist = distribution(currentNode().cands, greedy ? { ...params, temp: 0.01 } : params);
      const tok = greedy ? dist.find(o => o.kept).tok : sample(dist);
      lastChosen = tok;
      renderPlayground(); // mostrar elección sobre la distribución actual
      setTimeout(() => {
        generated.push(tok);
        if (tok === '.' || generated.length >= 8) done = true;
        lastChosen = null;
        renderPlayground();
      }, 650);
    }

    function reset() { generated = []; lastChosen = null; done = false; renderPlayground(); }

    root.append(panel({
      icon: '🎮', title: 'Playground de sampling',
      sub: 'Un mini-modelo de lenguaje con distribuciones reales (de juguete). Ajusta los mandos y genera token a token.',
    },
      simplified('mini-LM con ~16 contextos escritos a mano — un LLM real produce esta distribución sobre ~100.000 tokens en cada paso, con la misma mecánica de sampling'),
      sentence,
      h('div', { class: 'ctl-row' },
        slider({ label: 'Temperatura', min: 0.05, max: 2, step: 0.05, value: 1, format: v => `T=${fmt(v, 2)}`, onInput: v => { params.temp = v; renderPlayground(); } }),
        toggle({ label: 'top-k activo', onChange: v => { params.kOn = v; renderPlayground(); } }),
        slider({ label: 'top-k', min: 1, max: 9, step: 1, value: 4, format: v => `k=${v}`, onInput: v => { params.k = v; renderPlayground(); } }),
        toggle({ label: 'top-p activo', onChange: v => { params.pOn = v; renderPlayground(); } }),
        slider({ label: 'top-p', min: 0.1, max: 1, step: 0.05, value: 0.9, format: v => `p=${fmt(v, 2)}`, onInput: v => { params.p = v; renderPlayground(); } }),
      ),
      barsHost, statusNote,
      h('div', { class: 'ctl-row', style: { justifyContent: 'center' } },
        btn('🎲 Muestrear token', () => step(false), 'primary'),
        btn('🎯 Greedy (argmax)', () => step(true)),
        btn('↺ Reiniciar', reset)),
      insight('mira cómo la temperatura NO cambia el orden de los candidatos, solo ', h('b', {}, 'cuánto se reparte'), ' la probabilidad. Top-k y top-p no hacen al modelo "más listo": recortan la cola de tokens raros donde viven los disparates.'),
    ));

    /* --- Determinista vs creativo --- */
    function runFull(p) {
      let gen = [], guard = 0;
      while (guard++ < 8) {
        const node = gen.length === 0 ? LM.__start : (LM[gen[gen.length - 1]] || FALLBACK);
        const tok = sample(distribution(node.cands, p));
        gen.push(tok);
        if (tok === '.') break;
      }
      return 'El cielo es ' + gen.join(' ');
    }
    const outA = h('p', { style: { fontFamily: 'var(--mono)', fontSize: '13px', minHeight: '40px' } }, '—');
    const outB = h('p', { style: { fontFamily: 'var(--mono)', fontSize: '13px', minHeight: '40px' } }, '—');

    root.append(panel({
      icon: '⚖️', title: 'Determinista vs creativo, lado a lado',
      sub: 'Ejecuta ambos varias veces. El izquierdo repite siempre lo mismo; el derecho explora.',
    },
      predict({
        question: 'Si ejecutas 5 veces con T=0.05, ¿cuántas frases DISTINTAS esperas obtener?',
        options: ['5 distintas', 'Siempre la misma (o casi)', 'Depende del azar por igual que con T alta'],
        answer: 1,
        reveal: 'Con T→0 casi toda la probabilidad cae en el token top: el sampling se vuelve determinista en la práctica. Útil para extracción de datos y código; aburrido para brainstorming.',
      }),
      h('div', { class: 'grid-2' },
        h('div', { class: 'mini-card' }, h('h4', {}, '🧊 T=0.05 (precisión)'), outA, h('p', {}, 'Para: extracción estructurada, código, clasificación, respuestas factuales.')),
        h('div', { class: 'mini-card' }, h('h4', {}, '🔥 T=1.3 (exploración)'), outB, h('p', {}, 'Para: brainstorming, escritura creativa, generar alternativas diversas.'))),
      h('div', { style: { textAlign: 'center' } },
        btn('▶ Generar ambos', () => {
          outA.textContent = runFull({ temp: 0.05, kOn: false, pOn: false, k: 4, p: 0.9 });
          outB.textContent = runFull({ temp: 1.3, kOn: false, pOn: false, k: 4, p: 0.9 });
        }, 'primary')),
      caseNote(),
    ));

    function caseNote() {
      return h('div', { class: 'case-box' },
        h('div', { class: 'case-tag' }, 'Caso real'),
        h('h4', {}, 'Bug de producción clásico'),
        h('p', {}, 'Un equipo lanza un extractor de JSON con temperature=1.0 (el default de la API). Funciona en demo… y en producción 1 de cada 40 respuestas trae claves inventadas. El fix de una línea: T=0 (o casi). Conocer estos mandos ES trabajo de AI Engineer.'));
    }

    /* --- Modo real: mismo prompt, dos temperaturas, con un modelo de verdad --- */
    const liveBox = h('div', {});
    function renderLive() {
      liveBox.replaceChildren();
      if (!llm.isLive()) {
        liveBox.append(
          h('div', { class: 'live-tag' }, '🔌 Pruébalo con un modelo real'),
          h('p', { style: { fontSize: '13px', marginTop: 0 } }, 'El playground de arriba usa un mini-LM de juguete. Conecta un modelo real (Ollama, navegador con WebGPU, o endpoint OpenAI-compatible) y observa cómo la MISMA temperatura cambia la salida de un modelo de verdad.'),
          btn('🔌 Conectar un modelo', openConnect, 'small primary'));
        return;
      }
      const promptInput = h('input', { type: 'text', class: 'lab-input', value: 'Escribe el comienzo de un cuento sobre un robot que aprende a pintar.' });
      const colA = h('div', { class: 'live-out' }, '—');
      const colB = h('div', { class: 'live-out' }, '—');
      async function gen(out, temperature) {
        out.textContent = '';
        try {
          await llm.chat({
            messages: [{ role: 'user', content: promptInput.value }],
            temperature, top_p: 0.95, max_tokens: 160,
            onToken: t => { out.textContent += t; },
            onProgress: p => { if (!out.textContent) out.textContent = `⏳ ${p.text || 'cargando'} ${p.progress ? Math.round(p.progress * 100) + '%' : ''}`; },
          });
        } catch (e) { out.textContent = '❌ ' + e.message; }
      }
      liveBox.append(
        h('div', { class: 'live-tag' }, '🟢 Modo real · ', llm.statusLabel()),
        h('div', { class: 'connect-row' }, promptInput,
          btn('▶ Generar a T=0.2 y T=1.2', () => { gen(colA, 0.2); gen(colB, 1.2); }, 'small primary')),
        h('div', { class: 'grid-2' },
          h('div', {}, h('h4', { style: { fontSize: '12.5px', color: 'var(--muted)', margin: '0 0 4px' } }, '🧊 T=0.2 (preciso/repetitivo)'), colA),
          h('div', {}, h('h4', { style: { fontSize: '12.5px', color: 'var(--muted)', margin: '0 0 4px' } }, '🔥 T=1.2 (diverso/creativo)'), colB)),
        h('p', { class: 'stage-hint', style: { textAlign: 'left', marginTop: '8px' } }, 'Ejecuta varias veces: la columna fría apenas varía; la caliente cambia cada vez. Esto es exactamente lo que ajustarás en producción.'));
    }
    renderLive();
    llm.subscribe(renderLive);
    root.append(panel({
      icon: '🔌', title: 'Sampling con un modelo real (opcional)',
      sub: 'Lleva la intuición de temperatura/top-p a un modelo de verdad, local o en el navegador.',
    }, liveBox));

    root.append(quiz(this.id, [
      {
        q: 'Subir la temperatura de 0.7 a 1.5 hace que…',
        options: [
          'el modelo razone mejor',
          'la distribución se aplane: tokens poco probables ganan opciones y la salida se vuelve más diversa/arriesgada',
          'el modelo escriba más rápido',
          'cambie el token más probable',
        ],
        answer: 1,
        explain: 'T reescala los logits antes del softmax. No cambia el ranking ni añade inteligencia: cambia cuánto azar admites.',
      },
      {
        q: '¿Cuál es la ventaja de top-p sobre top-k fijo?',
        options: [
          'Es más rápido de calcular',
          'El tamaño del conjunto candidato se adapta a la confianza del modelo: estrecho cuando está seguro, amplio cuando duda',
          'Garantiza respuestas correctas',
          'Elimina la necesidad de softmax',
        ],
        answer: 1,
        explain: 'Con k fijo, a veces sobran candidatos absurdos (modelo seguro) y a veces faltan buenos (modelo dudoso). Top-p ajusta el corte a la forma de la distribución.',
      },
      {
        q: 'Para un endpoint que extrae campos de facturas a JSON, la configuración más sensata es…',
        options: [
          'T=1.2 y top-p=0.95, para flexibilidad',
          'T≈0 (greedy): máxima reproducibilidad y mínimo riesgo de inventos',
          'T=0.7, el valor por defecto siempre es óptimo',
          'top-k=100 sin temperatura',
        ],
        answer: 1,
        explain: 'Tareas cerradas y verificables piden determinismo. La creatividad del sampling es un riesgo, no una virtud, cuando hay un único output correcto.',
      },
    ]));

    root.append(recap([
      ['Logits → softmax → elección', 'El modelo puntúa TODO el vocabulario en cada paso; luego alguien tiene que elegir.'],
      ['Temperatura = reparto de fe', 'T baja concentra, T alta aplana. Nunca cambia el ranking.'],
      ['top-k / top-p = recortar la cola', 'Eliminan los tokens raros donde viven los disparates. Top-p se adapta a la confianza.'],
      ['El sampling es decisión de producto', 'Extracción → T≈0. Creatividad → T alta. Los defaults no son neutrales.'],
    ]));

    root.append(checkpoint(this, ctx));
    renderPlayground();
  },
};
