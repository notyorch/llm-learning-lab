/* Módulo 2 — Embeddings: espacio semántico 2D manipulable. */

import { h, fmt, lerp, clamp } from '../lib/dom.js';
import { panel, dual, hero, insight, quiz, recap, checkpoint, simplified, slider, toggle, formula, predict } from '../lib/components.js';
import { term } from '../lib/glossary.js';
import { makeCanvas } from '../lib/viz.js';

const CLUSTERS = {
  animales: { color: '#34d399', words: { gato: [1.6, 7.6], perro: [2.3, 8.3], caballo: [1.0, 8.8], pez: [2.9, 7.0] } },
  tecnología: { color: '#38bdf8', words: { ordenador: [8.0, 8.0], software: [8.8, 8.7], GPU: [7.4, 9.0], código: [8.6, 7.5] } },
  comida: { color: '#fb923c', words: { pizza: [7.8, 1.6], taco: [8.6, 2.3], sopa: [7.1, 2.7], pan: [8.2, 0.9] } },
  realeza: { color: '#e879f9', words: { rey: [1.4, 2.0], reina: [2.4, 2.5], trono: [2.7, 1.3], corona: [1.0, 1.1] } },
  finanzas: { color: '#fbbf24', words: { dinero: [4.9, 1.7], euro: [5.6, 2.4], cuenta: [4.3, 2.6] } },
  muebles: { color: '#a78bfa', words: { silla: [4.3, 8.3], mesa: [5.1, 8.9], sofá: [3.7, 9.0] } },
};

const W = 560, H = 420, PAD = 30;
const sx = x => PAD + (x / 10) * (W - 2 * PAD);
const sy = y => H - PAD - (y / 10) * (H - 2 * PAD);
const inv = (px, py) => [((px - PAD) / (W - 2 * PAD)) * 10, ((H - PAD - py) / (H - 2 * PAD)) * 10];

export default {
  icon: '📐',
  title: 'Embeddings: el significado hecho geometría',
  lede: 'Cada token se convierte en un vector: un punto en un espacio de miles de dimensiones donde "cerca" significa "relacionado". Aquí vas a mover esos puntos con la mano.',

  render(root, ctx) {
    root.append(hero(this));

    root.append(panel({ icon: '🧠', title: '¿Por qué vectores?' },
      dual({
        intuition: h('div', {},
          h('p', {}, 'Un ID de token (ej. 4821) no dice nada: 4821 no está "más cerca" de 4822 que de 9. Necesitamos una representación donde la ', h('b', {}, 'distancia tenga significado'), '. La solución: asignar a cada token un punto en un mapa.'),
          h('p', {}, 'En ese mapa, "gato" vive cerca de "perro", lejos de "pizza". Nadie dibuja el mapa a mano: el modelo lo aprende solo, porque ', h('b', {}, 'palabras que aparecen en contextos parecidos acaban empujadas a zonas parecidas'), '. El significado emerge del uso.'),
        ),
        formal: h('div', {},
          h('p', {}, 'La capa de embedding es una matriz E ∈ ℝ', h('sup', {}, '|V|×d'), ' (vocabulario × dimensión, con d típicamente 768–16384). "Convertir token a vector" es literalmente leer la fila id-ésima: x = E[id].'),
          h('p', {}, 'La similitud se mide con el coseno del ángulo entre vectores:'),
          formula('sim(u, v) = <span class="frac"><span>u · v</span><span>‖u‖ ‖v‖</span></span> ∈ [−1, 1]', '1 = misma dirección (muy similares) · 0 = sin relación · −1 = opuestos'),
          h('p', {}, 'E se entrena por backprop junto al resto del modelo: no hay nada especial "semántico" en ella al inicio — son números aleatorios que el gradiente organiza.'),
        ),
      }),
    ));

    /* --- Laboratorio: espacio 2D --- */
    const [canvas, g] = makeCanvas(W, H);
    canvas.style.cursor = 'grab';
    canvas.setAttribute('aria-label', 'Mapa 2D de embeddings, puntos arrastrables');

    // estado mutable de posiciones
    const points = [];
    for (const [cname, c] of Object.entries(CLUSTERS))
      for (const [w, [x, y]] of Object.entries(c.words))
        points.push({ word: w, x, y, color: c.color, cluster: cname });
    const banco = { word: 'banco', x: 4.7, y: 2.2, color: '#fb7185', cluster: 'polisemia' };
    points.push(banco);

    let selected = points.find(p => p.word === 'gato');
    let showAnalogy = false;
    let dragging = null;

    const neighborPanel = h('div', { class: 'mini-card', style: { flex: '1', minWidth: '210px' } });

    function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }
    function centeredCos(a, b) {
      const va = [a.x - 5, a.y - 5], vb = [b.x - 5, b.y - 5];
      const na = Math.hypot(...va), nb = Math.hypot(...vb);
      return na && nb ? (va[0] * vb[0] + va[1] * vb[1]) / (na * nb) : 0;
    }

    function neighbors(p, k = 3) {
      return points.filter(q => q !== p).sort((a, b) => dist(p, a) - dist(p, b)).slice(0, k);
    }

    function draw() {
      g.clearRect(0, 0, W, H);
      // rejilla
      g.strokeStyle = 'rgba(255,255,255,.05)';
      g.lineWidth = 1;
      for (let i = 0; i <= 10; i += 2) {
        g.beginPath(); g.moveTo(sx(i), sy(0)); g.lineTo(sx(i), sy(10)); g.stroke();
        g.beginPath(); g.moveTo(sx(0), sy(i)); g.lineTo(sx(10), sy(i)); g.stroke();
      }
      // líneas a vecinos del seleccionado
      if (selected) {
        for (const nb of neighbors(selected)) {
          g.strokeStyle = selected.color + '88';
          g.lineWidth = 1.5;
          g.setLineDash([5, 4]);
          g.beginPath(); g.moveTo(sx(selected.x), sy(selected.y)); g.lineTo(sx(nb.x), sy(nb.y)); g.stroke();
          g.setLineDash([]);
        }
      }
      // analogía rey→reina ~ corona→trono estilo flechas paralelas
      if (showAnalogy) {
        const get = w => points.find(p => p.word === w);
        const arrow = (a, b, color) => {
          const ax = sx(a.x), ay = sy(a.y), bx = sx(b.x), by = sy(b.y);
          g.strokeStyle = color; g.fillStyle = color; g.lineWidth = 2;
          g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
          const ang = Math.atan2(by - ay, bx - ax);
          g.beginPath();
          g.moveTo(bx, by);
          g.lineTo(bx - 9 * Math.cos(ang - 0.4), by - 9 * Math.sin(ang - 0.4));
          g.lineTo(bx - 9 * Math.cos(ang + 0.4), by - 9 * Math.sin(ang + 0.4));
          g.fill();
        };
        arrow(get('rey'), get('reina'), '#e879f9');
        arrow(get('gato'), get('perro'), '#34d399');
        g.fillStyle = '#e879f9';
        g.font = '11px ui-monospace, monospace';
        g.fillText('direcciones ≈ relaciones', sx(0.3), sy(0.4));
      }
      // puntos
      for (const p of points) {
        const X = sx(p.x), Y = sy(p.y);
        const isSel = p === selected;
        g.beginPath();
        g.arc(X, Y, isSel ? 9 : 6.5, 0, Math.PI * 2);
        g.fillStyle = p.color;
        g.globalAlpha = isSel ? 1 : 0.85;
        g.fill();
        g.globalAlpha = 1;
        if (isSel) { g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(); }
        g.fillStyle = isSel ? '#fff' : 'rgba(232,237,247,.85)';
        g.font = `${isSel ? '700 ' : ''}12px ui-sans-serif, system-ui`;
        g.fillText(p.word, X + 11, Y + 4);
      }
      updateNeighborPanel();
    }

    function updateNeighborPanel() {
      if (!selected) return;
      const nbs = neighbors(selected);
      neighborPanel.replaceChildren(
        h('h4', {}, h('span', { style: { color: selected.color } }, '●'), ` Vecinos de "${selected.word}"`),
        h('div', {}, nbs.map(nb => h('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: '12.5px', padding: '4px 0', borderBottom: '1px solid var(--line-soft)' } },
          h('span', { style: { color: nb.color } }, nb.word),
          h('span', { style: { fontFamily: 'var(--mono)', color: 'var(--muted)' } }, `cos ${fmt(centeredCos(selected, nb))}`)))),
        h('p', { style: { marginTop: '8px' } }, 'Arrastra cualquier palabra y mira cómo cambian sus vecinos y similitudes en vivo.'));
    }

    function pickPoint(px, py) {
      let best = null, bd = 18;
      for (const p of points) {
        const d = Math.hypot(sx(p.x) - px, sy(p.y) - py);
        if (d < bd) { bd = d; best = p; }
      }
      return best;
    }

    // Mapea coords del puntero a coords lógicas del canvas, compensando el escalado CSS.
    canvas.style.touchAction = 'none';
    const localXY = e => {
      const r = canvas.getBoundingClientRect();
      return [(e.clientX - r.left) * (W / r.width), (e.clientY - r.top) * (H / r.height)];
    };
    canvas.addEventListener('pointerdown', e => {
      const [px, py] = localXY(e);
      const p = pickPoint(px, py);
      if (p) { selected = p; dragging = p; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; }
      draw();
    });
    canvas.addEventListener('pointermove', e => {
      if (!dragging) return;
      e.preventDefault();
      const [px, py] = localXY(e);
      const [x, y] = inv(px, py);
      dragging.x = clamp(x, 0, 10);
      dragging.y = clamp(y, 0, 10);
      draw();
    });
    canvas.addEventListener('pointerup', () => { dragging = null; canvas.style.cursor = 'grab'; });

    root.append(panel({
      icon: '🗺️', title: 'Laboratorio: el mapa del significado',
      sub: 'Haz clic para seleccionar, arrastra para mover. Las líneas punteadas conectan con los 3 vecinos más cercanos.',
    },
      simplified('proyección 2D para aprendizaje — los embeddings reales tienen 768–16384 dimensiones; la intuición de cercanía es la misma'),
      h('div', { style: { display: 'flex', gap: '14px', flexWrap: 'wrap', alignItems: 'flex-start' } },
        h('div', { class: 'stage', style: { flex: '2', minWidth: '300px' } }, canvas),
        neighborPanel),
      h('div', { class: 'ctl-row' },
        toggle({ label: 'Mostrar direcciones-relación (rey→reina ≈ gato→perro)', onChange: v => { showAnalogy = v; draw(); } })),
      insight('las ', h('b', {}, 'direcciones'), ' también significan: la flecha rey→reina (género) es paralela a otras relaciones equivalentes. Famoso ejemplo real: rey − hombre + mujer ≈ reina. Las relaciones son geometría.'),
    ));

    /* --- Polisemia y contexto --- */
    const sentence = h('div', { class: 'formula', style: { fontSize: '13.5px' } });
    const ctxSlider = slider({
      label: 'Contexto de la frase', min: 0, max: 100, value: 0,
      format: v => v < 50 ? '💰 financiero' : '🪑 mobiliario',
      onInput: v => {
        const t = v / 100;
        banco.x = lerp(4.7, 4.3, t);
        banco.y = lerp(2.2, 8.0, t);
        sentence.innerHTML = t < 0.5
          ? '«Fui al <span class="hl">banco</span> a sacar dinero» — el contexto lo empuja hacia <b>finanzas</b>'
          : '«Me senté en el <span class="hl">banco</span> de la plaza» — el contexto lo empuja hacia <b>muebles</b>';
        selected = banco;
        draw();
      },
    });
    sentence.innerHTML = '«Fui al <span class="hl">banco</span> a sacar dinero» — el contexto lo empuja hacia <b>finanzas</b>';

    root.append(panel({
      icon: '🎭', title: 'Mini experimento: una palabra, dos significados',
      sub: '"banco" tiene UN embedding inicial estático. ¿Cómo sabe el modelo a cuál te refieres?',
    },
      predict({
        question: 'Si "banco" tiene un solo vector de entrada, ¿cómo distingue el modelo "banco de dinero" de "banco de plaza"?',
        options: [
          'No puede: es ambiguo para siempre',
          'Tiene dos entradas en el vocabulario',
          'Las capas de atención mezclan el contexto en el vector, moviéndolo hacia el significado correcto',
        ],
        answer: 2,
        reveal: 'Exacto: el embedding de entrada es estático, pero a medida que atraviesa los bloques transformer, la atención inyecta contexto y el vector se vuelve "contextual". Mueve el slider para sentirlo.',
      }),
      sentence, ctxSlider,
      insight('embedding estático (entrada) vs ', h('b', {}, 'representación contextual'), ' (tras la atención). La magia del transformer es transformar lo primero en lo segundo. Lo verás mecánicamente en el Módulo 4.'),
    ));

    /* --- Dimensionalidad --- */
    const dimInfo = h('div', { class: 'grid-3', style: { marginTop: '8px' } });
    function renderDim(d) {
      const caps = d <= 2 ? 'cercanía básica' : d <= 64 ? 'sinónimos, categorías' : d <= 768 ? 'matices, sintaxis, tono' : 'conocimiento factual fino, estilo, multilingüe';
      dimInfo.replaceChildren(
        h('div', { class: 'mini-card' }, h('h4', {}, 'Dimensiones'), h('div', { class: 'big' }, d.toLocaleString('es'))),
        h('div', { class: 'mini-card' }, h('h4', {}, 'Números por token'), h('p', {}, `Cada token = lista de ${d.toLocaleString('es')} números. Este mapa muestra solo 2.`)),
        h('div', { class: 'mini-card' }, h('h4', {}, 'Qué puede capturar'), h('p', {}, caps)));
    }
    renderDim(768);

    root.append(panel({
      icon: '🧊', title: '¿Cuántas dimensiones hacen falta?',
      sub: 'En 2D, "gato" no puede estar a la vez cerca de "perro" (animal), "sofá" (lugares donde duerme) y "tigre" (felino). Más dimensiones = más relaciones simultáneas.',
    },
      slider({
        label: 'Dimensión del embedding', min: 1, max: 12, step: 1, value: 9,
        format: v => String(2 ** v),
        onInput: v => renderDim(2 ** v),
      }),
      dimInfo,
    ));

    root.append(quiz(this.id, [
      {
        q: '¿Qué propiedad fundamental tiene el espacio de embeddings tras el entrenamiento?',
        options: [
          'Cada dimensión corresponde a una letra del alfabeto',
          'Tokens usados en contextos similares quedan geométricamente cerca',
          'Los vectores se ordenan alfabéticamente',
          'Todos los vectores tienen la misma dirección',
        ],
        answer: 1,
        explain: 'Nadie programa la semántica: emerge porque predecir bien el siguiente token obliga a representar parecido lo que se comporta parecido.',
      },
      {
        q: 'El embedding de entrada de "banco" es el mismo en cualquier frase. ¿Quién resuelve la ambigüedad?',
        options: [
          'El tokenizador, que crea banco₁ y banco₂',
          'Las capas de atención, que mezclan información del contexto en su representación',
          'Un diccionario de desambiguación',
          'El usuario, eligiendo el significado',
        ],
        answer: 1,
        explain: 'La representación se vuelve contextual capa a capa. A la salida del transformer, el vector de "banco" en cada frase es distinto.',
      },
      {
        q: '¿Para qué sirven miles de dimensiones en vez de 2?',
        options: [
          'Para que el modelo sea más lento y caro',
          'Para representar muchas relaciones distintas a la vez sin que entren en conflicto',
          'Para almacenar el texto original',
          'Son redundantes: con 3 bastaría',
        ],
        answer: 1,
        explain: 'Cada token participa en cientos de relaciones (categoría, tono, idioma, sintaxis…). En pocas dimensiones, acercarse a un vecino obliga a alejarse de otro.',
      },
    ]));

    root.append(recap([
      ['Significado = posición', 'Cada token es un punto; cerca = relacionado. El mapa se aprende, no se programa.'],
      ['Direcciones = relaciones', 'rey−hombre+mujer ≈ reina. La geometría codifica analogías.'],
      ['Estático → contextual', 'El embedding de entrada es fijo; la atención lo convierte en representación contextual.'],
      ['Dimensiones = capacidad', 'Miles de dimensiones permiten miles de relaciones simultáneas.'],
    ]));

    root.append(checkpoint(this, ctx));
    draw();
  },
};
