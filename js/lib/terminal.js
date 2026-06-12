/* Terminal/REPL estilo CLI para probar modelos.
   Salida monoespaciada que hace scroll y NUNCA corta el texto, prompt al pie.
   Usado por el modal global (openTerminalModal) y por los módulos (sampling, RAG). */

import { h, clear } from './dom.js';
import * as llm from './llm.js';

/* Terminal embebible. Devuelve el elemento con API: write/println/system/clearOut/setPrompt. */
export function terminal({ height = 280, prompt = '$', intro = null } = {}) {
  const out = h('div', { class: 'term-out', tabindex: '0' });
  if (intro) out.append(line('system', intro));
  const root = h('div', { class: 'term', style: { '--term-h': `${height}px` } }, out);

  function line(kind, text) {
    return h('div', { class: `term-line ${kind}` },
      kind === 'cmd' ? h('span', { class: 'term-prompt' }, prompt + ' ') : null,
      h('span', { class: 'term-text' }, text));
  }
  function scroll() { out.scrollTop = out.scrollHeight; }

  const api = {
    el: root, out,
    println(text, kind = 'out') { out.append(line(kind, text)); scroll(); },
    system(text) { api.println(text, 'system'); },
    cmd(text) { api.println(text, 'cmd'); },
    error(text) { api.println('✖ ' + text, 'err'); },
    /* abre una línea de streaming; devuelve fn(token) para ir escribiendo y .end() */
    stream(kind = 'out') {
      const span = h('span', { class: 'term-text' });
      const cursor = h('span', { class: 'term-cursor' });
      out.append(h('div', { class: `term-line ${kind}` }, span, cursor));
      scroll();
      const write = t => { span.textContent += t; scroll(); };
      write.end = () => cursor.remove();
      write.replace = t => { span.textContent = t; scroll(); };
      return write;
    },
    clearOut() { clear(out); },
  };
  return api;
}

/* REPL completo conectado al modelo: input + slider de temperatura + streaming.
   onNeedConnect: callback si no hay modelo (para abrir el panel de conexión). */
export function modelRepl({ height = 320, system = null, starter = '', temperature = 0.7, onNeedConnect = null } = {}) {
  const term = terminal({ height, prompt: '›', intro: 'Escribe un prompt y pulsa Enter (o ⏎). El texto hace scroll, no se corta.' });
  let temp = temperature;
  let busy = false;
  let controller = null;

  const input = h('textarea', { class: 'term-input', rows: '1', placeholder: llm.isLive() ? 'tu prompt…' : 'conecta un modelo para escribir…' });
  input.value = starter;
  autoGrow(input);
  input.addEventListener('input', () => autoGrow(input));
  input.addEventListener('keydown', e => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); }
  });

  const tempVal = h('span', { class: 'term-temp-val' }, temp.toFixed(2));
  const tempSlider = h('input', { type: 'range', min: '0', max: '2', step: '0.05', value: String(temp), class: 'term-temp' });
  tempSlider.addEventListener('input', () => { temp = tempSlider.valueAsNumber; tempVal.textContent = temp.toFixed(2); });

  const sendBtn = h('button', { class: 'term-send', onclick: () => send() }, '⏎');
  const stopBtn = h('button', { class: 'term-stop', style: { display: 'none' }, onclick: () => controller?.abort() }, '■ stop');

  async function send() {
    const text = input.value.trim();
    if (busy) return;
    if (!llm.isLive()) { term.error('No hay modelo conectado. Pulsa "Conectar un modelo".'); onNeedConnect?.(); return; }
    if (!text) return;
    term.cmd(text);
    input.value = ''; autoGrow(input);
    busy = true; sendBtn.disabled = true; stopBtn.style.display = '';
    controller = new AbortController();
    const messages = [];
    if (system) messages.push({ role: 'system', content: system });
    messages.push({ role: 'user', content: text });
    const write = term.stream('out');
    let got = false, stats = null;
    try {
      await llm.chat({
        messages, temperature: temp, max_tokens: 700, signal: controller.signal,
        onToken: t => { got = true; write(t); },
        onStats: s => { stats = s; },
        onProgress: p => { if (!got) write.replace(`⏳ ${p.text || 'cargando modelo'} ${p.progress ? Math.round(p.progress * 100) + '%' : ''}`); },
      });
      if (!got) write.replace('(respuesta vacía)');
      if (stats) term.system(statsLine(stats));
    } catch (e) {
      write.replace(controller.signal.aborted ? '⏹ detenido' : '✖ ' + e.message);
    } finally {
      write.end(); busy = false; sendBtn.disabled = false; stopBtn.style.display = 'none'; controller = null;
      input.focus();
    }
  }

  llm.subscribe(() => { input.placeholder = llm.isLive() ? 'tu prompt…' : 'conecta un modelo para escribir…'; });

  const bar = h('div', { class: 'term-bar' },
    h('label', { class: 'term-temp-wrap', title: 'temperatura' }, 'T', tempSlider, tempVal),
    h('button', { class: 'term-clear', onclick: () => term.clearOut() }, 'clear'),
    stopBtn,
  );
  const root = h('div', { class: 'term-repl' },
    term.el,
    h('div', { class: 'term-inputrow' }, input, sendBtn),
    bar);
  return { el: root, term, send, focus: () => input.focus() };
}

function autoGrow(ta) { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 140) + 'px'; }

function statsLine(s) {
  const parts = [];
  if (s.promptTokens != null) parts.push(`${s.promptTokens} tok entrada`);
  if (s.responseTokens != null) parts.push(`${s.responseTokens} tok salida`);
  if (s.tokPerSec != null) parts.push(`${s.tokPerSec} tok/s`);
  if (s.wallMs != null) parts.push(`${(s.wallMs / 1000).toFixed(1)}s`);
  if (s.loadMs) parts.push(`carga ${(s.loadMs / 1000).toFixed(1)}s`);
  return '▸ ' + (parts.join('  ·  ') || 'sin métricas') + (s.model ? `  ·  ${s.model}` : '');
}

/* Chips con la arquitectura REAL del modelo conectado (Ollama: /api/show). */
export function modelInfoChips() {
  const box = h('div', { class: 'model-info' });
  async function load() {
    if (!llm.isLive()) { box.replaceChildren(h('span', { class: 'mi-empty' }, 'Conecta un modelo para ver su arquitectura real.')); return; }
    box.replaceChildren(h('span', { class: 'mi-load' }, '⏳ leyendo arquitectura del modelo…'));
    const info = await llm.modelInfo();
    if (!info) { box.replaceChildren(h('span', { class: 'mi-empty' }, 'Arquitectura detallada disponible solo con Ollama (vía /api/show). El modelo actual está conectado y funciona.')); return; }
    const chips = [
      ['parámetros', info.paramSize],
      ['capas / bloques', info.layers],
      ['contexto', info.context ? Number(info.context).toLocaleString('es') + ' tok' : null],
      ['dim. embedding', info.embeddingDim],
      ['cuantización', info.quant],
      ['familia', info.family],
    ].filter(([, v]) => v != null && v !== '');
    box.replaceChildren(...chips.map(([k, v]) => h('div', { class: 'mi-chip' }, h('b', {}, String(v)), h('small', {}, k))));
  }
  load();
  llm.subscribe(load);
  return box;
}

/* Modal de terminal a pantalla casi completa: el "CLI" para probar el modelo libremente. */
let termOverlay = null;
export function openTerminalModal({ onConnect = null } = {}) {
  if (termOverlay) return;
  const repl = modelRepl({ height: 420, onNeedConnect: onConnect });
  const card = h('div', { class: 'term-modal-card', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Terminal de modelo' },
    h('div', { class: 'term-modal-head' },
      h('div', { class: 'term-modal-title' },
        h('span', { class: 'term-dot-r' }), h('span', { class: 'term-dot-y' }), h('span', { class: 'term-dot-g' }),
        h('span', { style: { marginLeft: '10px', fontFamily: 'var(--mono)', fontSize: '12.5px' } }, `llm-lab — ${llm.statusLabel()}`)),
      h('div', { style: { display: 'flex', gap: '8px' } },
        onConnect && h('button', { class: 'btn small', onclick: onConnect }, '🔌 Conectar'),
        h('button', { class: 'modal-x', 'aria-label': 'Cerrar', onclick: close }, '✕'))),
    repl.el);
  termOverlay = h('div', { class: 'modal-overlay', onclick: e => { if (e.target === termOverlay) close(); } }, card);
  document.body.append(termOverlay);
  document.addEventListener('keydown', onKey);
  setTimeout(() => repl.focus(), 50);
  function onKey(e) { if (e.key === 'Escape') close(); }
  function close() { document.removeEventListener('keydown', onKey); termOverlay?.remove(); termOverlay = null; }
}
