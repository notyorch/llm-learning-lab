/* Módulo 11 — RAG, herramientas y memoria: parametric vs retrieval. */

import { h, fmt } from '../lib/dom.js';
import { panel, dual, hero, insight, quiz, recap, checkpoint, simplified, formula, btn } from '../lib/components.js';
import { term } from '../lib/glossary.js';
import * as llm from '../lib/llm.js';
import { openConnect } from '../lib/connect.js';
import { isLocal } from '../lib/env.js';
import { mdToHtml } from '../lib/markdown.js';

/* Mini "knowledge base" de una empresa ficticia + retrieval por solapamiento de palabras */
const DOCS = [
  { id: 'D1', title: 'Política de devoluciones', text: 'Las devoluciones se aceptan hasta 30 días después de la compra con el recibo original. El reembolso tarda 5-7 días hábiles.' },
  { id: 'D2', title: 'Horario de soporte', text: 'El soporte técnico atiende de lunes a viernes de 9:00 a 18:00. Los fines de semana solo hay chat automatizado.' },
  { id: 'D3', title: 'Garantía de productos', text: 'Todos los productos tienen 2 años de garantía contra defectos de fábrica. La garantía no cubre daños por mal uso.' },
  { id: 'D4', title: 'Envíos internacionales', text: 'Hacemos envíos a 40 países. El envío internacional tarda 10-15 días y tiene un costo adicional según la zona.' },
  { id: 'D5', title: 'Planes de suscripción', text: 'Ofrecemos plan Básico (9€/mes), Pro (29€/mes) y Empresa (precio personalizado). Se puede cancelar en cualquier momento.' },
];
const STOP = new Set(['de','la','el','en','que','los','se','del','las','un','una','con','por','para','es','mi','tu','cuanto','cuánto','como','cómo','y','o','a','al','si','qué','que','tiene','tienen','hay','puedo','quiero','cuesta','cuestan','dias','días']);

function tokens(s) { return s.toLowerCase().match(/[\p{L}\p{N}]+/gu)?.filter(w => !STOP.has(w) && w.length > 2) || []; }

function retrieve(query, k = 2) {
  const q = new Set(tokens(query));
  return DOCS.map(d => {
    const dt = tokens(d.title + ' ' + d.text);
    let score = 0;
    for (const w of dt) if (q.has(w)) score++;
    // bonus por coincidencia en título
    for (const w of tokens(d.title)) if (q.has(w)) score += 1.5;
    return { ...d, score: score / Math.sqrt(dt.length) };
  }).sort((a, b) => b.score - a.score).slice(0, k);
}

const QUERIES = [
  '¿Cuántos días tengo para devolver un producto?',
  '¿A qué hora cierra el soporte?',
  '¿Cuánto cuesta el plan Pro?',
  '¿Envían a México?',
];

export default {
  icon: '📚',
  title: 'RAG: lo que el modelo sabe vs lo que consulta',
  lede: 'Un LLM congela su conocimiento el día que termina su entrenamiento, y nunca vio tus documentos privados. RAG resuelve ambos problemas sin reentrenar: le das la información en el contexto, justo a tiempo.',

  render(root, ctx) {
    root.append(hero(this));

    /* --- Parametric vs retrieval --- */
    root.append(panel({ icon: '🧠', title: 'Dos tipos de memoria' },
      dual({
        intuition: h('div', { class: 'grid-2' },
          h('div', { class: 'mini-card' }, h('h4', {}, '🧬 Memoria paramétrica'), h('p', {}, 'Lo que quedó "horneado" en los pesos durante el entrenamiento. Rápida, siempre disponible, pero: congelada en el tiempo, imposible de auditar, y propensa a ', term('alucinación'), ' cuando no sabe algo.')),
          h('div', { class: 'mini-card' }, h('h4', {}, '🔎 Memoria por recuperación (RAG)'), h('p', {}, 'Documentos en una base externa que se buscan y se inyectan en el contexto al momento. Actualizable al instante, citable, específica de tu empresa. Cuesta: latencia de búsqueda y espacio de contexto.'))),
        formal: h('div', {},
          h('p', {}, 'RAG = recuperar pasajes relevantes y condicionar la generación sobre ellos: p(y | consulta, ', h('b', {}, 'docs recuperados'), '). La recuperación usa similitud en el espacio de embeddings (Módulo 2): se indexan los documentos como vectores y se buscan los más cercanos a la consulta (búsqueda vectorial / ANN).'),
          formula('docs = top-k<sub>sim</sub>( embed(consulta), índice )  →  respuesta = LLM(prompt + docs)', 'El LLM no se modifica. Solo cambia lo que entra en su contexto.'),
          h('p', {}, 'Distinción clave de ingeniería: RAG cambia lo que el modelo SABE en una consulta; ', term('fine-tuning'), ' cambia cómo se COMPORTA. No compiten: a menudo se combinan.'),
        ),
      }),
    ));

    /* --- Pipeline interactivo --- */
    let curQuery = QUERIES[0];
    const stage = { retrieval: h('div', {}), context: h('div', {}), answer: h('div', {}) };
    const queryInput = h('input', { type: 'text', class: 'lab-input', value: curQuery });

    const ragVisual = h('div', { class: 'pipeline-flow' },
      h('div', { class: 'pipe-node', id: 'n-q' }, '❓ Consulta'),
      h('div', { class: 'pipe-arrow' }, '→'),
      h('div', { class: 'pipe-node', id: 'n-r' }, '🔎 Retrieval', h('small', {}, 'busca en docs')),
      h('div', { class: 'pipe-arrow' }, '→'),
      h('div', { class: 'pipe-node', id: 'n-c' }, '📋 Contexto', h('small', {}, 'docs + pregunta')),
      h('div', { class: 'pipe-arrow' }, '→'),
      h('div', { class: 'pipe-node', id: 'n-g' }, '🤖 Generación', h('small', {}, 'respuesta citada')),
    );

    function answerFrom(docs, query) {
      // genera una respuesta plantillada a partir del mejor doc (simulación honesta)
      const best = docs[0];
      if (!best || best.score < 0.2) return { text: 'No encontré información sobre eso en la base de conocimiento. (Un buen sistema RAG admite cuándo NO sabe, en vez de inventar.)', cite: null };
      return { text: best.text + ` [fuente: ${best.id} · ${best.title}]`, cite: best.id };
    }

    async function runRag() {
      // reset
      ['n-q', 'n-r', 'n-c', 'n-g'].forEach(id => ragVisual.querySelector('#' + id).classList.remove('active'));
      stage.retrieval.replaceChildren(); stage.context.replaceChildren(); stage.answer.replaceChildren();
      const query = queryInput.value;

      ragVisual.querySelector('#n-q').classList.add('active');
      await wait(300);
      ragVisual.querySelector('#n-r').classList.add('active');
      const docs = retrieve(query, 2);
      stage.retrieval.replaceChildren(
        h('p', { class: 'stage-hint', style: { textAlign: 'left' } }, 'Documentos ordenados por similitud con la consulta:'),
        ...DOCS.map(d => {
          const hit = docs.find(x => x.id === d.id);
          const sc = retrieve(query, 5).find(x => x.id === d.id)?.score || 0;
          return h('div', {
            style: { display: 'flex', justifyContent: 'space-between', gap: '10px', padding: '6px 10px', margin: '3px 0', borderRadius: '7px', fontSize: '12.5px', border: '1px solid var(--line-soft)', background: hit ? 'var(--accent-soft)' : 'transparent', opacity: hit ? 1 : 0.5 },
          },
            h('span', {}, hit ? '✅ ' : '', h('b', {}, d.id), ' · ', d.title),
            h('span', { style: { fontFamily: 'var(--mono)', color: 'var(--muted)' } }, `sim ${fmt(sc, 2)}`));
        }));
      await wait(500);

      ragVisual.querySelector('#n-c').classList.add('active');
      stage.context.replaceChildren(
        h('div', { class: 'formula', style: { textAlign: 'left', fontSize: '12.5px' } },
          h('div', { style: { color: 'var(--muted)' } }, '# CONTEXTO INYECTADO EN EL PROMPT'),
          ...docs.map(d => h('div', {}, `[${d.id}] ${d.text}`)),
          h('div', { style: { color: 'var(--accent)', marginTop: '6px' } }, `Pregunta del usuario: ${query}`),
          h('div', { style: { color: 'var(--muted)' } }, 'Instrucción: responde SOLO con la información anterior y cita la fuente.')));
      await wait(500);

      ragVisual.querySelector('#n-g').classList.add('active');

      if (llm.isLive()) {
        // Generación REAL: el modelo conectado responde condicionado a los docs recuperados.
        const out = h('div', { class: 'live-out chat-md' }, '⏳ generando con ' + llm.statusLabel() + '…');
        const meta = h('div', { class: 'chat-meta' });
        stage.answer.replaceChildren(
          h('div', { class: 'mini-card', style: { borderColor: 'var(--accent)' } },
            h('h4', {}, '🤖 Respuesta (modelo real)'), out, meta));
        const context = docs.map(d => `[${d.id}] ${d.title}: ${d.text}`).join('\n');
        const messages = [
          { role: 'system', content: 'Eres un asistente de soporte. Responde ÚNICAMENTE con la información del CONTEXTO. Cita la fuente entre corchetes, p. ej. [D1]. Si la respuesta no está en el contexto, di claramente que no tienes esa información. Sé breve. Puedes usar markdown.' },
          { role: 'user', content: `CONTEXTO:\n${context}\n\nPREGUNTA: ${query}` },
        ];
        let body = '', pending = false;
        const flush = () => { out.innerHTML = mdToHtml(body); pending = false; };
        out.textContent = '';
        try {
          await llm.chat({
            messages, temperature: 0.2, max_tokens: 260,
            onToken: t => { body += t; if (!pending) { pending = true; requestAnimationFrame(flush); } },
            onStats: s => { meta.textContent = `▸ ${s.promptTokens ?? '—'} tok in · ${s.responseTokens ?? '—'} tok out · ${s.tokPerSec ?? '—'} tok/s · ${(s.wallMs / 1000).toFixed(1)}s`; },
            onProgress: p => { if (!body) out.textContent = `⏳ ${p.text || 'cargando modelo'} ${p.progress ? Math.round(p.progress * 100) + '%' : ''}`; },
          });
          out.innerHTML = mdToHtml(body) || '(respuesta vacía)';
        } catch (e) {
          out.textContent = '❌ ' + e.message + '  — cae a modo simulación.';
          const ans = answerFrom(docs, query);
          stage.answer.append(h('p', { style: { fontSize: '12.5px', color: 'var(--muted)', marginTop: '8px' } }, '🎲 Simulación: ' + ans.text));
        }
        return;
      }

      const ans = answerFrom(docs, query);
      stage.answer.replaceChildren(
        h('div', { class: 'mini-card', style: { borderColor: ans.cite ? 'var(--good)' : 'var(--warn)' } },
          h('h4', {}, '🤖 Respuesta'), h('p', {}, ans.text)));
    }
    const wait = ms => new Promise(r => setTimeout(r, ms));

    function liveBanner() {
      const box = h('div', { class: 'live-box' });
      const paint = () => box.replaceChildren(llm.isLive()
        ? h('div', {}, h('div', { class: 'live-tag' }, '🟢 Modo real activo'),
            h('p', { style: { margin: 0, fontSize: '13px' } }, 'La etapa de generación usa ', h('b', {}, llm.statusLabel()), '. Los documentos recuperados se inyectan como contexto real. Ejecuta una consulta y verás al modelo responder y citar.'))
        : h('div', {}, h('div', { class: 'live-tag' }, '🔌 Conecta un modelo para RAG real'),
            h('p', { style: { margin: '0 0 8px', fontSize: '13px' } }, isLocal()
              ? 'Ahora la respuesta es una plantilla. Conecta Ollama, un modelo en el navegador (WebGPU) o un endpoint OpenAI-compatible y la generación será real, condicionada a los documentos recuperados.'
              : '☁️ Versión desplegada (nube): sin servidor de modelos. Para RAG con generación real, corre un modelo en el navegador (WebGPU) o conecta una API; con Ollama, ejecuta el repo en local.'),
            btn('🔌 Conectar un modelo', openConnect, 'small primary')));
      paint();
      llm.subscribe(paint);
      return box;
    }

    root.append(panel({
      icon: '🔧', title: 'Laboratorio: pipeline RAG de un chatbot empresarial',
      sub: 'Una base de 5 documentos de una empresa ficticia. Escribe (o elige) una pregunta y mira el viaje completo: buscar → inyectar → responder con cita.',
    },
      simplified('retrieval por solapamiento de palabras — los sistemas reales usan embeddings y búsqueda vectorial (ANN), misma idea de "lo más cercano"'),
      ragVisual,
      h('div', { class: 'ctl-row' }, queryInput, btn('▶ Ejecutar RAG', runRag, 'primary')),
      h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', marginBottom: '10px' } },
        QUERIES.map(q => btn(q, () => { queryInput.value = q; runRag(); }, 'small'))),
      liveBanner(),
      h('div', { class: 'grid-3' },
        h('div', {}, h('h4', { style: { fontSize: '12px', color: 'var(--muted)', marginBottom: '6px' } }, '1 · RETRIEVAL'), stage.retrieval),
        h('div', {}, h('h4', { style: { fontSize: '12px', color: 'var(--muted)', marginBottom: '6px' } }, '2 · CONTEXTO'), stage.context),
        h('div', {}, h('h4', { style: { fontSize: '12px', color: 'var(--muted)', marginBottom: '6px' } }, '3 · GENERACIÓN'), stage.answer)),
      insight('prueba "¿Envían a México?": ningún doc menciona México por nombre, pero D4 (envíos internacionales) es lo más cercano. Aquí está el arte del RAG: la respuesta es tan buena como la recuperación. Basura recuperada = basura generada (con cita y todo).'),
    ));

    /* --- RAG vs fine-tuning --- */
    root.append(panel({ icon: '⚖️', title: 'RAG vs fine-tuning: ¿cuál usar?', sub: 'La pregunta de diseño más frecuente en proyectos reales. Pista: casi nunca es "o uno u otro".' },
      h('table', { class: 'data-table' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Necesidad'), h('th', {}, 'Mejor herramienta'), h('th', {}, 'Por qué'))),
        h('tbody', {},
          h('tr', {}, h('td', {}, 'Conocimiento que cambia (precios, inventario, noticias)'), h('td', {}, '🔎 RAG'), h('td', {}, 'Actualizas el índice, no el modelo. Sin reentrenar.')),
          h('tr', {}, h('td', {}, 'Documentos privados / por usuario'), h('td', {}, '🔎 RAG'), h('td', {}, 'Citable y aislable por permisos. No "filtra" datos en los pesos.')),
          h('tr', {}, h('td', {}, 'Un FORMATO o ESTILO fijo de salida'), h('td', {}, '🎯 Fine-tuning'), h('td', {}, 'Enseña comportamiento, no hechos. Ej: tono de marca, JSON estricto.')),
          h('tr', {}, h('td', {}, 'Una habilidad/dominio especializado'), h('td', {}, '🎯 Fine-tuning'), h('td', {}, 'Internaliza patrones difíciles de meter en cada prompt.')),
          h('tr', {}, h('td', {}, 'Reducir costo de prompts largos'), h('td', {}, '🎯 Fine-tuning'), h('td', {}, 'Comportamiento aprendido = prompts más cortos.')),
          h('tr', {}, h('td', {}, 'Lo habitual en producción'), h('td', {}, '🤝 Ambos'), h('td', {}, 'Fine-tuning para el comportamiento + RAG para los hechos frescos.')),
        )),
    ));

    root.append(quiz(this.id, [
      {
        q: 'Tu chatbot debe responder con la política de precios ACTUAL, que cambia cada semana. ¿Qué usas?',
        options: ['Fine-tuning semanal', 'RAG: indexas el documento de precios y lo recuperas en cada consulta', 'Subir la temperatura', 'Aumentar el contexto sin más'],
        answer: 1,
        explain: 'Conocimiento volátil → RAG. Reentrenar cada semana sería caro, lento y aun así quedaría desactualizado entre ciclos.',
      },
      {
        q: 'En RAG, si el retriever trae documentos irrelevantes, la respuesta…',
        options: [
          'sigue siendo correcta porque el modelo sabe la verdad',
          'tiende a ser mala: el LLM razona sobre el contexto que recibe ("garbage in, garbage out")',
          'se rechaza automáticamente',
          'mejora por tener más texto',
        ],
        answer: 1,
        explain: 'La calidad del RAG está dominada por la calidad de la recuperación. Por eso medir y mejorar el retriever (recall@k) es la mitad del trabajo.',
      },
      {
        q: 'Diferencia conceptual correcta entre RAG y fine-tuning:',
        options: [
          'RAG es más barato siempre',
          'RAG cambia lo que el modelo SABE en una consulta; fine-tuning cambia cómo se COMPORTA en general',
          'Son lo mismo con distinto nombre',
          'Fine-tuning no necesita datos',
        ],
        answer: 1,
        explain: 'Conocimiento puntual y fresco → contexto (RAG). Comportamiento, formato y estilo duraderos → pesos (fine-tuning). Se combinan muy a menudo.',
      },
    ]));

    root.append(recap([
      ['Paramétrica vs recuperada', 'Pesos = rápido pero congelado y opaco. RAG = fresco, citable, privado, con costo de contexto.'],
      ['RAG = buscar + inyectar', 'top-k por similitud de embeddings → al prompt. El modelo no se toca.'],
      ['La recuperación manda', 'Garbage in, garbage out. Medir recall@k es media batalla.'],
      ['RAG ≠ fine-tuning', 'Hechos frescos → RAG. Comportamiento → fine-tuning. En producción, ambos.'],
    ]));

    root.append(checkpoint(this, ctx));
    runRag();
  },
};
