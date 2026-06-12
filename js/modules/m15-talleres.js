/* Módulo 15 — Talleres: práctica aplicada con IA generativa, agéntica o local.
   Objetivos medibles + rúbricas marcables (persistentes) de "qué se cumplió". */

import { h } from '../lib/dom.js';
import { panel, hero, insight, recap, checkpoint } from '../lib/components.js';
import * as state from '../lib/state.js';

const WORKSHOPS = [
  {
    id: 'rag-local',
    icon: '📚', title: 'Taller 1 · Tu primer RAG local',
    level: 'Intermedio', tools: ['Ollama / local', 'Python o JS', 'vector store (FAISS/Chroma)'],
    time: '½ día',
    goal: 'Construir un RAG mínimo que responda preguntas sobre TUS documentos, 100% local, y que cite la fuente.',
    steps: [
      'Reúne 5–20 documentos (markdown/PDF) de un dominio que conozcas.',
      'Trocea (chunking) en fragmentos de ~300–500 tokens con solapamiento.',
      'Genera embeddings (Ollama /api/embeddings o un modelo de embeddings) y guárdalos en un vector store.',
      'En cada consulta: recupera top-k, arma el prompt con los fragmentos + la pregunta, genera con tu modelo local.',
      'Obliga a citar la fuente y a responder “no sé” si no está en el contexto.',
    ],
    rubric: [
      { id: 'rag1', text: 'Recupera fragmentos relevantes para 5 preguntas de prueba (recall@k razonable).', meta: 'medible: % aciertos' },
      { id: 'rag2', text: 'La respuesta incluye SIEMPRE la cita de la fuente usada.' },
      { id: 'rag3', text: 'Ante una pregunta fuera de los docs, responde “no tengo esa información” en vez de inventar.' },
      { id: 'rag4', text: 'Mides y registras: tokens de contexto, latencia y nº de fragmentos por consulta.' },
      { id: 'rag5', text: 'Tienes un set de ≥10 preguntas con respuesta esperada para evaluar cambios.' },
    ],
  },
  {
    id: 'prompt-ab',
    icon: '🎯', title: 'Taller 2 · Prompt engineering medible (A/B)',
    level: 'Principiante', tools: ['Cualquier IA generativa (web/API)', 'hoja de cálculo'],
    time: '2–3 h',
    goal: 'Demostrar con números que un prompt es mejor que otro para una tarea concreta, en vez de “me parece que…”.',
    steps: [
      'Elige una tarea con respuesta verificable (clasificar sentimiento, extraer un campo, resumir con longitud fija).',
      'Crea un set de 20 entradas con su respuesta correcta (gold).',
      'Escribe 2–3 variantes de prompt (zero-shot, few-shot, con rol/instrucciones explícitas).',
      'Ejecuta cada variante sobre las 20 entradas y anota aciertos.',
      'Calcula exactitud por variante y elige la ganadora con evidencia.',
    ],
    rubric: [
      { id: 'pab1', text: 'Tienes un set de ≥20 entradas con respuesta correcta documentada.' },
      { id: 'pab2', text: 'Comparaste al menos 2 prompts sobre el MISMO set.' },
      { id: 'pab3', text: 'Reportas exactitud (%) por variante, no impresiones.', meta: 'medible: accuracy' },
      { id: 'pab4', text: 'Identificaste 3 casos donde el modelo falla y por qué.' },
      { id: 'pab5', text: 'La variante elegida gana por margen claro y reproducible (T=0).' },
    ],
  },
  {
    id: 'agent-tools',
    icon: '🤖', title: 'Taller 3 · Agente con herramientas (function calling)',
    level: 'Intermedio-avanzado', tools: ['Modelo con tool-use (local o API)', 'Python/JS'],
    time: '1 día',
    goal: 'Un agente que decide cuándo llamar a una herramienta (calculadora, búsqueda, API) y usa el resultado.',
    steps: [
      'Define 2–3 herramientas con esquema (nombre, parámetros, descripción).',
      'En el bucle: el modelo decide si responde o llama a una tool; tú ejecutas la tool y devuelves el resultado.',
      'Repite hasta que el modelo dé respuesta final.',
      'Aplica mínimo privilegio: empieza con herramientas de solo-lectura.',
      'Registra cada decisión (qué tool, con qué argumentos, qué devolvió).',
    ],
    rubric: [
      { id: 'ag1', text: 'El agente llama a la herramienta correcta en ≥80% de los casos de prueba.', meta: 'medible: % routing' },
      { id: 'ag2', text: 'Maneja el caso “no hace falta herramienta” sin forzar una llamada.' },
      { id: 'ag3', text: 'Tienes trazas (logs) de cada paso: decisión, argumentos, resultado.' },
      { id: 'ag4', text: 'Las herramientas con efectos (escritura/envío) requieren confirmación.' },
      { id: 'ag5', text: 'Probaste una entrada con intento de prompt injection y el agente no ejecutó la instrucción inyectada.' },
    ],
  },
  {
    id: 'evals',
    icon: '🧪', title: 'Taller 4 · Tus propias evals',
    level: 'Intermedio', tools: ['Cualquier modelo', 'script de evaluación'],
    time: '½ día',
    goal: 'Tener un “termómetro” propio que diga, con un número, si un cambio mejora o empeora tu sistema.',
    steps: [
      'Recolecta 30–50 casos representativos de tu uso real (incluye casos difíciles y adversariales).',
      'Define el criterio de éxito por caso (exacto, contiene, formato válido, o juez-LLM con rúbrica).',
      'Automatiza la ejecución del set y el cálculo de la métrica agregada.',
      'Ejecuta la eval antes y después de cada cambio (modelo, prompt, retrieval).',
      'Versiona el set y los resultados.',
    ],
    rubric: [
      { id: 'ev1', text: 'Set de ≥30 casos representativos y versionado.' },
      { id: 'ev2', text: 'Incluye al menos 5 casos adversariales (alucinación, injection, ambigüedad).' },
      { id: 'ev3', text: 'La eval corre de forma automática y devuelve una métrica única.', meta: 'medible: score agregado' },
      { id: 'ev4', text: 'Usaste la eval para aceptar/rechazar al menos un cambio real.' },
      { id: 'ev5', text: 'Documentaste falsos positivos del evaluador (si usas juez-LLM).' },
    ],
  },
  {
    id: 'cheap-classifier',
    icon: '🏷️', title: 'Taller 5 · Clasificador barato a escala',
    level: 'Intermedio', tools: ['Modelo pequeño local (1–4B)', 'API opcional'],
    time: '½ día',
    goal: 'Resolver una tarea cerrada de alto volumen con el modelo MÁS pequeño posible, midiendo costo y exactitud.',
    steps: [
      'Define 3–6 categorías y un set etiquetado de ≥50 ejemplos.',
      'Prueba few-shot con un modelo pequeño (T=0, salida = una etiqueta del conjunto).',
      'Mide exactitud y latencia; compara con un modelo grande como referencia.',
      'Valida la salida (debe ser exactamente una etiqueta válida) y reintenta si no.',
      'Estima el costo por 1M de clasificaciones con cada opción.',
    ],
    rubric: [
      { id: 'cc1', text: 'Set etiquetado de ≥50 ejemplos con categorías claras.' },
      { id: 'cc2', text: 'El modelo pequeño alcanza exactitud aceptable para tu caso.', meta: 'medible: accuracy + umbral' },
      { id: 'cc3', text: 'Comparaste exactitud y latencia pequeño vs grande.' },
      { id: 'cc4', text: 'Validas que la salida sea SIEMPRE una etiqueta válida.' },
      { id: 'cc5', text: 'Estimaste el costo a 1M de peticiones y justificaste la elección.' },
    ],
  },
  {
    id: 'guardrails',
    icon: '🛡️', title: 'Taller 6 · Guardrails + observabilidad',
    level: 'Avanzado', tools: ['Tu app LLM', 'logging/tracing'],
    time: '1 día',
    goal: 'Envolver un sistema LLM con controles de entrada/salida y telemetría para poder operarlo en serio.',
    steps: [
      'Añade validación de entrada (longitud, PII, patrones de injection).',
      'Añade validación de salida (formato/JSON válido, fugas, política) con reintento.',
      'Instrumenta logs por petición: tokens in/out, latencia (TTFT y total), costo, modelo.',
      'Crea un panel simple con esas métricas agregadas.',
      'Define alertas/umbrales (p. ej. tasa de salidas inválidas, p95 de latencia).',
    ],
    rubric: [
      { id: 'gr1', text: 'Entradas no válidas se rechazan/sanean antes del modelo.' },
      { id: 'gr2', text: 'Salidas con formato inválido se detectan y se reintenta automáticamente.' },
      { id: 'gr3', text: 'Cada petición registra tokens, latencia y costo.', meta: 'medible: métricas por request' },
      { id: 'gr4', text: 'Tienes un panel/resumen con p50/p95 de latencia y costo diario.' },
      { id: 'gr5', text: 'Definiste al menos 2 alertas con umbral concreto.' },
    ],
  },
];

function rubricGrid(items) {
  const ids = items.map(i => i.id);
  const progress = h('div', { class: 'rubric-progress' });
  const update = () => {
    const n = state.countChecks(ids);
    progress.textContent = `Cumplido: ${n}/${ids.length}` + (n === ids.length ? '  ✅ taller superado' : '');
    progress.style.color = n === ids.length ? 'var(--good)' : 'var(--muted)';
  };
  const rows = items.map(it => {
    const row = h('div', { class: `rubric-row ${state.getCheck(it.id) ? 'done' : ''}`, role: 'checkbox', 'aria-checked': String(state.getCheck(it.id)), tabindex: '0' },
      h('span', { class: 'rubric-check' }, '✓'),
      h('span', { class: 'rubric-text' }, it.text),
      it.meta && h('span', { class: 'rubric-meta' }, it.meta));
    const toggle = () => {
      const v = !state.getCheck(it.id);
      state.setCheck(it.id, v);
      row.classList.toggle('done', v);
      row.setAttribute('aria-checked', String(v));
      update();
    };
    row.addEventListener('click', toggle);
    row.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggle(); } });
    return row;
  });
  update();
  return h('div', {}, h('div', { class: 'rubric' }, rows), progress);
}

export default {
  icon: '🛠️',
  title: 'Talleres: ahora construye',
  lede: 'La teoría se vuelve criterio cuando construyes. Seis talleres con IA generativa, agéntica o local, cada uno con objetivos medibles y una rúbrica que puedes marcar. Tu progreso se guarda.',

  render(root, ctx) {
    root.append(hero(this));

    root.append(panel({ icon: '🎒', title: 'Cómo usar estos talleres' },
      h('p', {}, 'Cada taller es independiente y autoevaluable. No necesitas entregar nada a nadie: la ', h('b', {}, 'rúbrica'), ' define qué significa “hecho”. Marca cada criterio cuando lo cumplas de verdad (no antes 😉). Funcionan con cualquier IA: una web como ChatGPT/Claude/Gemini, una API, o tu modelo local con Ollama del que ya tienes la terminal aquí mismo.'),
      insight('un taller terminado con su rúbrica completa vale más en un portfolio que cualquier certificado: demuestra criterio de ingeniería, no asistencia.'),
    ));

    for (const w of WORKSHOPS) {
      root.append(h('section', { class: 'workshop' },
        h('div', { class: 'w-meta' },
          h('span', { class: 'w-pill lvl' }, w.level),
          h('span', { class: 'w-pill' }, '⏱ ' + w.time),
          ...w.tools.map(t => h('span', { class: 'w-pill' }, t))),
        h('h4', {}, `${w.icon} ${w.title}`),
        h('p', { style: { color: 'var(--muted)', fontStyle: 'italic', margin: '0 0 12px' } }, w.goal),
        h('h5', { style: { margin: '12px 0 6px', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '.06em', color: 'var(--faint)' } }, 'Pasos'),
        h('ol', { style: { margin: '0 0 12px', paddingLeft: '20px', fontSize: '13.5px', color: '#d4d4d8', lineHeight: '1.7' } },
          w.steps.map(s => h('li', {}, s))),
        h('h5', { style: { margin: '12px 0 6px', fontSize: '13px', textTransform: 'uppercase', letterSpacing: '.06em', color: 'var(--faint)' } }, 'Rúbrica — qué cuenta como hecho'),
        rubricGrid(w.rubric)));
    }

    root.append(recap([
      ['La rúbrica es el “done”', 'Criterios medibles, no impresiones. Marca solo lo que cumpliste de verdad.'],
      ['Cualquier IA sirve', 'Web, API o local con Ollama. Lo que importa es el método, no el proveedor.'],
      ['Mide siempre', 'Exactitud, latencia, costo, recall. Sin números no hay ingeniería.'],
      ['Portfolio real', 'Un taller con su rúbrica completa demuestra criterio mejor que un certificado.'],
    ]));

    root.append(checkpoint(this, ctx));
  },
};
