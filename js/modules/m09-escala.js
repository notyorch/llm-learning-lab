/* Módulo 9 — Escala: parámetros, contexto, compute y sus trade-offs. */

import { h, fmt } from '../lib/dom.js';
import { panel, dual, hero, insight, quiz, recap, checkpoint, simplified, slider, segmented, formula } from '../lib/components.js';
import { term } from '../lib/glossary.js';

export default {
  icon: '📏',
  title: 'Escala: por qué el tamaño importa (y cuánto cuesta)',
  lede: 'Más parámetros, más datos, más compute → mejor modelo, de forma sorprendentemente predecible. Pero cada eje tiene un precio. Aquí está la calculadora que todo AI Engineer hace de cabeza.',

  render(root, ctx) {
    root.append(hero(this));

    /* --- Scaling laws --- */
    root.append(panel({ icon: '📈', title: 'La ley que organizó la industria' },
      dual({
        intuition: h('div', {},
          h('p', {}, 'Antes de 2020 nadie sabía si "hacer modelos más grandes" seguiría funcionando. Las ', h('b', {}, 'scaling laws'), ' demostraron que la loss baja de forma suave y predecible al aumentar parámetros, datos y compute — sin señales de tope cercano. Eso convirtió la IA en un problema de inversión: sabes cuánta calidad compra cada dólar.'),
          h('p', {}, 'El matiz de Chinchilla (2022): muchos modelos eran ', h('b', {}, 'demasiado grandes para sus datos'), '. Regla práctica: ~20 tokens de entrenamiento por parámetro para ser compute-óptimo. Hoy se entrena incluso con más (sobre-entrenar modelos pequeños sale rentable porque la inferencia es lo caro).'),
        ),
        formal: h('div', {},
          formula('L(N, D) ≈ E + <span class="frac"><span>A</span><span>N<sup>α</sup></span></span> + <span class="frac"><span>B</span><span>D<sup>β</sup></span></span>', 'N = parámetros, D = tokens de datos, α≈0.34, β≈0.28 (Hoffmann et al. 2022). E = entropía irreducible del lenguaje.'),
          h('p', {}, 'Compute de entrenamiento ≈ 6·N·D FLOPs. Para un presupuesto C fijo, el óptimo asigna N y D de forma balanceada — ni gigante con pocos datos, ni pequeño ahogado en datos.'),
        ),
      }),
    ));

    /* --- Calculadora interactiva --- */
    let params = 70, ctxLen = 128, bits = 16; // B params, k tokens
    const cards = h('div', { class: 'grid-3', style: { marginTop: '10px' } });

    function renderCalc() {
      const memModel = params * (bits / 8); // GB aprox (1B params @ 1 byte = 1GB)
      // KV cache aprox: 2 * capas * d * 2bytes * tokens — usamos heurística ~1MB/token por cada 70B params fp16
      const kvPerTok = 0.16 * (params / 70) * (bits / 16); // MB/token, heurística
      const memKv = (kvPerTok * ctxLen * 1000) / 1000; // GB
      const gpus80 = Math.max(1, Math.ceil((memModel + memKv) / 80));
      const costRel = (params / 8) * (bits / 16);
      const tokSec = Math.max(4, Math.round(1800 / params / (bits / 16) * 8));
      const quality = Math.round(52 + 13 * Math.log10(params));
      cards.replaceChildren(
        h('div', { class: 'mini-card' }, h('h4', {}, '💾 Memoria (pesos)'), h('div', { class: 'big' }, `${fmt(memModel, 0)} GB`), h('p', {}, `${params}B parámetros × ${bits} bits`)),
        h('div', { class: 'mini-card' }, h('h4', {}, '📚 KV cache (contexto lleno)'), h('div', { class: 'big' }, `${fmt(memKv, 1)} GB`), h('p', {}, `${ctxLen}k tokens en memoria — crece linealmente con el contexto`)),
        h('div', { class: 'mini-card' }, h('h4', {}, '🖥️ GPUs (80GB) necesarias'), h('div', { class: 'big' }, `≥ ${gpus80}`), h('p', {}, 'solo para servir UNA réplica del modelo')),
        h('div', { class: 'mini-card' }, h('h4', {}, '⚡ Velocidad'), h('div', { class: 'big' }, `~${tokSec} tok/s`), h('p', {}, 'por petición; cada token requiere pasar por TODOS los pesos')),
        h('div', { class: 'mini-card' }, h('h4', {}, '💸 Costo relativo'), h('div', { class: 'big' }, `×${fmt(costRel, 1)}`), h('p', {}, 'vs un modelo de 8B en fp16 — el costo escala ≈ lineal con parámetros activos')),
        h('div', { class: 'mini-card' }, h('h4', {}, '🧠 "Capacidad" (orientativa)'), h('div', { class: 'big' }, `${quality}`), h('p', {}, 'crece con el LOG de los parámetros: cada salto de calidad cuesta ×10 de tamaño')),
      );
    }

    root.append(panel({
      icon: '🧮', title: 'Calculadora de trade-offs',
      sub: 'Mueve los tres ejes y mira lo que le pasa a la memoria, velocidad y costo. Esta tensión define qué modelo eliges para cada caso de uso.',
    },
      simplified('números heurísticos de orden de magnitud — suficientes para decidir, no para presupuestar al céntimo'),
      h('div', { class: 'ctl-row' },
        slider({ label: 'Parámetros', min: 1, max: 1000, step: 1, value: 70, format: v => `${v}B`, onInput: v => { params = v; renderCalc(); } }),
        slider({ label: 'Contexto usado', min: 1, max: 1000, step: 1, value: 128, format: v => `${v}k tok`, onInput: v => { ctxLen = v; renderCalc(); } }),
      ),
      h('div', { class: 'ctl-row' },
        h('span', { style: { fontSize: '12px', color: 'var(--muted)' } }, 'Cuantización:'),
        segmented(['fp16', 'int8', 'int4'], i => { bits = [16, 8, 4][i]; renderCalc(); }),
        h('span', { style: { fontSize: '12px', color: 'var(--muted)' } }, '← reducir bits/peso recorta memoria y costo con pérdida pequeña de calidad'),
      ),
      cards,
      insight('la calidad crece con el ', h('b', {}, 'logaritmo'), ' del tamaño, pero el costo crece ', h('b', {}, 'linealmente'), '. Por eso la pregunta profesional nunca es "¿cuál es el mejor modelo?" sino "¿cuál es el modelo más pequeño que resuelve MI tarea?".'),
    ));

    /* --- Trade-offs cualitativos --- */
    root.append(panel({
      icon: '⚖️', title: 'El menú de decisiones', sub: 'Lo que realmente eliges cuando eliges tamaño de modelo.',
    },
      h('table', { class: 'data-table' },
        h('thead', {}, h('tr', {}, h('th', {}, 'Si necesitas…'), h('th', {}, 'Elige'), h('th', {}, 'Pagas con'))),
        h('tbody', {},
          h('tr', {}, h('td', {}, 'Razonamiento complejo, tareas abiertas'), h('td', {}, 'Modelo grande (frontier)'), h('td', {}, 'Latencia y $/token altos')),
          h('tr', {}, h('td', {}, 'Clasificar, extraer, enrutar a gran volumen'), h('td', {}, 'Modelo pequeño (1–8B) o fine-tuneado'), h('td', {}, 'Techo de capacidad: fallará en casos raros')),
          h('tr', {}, h('td', {}, 'Documentos larguísimos en contexto'), h('td', {}, 'Contexto grande'), h('td', {}, 'KV cache enorme → memoria y costo por petición')),
          h('tr', {}, h('td', {}, 'Servir en una GPU modesta / edge'), h('td', {}, 'Cuantización int4/int8'), h('td', {}, 'Degradación leve, a medir SIEMPRE en tu tarea')),
          h('tr', {}, h('td', {}, 'Latencia mínima percibida'), h('td', {}, 'Streaming + modelo pequeño + caché'), h('td', {}, 'Complejidad de ingeniería')),
        )),
    ));

    root.append(quiz(this.id, [
      {
        q: 'Según las scaling laws, duplicar la "inteligencia" percibida requiere aproximadamente…',
        options: [
          'duplicar los parámetros',
          'un salto de ~10× en parámetros/compute: la mejora es logarítmica',
          'solo más épocas de entrenamiento',
          'cambiar de arquitectura',
        ],
        answer: 1,
        explain: 'La loss baja como ley de potencias: mejoras constantes exigen multiplicar recursos. De ahí los saltos GPT-2→3→4 de ~2 órdenes de magnitud.',
      },
      {
        q: 'El insight de Chinchilla fue que muchos modelos grandes estaban…',
        options: [
          'sobreentrenados',
          'infraentrenados en datos: para su tamaño, necesitaban muchos más tokens (~20 por parámetro)',
          'mal cuantizados',
          'limitados por el vocabulario',
        ],
        answer: 1,
        explain: 'Con presupuesto fijo, conviene balancear N y D. Gopher (280B) fue superado por Chinchilla (70B) entrenado con 4× más datos y el mismo compute.',
      },
      {
        q: '¿Por qué duplicar el contexto usado encarece cada petición aunque el modelo sea el mismo?',
        options: [
          'Porque hay que reentrenar',
          'Porque el KV cache y la atención crecen con la longitud: más memoria por petición y prefill más caro',
          'No la encarece',
          'Porque el vocabulario se duplica',
        ],
        answer: 1,
        explain: 'El contexto se paga en memoria (KV cache lineal) y en cómputo (atención del prefill, hasta cuadrática). "Meter todo en el contexto" es una decisión con factura.',
      },
    ]));

    root.append(recap([
      ['Predeciblemente mejor', 'Loss ∝ ley de potencias en N, D y compute. La IA se volvió planificable.'],
      ['Chinchilla: balancea N y D', '~20+ tokens por parámetro. Sobre-entrenar modelos pequeños es rentable hoy.'],
      ['Calidad log, costo lineal', 'El modelo correcto es el más pequeño que resuelve tu tarea.'],
      ['El contexto no es gratis', 'KV cache y prefill: cada token en contexto consume memoria y cómputo.'],
    ]));

    root.append(checkpoint(this, ctx));
    renderCalc();
  },
};
