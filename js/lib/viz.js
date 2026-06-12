/* Utilidades de visualización: matemáticas de juguete, matrices de calor,
   escalas de color. Compartidas por los módulos de atención y sampling. */

import { h, clamp } from './dom.js';

/* ---------- Matemáticas ---------- */
export function softmax(arr, temp = 1) {
  const t = Math.max(temp, 1e-6);
  const m = Math.max(...arr);
  const exps = arr.map(x => Math.exp((x - m) / t));
  const s = exps.reduce((a, b) => a + b, 0);
  return exps.map(e => e / s);
}

export function dot(a, b) { return a.reduce((s, x, i) => s + x * b[i], 0); }

export function cosine(a, b) {
  const na = Math.hypot(...a), nb = Math.hypot(...b);
  if (na === 0 || nb === 0) return 0;
  return dot(a, b) / (na * nb);
}

export function matVec(M, v) { return M.map(row => dot(row, v)); }

/* ---------- Color ---------- */
export function heatColor(v, accent = [34, 211, 238]) {
  // v en [0,1] -> de panel oscuro a accent
  const t = clamp(v, 0, 1);
  const base = [22, 28, 42];
  const c = base.map((b, i) => Math.round(b + (accent[i] - b) * t));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export function hexToRgb(hex) {
  const m = hex.replace('#', '');
  return [0, 2, 4].map(i => parseInt(m.slice(i, i + 2), 16));
}

/* ---------- Matriz de calor interactiva ---------- */
export function heatMatrix({ rows, cols, values, accent = '#22d3ee', masked = null, fmtVal = v => v.toFixed(2), onHover = null, title = null }) {
  const rgb = hexToRgb(accent);
  const flat = values.flat().filter((_, idx) => !masked || !masked[Math.floor(idx / cols.length)][idx % cols.length]);
  const lo = Math.min(...flat), hi = Math.max(...flat);
  const norm = v => hi === lo ? 0.5 : (v - lo) / (hi - lo);

  const table = h('table', { class: 'matrix' },
    h('thead', {}, h('tr', {}, h('th'), cols.map(c => h('th', { scope: 'col' }, c)))),
    h('tbody', {}, rows.map((r, i) =>
      h('tr', {}, h('th', { class: 'rowh', scope: 'row' }, r),
        cols.map((c, j) => {
          const isMasked = masked?.[i]?.[j];
          const v = values[i][j];
          const td = h('td', {
            class: isMasked ? 'masked' : '',
            style: { background: isMasked ? '' : heatColor(norm(v), rgb) },
            title: isMasked ? 'enmascarado (futuro)' : `${r} → ${c}: ${fmtVal(v)}`,
          }, isMasked ? '—' : fmtVal(v));
          if (onHover) {
            td.addEventListener('mouseenter', () => onHover(i, j, v));
            td.addEventListener('mouseleave', () => onHover(null));
          }
          return td;
        })))));

  return h('div', { class: 'matrix-wrap' },
    title && h('div', { style: { textAlign: 'center', fontSize: '12px', color: 'var(--muted)', marginBottom: '6px', fontWeight: '600' } }, title),
    table);
}

/* ---------- Canvas helper con DPR ---------- */
export function makeCanvas(w, hgt, className = '') {
  const dpr = window.devicePixelRatio || 1;
  const c = document.createElement('canvas');
  c.width = w * dpr;
  c.height = hgt * dpr;
  c.style.width = `${w}px`;
  c.style.height = `${hgt}px`;
  if (className) c.className = className;
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  return [c, ctx];
}
