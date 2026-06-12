/* Módulo 5 — Multi-head attention: varias "perspectivas" en paralelo. */

import { h, fmt } from '../lib/dom.js';
import { panel, dual, hero, insight, quiz, recap, checkpoint, simplified, segmented, formula } from '../lib/components.js';
import { softmax, dot, heatMatrix } from '../lib/viz.js';

const TOKENS = ['el', 'gato', 'negro', 'duerme', 'en', 'su', 'cama'];
const EMB = [
  [0.1, 0.9, 0.0, 0.1], [0.9, 0.1, 0.3, 0.1], [0.7, 0.2, 0.9, 0.0],
  [0.8, 0.0, 0.1, 0.9], [0.0, 0.8, 0.1, 0.2], [0.8, 0.6, 0.1, 0.1], [0.5, 0.1, 0.2, 0.8],
];
const ROLES = ['det', 'sust', 'adj', 'verbo', 'prep', 'poses', 'sust'];

/* Tres cabezas de juguete, cada una con un "criterio" distinto.
   En un modelo real, estos criterios EMERGEN de matrices W aprendidas;
   aquí los diseñamos a mano para que sean legibles. */
const HEADS = [
  {
    name: 'Head A · posicional',
    color: '#38bdf8',
    desc: 'Aprendió a mirar al token inmediatamente anterior. Útil para gramática local (artículo→sustantivo, colocaciones).',
    score: (i, j) => (j === i - 1 ? 3.0 : j === i ? 1.0 : -Math.abs(i - j) * 0.9),
  },
  {
    name: 'Head B · semántica',
    color: '#34d399',
    desc: 'Aprendió afinidad de contenido: compara embeddings. Conecta "duerme" con "gato" y "cama" (cosas relacionadas con dormir).',
    score: (i, j) => dot(EMB[i], EMB[j]) * 2.2,
  },
  {
    name: 'Head C · sintáctica',
    color: '#e879f9',
    desc: 'Aprendió relaciones gramaticales de largo alcance: el posesivo "su" busca a su referente "gato"; el verbo busca a su sujeto.',
    score: (i, j) => {
      if (i === j) return 0.8;
      if (ROLES[i] === 'verbo' && ROLES[j] === 'sust' && j < i) return 3.2;
      if (ROLES[i] === 'poses' && TOKENS[j] === 'gato') return 3.6;
      if (ROLES[i] === 'adj' && ROLES[j] === 'sust' && j < i) return 3.0;
      if (ROLES[i] === 'sust' && ROLES[j] === 'det' && j === i - 1) return 2.0;
      return -0.5;
    },
  },
];

function headWeights(head) {
  return TOKENS.map((_, i) => {
    const row = TOKENS.map((_, j) => j > i ? -1e9 : head.score(i, j));
    return softmax(row);
  });
}

export default {
  icon: '🐙',
  title: 'Multi-head: muchas miradas a la vez',
  lede: 'Una sola atención solo puede capturar UN tipo de relación por capa. La solución: dividir en varias cabezas que miran la misma frase con criterios distintos, en paralelo.',

  render(root, ctx) {
    root.append(hero(this));

    root.append(panel({ icon: '🤹', title: '¿Por qué no basta una cabeza?' },
      dual({
        intuition: h('div', {},
          h('p', {}, 'Lee "el gato negro duerme en su cama". Tu cerebro procesa a la vez: que "negro" describe a "gato", que "su" se refiere al gato, que "duerme" necesita un sujeto, que "en" introduce un lugar… Son relaciones ', h('b', {}, 'de naturaleza distinta'), '.'),
          h('p', {}, 'Una matriz de atención solo produce UN patrón de pesos por token. Si tuviera que promediar "mirar al adjetivo" con "mirar al referente del posesivo", ambas señales se emborronarían. Mejor: ', h('b', {}, 'varios especialistas en paralelo'), ', cada uno con su propia matriz.'),
        ),
        formal: h('div', {},
          formula('MultiHead(X) = Concat(head<sub>1</sub>, …, head<sub>h</sub>) W<sub>O</sub><br>head<sub>i</sub> = Attention(XW<sub>Q</sub><sup>i</sup>, XW<sub>K</sub><sup>i</sup>, XW<sub>V</sub><sup>i</sup>)'),
          h('p', {}, 'Cada cabeza trabaja en un subespacio de dimensión d/h (ej. 4096/32 = 128). El costo total es ≈ el de una cabeza grande, pero con h patrones de atención independientes. W', h('sub', {}, 'O'), ' aprende a recombinar las salidas.'),
          h('p', {}, 'Nota de ingeniería: la interpretabilidad de cabezas reales es parcial — algunas tienen roles nítidos (induction heads, cabezas posicionales, cabezas de sintaxis) y otras son redundantes o difusas. Las de este módulo están diseñadas a mano para ser legibles.'),
        ),
      }),
    ));

    /* --- Comparador de cabezas --- */
    let view = 0; // 0 = paralela, 1..3 = individual
    const host = h('div', {});
    const descBox = h('div', { class: 'mini-card', style: { marginTop: '10px' } });

    function render() {
      host.replaceChildren();
      const mask = TOKENS.map((_, i) => TOKENS.map((_, j) => j > i));
      if (view === 0) {
        const row = h('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap', justifyContent: 'center' } });
        HEADS.forEach(head => {
          const w = headWeights(head);
          const cell = h('div', { style: { transform: 'scale(.82)', transformOrigin: 'top center', margin: '-4px -28px' } },
            heatMatrix({ rows: TOKENS, cols: TOKENS, values: w, masked: mask, accent: head.color, fmtVal: v => v < 0.005 ? '·' : fmt(v, 2), title: head.name }));
          row.append(cell);
        });
        host.append(row);
        descBox.replaceChildren(h('p', {}, '👀 Compara la fila "su" (penúltima) en las tres cabezas: A mira a "en" (anterior), B reparte por semántica, C clava la mirada en "gato" — su referente. ', h('b', {}, 'Misma frase, tres lecturas simultáneas.')));
      } else {
        const head = HEADS[view - 1];
        const w = headWeights(head);
        host.append(heatMatrix({ rows: TOKENS, cols: TOKENS, values: w, masked: mask, accent: head.color, fmtVal: v => v < 0.005 ? '·' : fmt(v, 2), title: head.name }));
        descBox.replaceChildren(h('h4', { style: { color: head.color } }, head.name), h('p', {}, head.desc));
      }
    }

    root.append(panel({
      icon: '🔭', title: 'Comparador de cabezas',
      sub: 'Tres cabezas, la misma frase, tres patrones de atención totalmente distintos (con máscara causal).',
    },
      simplified('cabezas diseñadas a mano para ser legibles — en un modelo real estos roles emergen del entrenamiento'),
      segmented(['Vista paralela', 'Head A', 'Head B', 'Head C'], i => { view = i; render(); }),
      host, descBox,
      insight('después de las cabezas, sus salidas se ', h('b', {}, 'concatenan y recombinan'), ' con una matriz aprendida. El token "su" sale de esta capa sabiendo: vengo tras "en" (A), hablo de descanso (B) y pertenezco a "gato" (C). Todo a la vez.'),
    ));

    /* --- Experimento --- */
    root.append(panel({
      icon: '🧪', title: 'Mini experimento: ¿qué cabeza resuelve cada tarea?',
      sub: 'Para cada necesidad lingüística, decide qué cabeza la cubriría mejor. Luego verifica en el comparador.',
    },
      h('div', { class: 'grid-3' },
        h('div', { class: 'mini-card' }, h('h4', {}, '«el ___»'), h('p', {}, 'Predecir qué viene tras un artículo requiere mirar el token inmediatamente anterior → Head A (posicional).')),
        h('div', { class: 'mini-card' }, h('h4', {}, '«duerme … cama»'), h('p', {}, 'Relacionar conceptos del mismo campo semántico aunque estén lejos → Head B (semántica).')),
        h('div', { class: 'mini-card' }, h('h4', {}, '«su» → ¿de quién?'), h('p', {}, 'Resolver correferencia (posesivos, pronombres) exige saltar por sintaxis, no por cercanía → Head C (sintáctica).'))),
    ));

    root.append(quiz(this.id, [
      {
        q: '¿Cuál es la razón principal de usar varias cabezas en vez de una?',
        options: [
          'Acelerar el cálculo en GPU',
          'Permitir que la capa capture varios tipos de relación a la vez, sin que se promedien en un solo patrón de pesos',
          'Reducir el número de parámetros',
          'Evitar la máscara causal',
        ],
        answer: 1,
        explain: 'Una cabeza = un patrón de pesos por token. Relaciones de naturaleza distinta (sintaxis, semántica, posición) necesitan patrones distintos y simultáneos.',
      },
      {
        q: 'Si un modelo tiene d=4096 y 32 cabezas, cada cabeza trabaja con vectores de dimensión…',
        options: ['4096', '128 (4096/32)', '32', 'depende del vocabulario'],
        answer: 1,
        explain: 'El espacio se reparte: cada cabeza proyecta a un subespacio de d/h = 128. Así, h cabezas cuestan aproximadamente lo mismo que una grande.',
      },
      {
        q: 'Tras calcular las h cabezas, sus salidas se…',
        options: [
          'suman elemento a elemento',
          'concatenan y se proyectan con una matriz aprendida W_O',
          'promedian con pesos fijos',
          'descartan todas menos la mejor',
        ],
        answer: 1,
        explain: 'La concatenación preserva la información de cada perspectiva; W_O aprende cómo combinarlas. Nada se promedia a ciegas.',
      },
    ]));

    root.append(recap([
      ['1 cabeza = 1 patrón', 'Relaciones distintas no caben en una sola matriz de pesos sin emborronarse.'],
      ['h especialistas en paralelo', 'Cada cabeza proyecta a un subespacio (d/h) con sus propias W_Q, W_K, W_V.'],
      ['Concat + W_O', 'Las perspectivas se concatenan y una matriz aprendida las recombina.'],
      ['Roles emergentes', 'Posicionales, sintácticas, semánticas… emergen del entrenamiento, no se programan.'],
    ]));

    root.append(checkpoint(this, ctx));
    render();
  },
};
