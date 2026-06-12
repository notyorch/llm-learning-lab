/* Módulo 13 — AI Engineer en el mundo real: arquitectura, latencia, costo, casos. */

import { h, fmt } from '../lib/dom.js';
import { panel, dual, hero, insight, quiz, recap, checkpoint, simplified, slider, toggle, segmented, btn } from '../lib/components.js';
import { term } from '../lib/glossary.js';

const LAYERS = [
  { id: 'guard-in', emoji: '🚧', name: 'Guardrails entrada', desc: 'Validan y sanean la petición: detectan prompt injection, PII, contenido prohibido, longitud. Primera línea de defensa.' },
  { id: 'cache', emoji: '⚡', name: 'Caché semántica', desc: 'Si una pregunta equivalente ya se respondió, devuelve la respuesta cacheada. Recorta latencia y costo drásticamente en cargas repetitivas.' },
  { id: 'retrieval', emoji: '🔎', name: 'Retrieval / RAG', desc: 'Recupera contexto relevante de tus datos (Módulo 11). Convierte un modelo genérico en uno que conoce TU dominio.' },
  { id: 'router', emoji: '🚦', name: 'Router de modelos', desc: 'Envía las consultas fáciles a un modelo pequeño/barato y solo las difíciles al grande. Optimización clave de costo.' },
  { id: 'llm', emoji: '🤖', name: 'LLM', desc: 'El modelo genera la respuesta condicionada a prompt + contexto. Con sampling ajustado a la tarea (Módulo 7).' },
  { id: 'tools', emoji: '🛠️', name: 'Herramientas / agentes', desc: 'El modelo puede llamar funciones: buscar, calcular, consultar APIs, ejecutar código. Con mínimo privilegio.' },
  { id: 'guard-out', emoji: '✅', name: 'Guardrails salida', desc: 'Validan la respuesta: formato (¿JSON válido?), seguridad, fugas de datos, citas. Reintentan si falla.' },
  { id: 'obs', emoji: '📈', name: 'Observabilidad', desc: 'Logs, trazas, métricas de latencia/costo/calidad, evals continuas. Sin esto, vuelas a ciegas y no puedes mejorar.' },
];

const USE_CASES = [
  { name: 'Copiloto de analista SOC', model: 'Grande + RAG', why: 'Razonamiento sobre alertas + recuperación de runbooks y CVEs. Acción humana en el bucle para respuestas críticas.', config: 'T baja, citas obligatorias, herramientas de solo-lectura primero.' },
  { name: 'Clasificador de tickets', model: 'Pequeño fine-tuneado', why: 'Tarea cerrada de alto volumen. Un modelo grande sería 50× más caro sin mejorar el resultado.', config: 'T=0, salida = una etiqueta de un conjunto fijo, validada.' },
  { name: 'Extractor de entidades → JSON', model: 'Mediano + schema', why: 'Necesita formato estricto y reproducible. La creatividad es un riesgo, no una virtud.', config: 'T≈0, structured output / JSON mode, validación de esquema + reintento.' },
  { name: 'Resumidor de incidentes', model: 'Mediano + RAG', why: 'Combina logs frescos (RAG) con redacción clara. Debe citar las fuentes de cada afirmación.', config: 'T media-baja, plantilla fija, "di NO SÉ si falta info".' },
  { name: 'Asistente de soporte', model: 'Mediano + RAG + router', why: 'Mezcla preguntas triviales (FAQ cacheable) y complejas (escalan al modelo grande). El router ahorra.', config: 'Caché semántica agresiva, fallback a humano, tono de marca.' },
];

export default {
  icon: '🏗️',
  title: 'AI Engineer en el mundo real',
  lede: 'El modelo es solo el motor. Un producto con IA es todo lo que lo rodea: recuperación, caché, guardrails, observabilidad y un montón de decisiones de latencia y costo. Aquí ensamblas el sistema completo.',

  render(root, ctx) {
    root.append(hero(this));

    /* --- Arquitectura interactiva --- */
    const detail = h('div', { class: 'mini-card', style: { minHeight: '90px', marginTop: '10px' } },
      h('p', {}, 'Haz clic en cada capa del sistema. El LLM (🤖) es solo una pieza — y rara vez la que más trabajo de ingeniería lleva.'));
    const grid = h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '8px', justifyContent: 'center' } });
    LAYERS.forEach((l, i) => {
      const node = h('div', { class: 'pipe-node', style: { cursor: 'pointer', minWidth: '120px' }, onclick: () => {
        grid.querySelectorAll('.pipe-node').forEach(n => n.classList.remove('active'));
        node.classList.add('active');
        detail.replaceChildren(h('h4', {}, `${l.emoji} ${l.name}`), h('p', {}, l.desc));
      } }, `${l.emoji} ${l.name}`);
      grid.append(node);
      if (i < LAYERS.length - 1) grid.append(h('div', { class: 'pipe-arrow' }, '→'));
    });

    root.append(panel({
      icon: '🧩', title: 'Anatomía de un sistema LLM en producción',
      sub: 'El "prompt → modelo → respuesta" de los tutoriales es la punta del iceberg. Esto es lo que hay debajo.',
    }, grid, detail,
      insight('regla mental del oficio: ', h('b', {}, 'el modelo es un commodity; tu ventaja está en el sistema'), '. Retrieval bien hecho, evals propias, guardrails y observabilidad diferencian un producto sólido de un demo frágil.'),
    ));

    /* --- Calculadora de latencia y costo --- */
    let inTok = 2000, outTok = 300, rps = 5, cached = 30, small = false;
    const out = h('div', { class: 'grid-3', style: { marginTop: '10px' } });

    function renderCost() {
      const priceIn = small ? 0.2 : 3.0;   // $/1M tok (orden de magnitud)
      const priceOut = small ? 0.6 : 12.0;
      const hitRate = cached / 100;
      const effReq = rps * (1 - hitRate);
      const costReq = (inTok * priceIn + outTok * priceOut) / 1e6;
      const dayCost = costReq * effReq * 86400;
      const ttft = small ? 180 : 600;       // ms primer token
      const perTok = small ? 6 : 22;        // ms/token
      const latency = ttft + outTok * perTok;
      out.replaceChildren(
        h('div', { class: 'mini-card' }, h('h4', {}, '⏱️ Latencia (p50 aprox.)'), h('div', { class: 'big' }, `${fmt(latency / 1000, 1)} s`), h('p', {}, `TTFT ~${ttft}ms + ${outTok} tok × ${perTok}ms. El streaming oculta gran parte: el usuario ve el primer token en ~${ttft}ms.`)),
        h('div', { class: 'mini-card' }, h('h4', {}, '💵 Costo por petición'), h('div', { class: 'big' }, `$${fmt(costReq, 4)}`), h('p', {}, `${inTok} in + ${outTok} out. El contexto de entrada domina el costo en RAG.`)),
        h('div', { class: 'mini-card' }, h('h4', {}, '📅 Costo diario'), h('div', { class: 'big', style: { color: 'var(--warn)' } }, `$${fmt(dayCost, 0)}`), h('p', {}, `${fmt(rps, 1)} req/s, ${cached}% servidas por caché → solo ${fmt(effReq, 1)} req/s llegan al modelo.`)),
      );
    }

    root.append(panel({
      icon: '🧮', title: 'Calculadora de latencia y costo',
      sub: 'Las dos métricas que deciden si tu producto es viable. Juega con los mandos que SÍ controlas.',
    },
      simplified('precios y latencias de orden de magnitud, no de un proveedor concreto'),
      h('div', { class: 'ctl-row' },
        slider({ label: 'Tokens de entrada (prompt+RAG)', min: 100, max: 8000, step: 100, value: 2000, format: v => `${v}`, onInput: v => { inTok = v; renderCost(); } }),
        slider({ label: 'Tokens de salida', min: 50, max: 2000, step: 50, value: 300, format: v => `${v}`, onInput: v => { outTok = v; renderCost(); } }),
      ),
      h('div', { class: 'ctl-row' },
        slider({ label: 'Peticiones por segundo', min: 0.1, max: 50, step: 0.1, value: 5, format: v => `${fmt(v, 1)}`, onInput: v => { rps = v; renderCost(); } }),
        slider({ label: 'Aciertos de caché', min: 0, max: 90, step: 5, value: 30, format: v => `${v}%`, onInput: v => { cached = v; renderCost(); } }),
        toggle({ label: 'Usar modelo pequeño (router)', onChange: v => { small = v; renderCost(); } }),
      ),
      out,
      insight('activa "modelo pequeño" y sube la caché: el costo diario se desploma. Las tres palancas reales de costo en producción son ', h('b', {}, 'tamaño de modelo, longitud de contexto y tasa de caché'), ' — no el "mejor modelo".'),
    ));

    /* --- Casos de uso --- */
    let curCase = 0;
    const caseBox = h('div', {});
    function renderCase(i) {
      const c = USE_CASES[i];
      caseBox.replaceChildren(
        h('div', { class: 'grid-3' },
          h('div', { class: 'mini-card' }, h('h4', {}, '🎯 Elección de modelo'), h('p', {}, c.model)),
          h('div', { class: 'mini-card' }, h('h4', {}, '🤔 Por qué'), h('p', {}, c.why)),
          h('div', { class: 'mini-card' }, h('h4', {}, '⚙️ Configuración'), h('p', {}, c.config))));
    }
    renderCase(0);

    root.append(panel({
      icon: '💼', title: 'Decisiones reales por caso de uso',
      sub: 'No hay "el mejor setup". Hay el setup correcto para cada problema. Recorre estos cinco.',
    },
      segmented(USE_CASES.map(c => c.name), renderCase),
      caseBox,
    ));

    root.append(quiz(this.id, [
      {
        q: '¿Qué palancas reducen MÁS el costo de un sistema LLM en producción?',
        options: [
          'Subir la temperatura y el top-p',
          'Tamaño de modelo (router a uno pequeño), longitud de contexto y tasa de caché',
          'Aumentar los tokens de salida',
          'Usar siempre el modelo más grande para todo',
        ],
        answer: 1,
        explain: 'Enrutar lo fácil a modelos baratos, recortar contexto y cachear son las tres palancas dominantes. El "mejor modelo para todo" es casi siempre la decisión más cara.',
      },
      {
        q: '¿Por qué el streaming mejora la latencia PERCIBIDA aunque no la total?',
        options: [
          'Porque genera menos tokens',
          'Porque el usuario ve el primer token en ~TTFT (cientos de ms) en vez de esperar a toda la respuesta',
          'Porque usa caché',
          'Porque reduce el costo',
        ],
        answer: 1,
        explain: 'El tiempo total es el mismo, pero mostrar tokens según se generan reduce la espera percibida de segundos a milisegundos. UX pura.',
      },
      {
        q: 'Para un clasificador de tickets de altísimo volumen, lo más sensato es…',
        options: [
          'El modelo frontier más grande, por si acaso',
          'Un modelo pequeño (idealmente fine-tuneado), T=0, salida = etiqueta validada',
          'Subir la temperatura para cubrir más casos',
          'Sin caché ni guardrails',
        ],
        answer: 1,
        explain: 'Tarea cerrada + alto volumen = optimizar costo/latencia con un modelo pequeño determinista. El grande sería decenas de veces más caro sin ganar precisión.',
      },
      {
        q: '¿Qué pieza es imprescindible para PODER mejorar un sistema LLM con el tiempo?',
        options: [
          'Un modelo más grande',
          'Observabilidad: logs, trazas, métricas y evals continuas',
          'Más temperatura',
          'Más herramientas',
        ],
        answer: 1,
        explain: 'Sin medir calidad, costo y latencia reales, no sabes qué falla ni si una mejora ayuda. La observabilidad y las evals propias son el volante del sistema.',
      },
    ]));

    root.append(recap([
      ['El modelo es un commodity', 'Tu ventaja está en el sistema: retrieval, evals, guardrails, observabilidad.'],
      ['3 palancas de costo', 'Tamaño de modelo (router), longitud de contexto y tasa de caché.'],
      ['Latencia percibida ≠ total', 'Streaming + TTFT bajo hacen el producto sentirse rápido.'],
      ['Caso → setup', 'No hay configuración universal. El problema dicta modelo, sampling y arquitectura.'],
    ]));

    root.append(checkpoint(this, ctx));
    renderCost();
  },
};
