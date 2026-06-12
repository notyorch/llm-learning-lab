/* Módulo 0 — Mapa general: qué es un LLM y el pipeline completo. */

import { h } from '../lib/dom.js';
import { panel, dual, hero, insight, quiz, recap, checkpoint, segmented, btn } from '../lib/components.js';
import { term } from '../lib/glossary.js';
import { tokenize } from './m01-tokens.js';
import * as llm from '../lib/llm.js';
import { openConnect } from '../lib/connect.js';
import { modelInfoChips } from '../lib/terminal.js';
import { isLocal } from '../lib/env.js';

const PIPE = [
  { name: 'Texto', emoji: '📝', sub: '"El gato duerme"', detail: 'Todo empieza con texto crudo: tu prompt. El modelo no puede operar sobre letras directamente — necesita convertirlo en números.' },
  { name: 'Tokens', emoji: '🧩', sub: '[1012, 4821, 911]', detail: 'El tokenizador parte el texto en piezas (tokens) y las convierte en IDs de un vocabulario fijo (~50k–200k entradas). Lo verás en el Módulo 1.' },
  { name: 'Embeddings', emoji: '📐', sub: 'vectores', detail: 'Cada ID se convierte en un vector de cientos o miles de números que captura su significado. Módulo 2.' },
  { name: 'Bloques transformer', emoji: '🔁', sub: '×N capas', detail: 'Decenas de capas idénticas donde los tokens intercambian información mediante atención y se transforman con MLPs. Módulos 4, 5 y 6. Aquí vive casi todo el "razonamiento".' },
  { name: 'Logits', emoji: '📊', sub: 'una puntuación por token', detail: 'A la salida, el modelo asigna una puntuación a CADA token del vocabulario: "¿qué tan plausible es que vengas a continuación?". Módulo 7.' },
  { name: 'Sampling', emoji: '🎲', sub: 'softmax + elegir', detail: 'Las puntuaciones se convierten en probabilidades (softmax) y se elige un token según temperatura, top-k, top-p. Módulo 7.' },
  { name: 'Respuesta', emoji: '💬', sub: 'token a token', detail: 'El token elegido se añade al texto y TODO el proceso se repite para el siguiente token. Un LLM escribe su respuesta de a un token a la vez.' },
];

const ERAS = [
  {
    name: 'NLP clásico (~1990–2013)',
    how: 'Reglas escritas a mano, conteos de palabras, modelos estadísticos (n-gramas, TF-IDF, SVMs).',
    strengths: 'Interpretable, barato, predecible.',
    limits: 'No entiende contexto: "banco" es la misma palabra en "banco del parque" y "banco quebró". Cada tarea requiere ingeniería específica.',
  },
  {
    name: 'Deep learning (2013–2017)',
    how: 'Word2vec dio embeddings; las RNN/LSTM leían texto secuencialmente, palabra por palabra, manteniendo una "memoria" comprimida.',
    strengths: 'Aprende representaciones; captura algo de contexto.',
    limits: 'Lectura secuencial = lenta de entrenar y se "olvida" de lo lejano. La memoria es un cuello de botella de tamaño fijo.',
  },
  {
    name: 'Transformers (2017–hoy)',
    how: 'La atención permite que cada token mire DIRECTAMENTE a cualquier otro token, todo en paralelo. "Attention is All You Need".',
    strengths: 'Paraleliza en GPU (entrena con todo internet), contexto largo, escala: más datos + más parámetros = mejor, de forma predecible.',
    limits: 'Costo cuadrático de atención con la longitud, hambre de datos y compute, y los fallos que verás en el Módulo 12.',
  },
];

export default {
  icon: '🗺️',
  title: 'Mapa general',
  lede: 'Antes de abrir el motor, mira el coche completo: qué es un LLM, qué problema resuelve y el viaje exacto que hace tu texto desde que pulsas Enter hasta que aparece la respuesta.',

  render(root, ctx) {
    root.append(hero(this));

    /* --- Qué es un LLM --- */
    root.append(panel({ icon: '🤔', title: '¿Qué es un LLM, en una frase?' },
      dual({
        intuition: h('div', {},
          h('p', {}, 'Un LLM es una máquina de ', h('b', {}, 'autocompletar llevada al extremo'), ': dado un texto, predice cuál es el siguiente ',
            term('token'), ' más plausible. Eso es TODO lo que hace, una y otra vez.'),
          h('p', {}, 'La sorpresa de la década: cuando entrenas esa máquina con billones de palabras y cientos de miles de millones de ',
            term('parámetro', 'parámetro'), 's, "predecir la siguiente palabra" obliga al modelo a aprender gramática, hechos, estilos, razonamiento y código. Para predecir bien, hay que ', h('b', {}, 'modelar el mundo que produce el texto'), '.'),
        ),
        formal: h('div', {},
          h('p', {}, 'Un LLM es una red neuronal autoregresiva p', h('sub', {}, 'θ'), '(x', h('sub', {}, 't'), ' | x', h('sub', {}, '<t'),
            ') con arquitectura ', term('transformer'), ', entrenada por máxima verosimilitud sobre un corpus masivo: maximiza la probabilidad asignada al token real en cada posición.'),
          h('p', {}, 'La generación es un proceso iterativo: muestrear x', h('sub', {}, 't'), ' ~ p(·|x', h('sub', {}, '<t'),
            '), concatenar, repetir. No hay planificación explícita ni base de datos de hechos: todo el conocimiento está implícito en los pesos.'),
        ),
      }),
      insight('un LLM no "busca" respuestas en una base de datos: las ', h('b', {}, 'genera'), ' token a token, eligiendo cada vez el siguiente fragmento más plausible según sus parámetros. Esto explica tanto sus capacidades como sus ', term('alucinación', 'alucinación'), 'es.'),
    ));

    /* --- Pipeline interactivo --- */
    const detail = h('div', {
      class: 'mini-card',
      style: { marginTop: '12px', minHeight: '76px' },
    }, h('p', {}, '👆 Haz clic en cada etapa del pipeline para ver qué pasa dentro. Este mapa es tu índice: cada caja es un módulo del laboratorio.'));

    let activeNode = null;
    const nodes = PIPE.map((s, i) => {
      const node = h('div', {
        class: 'pipe-node', tabindex: '0', role: 'button',
        onclick: () => select(i),
        onkeydown: e => { if (e.key === 'Enter') select(i); },
      }, `${s.emoji} ${s.name}`, h('small', {}, s.sub));
      return node;
    });

    function select(i) {
      nodes.forEach((n, j) => n.classList.toggle('active', j === i));
      activeNode = i;
      detail.replaceChildren(
        h('h4', {}, `${PIPE[i].emoji} ${PIPE[i].name}`),
        h('p', {}, PIPE[i].detail));
    }

    const flow = h('div', { class: 'pipeline-flow' });
    nodes.forEach((n, i) => {
      flow.append(n);
      if (i < nodes.length - 1) flow.append(h('div', { class: 'pipe-arrow' }, '→'));
    });

    let autoTimer = null;
    const playBtn = btn('▶ Recorrer pipeline', () => {
      if (autoTimer) { clearInterval(autoTimer); autoTimer = null; playBtn.textContent = '▶ Recorrer pipeline'; return; }
      let i = activeNode == null ? -1 : activeNode;
      playBtn.textContent = '⏸ Pausar';
      autoTimer = setInterval(() => {
        i = (i + 1) % PIPE.length;
        select(i);
        if (i === PIPE.length - 1) { clearInterval(autoTimer); autoTimer = null; playBtn.textContent = '▶ Recorrer pipeline'; }
      }, 1800);
    }, 'small');

    root.append(panel({
      icon: '🛤️', title: 'El viaje de tu prompt',
      sub: 'De texto a respuesta en 7 etapas. Este es el mapa de todo el curso (ejemplo ilustrativo).',
    }, flow, h('div', { style: { textAlign: 'center', margin: '6px 0' } }, playBtn), detail));

    /* --- Ejemplo ejecutable con TU texto y métricas reales --- */
    const exInput = h('textarea', { class: 'lab-input', rows: '2' });
    exInput.value = 'Explícame en una frase qué es un transformer.';
    const exStages = h('div', { class: 'grid-3', style: { marginTop: '12px' } });
    const realOut = h('div', { class: 'live-out', style: { display: 'none' } });
    const realInfo = h('div', {});

    function renderExample() {
      const text = exInput.value;
      const toks = tokenize(text, 2);
      exStages.replaceChildren(
        h('div', { class: 'mini-card' }, h('h4', {}, '1 · Texto'), h('p', { style: { fontFamily: 'var(--mono)', fontSize: '12px' } }, `"${text.slice(0, 60)}${text.length > 60 ? '…' : ''}"`), h('p', {}, `${text.length} caracteres`)),
        h('div', { class: 'mini-card' }, h('h4', {}, '2 · Tokens'), h('div', { style: { lineHeight: '2' } }, toks.slice(0, 18).map((t, i) => h('span', { class: 'tok', style: { fontSize: '11px', borderColor: 'var(--accent)', color: 'var(--accent)' } }, t.text))), h('p', {}, `≈ ${toks.length} tokens (tokenizador de juguete)`)),
        h('div', { class: 'mini-card' }, h('h4', {}, '3 · Embeddings → bloques → logits'), h('p', {}, 'Cada token se vuelve un vector, cruza N bloques transformer y produce una distribución sobre el vocabulario. Las cifras reales (capas, dim) salen de tu modelo, abajo.')));
    }
    exInput.addEventListener('input', renderExample);

    function renderReal() {
      realInfo.replaceChildren();
      if (!llm.isLive()) {
        realInfo.append(
          h('div', { class: 'live-tag' }, '🔌 Conecta tu modelo para ver números REALES'),
          h('p', { style: { fontSize: '13px', marginTop: 0 } }, isLocal()
            ? 'Con Ollama conectado verás la arquitectura real (capas/bloques, dimensión de embedding, contexto) y, al ejecutar tu texto, los tokens reales que consumió y la velocidad.'
            : '☁️ En la nube: conecta un modelo en el navegador (WebGPU) o una API para ejecutar tu texto. La arquitectura detallada (capas, embeddings) se lee con Ollama en local.'),
          btn('🔌 Conectar un modelo', openConnect, 'small primary'));
        return;
      }
      const runBtn = btn('▶ Ejecutar mi texto en el modelo real', async () => {
        realOut.style.display = '';
        realOut.textContent = '⏳ generando…';
        let body = '';
        try {
          await llm.chat({
            messages: [{ role: 'user', content: exInput.value }],
            temperature: 0.3, max_tokens: 200,
            onToken: t => { body += t; realOut.textContent = body; },
            onStats: s => {
              const line = `\n\n▸ MÉTRICAS REALES: ${s.promptTokens ?? '—'} tok entrada · ${s.responseTokens ?? '—'} tok salida · ${s.tokPerSec ?? '—'} tok/s · ${(s.wallMs / 1000).toFixed(1)}s · ${s.model || ''}`;
              realOut.textContent = body + line;
            },
            onProgress: p => { if (!body) realOut.textContent = `⏳ ${p.text || 'cargando'} ${p.progress ? Math.round(p.progress * 100) + '%' : ''}`; },
          });
        } catch (e) { realOut.textContent = '✖ ' + e.message; }
      }, 'small primary');
      realInfo.append(
        h('div', { class: 'live-tag' }, '🟢 Arquitectura real de ', llm.statusLabel()),
        modelInfoChips(),
        h('div', { style: { margin: '10px 0' } }, runBtn),
        realOut);
    }
    renderExample();
    renderReal();
    llm.subscribe(renderReal);

    root.append(panel({
      icon: '🧬', title: 'Pruébalo con TU texto (y métricas reales)',
      sub: 'Escribe cualquier cosa y míra cómo se convierte en tokens. Con un modelo conectado, verás su arquitectura real y lo que consumió tu texto.',
    }, exInput, exStages, h('div', { class: 'live-box', style: { marginTop: '14px' } }, realInfo)));

    /* --- Tres eras del NLP --- */
    const eraBody = h('div', {});
    function renderEra(i) {
      const e = ERAS[i];
      eraBody.replaceChildren(
        h('div', { class: 'grid-3', style: { marginTop: '12px' } },
          h('div', { class: 'mini-card' }, h('h4', {}, '⚙️ Cómo funciona'), h('p', {}, e.how)),
          h('div', { class: 'mini-card' }, h('h4', {}, '💪 Fortalezas'), h('p', {}, e.strengths)),
          h('div', { class: 'mini-card' }, h('h4', {}, '🧱 Límite que motivó lo siguiente'), h('p', {}, e.limits))));
    }
    renderEra(2);
    root.append(panel({
      icon: '📜', title: 'Tres eras: reglas → redes → atención',
      sub: 'Cada salto resolvió el cuello de botella del anterior. Cambia de era y compara.',
    }, segmented(ERAS.map(e => e.name.split(' (')[0]), renderEra, 2), eraBody,
      insight('el salto clave de los transformers no fue "ser más grandes", sino ', h('b', {}, 'paralelizar'),
        ': al eliminar la lectura secuencial, se pudo entrenar con cantidades de texto y GPU antes imposibles. La escala vino después, habilitada por la arquitectura.'),
    ));

    /* --- Quiz --- */
    root.append(quiz(this.id, [
      {
        q: '¿Cuál describe mejor la tarea fundamental que ejecuta un LLM?',
        options: [
          'Buscar la respuesta correcta en una base de datos interna',
          'Predecir el siguiente token más plausible, repetidamente',
          'Traducir el texto a lógica formal y razonar sobre ella',
          'Clasificar la intención del usuario y elegir una plantilla',
        ],
        answer: 1,
        explain: 'Todo lo demás (chatear, razonar, programar) emerge de optimizar muy bien esa única tarea: predecir el siguiente token.',
      },
      {
        q: '¿Qué hizo posible entrenar con cantidades masivas de texto a partir de 2017?',
        options: [
          'GPUs más baratas, únicamente',
          'La atención permitió procesar todos los tokens en paralelo, eliminando la lectura secuencial de las RNN',
          'Internet creció lo suficiente',
          'Se descubrió el descenso de gradiente',
        ],
        answer: 1,
        explain: 'Las RNN leían palabra por palabra (imposible de paralelizar). El transformer procesa toda la secuencia a la vez, y eso desbloqueó la escala.',
      },
      {
        q: 'Un LLM genera su respuesta…',
        options: [
          'completa, de una sola pasada',
          'token a token, re-ejecutando el modelo para cada token nuevo',
          'palabra a palabra, mirando un diccionario',
          'frase a frase, planificando primero un esquema',
        ],
        answer: 1,
        explain: 'Cada token generado se añade al contexto y el modelo vuelve a ejecutarse. Por eso la longitud de la respuesta impacta directamente la latencia y el costo.',
      },
    ]));

    root.append(recap([
      ['Un LLM = autocompletar extremo', 'Predice el siguiente token. Todo lo demás emerge de hacerlo extraordinariamente bien.'],
      ['Pipeline de 7 etapas', 'texto → tokens → embeddings → bloques transformer → logits → sampling → respuesta.'],
      ['La atención desbloqueó la escala', 'Paralelizar el procesamiento permitió entrenar con todo el texto disponible.'],
      ['Genera, no busca', 'El conocimiento vive implícito en los pesos. De ahí su poder y sus alucinaciones.'],
    ]));

    root.append(checkpoint(this, ctx));
  },
};
