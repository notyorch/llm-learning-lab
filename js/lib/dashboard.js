/* Dashboard / catálogo: portada desde donde se entra a cada módulo como si
   fuera una página independiente. */

import { h } from './dom.js';
import * as state from './state.js';
import { btn } from './components.js';
import { openConnect } from './connect.js';
import { openTerminalModal } from './terminal.js';
import { MODULES, GROUPS } from '../modules/index.js';

export function renderDashboard(root) {
  document.documentElement.style.setProperty('--accent', '#ffffff');
  document.documentElement.style.setProperty('--accent-soft', 'rgba(255,255,255,.10)');
  document.title = 'LLM Lab — aprende cómo funciona un LLM, tocándolo';

  const done = state.completedCount();
  const pct = Math.round((done / MODULES.length) * 100);
  const guided = state.getMode() === 'guiada';
  const firstIncomplete = MODULES.findIndex(m => !state.isComplete(m.id));

  const dash = h('div', { class: 'dash' },
    h('div', { class: 'dash-hero' },
      h('div', { class: 'eyebrow' }, 'LLM LAB · laboratorio interactivo'),
      h('h1', {}, 'Aprende cómo funciona un LLM, tocándolo'),
      h('p', {}, 'De “¿qué es un token?” a diseñar sistemas en producción. ', MODULES.length, ' módulos con widgets, simulaciones y modelos reales. Elige por dónde empezar.'),
      h('div', { class: 'dash-actions' },
        btn(done === 0 ? '▶ Empezar el curso' : '▶ Continuar', () => { location.hash = `#/m/${Math.max(0, firstIncomplete)}`; }, 'primary'),
        btn('⌨ Terminal de modelo', () => openTerminalModal({ onConnect: openConnect })),
        btn('🔌 Conectar un modelo', openConnect)),
      h('div', { class: 'dash-progress' },
        h('div', { class: 'pl' }, h('span', {}, 'Tu progreso'), h('span', {}, `${done}/${MODULES.length} · ${pct}%`)),
        h('div', { class: 'gp-track' }, h('div', { class: 'gp-fill', style: { width: `${pct}%` } })))),
  );

  for (const group of GROUPS) {
    dash.append(h('div', { class: 'dash-group' }, group.label));
    const grid = h('div', { class: 'dash-grid' });
    for (const n of group.modules) {
      const m = MODULES[n];
      const isDone = state.isComplete(m.id);
      const locked = guided && firstIncomplete !== -1 && n > firstIncomplete;
      const card = h('button', {
        class: `course-card ${locked ? 'locked' : ''}`,
        style: { '--cc': m.accent },
        onclick: () => {
          if (locked) { import('./components.js').then(c => c.toast('🔒 Ruta guiada: completa los anteriores o cambia a modo Explorar')); return; }
          location.hash = `#/m/${n}`;
        },
      },
        h('div', { class: 'cc-top' },
          h('span', { class: 'cc-num' }, `MÓDULO ${String(m.n).padStart(2, '0')}`),
          h('span', { class: 'cc-ico' }, m.icon)),
        h('h3', {}, m.title),
        h('p', {}, shorten(m.lede, 130)),
        h('div', { class: 'cc-foot' },
          locked ? h('span', {}, '🔒 Bloqueado en ruta guiada')
            : isDone ? h('span', { class: 'cc-status done' }, '✓ Completado')
              : h('span', {}, 'Entrar →')));
      grid.append(card);
    }
    dash.append(grid);
  }

  root.append(dash);
}

function shorten(s, n) { return s.length > n ? s.slice(0, n).replace(/\s+\S*$/, '') + '…' : s; }
