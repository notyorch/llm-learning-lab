/* Módulo 14 — Evaluación final: examen aplicado, diagnóstico por áreas y roadmap. */

import { h, fmt } from '../lib/dom.js';
import { panel, hero, insight, recap, btn } from '../lib/components.js';
import * as state from '../lib/state.js';
import { MODULES } from './index.js';

/* Preguntas etiquetadas por ÁREA, para diagnóstico. Mezcla conceptual + aplicada. */
const EXAM = [
  { area: 'Fundamentos', q: 'Procesas 1M de peticiones/día. El prompt del sistema tiene 800 tokens de cortesía innecesaria. ¿Qué decisión tomas y por qué?', options: ['Nada, 800 tokens es poco', 'Comprimir el prompt: 800 tok × 1M req es costo y contexto desperdiciados a escala', 'Subir la temperatura', 'Cambiar de idioma'], answer: 1, explain: 'A escala, cada token del prompt fijo se multiplica por el volumen. Comprimir prompts del sistema es ahorro directo de costo y contexto.' },
  { area: 'Transformer', q: 'Un compañero dice "la máscara causal es solo para acelerar". ¿Lo corriges?', options: ['No, tiene razón', 'Sí: evita que un token vea el futuro; sin ella el entrenamiento de generación sería trampa', 'Sí, pero solo afecta a la inferencia', 'No, solo importa con multi-head'], answer: 1, explain: 'La máscara causal garantiza que la predicción use solo el pasado. Es correctitud, no rendimiento.' },
  { area: 'Transformer', q: '¿Qué dos operaciones alterna un bloque transformer y qué hace cada una?', options: ['Tokenización y embedding', 'Atención (comunica entre tokens) y MLP (computa dentro de cada token)', 'Softmax y backprop', 'LayerNorm y dropout'], answer: 1, explain: 'Comunicación (atención) + computación (MLP), envueltas en norm y residual. La mejor síntesis del transformer.' },
  { area: 'Sampling', q: 'Tu extractor JSON falla en producción 1/40 veces con claves inventadas. Está en T=1.0. ¿Primer fix?', options: ['Subir top-p a 0.99', 'Bajar la temperatura a ≈0 para hacerlo determinista', 'Aumentar tokens de salida', 'Cambiar a un modelo más grande primero'], answer: 1, explain: 'Tarea cerrada y verificable → determinismo. T≈0 elimina la cola de tokens que produce los inventos, sin cambiar de modelo.' },
  { area: 'Entrenamiento', q: 'Fine-tuning con 300 ejemplos: train loss 0.05, val loss subiendo. Diagnóstico y acción.', options: ['Aprendió bien; desplegar', 'Overfitting: parar antes (early stopping), más datos o ajuste más ligero (LoRA)', 'Subir learning rate', 'Más épocas'], answer: 1, explain: 'Train↓/val↑ es overfitting. Con pocos datos: early stopping, regularización, LoRA o más datos.' },
  { area: 'Escala', q: 'Necesitas clasificar 10M textos/día en 5 categorías. ¿Qué modelo eliges?', options: ['El frontier más grande', 'Uno pequeño (idealmente fine-tuneado), T=0', 'Uno mediano con top-p alto', 'Varios grandes en ensemble'], answer: 1, explain: 'Tarea cerrada de alto volumen: el modelo más pequeño que la resuelva. El grande sería decenas de veces más caro sin ganar precisión.' },
  { area: 'Alineación', q: 'Un modelo BASE responde a tu pregunta con más preguntas. ¿Qué le falta?', options: ['Conocimiento', 'Alineación/SFT: el comportamiento de "asistente que responde"', 'Más parámetros', 'Cuantización'], answer: 1, explain: 'El conocimiento está en el pretraining; responder en vez de continuar texto lo instala el SFT/instruction tuning.' },
  { area: 'RAG', q: 'Chatbot que debe citar políticas internas que cambian cada semana. ¿RAG o fine-tuning?', options: ['Fine-tuning semanal', 'RAG: conocimiento volátil y citable, sin reentrenar', 'Ninguno, subir contexto', 'Ambos no sirven'], answer: 1, explain: 'Hechos frescos, privados y citables → RAG. Reentrenar sería caro y aun así quedaría desfasado.' },
  { area: 'Límites', q: 'El modelo te da una cita académica con DOI y todo. ¿Cómo la tratas?', options: ['Como hecho verificado', 'Como hipótesis a verificar: el formato perfecto no garantiza que exista', 'La rechazas siempre', 'Depende de la temperatura'], answer: 1, explain: 'Plausible ≠ verdadero. Hechos verificables generados por el modelo se verifican antes de confiar.' },
  { area: 'Producción', q: 'Tu sistema RAG da respuestas malas pese a un buen modelo. ¿Dónde miras primero?', options: ['El tamaño del modelo', 'La calidad del retrieval (recall@k): garbage in, garbage out', 'La temperatura', 'El tokenizador'], answer: 1, explain: 'En RAG la calidad la domina la recuperación. Si traes documentos irrelevantes, ningún modelo lo salva.' },
  { area: 'Producción', q: '¿Qué tres palancas reducen más el costo en producción?', options: ['Temperatura, top-k, top-p', 'Tamaño de modelo (router), longitud de contexto y tasa de caché', 'Más herramientas, más prompts, más tokens', 'Modelo grande para todo'], answer: 1, explain: 'Enrutar lo fácil a modelos baratos, recortar contexto y cachear. Las tres palancas dominantes.' },
  { area: 'Límites', q: 'Tu app resume documentos no confiables y tiene acceso a una API de envío de correo. ¿Riesgo principal?', options: ['Ninguno', 'Prompt injection: instrucciones ocultas en el documento podrían disparar la herramienta', 'Solo costo', 'Latencia'], answer: 1, explain: 'Datos no confiables + herramientas con efectos = riesgo de inyección. Mínimo privilegio, separar datos de instrucciones, aprobación humana.' },
];

const ROADMAP = {
  'Fundamentos': 'Repasa tokenización y embeddings (Mód. 1-2). Practica: cuenta tokens de tus prompts reales con un tokenizador online y reescríbelos más cortos.',
  'Transformer': 'Vuelve a los Mód. 4-6. Lee "The Illustrated Transformer" (Jay Alammar) y, si te animas, implementa atención en NumPy (~50 líneas).',
  'Sampling': 'Mód. 7. Experimenta en la API de un proveedor variando temperature/top_p en una misma tarea y observa la varianza.',
  'Entrenamiento': 'Mód. 8. Haz un fine-tuning real con LoRA sobre un dataset pequeño (Hugging Face PEFT) y observa las curvas train/val.',
  'Escala': 'Mód. 9. Lee el paper de Chinchilla (resumen) y calcula el compute-óptimo para un presupuesto dado.',
  'Alineación': 'Mód. 10. Compara un modelo base vs instruct del mismo tamaño (ambos en Hugging Face) con el mismo prompt.',
  'RAG': 'Mód. 11. Construye un RAG mínimo: embeddings + un vector store (FAISS/Chroma) + un LLM. Es el proyecto #1 de portfolio de AI Engineer.',
  'Límites': 'Mód. 12. Escribe un set de "evals adversariales" para una app tuya: alucinación, injection, casos límite.',
  'Producción': 'Mód. 13. Añade observabilidad (logs de tokens/latencia/costo) y un set de evals a un proyecto pequeño. Eso te separa del 90%.',
};

export default {
  icon: '🎓',
  title: 'Evaluación final y tu roadmap',
  lede: 'Doce problemas aplicados, del tipo que enfrentarás como AI Engineer. Al terminar, un diagnóstico por áreas y un plan personalizado para tu siguiente paso.',

  render(root, ctx) {
    const self = this;
    root.append(hero(this));

    const prev = state.examResult();
    const intro = h('div', {});
    if (prev) {
      intro.append(h('div', { class: 'quiz-score', style: { marginBottom: '14px' } },
        `Tu último resultado: ${prev.score}/${prev.total} (${fmt(prev.score / prev.total * 100, 0)}%). Puedes repetir el examen cuando quieras.`));
    }

    let answers = new Array(EXAM.length).fill(null);
    const qHost = h('div', {});
    const resultHost = h('div', {});

    EXAM.forEach((item, qi) => {
      const explainEl = h('div', { class: 'quiz-explain', style: { display: 'none' } }, item.explain);
      const opts = item.options.map((opt, oi) => h('button', {
        class: 'quiz-opt',
        onclick: () => {
          opts.forEach(b => b.disabled = true);
          answers[qi] = oi;
          opts[oi].classList.add(oi === item.answer ? 'correct' : 'wrong');
          if (oi !== item.answer) opts[item.answer].classList.add('reveal');
          explainEl.style.display = '';
          if (answers.every(a => a !== null)) finish();
        },
      }, opt));
      qHost.append(h('div', { class: 'quiz-q' },
        h('div', { class: 'qtext' },
          h('span', { class: 'qnum' }, `Q${qi + 1}`),
          h('span', { style: { fontSize: '10.5px', color: 'var(--accent)', border: '1px solid var(--line)', borderRadius: '6px', padding: '1px 7px', marginRight: '8px' } }, item.area),
          item.q),
        h('div', { class: 'quiz-opts' }, opts),
        explainEl));
    });

    function finish() {
      const score = answers.reduce((s, a, i) => s + (a === EXAM[i].answer ? 1 : 0), 0);
      state.setExam({ score, total: EXAM.length });
      const earned = state.checkBadges(MODULES.length);
      ctx.onComplete?.();

      // diagnóstico por área
      const byArea = {};
      EXAM.forEach((item, i) => {
        byArea[item.area] = byArea[item.area] || { ok: 0, total: 0 };
        byArea[item.area].total++;
        if (answers[i] === item.answer) byArea[item.area].ok++;
      });

      const pct = score / EXAM.length;
      const verdict = pct >= 0.85 ? '🏆 Dominio sólido. Tienes la base teórica de un AI Engineer junior-mid. A construir.' :
        pct >= 0.6 ? '✅ Buena base. Refuerza las áreas en ámbar y serás imparable.' :
          '🔁 Vas por buen camino: vuelve a los módulos de las áreas en rojo y repite. Aprender tocando funciona.';

      const weak = Object.entries(byArea).filter(([, v]) => v.ok / v.total < 0.75).map(([a]) => a);

      resultHost.replaceChildren(
        h('div', { class: 'quiz-score', style: { fontSize: '17px', marginBottom: '8px' } }, `${score}/${EXAM.length} · ${fmt(pct * 100, 0)}%`),
        h('p', { style: { textAlign: 'center', fontWeight: '600' } }, verdict),
        h('h3', { style: { fontSize: '15px', margin: '18px 0 8px' } }, '🧭 Diagnóstico por áreas'),
        h('div', {}, Object.entries(byArea).map(([area, v]) => {
          const r = v.ok / v.total;
          const color = r >= 0.75 ? 'var(--good)' : r >= 0.5 ? 'var(--warn)' : 'var(--bad)';
          return h('div', { class: 'diag-bar' },
            h('span', { class: 'dt' }, area),
            h('div', { class: 'diag-track' }, h('div', { class: 'diag-fill', style: { width: `${r * 100}%`, background: color } })),
            h('span', { style: { fontFamily: 'var(--mono)', fontSize: '12px', color } }, `${v.ok}/${v.total}`));
        })),
        h('h3', { style: { fontSize: '15px', margin: '20px 0 8px' } }, '🗺️ Tu roadmap personalizado'),
        (weak.length
          ? h('div', {}, weak.map(area => h('div', { class: 'case-box' },
            h('div', { class: 'case-tag' }, `Reforzar: ${area}`),
            h('p', {}, ROADMAP[area]))))
          : h('div', { class: 'case-box', style: { borderLeftColor: 'var(--good)' } },
            h('div', { class: 'case-tag' }, 'Siguiente nivel'),
            h('p', {}, 'Dominas todas las áreas. Tu siguiente paso: construir un proyecto de portfolio end-to-end — un RAG con observabilidad y evals propias (Mód. 11 + 13). Eso demuestra que sabes, mejor que cualquier certificado.'))),
        h('div', { style: { textAlign: 'center', marginTop: '18px' } },
          btn('↺ Repetir examen', () => self.render(clearRoot(root), ctx), 'primary')),
      );
      if (earned.length) import('../lib/components.js').then(m => m.announceBadges(earned));
      resultHost.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }

    function clearRoot(r) { r.replaceChildren(); return r; }

    root.append(panel({
      icon: '📋', title: 'Examen aplicado (12 problemas)',
      sub: 'No son preguntas de memoria, son decisiones de ingeniería. Responde todas para ver tu diagnóstico.',
    }, intro, qHost));

    root.append(panel({ icon: '📊', title: 'Resultados y diagnóstico' }, resultHost,
      h('p', { class: 'stage-hint', id: 'pending' }, 'Responde las 12 preguntas para generar tu diagnóstico y roadmap.')));

    /* --- Cierre del curso --- */
    const done = state.completedCount();
    root.append(panel({ icon: '🎉', title: 'Has llegado al final del laboratorio' },
      h('p', {}, `Completaste ${done}/${MODULES.length} módulos. Recorriste el camino entero: de "¿qué es un token?" a diseñar sistemas LLM en producción con criterios de costo, latencia y seguridad.`),
      insight('lo que te separa ahora de un AI Engineer en ejercicio no es más teoría: es ', h('b', {}, 'construir'), '. Toma el roadmap de arriba, elige un proyecto pequeño y hazlo de punta a punta. La intuición que ganaste tocando estos visuales es exactamente la que se necesita para tomar buenas decisiones bajo incertidumbre.'),
    ));

    root.append(recap([
      ['Decisiones, no datos', 'Ser AI Engineer es elegir bien bajo trade-offs de costo, latencia, calidad y riesgo.'],
      ['Evalúa en tu dominio', 'Tu propio set de evals vale más que cualquier benchmark o ranking.'],
      ['El sistema > el modelo', 'Retrieval, guardrails, caché y observabilidad son tu ventaja real.'],
      ['Ahora: construye', 'Un RAG con evals y observabilidad de punta a punta es el mejor siguiente paso.'],
    ]));
  },
};
