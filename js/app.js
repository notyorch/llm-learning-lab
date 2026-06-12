/* Shell de la aplicación: router por hash, sidebar con mapa de progreso,
   topbar con progreso global y badges, modos guiada/explorar. */

import { h, clear } from './lib/dom.js';
import * as state from './lib/state.js';
import { toast, announceBadges } from './lib/components.js';
import * as llm from './lib/llm.js';
import { openConnect } from './lib/connect.js';
import { openChatModal } from './lib/chat.js';
import { renderDashboard } from './lib/dashboard.js';
import { MODULES, GROUPS } from './modules/index.js';

const appEl = document.getElementById('app');

const sidebar = document.getElementById('sidebar');
const topbar = document.getElementById('topbar');
const view = document.getElementById('view');

let current = null;

/* ---------- Sidebar ---------- */
function renderSidebar() {
  clear(sidebar);
  sidebar.append(
    h('button', {
      class: 'brand', style: { background: 'none', border: 0, cursor: 'pointer', width: '100%', textAlign: 'left' },
      onclick: () => { location.hash = '#/'; },
      title: 'Ir al inicio',
    },
      h('div', { class: 'logo' }, 'λ'),
      h('div', {},
        h('h1', {}, 'LLM Lab'),
        h('small', {}, 'aprende LLMs tocándolos'))),
    h('button', { class: `nav-item ${current === null ? 'active' : ''}`, onclick: () => { location.hash = '#/'; } },
      h('span', { class: 'dot' }, '⌂'), h('span', { style: { flex: '1' } }, 'Inicio / Dashboard')),
    modeSwitch(),
  );

  const firstIncomplete = MODULES.findIndex(m => !state.isComplete(m.id));
  const guided = state.getMode() === 'guiada';

  for (const group of GROUPS) {
    sidebar.append(h('div', { class: 'nav-group-label' }, group.label));
    for (const n of group.modules) {
      const m = MODULES[n];
      const done = state.isComplete(m.id);
      // En modo guiada se puede entrar al primer módulo no completado y anteriores;
      // los posteriores se ven bloqueados (con pista, no muro).
      const locked = guided && firstIncomplete !== -1 && n > firstIncomplete;
      const item = h('button', {
        class: `nav-item ${current === n ? 'active' : ''} ${locked ? 'locked' : ''}`,
        style: { '--item-accent': m.accent },
        onclick: () => {
          if (locked) {
            toast(`🔒 Ruta guiada: completa "${MODULES[firstIncomplete].title}" primero (o cambia a modo Explorar)`);
            return;
          }
          location.hash = `#/m/${n}`;
        },
      },
        h('span', { class: 'dot' }, String(m.n)),
        h('span', { style: { flex: '1', minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, m.title),
        done ? h('span', { class: 'check' }, '✔') : locked ? h('span', { class: 'lock' }, '🔒') : null,
      );
      sidebar.append(item);
    }
  }
}

function modeSwitch() {
  const mk = (label, mode) => h('button', {
    class: state.getMode() === mode ? 'active' : '',
    onclick: () => { state.setMode(mode); renderSidebar(); toast(mode === 'guiada' ? '🧭 Modo ruta guiada' : '🗺 Modo explorar: todo desbloqueado'); },
  }, label);
  return h('div', { class: 'mode-switch', role: 'tablist' }, mk('🧭 Ruta guiada', 'guiada'), mk('🗺 Explorar', 'explorar'));
}

/* ---------- Topbar ---------- */
function renderTopbar() {
  clear(topbar);
  const m = MODULES[current];
  const pct = Math.round((state.completedCount() / MODULES.length) * 100);

  topbar.append(
    h('nav', { class: 'crumbs', 'aria-label': 'breadcrumb' },
      h('button', { style: { background: 'none', border: 0, color: 'var(--muted)', cursor: 'pointer', font: 'inherit', padding: 0 }, onclick: () => { location.hash = '#/'; } }, 'LLM Lab'),
      m && h('span', { class: 'sep' }, '›'),
      m && h('span', {}, `Módulo ${m.n}`),
      m && h('span', { class: 'sep' }, '›'),
      h('span', { class: 'here' }, m ? m.title : 'Dashboard')),
    h('div', { class: 'global-progress' },
      h('button', {
        class: 'term-btn', title: 'Probar el modelo en un chat',
        onclick: () => openChatModal({ onConnect: openConnect }),
      }, '💬 Probar modelo'),
      h('button', {
        class: 'connect-btn', title: 'Conectar un modelo real (Ollama, navegador, OpenAI-compatible)',
        onclick: openConnect,
      }, h('span', { class: 'connect-dot', style: { background: llm.statusDot() } }), llm.statusLabel()),
      h('div', { class: 'badge-tray' },
        state.BADGES.map(b => h('span', {
          class: `badge-pill ${state.earnedBadges().includes(b.id) ? 'earned' : ''}`,
          title: `${b.name}: ${b.desc}`,
        }, b.icon))),
      h('span', { class: 'label' }, `${state.completedCount()}/${MODULES.length} módulos`),
      h('div', { class: 'gp-track' }, h('div', { class: 'gp-fill', style: { width: `${pct}%` } }))),
  );
}

/* ---------- Router ---------- */
function route() {
  const match = location.hash.match(/#\/m\/(\d+)/);

  if (!match) {
    // Portada / dashboard: sin sidebar ni topbar
    current = null;
    appEl.classList.add('dash-mode');
    clear(view);
    renderDashboard(view);
    window.scrollTo({ top: 0, behavior: 'instant' });
    view.focus({ preventScroll: true });
    return;
  }
  appEl.classList.remove('dash-mode');

  let n = parseInt(match[1], 10);
  if (isNaN(n) || n < 0 || n >= MODULES.length) n = 0;
  current = n;

  const m = MODULES[n];
  state.visit(m.id);
  document.documentElement.style.setProperty('--accent', m.accent);
  document.documentElement.style.setProperty('--accent-soft', m.accentSoft);
  document.title = `${m.n}. ${m.title} — LLM Lab`;

  clear(view);
  const ctx = {
    prev: MODULES[n - 1] || null,
    next: MODULES[n + 1] || null,
    onComplete: () => {
      const earned = state.checkBadges(MODULES.length);
      announceBadges(earned);
      renderSidebar();
      renderTopbar();
    },
  };
  m.render(view, ctx);
  renderSidebar();
  renderTopbar();
  view.scrollTop = 0;
  window.scrollTo({ top: 0, behavior: 'instant' });
  view.focus({ preventScroll: true });
}

window.addEventListener('hashchange', route);
state.subscribe(() => renderTopbar());
llm.subscribe(() => renderTopbar());
route();
