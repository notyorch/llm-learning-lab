/* Chat integrado en el canvas para probar el modelo conectado.
   Estética alineada con la UI principal (no terminal), markdown en las
   respuestas, streaming, multi-turno y métricas reales por mensaje. */

import { h, clear } from './dom.js';
import * as llm from './llm.js';
import { mdToHtml } from './markdown.js';
import { btn } from './components.js';

/* Panel de chat embebible. opts: { system, starter, height, showTemp, temperature } */
export function chatPanel({ system = null, starter = '', height = 340, showTemp = false, temperature = 0.7, onNeedConnect = null } = {}) {
  const messages = [];                 // historial multi-turno (sin el system)
  let temp = temperature;
  let busy = false, controller = null;

  const log = h('div', { class: 'chat-log', style: { '--chat-h': `${height}px` } });
  const empty = h('div', { class: 'chat-empty' });

  const input = h('textarea', { class: 'chat-input', rows: '1', placeholder: 'Escribe un mensaje…' });
  input.value = starter;
  autoGrow(input);
  input.addEventListener('input', () => autoGrow(input));
  input.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });

  const sendBtn = h('button', { class: 'chat-send', title: 'Enviar (Enter)', onclick: () => send() }, '↑');
  const stopBtn = h('button', { class: 'chat-stop', style: { display: 'none' }, onclick: () => controller?.abort() }, '■');

  const tempVal = h('span', { class: 'chat-temp-val' }, temp.toFixed(2));
  const tempSlider = h('input', { type: 'range', min: '0', max: '2', step: '0.05', value: String(temp), class: 'chat-temp' });
  const paintTemp = () => tempSlider.style.setProperty('--fill', `${(tempSlider.valueAsNumber / 2) * 100}%`);
  tempSlider.addEventListener('input', () => { temp = tempSlider.valueAsNumber; tempVal.textContent = temp.toFixed(2); paintTemp(); });
  paintTemp();

  const bar = h('div', { class: 'chat-bar' },
    showTemp ? h('label', { class: 'chat-temp-wrap', title: 'temperatura' }, 'T', tempSlider, tempVal) : h('span'),
    h('button', { class: 'chat-clear', onclick: () => { messages.length = 0; clear(log); renderEmpty(); } }, 'limpiar'),
    stopBtn);

  function renderEmpty() {
    clear(empty);
    if (!llm.isLive()) {
      empty.append(
        h('p', {}, '💬 Conecta un modelo para chatear y ver sus respuestas en markdown, con métricas reales.'),
        btn('🔌 Conectar un modelo', () => onNeedConnect?.(), 'small primary'));
      empty.style.display = '';
      input.disabled = true; sendBtn.disabled = true;
    } else {
      empty.style.display = log.children.length ? 'none' : '';
      empty.append(h('p', {}, `Conectado a ${llm.statusLabel()}. Escribe abajo para empezar.`));
      input.disabled = false; sendBtn.disabled = false;
    }
  }

  function bubble(role) {
    const md = h('div', { class: 'chat-md' });
    const meta = h('div', { class: 'chat-meta' });
    log.append(h('div', { class: `chat-msg ${role}` }, h('div', { class: 'chat-bubble' }, md, meta)));
    scroll();
    return { md, meta };
  }
  function scroll() { log.scrollTop = log.scrollHeight; }

  async function send() {
    if (busy || !llm.isLive()) { if (!llm.isLive()) onNeedConnect?.(); return; }
    const text = input.value.trim();
    if (!text) return;
    empty.style.display = 'none';
    const u = bubble('user'); u.md.textContent = text; u.meta.remove();
    messages.push({ role: 'user', content: text });
    input.value = ''; autoGrow(input);

    const a = bubble('assistant');
    a.md.innerHTML = '<span class="chat-typing">▍</span>';
    busy = true; sendBtn.disabled = true; stopBtn.style.display = '';
    controller = new AbortController();

    const wire = system ? [{ role: 'system', content: system }, ...messages] : [...messages];
    let raw = '', pending = false, stats = null;
    const flush = () => { a.md.innerHTML = mdToHtml(raw) || '<span class="chat-typing">▍</span>'; pending = false; scroll(); };

    try {
      await llm.chat({
        messages: wire, temperature: temp, max_tokens: 900, signal: controller.signal,
        onToken: t => { raw += t; if (!pending) { pending = true; requestAnimationFrame(flush); } },
        onStats: s => { stats = s; },
        onProgress: p => { if (!raw) a.md.innerHTML = `<span class="chat-load">⏳ ${esc(p.text || 'cargando modelo')} ${p.progress ? Math.round(p.progress * 100) + '%' : ''}</span>`; },
      });
      a.md.innerHTML = mdToHtml(raw) || '<em>(respuesta vacía)</em>';
      messages.push({ role: 'assistant', content: raw });
      if (stats) a.meta.textContent = statsLine(stats);
    } catch (e) {
      a.md.innerHTML = controller.signal.aborted ? '<em>⏹ detenido</em>' : `<span class="chat-err">✖ ${esc(e.message)}</span>`;
    } finally {
      busy = false; sendBtn.disabled = false; stopBtn.style.display = 'none'; controller = null;
      input.focus();
    }
  }

  llm.subscribe(renderEmpty);
  renderEmpty();

  const root = h('div', { class: 'chat' },
    h('div', { class: 'chat-log-wrap' }, log, empty),
    h('div', { class: 'chat-inputrow' }, input, sendBtn),
    bar);
  return { el: root, focus: () => input.focus() };
}

/* Chips con arquitectura real del modelo (Ollama /api/show). */
export function modelInfoChips() {
  const box = h('div', { class: 'model-info' });
  async function load() {
    if (!llm.isLive()) { box.replaceChildren(h('span', { class: 'mi-empty' }, 'Conecta un modelo para ver su arquitectura real.')); return; }
    box.replaceChildren(h('span', { class: 'mi-load' }, '⏳ leyendo arquitectura del modelo…'));
    const info = await llm.modelInfo();
    if (!info) { box.replaceChildren(h('span', { class: 'mi-empty' }, 'Arquitectura detallada solo con Ollama (vía /api/show). El modelo está conectado y funciona.')); return; }
    const chips = [
      ['parámetros', info.paramSize], ['capas / bloques', info.layers],
      ['contexto', info.context ? Number(info.context).toLocaleString('es') + ' tok' : null],
      ['dim. embedding', info.embeddingDim], ['cuantización', info.quant], ['familia', info.family],
    ].filter(([, v]) => v != null && v !== '');
    box.replaceChildren(...chips.map(([k, v]) => h('div', { class: 'mi-chip' }, h('b', {}, String(v)), h('small', {}, k))));
  }
  load(); llm.subscribe(load);
  return box;
}

/* Modal de chat (acceso rápido global). */
let overlay = null;
export function openChatModal({ onConnect = null } = {}) {
  if (overlay) return;
  const panel = chatPanel({ height: 440, showTemp: true, onNeedConnect: onConnect });
  const card = h('div', { class: 'modal-card', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Chat con el modelo', style: { width: 'min(720px, 100%)' } },
    h('div', { class: 'modal-head' },
      h('h3', {}, '💬 Probar el modelo'),
      h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center' } },
        onConnect && btn('🔌 Conectar', onConnect, 'small'),
        h('button', { class: 'modal-x', 'aria-label': 'Cerrar', onclick: close }, '✕'))),
    h('p', { class: 'modal-sub' }, 'Conectado a ', llm.statusLabel(), ' · respuestas en markdown, con métricas reales.'),
    panel.el);
  overlay = h('div', { class: 'modal-overlay', onclick: e => { if (e.target === overlay) close(); } }, card);
  document.body.append(overlay);
  document.addEventListener('keydown', onKey);
  setTimeout(() => panel.focus(), 40);
  function onKey(e) { if (e.key === 'Escape') close(); }
  function close() { document.removeEventListener('keydown', onKey); overlay?.remove(); overlay = null; }
}

function autoGrow(ta) { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 130) + 'px'; }
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
function statsLine(s) {
  const p = [];
  if (s.promptTokens != null) p.push(`${s.promptTokens} tok in`);
  if (s.responseTokens != null) p.push(`${s.responseTokens} tok out`);
  if (s.tokPerSec != null) p.push(`${s.tokPerSec} tok/s`);
  if (s.wallMs != null) p.push(`${(s.wallMs / 1000).toFixed(1)}s`);
  return '▸ ' + p.join(' · ') + (s.model ? ` · ${s.model}` : '');
}
