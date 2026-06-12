/* Módulo 8 — Entrenamiento: next-token prediction, loss, gradiente y overfitting. */

import { h, fmt, clamp } from '../lib/dom.js';
import { panel, dual, hero, insight, quiz, recap, checkpoint, simplified, slider, toggle, stepper, formula, btn, predict } from '../lib/components.js';
import { term } from '../lib/glossary.js';
import { makeCanvas } from '../lib/viz.js';

export default {
  icon: '🏋️',
  title: 'Entrenamiento: cómo se aprende todo esto',
  lede: 'Billones de palabras, una sola consigna: predice el siguiente token. Cada error mueve millones de parámetros una pizca en la dirección correcta. Repítelo 10¹² veces y emerge un modelo de lenguaje.',

  render(root, ctx) {
    root.append(hero(this));

    /* --- Next-token prediction --- */
    root.append(panel({ icon: '🎯', title: 'El truco más rentable de la IA: la etiqueta gratis' },
      dual({
        intuition: h('div', {},
          h('p', {}, 'Entrenar con supervisión suele exigir etiquetar datos a mano (caro y lento). El modelado de lenguaje tiene un truco: en "el gato duerme", la etiqueta para "el gato" es… ', h('b', {}, '"duerme"'), '. ', h('b', {}, 'El propio texto es su etiqueta.'), ' Todo internet se convierte en ejercicios con solución incluida.'),
          h('p', {}, 'Cada posición de cada frase es un mini-examen: el modelo predice, se compara con la palabra real, y la diferencia se convierte en aprendizaje. Gracias a la máscara causal, una frase de 1000 tokens son 1000 exámenes ', h('b', {}, 'simultáneos'), '.'),
        ),
        formal: h('div', {},
          formula('L = −<span style="font-size:16px">Σ</span><sub>t</sub> log p<sub>θ</sub>(x<sub>t</sub> | x<sub>&lt;t</sub>)', 'Cross-entropy: penaliza dar poca probabilidad al token que realmente venía. Perplejidad = e^(L/n).'),
          h('p', {}, 'Si el modelo asignó p=0.9 al token correcto, la pérdida es −log(0.9)≈0.105 (casi nada). Si asignó p=0.001, es −log(0.001)≈6.9 (castigo fuerte). La ', term('loss'), ' agrega esto sobre todos los tokens del batch.'),
          h('p', {}, 'El entrenamiento minimiza L con descenso de gradiente estocástico (Adam en la práctica) sobre θ (todos los ', term('parámetro', 'parámetro'), 's: embeddings, W de atención, MLPs…).'),
        ),
      }),
    ));

    /* --- Training loop --- */
    const LOOP = [
      { title: 'Dataset', desc: 'Billones de tokens: web filtrada, libros, código, papers. La calidad y mezcla del dataset es uno de los secretos mejor guardados de cada lab.' },
      { title: 'Batch', desc: 'Se toma un lote de secuencias (p. ej. 4M de tokens por paso en modelos grandes). Demasiado pequeño = ruidoso; demasiado grande = caro y lento por paso.' },
      { title: 'Forward', desc: 'Las secuencias atraviesan el modelo (todo lo que viste en módulos 1–7). Salen probabilidades para el siguiente token en CADA posición.' },
      { title: 'Loss', desc: 'Cross-entropy entre lo predicho y los tokens reales. Un solo número que resume "cuán equivocado estuvo el modelo en este batch".' },
      { title: 'Backward (backprop)', desc: 'La regla de la cadena reparte la culpa hacia atrás: ¿cuánto contribuyó CADA parámetro al error? Eso es el gradiente: un vector de "direcciones de mejora", uno por parámetro.' },
      { title: 'Update', desc: 'Cada parámetro se mueve una pizca contra su gradiente: θ ← θ − η·∇L. La learning rate η controla el tamaño del paso. Y vuelta a empezar… millones de veces.' },
    ];
    const loopFlow = h('div', { class: 'pipeline-flow' });
    const loopNodes = LOOP.map((s, i) => h('div', { class: 'pipe-node' }, s.title));
    loopNodes.forEach((n, i) => {
      loopFlow.append(n);
      if (i < loopNodes.length - 1) loopFlow.append(h('div', { class: 'pipe-arrow' }, '→'));
    });
    loopFlow.append(h('div', { class: 'pipe-arrow' }, '↺'));

    root.append(panel({
      icon: '🔁', title: 'El training loop',
      sub: 'Seis pasos en círculo, repetidos hasta gastar el presupuesto de cómputo.',
    },
      loopFlow,
      stepper(LOOP, { onStep: i => loopNodes.forEach((n, j) => n.classList.toggle('active', j === i)) }),
    ));

    /* --- Descenso de gradiente interactivo --- */
    const W = 620, H = 280;
    const [gdCanvas, g] = makeCanvas(W, H);
    const lossF = w => 0.09 * (w - 2) ** 2 + 0.45 * Math.sin(1.6 * w) + 1.2;
    const gradF = w => 0.18 * (w - 2) + 0.72 * Math.cos(1.6 * w);
    const X0 = -6, X1 = 10;
    const px = w => ((w - X0) / (X1 - X0)) * W;
    const py = l => H - 30 - (l / 4.2) * (H - 60);

    let ball = { w: -4.6, trail: [] };
    let lr = 0.8;
    let autoGd = null;
    const lossLabel = h('span', { class: 'ctl-val' });

    function drawGd() {
      g.clearRect(0, 0, W, H);
      // curva de loss
      g.beginPath();
      for (let x = 0; x <= W; x += 2) {
        const w = X0 + (x / W) * (X1 - X0);
        const y = py(lossF(w));
        x === 0 ? g.moveTo(x, y) : g.lineTo(x, y);
      }
      g.strokeStyle = '#a3e635'; g.lineWidth = 2.5; g.stroke();
      // rastro
      ball.trail.forEach((w, i) => {
        g.beginPath();
        g.arc(px(w), py(lossF(w)), 4, 0, Math.PI * 2);
        g.fillStyle = `rgba(251,191,36,${0.15 + 0.5 * (i / ball.trail.length)})`;
        g.fill();
      });
      // bola
      const bx = px(ball.w), by = py(lossF(ball.w));
      g.beginPath(); g.arc(bx, by, 9, 0, Math.PI * 2);
      g.fillStyle = '#fbbf24'; g.fill();
      g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke();
      // flecha de gradiente
      const gr = gradF(ball.w);
      g.strokeStyle = '#fb7185'; g.lineWidth = 2.5;
      g.beginPath(); g.moveTo(bx, by - 18); g.lineTo(bx - clamp(gr * 60, -70, 70), by - 18); g.stroke();
      g.fillStyle = '#fb7185'; g.font = '11px monospace';
      g.fillText('−∇L', bx - clamp(gr * 60, -70, 70) - (gr > 0 ? 34 : 4), by - 22);
      g.fillStyle = 'rgba(148,161,186,.9)'; g.font = '11px ui-sans-serif';
      g.fillText('parámetro θ (1 de los miles de millones) →', 12, H - 8);
      g.save(); g.translate(14, 130); g.rotate(-Math.PI / 2); g.fillText('loss', 0, 0); g.restore();
      lossLabel.textContent = `loss = ${fmt(lossF(ball.w), 3)}`;
    }

    function gdStep() {
      ball.trail.push(ball.w);
      if (ball.trail.length > 40) ball.trail.shift();
      ball.w = clamp(ball.w - lr * gradF(ball.w), X0, X1);
      drawGd();
    }

    const autoBtn = btn('▶ Auto', () => {
      if (autoGd) { clearInterval(autoGd); autoGd = null; autoBtn.textContent = '▶ Auto'; return; }
      autoBtn.textContent = '⏸ Parar';
      autoGd = setInterval(gdStep, 280);
    }, 'small');

    root.append(panel({
      icon: '⛰️', title: 'Laboratorio: descenso de gradiente',
      sub: 'La bola es el valor de UN parámetro; la curva, la loss. El gradiente apunta cuesta abajo. Juega con la learning rate y rompe el entrenamiento.',
    },
      simplified('1 parámetro visible — un LLM real desciende esta "montaña" en miles de millones de dimensiones a la vez'),
      h('div', { class: 'stage' }, gdCanvas),
      h('div', { class: 'ctl-row' },
        slider({ label: 'Learning rate (η)', min: 0.05, max: 3.4, step: 0.05, value: 0.8, format: v => fmt(v, 2), onInput: v => { lr = v; } }),
        btn('Paso ↓', gdStep, 'small primary'),
        autoBtn,
        btn('↺ Reset', () => { ball = { w: -4.6, trail: [] }; drawGd(); }, 'small'),
        lossLabel),
      predict({
        question: 'Con learning rate ≈ 3.0, ¿qué le pasará a la bola?',
        options: ['Llegará más rápido al mínimo', 'Rebotará de lado a lado, e incluso puede subir: el entrenamiento diverge', 'Se quedará quieta'],
        answer: 1,
        reveal: 'Pasos demasiado grandes saltan por encima del valle. En LLMs reales, una LR mal elegida quema millones de dólares de cómputo: por eso existen los warmups y schedules de LR.',
      }),
      insight('fíjate también en el ', h('b', {}, 'valle pequeño de la izquierda'), ': con LR baja la bola puede quedarse atrapada en un mínimo local. Algo de "ruido" (batches estocásticos, LR moderada) ayuda a escapar. El azar del SGD es una característica, no un bug.'),
    ));

    /* --- Overfitting --- */
    const [ofCanvas, og] = makeCanvas(620, 260);
    let epochsShown = 0, overfit = true, ofTimer = null;
    const N_EP = 60;

    function trainLoss(e) { return 3.2 * Math.exp(-e / 12) + 0.35 + (overfit ? -e * 0.002 : 0); }
    function valLoss(e) {
      const base = 3.2 * Math.exp(-e / 13) + 0.55;
      return overfit && e > 22 ? base + (e - 22) ** 1.45 * 0.012 : base;
    }

    function drawOf() {
      const W2 = 620, H2 = 260;
      og.clearRect(0, 0, W2, H2);
      const ex = e => 40 + (e / N_EP) * (W2 - 60);
      const ey = l => H2 - 30 - (l / 4) * (H2 - 55);
      const curve = (f, color) => {
        og.beginPath();
        for (let e = 0; e <= epochsShown; e++) {
          const x = ex(e), y = ey(f(e));
          e === 0 ? og.moveTo(x, y) : og.lineTo(x, y);
        }
        og.strokeStyle = color; og.lineWidth = 2.5; og.stroke();
      };
      curve(trainLoss, '#34d399');
      curve(valLoss, '#fb7185');
      og.font = '12px ui-sans-serif';
      og.fillStyle = '#34d399'; og.fillText('— loss de entrenamiento', 50, 22);
      og.fillStyle = '#fb7185'; og.fillText('— loss de validación (texto nunca visto)', 230, 22);
      og.fillStyle = 'rgba(148,161,186,.9)';
      og.fillText('épocas →', W2 - 70, H2 - 8);
      if (overfit && epochsShown > 25) {
        const x = ex(22);
        og.strokeStyle = 'rgba(251,191,36,.6)'; og.setLineDash([5, 4]);
        og.beginPath(); og.moveTo(x, 30); og.lineTo(x, H2 - 30); og.stroke();
        og.setLineDash([]);
        og.fillStyle = '#fbbf24';
        og.fillText('⚠ aquí empieza a memorizar', x + 6, 45);
      }
    }

    root.append(panel({
      icon: '🪞', title: 'Overfitting: memorizar no es aprender',
      sub: 'Verde: qué tan bien predice el texto de entrenamiento. Rojo: texto nuevo. La separación entre ambas es la historia completa de la generalización.',
    },
      h('div', { class: 'stage' }, ofCanvas),
      h('div', { class: 'ctl-row' },
        toggle({
          label: 'Modelo demasiado grande para pocos datos (overfitting)', value: true,
          onChange: v => { overfit = v; drawOf(); },
        }),
        btn('▶ Entrenar', () => {
          if (ofTimer) clearInterval(ofTimer);
          epochsShown = 0;
          ofTimer = setInterval(() => {
            epochsShown++;
            drawOf();
            if (epochsShown >= N_EP) { clearInterval(ofTimer); ofTimer = null; }
          }, 60);
        }, 'small primary')),
      h('p', { style: { fontSize: '13px', color: 'var(--muted)' } },
        'Con overfitting: la loss de entrenamiento sigue bajando (memoriza), pero la de validación sube — el modelo empeora justo cuando parece mejorar. Nota de escala: los LLM frontera suelen entrenar ',
        h('b', {}, 'menos de 1 época'), ' sobre corpus gigantes, así que su reto es más "ajustar bien datos/parámetros/compute" (scaling laws, Módulo 9) que el overfitting clásico — que sí verás constantemente al hacer fine-tuning con datasets pequeños.'),
    ));

    root.append(quiz(this.id, [
      {
        q: '¿Por qué next-token prediction permite entrenar con TODO internet?',
        options: [
          'Porque internet ya está etiquetado por humanos',
          'Porque el propio texto provee la "respuesta correcta" en cada posición: no requiere etiquetado manual',
          'Porque los tokens son gratis',
          'Porque no necesita gradientes',
        ],
        answer: 1,
        explain: 'Es aprendizaje auto-supervisado: la supervisión viene del dato mismo. Eso desbloqueó la escala de datos que ningún etiquetado manual alcanzaría.',
      },
      {
        q: 'El gradiente de la loss respecto a un parámetro indica…',
        options: [
          'el valor óptimo final de ese parámetro',
          'en qué dirección (y cuánto, localmente) cambiar ese parámetro para reducir el error',
          'si el parámetro debe eliminarse',
          'la probabilidad del token correcto',
        ],
        answer: 1,
        explain: 'Backprop calcula ∂L/∂θ para cada parámetro con la regla de la cadena. El update θ ← θ − η·∇L da un pasito en esa dirección. Nada más — repetido billones de veces.',
      },
      {
        q: 'Tu fine-tuning con 500 ejemplos muestra train loss 0.1 y validation loss subiendo. Diagnóstico:',
        options: [
          'El modelo aprendió perfectamente',
          'Overfitting: está memorizando los 500 ejemplos en vez de generalizar',
          'Hay que subir la learning rate',
          'Faltan más épocas',
        ],
        answer: 1,
        explain: 'La divergencia train↓/val↑ es LA firma del overfitting. Remedios: más datos, parar antes (early stopping), regularización, o un ajuste más ligero (LoRA, menos épocas).',
      },
    ]));

    root.append(recap([
      ['La etiqueta gratis', 'El siguiente token real ES la supervisión. Todo el texto del mundo se vuelve dataset.'],
      ['Loop: forward → loss → backward → update', 'Cross-entropy mide el error; backprop reparte la culpa; cada parámetro da un pasito.'],
      ['Learning rate = tamaño del paso', 'Pequeña: lento o atascado. Grande: diverge. Elegirla bien cuesta (literalmente) millones.'],
      ['Generalizar ≠ memorizar', 'La única loss que importa es sobre datos nunca vistos.'],
    ]));

    root.append(checkpoint(this, ctx));
    drawGd();
    drawOf();
  },
};
