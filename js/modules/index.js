/* Registro de módulos: orden pedagógico, identidad visual por módulo
   (acento propio, icono) y agrupación para el sidebar. */

import m00 from './m00-mapa.js';
import m01 from './m01-tokens.js';
import m02 from './m02-embeddings.js';
import m03 from './m03-posicion.js';
import m04 from './m04-atencion.js';
import m05 from './m05-multihead.js';
import m06 from './m06-bloque.js';
import m07 from './m07-sampling.js';
import m08 from './m08-entrenamiento.js';
import m09 from './m09-escala.js';
import m10 from './m10-alineacion.js';
import m11 from './m11-rag.js';
import m12 from './m12-limites.js';
import m13 from './m13-produccion.js';
import m14 from './m14-evaluacion.js';
import m15 from './m15-talleres.js';

const ACCENTS = [
  '#22d3ee', '#fbbf24', '#a78bfa', '#34d399', '#fb7185',
  '#38bdf8', '#fb923c', '#a3e635', '#e879f9', '#2dd4bf',
  '#f472b6', '#4ade80', '#facc15', '#60a5fa', '#f87171', '#fb923c',
];

export const MODULES = [m00, m01, m02, m03, m04, m05, m06, m07, m08, m09, m10, m11, m12, m13, m14, m15]
  .map((m, i) => ({
    ...m,
    n: i,
    id: `m${String(i).padStart(2, '0')}`,
    accent: ACCENTS[i],
    accentSoft: ACCENTS[i] + '24',
  }));

export const GROUPS = [
  { label: 'Fundamentos', modules: [0, 1, 2, 3] },
  { label: 'El transformer por dentro', modules: [4, 5, 6, 7] },
  { label: 'Entrenamiento y alineación', modules: [8, 9, 10] },
  { label: 'Mundo real', modules: [11, 12, 13] },
  { label: 'Evaluación y práctica', modules: [14, 15] },
];
