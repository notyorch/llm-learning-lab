/* Módulo 3 — El orden importa: información posicional. */

import { h, fmt } from '../lib/dom.js';
import { panel, dual, hero, insight, quiz, recap, checkpoint, simplified, slider, segmented, formula, predict } from '../lib/components.js';
import { term } from '../lib/glossary.js';
import { makeCanvas } from '../lib/viz.js';

function sinPE(pos, i, d = 64) {
  const angle = pos / Math.pow(10000, (2 * Math.floor(i / 2)) / d);
  return i % 2 === 0 ? Math.sin(angle) : Math.cos(angle);
}

export default {
  icon: '📍',
  title: 'Posición: el orden importa',
  lede: 'La atención, por sí sola, ve los tokens como una bolsa sin orden: "perro muerde hombre" y "hombre muerde perro" serían idénticos. Hay que inyectar la posición en los vectores.',

  render(root, ctx) {
    root.append(hero(this));

    /* --- Experimento: bolsa de palabras --- */
    const SENTS = [
      { text: ['El', 'perro', 'muerde', 'al', 'hombre'], meaning: '🐕 El perro es el agresor. Noticia irrelevante.', color: '#34d399' },
      { text: ['El', 'hombre', 'muerde', 'al', 'perro'], meaning: '🧔 El hombre es el agresor. ¡Esto sí es noticia!', color: '#fb7185' },
    ];
    const sentView = h('div', {});
    const bagView = h('div', {});

    function renderSent(i) {
      const s = SENTS[i];
      sentView.replaceChildren(
        h('div', { style: { fontSize: '17px', fontFamily: 'var(--mono)', margin: '10px 0' } },
          s.text.map((w, j) => h('span', { class: 'tok', style: { borderColor: s.color, color: s.color, background: s.color + '14' } }, `${j}·${w}`))),
        h('div', { class: 'mini-card' }, h('p', {}, h('b', {}, 'Significado: '), s.meaning)));
      const bag = [...s.text].sort((a, b) => a.localeCompare(b));
      bagView.replaceChildren(
        h('div', { style: { fontSize: '14px', fontFamily: 'var(--mono)', margin: '10px 0', opacity: .8 } },
          bag.map(w => h('span', { class: 'tok', style: { borderColor: 'var(--faint)', color: 'var(--muted)' } }, w))),
        h('p', { style: { fontSize: '12.5px', color: 'var(--muted)', margin: 0 } }, '☝️ La "bolsa" (tokens sin orden) es idéntica en ambas frases. Sin posición, el modelo literalmente no puede distinguirlas.'));
    }
    renderSent(0);

    root.append(panel({
      icon: '🎒', title: 'Experimento: misma bolsa, distinto mundo',
      sub: 'Cambia de frase y observa: mismos 5 tokens, significados opuestos.',
    },
      segmented(['Frase A', 'Frase B'], renderSent),
      sentView,
      h('h4', { style: { margin: '16px 0 4px', fontSize: '13px', color: 'var(--muted)' } }, 'Lo que vería la atención SIN información posicional:'),
      bagView,
      predict({
        question: '¿Por qué la atención "pura" no distingue el orden?',
        options: [
          'Porque procesa de derecha a izquierda',
          'Porque compara pares de vectores (query·key) sin saber en qué posición está cada uno: es invariante a permutaciones',
          'Porque los tokens se ordenan alfabéticamente antes',
        ],
        answer: 1,
        reveal: 'La atención calcula afinidades entre pares de vectores. Si barajas los tokens, obtienes las mismas afinidades barajadas — nada en el cálculo "sabe" quién iba primero. La solución: meter la posición DENTRO del vector.',
      }),
    ));

    /* --- Suma embedding + posición --- */
    const D = 12;
    const tokEmb = [0.8, -0.3, 0.5, 0.9, -0.7, 0.2, -0.5, 0.6, 0.1, -0.8, 0.4, -0.2]; // embedding fijo de "gato" (juguete)
    const [sumCanvas, sg] = makeCanvas(620, 230);

    function drawSum(pos) {
      sg.clearRect(0, 0, 620, 230);
      const bw = 14, gap = 4, x0 = 60;
      const rows = [
        { label: `embedding "gato"`, vals: tokEmb, y: 50, color: '#34d399' },
        { label: `posición ${pos}`, vals: tokEmb.map((_, i) => sinPE(pos, i, D) * 0.6), y: 115, color: '#fbbf24' },
        { label: 'suma (entrada real)', vals: tokEmb.map((v, i) => v + sinPE(pos, i, D) * 0.6), y: 195, color: '#a78bfa' },
      ];
      sg.font = '11px ui-monospace, monospace';
      for (const r of rows) {
        sg.fillStyle = 'rgba(232,237,247,.8)';
        sg.fillText(r.label, x0, r.y - 34);
        r.vals.forEach((v, i) => {
          const x = x0 + i * (bw + gap) + 130;
          const hgt = v * 26;
          sg.fillStyle = r.color;
          sg.globalAlpha = 0.9;
          sg.fillRect(x, r.y - Math.max(hgt, 0), bw, Math.abs(hgt));
          sg.globalAlpha = 1;
        });
        sg.strokeStyle = 'rgba(255,255,255,.15)';
        sg.beginPath(); sg.moveTo(x0 + 130, r.y); sg.lineTo(x0 + 130 + D * (bw + gap), r.y); sg.stroke();
      }
      sg.fillStyle = 'rgba(148,161,186,.9)';
      sg.fillText('+', x0 + 100, 112);
      sg.fillText('=', x0 + 100, 192);
    }
    drawSum(0);

    root.append(panel({
      icon: '➕', title: 'La solución clásica: sumar un "perfume posicional"',
      sub: 'El mismo token "gato" entra distinto al transformer según su posición. Mueve el slider: el embedding (verde) no cambia; la señal de posición (ámbar) sí; la entrada real (violeta) es la suma.',
    },
      simplified('12 dimensiones y amplitudes exageradas para que se vea — la mecánica es exactamente esta'),
      h('div', { class: 'stage' }, sumCanvas),
      slider({ label: 'Posición del token en la frase', min: 0, max: 30, value: 0, format: v => `pos ${v}`, onInput: drawSum }),
      insight('"gato" en la posición 0 y "gato" en la posición 7 entran al modelo como ', h('b', {}, 'vectores distintos'), '. Así, la atención puede aprender patrones que dependen del orden — sin cambiar nada de su mecánica.'),
    ));

    /* --- Heatmap sinusoidal --- */
    const NP = 40, ND = 64;
    const [peCanvas, pg] = makeCanvas(640, 260);
    function drawPE(highlight = -1) {
      pg.clearRect(0, 0, 640, 260);
      const cw = 640 / ND, ch = 230 / NP;
      for (let p = 0; p < NP; p++) {
        for (let i = 0; i < ND; i++) {
          const v = sinPE(p, i, ND);
          const t = (v + 1) / 2;
          pg.fillStyle = `rgb(${Math.round(20 + 215 * t)},${Math.round(30 + 120 * t)},${Math.round(60 + 80 * (1 - t))})`;
          pg.globalAlpha = highlight === -1 || highlight === p ? 1 : 0.25;
          pg.fillRect(i * cw, p * ch, cw + 0.5, ch + 0.5);
          pg.globalAlpha = 1;
        }
      }
      pg.fillStyle = '#e8edf7';
      pg.font = '11px ui-sans-serif';
      pg.fillText('dimensión →', 8, 250);
      pg.save(); pg.translate(635, 120); pg.rotate(Math.PI / 2); pg.fillText('posición ↓', -40, 0); pg.restore();
    }
    drawPE();

    root.append(panel({
      icon: '🌊', title: 'Encoding sinusoidal: cada posición, una huella única',
      sub: 'Cada fila es la "huella" de una posición: ondas rápidas en las primeras dimensiones, lentas en las últimas — como un reloj con manecillas de segundos, minutos y horas.',
    },
      h('div', { class: 'stage' }, peCanvas),
      slider({ label: 'Resaltar posición', min: 0, max: NP - 1, value: 0, format: v => `pos ${v}`, onInput: v => drawPE(v) }),
      dual({
        intuition: h('p', {}, 'Las dimensiones de onda rápida distinguen posiciones vecinas (¿soy el 3 o el 4?); las lentas distinguen zonas (¿estoy al principio o al final?). Juntas forman una huella única y, además, ', h('b', {}, 'posiciones cercanas tienen huellas parecidas'), ' — justo lo que necesita el lenguaje.'),
        formal: h('div', {},
          formula('PE(pos, 2i) = sin(pos / 10000<sup>2i/d</sup>)<br>PE(pos, 2i+1) = cos(pos / 10000<sup>2i/d</sup>)'),
          h('p', {}, 'Propiedad clave: PE(pos+k) es una transformación lineal de PE(pos), lo que facilita aprender relaciones de distancia relativa. Nota de ingeniería: los modelos modernos (Llama, Claude, GPT) usan mayormente ', h('b', {}, 'RoPE'), ' (rotary embeddings), que rota los vectores Q/K según la posición, o embeddings posicionales aprendidos. La idea de fondo no cambia: inyectar orden en los vectores.'),
        ),
      }),
    ));

    root.append(quiz(this.id, [
      {
        q: 'Sin información posicional, ¿qué les pasa a "perro muerde hombre" y "hombre muerde perro"?',
        options: [
          'El modelo las procesa igual: la atención es invariante al orden de los tokens',
          'Se distinguen por mayúsculas',
          'La primera palabra siempre domina',
          'El tokenizador las diferencia',
        ],
        answer: 0,
        explain: 'La atención compara pares de vectores sin noción de índice. La posición debe inyectarse explícitamente en los vectores de entrada (o en Q/K, como hace RoPE).',
      },
      {
        q: '¿Cómo se combina la señal posicional con el embedding del token (en el esquema clásico)?',
        options: [
          'Se concatena al final del texto',
          'Se suma elemento a elemento al embedding',
          'Reemplaza al embedding',
          'Se multiplican las matrices',
        ],
        answer: 1,
        explain: 'x = embedding(token) + PE(posición). El mismo token en posiciones distintas produce entradas distintas.',
      },
      {
        q: '¿Por qué ondas de frecuencias distintas y no simplemente el número de posición (1, 2, 3…)?',
        options: [
          'Por estética',
          'Un escalar crudo crece sin límite y no da huellas comparables; las ondas multi-escala dan huellas únicas, acotadas y con similitud entre posiciones cercanas',
          'Porque los números enteros no caben en un vector',
          'Para encriptar la posición',
        ],
        answer: 1,
        explain: 'Valores acotados ([−1,1]) estabilizan el entrenamiento, y la estructura multi-frecuencia permite razonar sobre distancias relativas, no solo absolutas.',
      },
    ]));

    root.append(recap([
      ['La atención es una bolsa', 'Sin ayuda, no distingue el orden: invariante a permutaciones.'],
      ['Posición sumada al vector', 'x = embedding + señal posicional. Mismo token, distinta posición → distinta entrada.'],
      ['Huellas multi-escala', 'Ondas rápidas y lentas = huella única por posición, parecida entre vecinas.'],
      ['Hoy: RoPE', 'Los modelos modernos rotan Q/K según posición; misma idea, mejor extrapolación.'],
    ]));

    root.append(checkpoint(this, ctx));
  },
};
