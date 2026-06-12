/* Módulo 10 — Alineación: pretraining → SFT → instruction tuning → RLHF/DPO. */

import { h } from '../lib/dom.js';
import { panel, dual, hero, insight, quiz, recap, checkpoint, simplified, segmented, formula, btn } from '../lib/components.js';
import { term } from '../lib/glossary.js';
import * as llm from '../lib/llm.js';
import { openConnect } from '../lib/connect.js';
import { mdToHtml } from '../lib/markdown.js';

const STAGES = [
  { name: 'Pretraining', emoji: '📚', goal: 'Predecir el siguiente token sobre billones de tokens de internet.', gives: 'Conocimiento, gramática, razonamiento latente, código. Pero NO sabe que debe "responder": solo continúa texto.', cost: 'Meses, miles de GPUs, millones de $.' },
  { name: 'SFT', emoji: '✍️', goal: 'Ajustar con miles–millones de pares (instrucción → respuesta ideal) curados por humanos.', gives: 'Aprende el FORMATO de asistente: ante una pregunta, da una respuesta útil en vez de continuar el texto.', cost: 'Días, dataset caro de curar.' },
  { name: 'Instruction tuning', emoji: '🧭', goal: 'SFT a gran escala sobre miles de tareas variadas (resumir, traducir, clasificar, razonar…).', gives: 'Generalización a instrucciones nunca vistas. "Sigue indicaciones" se vuelve una habilidad.', cost: 'Incluido en SFT moderno.' },
  { name: 'RLHF / DPO', emoji: '🎚️', goal: 'Optimizar según PREFERENCIAS humanas entre respuestas (cuál es mejor de dos).', gives: 'Tono, utilidad, seguridad, honestidad. Pule el COMPORTAMIENTO, no el conocimiento.', cost: 'Recolección de preferencias + entrenamiento delicado.' },
];

/* Respuestas simuladas para mostrar el contraste base vs instruct */
const PROMPTS = {
  'Explícame qué es un agujero negro a un niño de 8 años.': {
    base: '¿Qué es un agujero negro? ¿Cómo se forman los agujeros negros? ¿Se puede entrar en un agujero negro? En este artículo responderemos a todas estas preguntas. Los agujeros negros son uno de los temas más fascinantes de la astronomía y…',
    baseNote: 'El modelo base CONTINÚA el texto como si fuera el principio de un artículo. No "responde": autocompleta.',
    instruct: '¡Imagina una aspiradora súper poderosa en el espacio! 🌌 Un agujero negro es una zona donde la gravedad es tan fuerte que se traga todo lo que se acerca, hasta la luz. Por eso es negro: ¡ni la luz puede escapar para que lo veamos!',
    instructNote: 'El modelo instruido entiende la INTENCIÓN (explicar, a un niño) y adapta tono y formato.',
  },
  '¿Cuál es la capital de Australia?': {
    base: '¿Cuál es la capital de Australia? a) Sídney b) Melbourne c) Canberra d) Perth. Respuesta correcta: Esta es una pregunta común en exámenes de geografía. Muchas personas creen que…',
    baseNote: 'El base reconoce el patrón "pregunta de examen" y lo continúa como tal. El conocimiento está, pero no lo ENTREGA.',
    instruct: 'La capital de Australia es **Canberra**. Aunque Sídney y Melbourne son más grandes y conocidas, Canberra fue elegida como capital en 1908 precisamente como compromiso entre ambas ciudades rivales.',
    instructNote: 'Responde directo y añade contexto útil. El conocimiento es el mismo; cambió cómo lo expone.',
  },
  'Escribe "hola mundo" en Python.': {
    base: 'Escribe "hola mundo" en Python. Escribe "hola mundo" en Java. Escribe "hola mundo" en C++. Estos son ejercicios clásicos para principiantes. A continuación veremos las soluciones de cada uno…',
    baseNote: 'Continúa la lista de ejercicios en lugar de resolver el que pediste.',
    instruct: '```python\nprint("hola mundo")\n```\nEsto imprime el texto en la consola. `print()` es la función de salida estándar en Python.',
    instructNote: 'Resuelve la tarea concreta y explica brevemente. Comportamiento de asistente.',
  },
};

export default {
  icon: '🧭',
  title: 'Alineación: de loro a asistente',
  lede: 'Un modelo recién preentrenado sabe muchísimo… pero no sabe que debe ayudarte: solo continúa texto. La alineación es el conjunto de pasos que lo convierten en el asistente que conoces — sin enseñarle apenas conocimiento nuevo.',

  render(root, ctx) {
    root.append(hero(this));

    /* --- Las etapas --- */
    const stageDetail = h('div', { class: 'mini-card', style: { minHeight: '110px', marginTop: '10px' } });
    function renderStage(i) {
      const s = STAGES[i];
      stageDetail.replaceChildren(
        h('h4', {}, `${s.emoji} ${s.name}`),
        h('p', {}, h('b', {}, 'Objetivo: '), s.goal),
        h('p', {}, h('b', {}, 'Qué aporta: '), s.gives),
        h('p', { style: { color: 'var(--faint)' } }, h('b', {}, 'Costo: '), s.cost));
    }
    renderStage(0);

    const ladder = h('div', { class: 'pipeline-flow' });
    STAGES.forEach((s, i) => {
      ladder.append(h('div', { class: 'pipe-node', onclick: () => { renderStage(i); }, style: { cursor: 'pointer' } }, `${s.emoji} ${s.name}`));
      if (i < STAGES.length - 1) ladder.append(h('div', { class: 'pipe-arrow' }, '→'));
    });

    root.append(panel({
      icon: '🪜', title: 'Las cuatro etapas de un modelo de chat',
      sub: 'El conocimiento se adquiere casi todo en la primera etapa. Las demás moldean el COMPORTAMIENTO. Haz clic en cada una.',
    }, ladder, stageDetail,
      insight('un dato que sorprende: la alineación apenas añade conocimiento. Un modelo instruido no "sabe más" que su base — sabe ', h('b', {}, 'comportarse'), '. Por eso si algo no estaba en el pretraining, ni SFT ni RLHF lo arreglan (de ahí el ', term('RAG'), ', Módulo 11).'),
    ));

    /* --- Simulador base vs instruct --- */
    const promptKeys = Object.keys(PROMPTS);
    let curPrompt = promptKeys[0];
    const baseOut = h('div', {});
    const instructOut = h('div', {});

    function typeInto(container, text, note) {
      container.replaceChildren();
      const p = h('p', { style: { fontFamily: text.includes('```') ? 'inherit' : 'inherit', fontSize: '13px', whiteSpace: 'pre-wrap', minHeight: '90px' } });
      const noteEl = h('p', { class: 'stage-hint', style: { textAlign: 'left', marginTop: '8px' } });
      container.append(p, noteEl);
      let i = 0;
      const clean = text.replace(/```python\n|```|\*\*/g, '');
      const timer = setInterval(() => {
        p.textContent = clean.slice(0, i);
        i += 3;
        if (i > clean.length) { clearInterval(timer); p.textContent = clean; noteEl.textContent = '↑ ' + note; }
      }, 12);
    }

    function runCompare() {
      const d = PROMPTS[curPrompt];
      typeInto(baseOut, d.base, d.baseNote);
      typeInto(instructOut, d.instruct, d.instructNote);
    }

    root.append(panel({
      icon: '🆚', title: 'Simulador: mismo prompt, base vs instruct',
      sub: 'El mismo conocimiento, dos comportamientos. Elige un prompt y ejecútalo.',
    },
      simplified('respuestas ilustrativas pre-escritas — capturan el contraste real entre un modelo base y uno alineado'),
      segmented(promptKeys.map((p, i) => `Prompt ${i + 1}`), i => { curPrompt = promptKeys[i]; }),
      h('div', { class: 'formula', style: { textAlign: 'left', fontSize: '13px' } }, '👤 ', h('span', { id: 'pp' }, curPrompt)),
      h('div', { style: { textAlign: 'center', margin: '4px 0 12px' } }, btn('▶ Generar con ambos modelos', runCompare, 'primary')),
      h('div', { class: 'grid-2' },
        h('div', { class: 'mini-card', style: { borderColor: 'var(--faint)' } }, h('h4', {}, '🦜 Modelo BASE (solo pretraining)'), baseOut),
        h('div', { class: 'mini-card', style: { borderColor: 'var(--good)' } }, h('h4', {}, '🤖 Modelo INSTRUCT (alineado)'), instructOut)),
    ));
    // mantener prompt visible sincronizado
    const ppObserver = () => { const el = root.querySelector('#pp'); if (el) el.textContent = curPrompt; };
    root.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => setTimeout(ppObserver, 0)));

    /* --- Pruébalo con tu modelo real: dos framings, uno y luego el otro --- */
    const liveHost = h('div', {});
    function renderLive() {
      liveHost.replaceChildren();
      if (!llm.isLive()) {
        liveHost.append(
          h('div', { class: 'live-tag' }, '🔌 Pruébalo con tu modelo real'),
          h('p', { style: { fontSize: '13px', marginTop: 0 } }, 'Ejecuta el MISMO prompt con dos framings — uno “crudo” (estilo base, solo continúa el texto) y otro de asistente (estilo instruct) — uno y luego el otro, y compara con tu modelo conectado.'),
          btn('🔌 Conectar un modelo', openConnect, 'small primary'));
        return;
      }
      const promptInput = h('input', { type: 'text', class: 'lab-input', value: 'la capital de Francia es' });
      const outRaw = h('div', { class: 'live-out chat-md' }, '—');
      const outChat = h('div', { class: 'live-out chat-md' }, '—');
      async function gen(out, mode) {
        out.textContent = '⏳…';
        const messages = mode === 'raw'
          ? [{ role: 'system', content: 'Completa el texto del usuario como un modelo base: continúa la cadena de texto de forma literal, SIN responder como asistente, sin saludar, sin explicaciones.' }, { role: 'user', content: promptInput.value }]
          : [{ role: 'system', content: 'Eres un asistente útil. Responde a la intención del usuario de forma clara y breve.' }, { role: 'user', content: promptInput.value }];
        let body = '', pending = false;
        const flush = () => { out.innerHTML = mdToHtml(body); pending = false; };
        try {
          await llm.chat({ messages, temperature: 0.6, max_tokens: 160,
            onToken: t => { body += t; if (!pending) { pending = true; requestAnimationFrame(flush); } } });
          out.innerHTML = mdToHtml(body) || '(vacío)';
        } catch (e) { out.textContent = '✖ ' + e.message; }
      }
      liveHost.append(
        h('div', { class: 'live-tag' }, '🟢 Modo real · ', llm.statusLabel()),
        h('div', { class: 'connect-row' }, promptInput,
          btn('▶ Probar ambos (uno y luego el otro)', async () => { await gen(outRaw, 'raw'); await gen(outChat, 'chat'); }, 'small primary')),
        h('div', { class: 'grid-2' },
          h('div', {}, h('h4', { style: { fontSize: '12.5px', color: 'var(--muted)', margin: '0 0 4px' } }, '🦜 Framing “base” (continuar texto)'), outRaw),
          h('div', {}, h('h4', { style: { fontSize: '12.5px', color: 'var(--muted)', margin: '0 0 4px' } }, '🤖 Framing “instruct” (asistente)'), outChat)),
        h('p', { class: 'stage-hint', style: { textAlign: 'left' } }, 'Nota: un modelo instruido ya está alineado, así que “forzar” el framing base es aproximado. Aun así verás cómo el system prompt cambia el comportamiento sobre el MISMO conocimiento.'));
    }
    renderLive();
    llm.subscribe(renderLive);
    root.append(panel({
      icon: '🔌', title: 'Pruébalo con tu modelo real',
      sub: 'Mismo prompt, dos framings (base vs instruct), ejecutados uno tras otro con tu modelo conectado.',
    }, h('div', { class: 'live-box' }, liveHost)));

    /* --- RLHF vs DPO --- */
    root.append(panel({ icon: '🎚️', title: 'RLHF y DPO: aprender de preferencias' },
      dual({
        intuition: h('div', {},
          h('p', {}, 'Es difícil ESCRIBIR la respuesta perfecta, pero fácil decir ', h('b', {}, 'cuál de dos respuestas es mejor'), '. La alineación moderna explota eso: a humanos (o a otra IA) se les muestran pares de respuestas y eligen la preferida. El modelo aprende a producir más de lo preferido.'),
          h('div', { class: 'grid-2' },
            h('div', { class: 'mini-card' }, h('h4', {}, 'RLHF'), h('p', {}, '1) Se entrena un "modelo de recompensa" que puntúa respuestas imitando las preferencias humanas. 2) Se optimiza el LLM (con RL, p. ej. PPO) para maximizar esa recompensa, sin alejarse demasiado del modelo SFT.')),
            h('div', { class: 'mini-card' }, h('h4', {}, 'DPO'), h('p', {}, 'Salta el modelo de recompensa y el RL: deriva una pérdida que sube la probabilidad de la respuesta preferida y baja la rechazada, directamente. Más simple y estable; muy usado hoy.'))),
        ),
        formal: h('div', {},
          formula('RLHF:  max<sub>θ</sub> 𝔼[r<sub>φ</sub>(x,y)] − β·KL(π<sub>θ</sub> ‖ π<sub>ref</sub>)', 'r_φ = modelo de recompensa; el KL evita que el modelo se aleje tanto del SFT que colapse o haga "reward hacking".'),
          formula('DPO:  L = −log σ<span style="font-size:15px">(</span>β log <span class="frac"><span>π<sub>θ</sub>(y<sub>w</sub>)</span><span>π<sub>ref</sub>(y<sub>w</sub>)</span></span> − β log <span class="frac"><span>π<sub>θ</sub>(y<sub>l</sub>)</span><span>π<sub>ref</sub>(y<sub>l</sub>)</span></span><span style="font-size:15px">)</span>', 'y_w preferida, y_l rechazada. Optimiza preferencias en forma cerrada, sin RL ni modelo de recompensa explícito.'),
        ),
      }),
      h('div', { class: 'case-box' },
        h('div', { class: 'case-tag' }, 'Por qué importa al ingeniero'),
        h('h4', {}, '"Impuesto de alineación" y rechazos'),
        h('p', {}, 'La alineación puede reducir un poco capacidad cruda a cambio de utilidad/seguridad ("alignment tax"), y a veces genera rechazos excesivos. Saber esto explica por qué a veces un modelo base o ligeramente ajustado rinde mejor en una tarea técnica cerrada que un modelo de chat muy alineado.')),
    ));

    root.append(quiz(this.id, [
      {
        q: '¿Por qué un modelo BASE responde raro a "¿Cuál es la capital de Francia?"?',
        options: [
          'No sabe la respuesta',
          'Solo aprendió a continuar texto; puede seguir con más preguntas en vez de responder, aunque el dato lo tenga',
          'Le falta vocabulario',
          'Está cuantizado',
        ],
        answer: 1,
        explain: 'El conocimiento está; falta el comportamiento de "asistente que responde". Eso lo instala el SFT/instruction tuning.',
      },
      {
        q: '¿Qué aporta principalmente la etapa de RLHF/DPO?',
        options: [
          'Conocimiento factual nuevo',
          'Moldear el comportamiento (tono, utilidad, seguridad) según preferencias humanas',
          'Reducir el número de parámetros',
          'Ampliar el contexto',
        ],
        answer: 1,
        explain: 'Pule cómo se comporta el modelo, no lo que sabe. El conocimiento viene casi todo del pretraining.',
      },
      {
        q: 'La principal ventaja práctica de DPO sobre RLHF clásico es…',
        options: [
          'Que da mejores resultados siempre',
          'Que evita entrenar un modelo de recompensa y el bucle de RL: es más simple y estable',
          'Que no necesita datos de preferencias',
          'Que funciona sin pretraining',
        ],
        answer: 1,
        explain: 'DPO optimiza directamente sobre los pares preferida/rechazada. Sigue necesitando datos de preferencias, pero elimina la maquinaria de RL.',
      },
    ]));

    root.append(recap([
      ['Pretraining = conocimiento', 'Casi todo lo que el modelo "sabe" se fija aquí. El resto moldea conducta.'],
      ['SFT = formato de asistente', 'Aprende a responder en vez de continuar texto.'],
      ['RLHF/DPO = preferencias', 'Es más fácil comparar dos respuestas que escribir la perfecta. Eso pule tono y seguridad.'],
      ['Base ≠ instruct', 'Mismo conocimiento, comportamiento opuesto. Elegir cuál usar es decisión de ingeniería.'],
    ]));

    root.append(checkpoint(this, ctx));
  },
};
