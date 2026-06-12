/* Modal "Conectar un modelo": elige proveedor, configura, prueba la conexión
   y manda un prompt de prueba en streaming. Persiste todo vía llm.setConfig. */

import { h, clear } from './dom.js';
import { btn, toast } from './components.js';
import * as llm from './llm.js';

let overlay = null;

export function openConnect() {
  if (overlay) return;
  const cfg = llm.getConfig();
  let provider = cfg.provider;

  const body = h('div', { class: 'connect-body' });
  const card = h('div', { class: 'modal-card', role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Conectar un modelo' },
    h('div', { class: 'modal-head' },
      h('h3', {}, '🔌 Conectar un modelo'),
      h('button', { class: 'modal-x', 'aria-label': 'Cerrar', onclick: close }, '✕')),
    h('p', { class: 'modal-sub' }, 'Por defecto la app usa una simulación offline. Conecta un modelo real para que los playgrounds (sampling, RAG…) generen de verdad. Tu elección se guarda en este navegador.'),
    providerPicker(),
    body,
  );
  overlay = h('div', { class: 'modal-overlay', onclick: e => { if (e.target === overlay) close(); } }, card);
  document.body.append(overlay);
  document.addEventListener('keydown', onKey);
  renderBody();

  function onKey(e) { if (e.key === 'Escape') close(); }

  function providerPicker() {
    const opts = [
      ['toy', '🎲', 'Simulación', 'Offline · siempre'],
      ['webllm', '🌐', 'Navegador', 'WebGPU · sin instalar'],
      ['ollama', '🦙', 'Ollama', 'Local · recomendado'],
      ['openai', '🔌', 'OpenAI-compat', 'LM Studio, etc.'],
    ];
    return h('div', { class: 'provider-grid' }, opts.map(([id, icon, name, sub]) =>
      h('button', {
        class: `provider-card ${provider === id ? 'active' : ''}`,
        onclick: e => { provider = id; card.querySelectorAll('.provider-card').forEach(c => c.classList.remove('active')); e.currentTarget.classList.add('active'); renderBody(); },
      }, h('span', { class: 'pc-icon' }, icon), h('b', {}, name), h('small', {}, sub))));
  }

  function field(label, inputEl, note) {
    return h('label', { class: 'connect-field' },
      h('span', {}, label), inputEl, note && h('small', {}, note));
  }

  function renderBody() {
    clear(body);
    const status = h('div', { class: 'connect-status' });

    if (provider === 'toy') {
      body.append(
        h('p', { class: 'connect-note' }, '🎲 Modo simulación: mini-modelos de juguete integrados. No requiere nada, funciona sin conexión y es lo que ve el público en GitHub Pages.'),
        saveRow(status, false));
      llm.setConfig({ provider: 'toy' });
      return;
    }

    if (provider === 'webllm') {
      const sel = h('select', { class: 'lab-input' },
        llm.WEBLLM_MODELS.map(m => h('option', { value: m.id, selected: m.id === cfg.webllmModel }, m.label)));
      sel.addEventListener('change', () => llm.setConfig({ webllmModel: sel.value }));
      const gpu = llm.webgpuAvailable();
      body.append(
        h('p', { class: 'connect-note' }, '🌐 El modelo corre dentro del navegador con WebGPU. Cero instalación y funciona incluso en la versión publicada. La primera vez descarga los pesos (1–3 GB) y se cachean.'),
        !gpu && h('div', { class: 'connect-warn' }, '⚠ Este navegador no expone WebGPU. Usa Chrome/Edge recientes, o elige Ollama.'),
        field('Modelo', sel, 'Modelos de 1–4B cuantizados (q4f16).'),
        h('div', { class: 'connect-row' },
          btn('⬇ Precargar modelo', () => warmup(status), 'small'),
          btn('💬 Probar', () => openTest(status), 'small primary')),
        status, saveRow(status, true));
      llm.setConfig({ provider: 'webllm' });
      return;
    }

    if (provider === 'ollama') {
      const url = h('input', { type: 'text', class: 'lab-input', value: cfg.ollamaUrl });
      const modelSel = h('select', { class: 'lab-input' }, h('option', {}, cfg.model || '— probar conexión para listar —'));
      url.addEventListener('change', () => llm.setConfig({ ollamaUrl: url.value }));
      modelSel.addEventListener('change', () => llm.setConfig({ model: modelSel.value }));
      body.append(
        h('p', { class: 'connect-note' }, '🦙 Instala Ollama y descarga un modelo pequeño, p. ej.: ',
          h('code', {}, 'ollama pull llama3.2:3b'), '. Si sirves la app en otro puerto, arranca Ollama con CORS: ',
          h('code', {}, "OLLAMA_ORIGINS='*' ollama serve")),
        field('URL de Ollama', url),
        field('Modelo', modelSel),
        h('div', { class: 'connect-row' },
          btn('🔄 Probar y listar modelos', () => probe(status, modelSel), 'small'),
          btn('💬 Probar generación', () => openTest(status), 'small primary')),
        suggest(llm.OLLAMA_SUGGESTIONS),
        status, saveRow(status, true));
      llm.setConfig({ provider: 'ollama' });
      return;
    }

    if (provider === 'openai') {
      const url = h('input', { type: 'text', class: 'lab-input', value: cfg.openaiUrl });
      const key = h('input', { type: 'password', class: 'lab-input', value: cfg.apiKey, placeholder: '(opcional para servidores locales)' });
      const modelInput = h('input', { type: 'text', class: 'lab-input', value: cfg.model, placeholder: 'p. ej. local-model, gpt-4o-mini…' });
      const modelSel = h('select', { class: 'lab-input', style: { display: 'none' } });
      url.addEventListener('change', () => llm.setConfig({ openaiUrl: url.value }));
      key.addEventListener('change', () => llm.setConfig({ apiKey: key.value }));
      modelInput.addEventListener('change', () => llm.setConfig({ model: modelInput.value }));
      modelSel.addEventListener('change', () => { modelInput.value = modelSel.value; llm.setConfig({ model: modelSel.value }); });
      body.append(
        h('p', { class: 'connect-note' }, '🔌 Cualquier endpoint compatible con la API de OpenAI: LM Studio (', h('code', {}, 'http://localhost:1234/v1'), '), llama.cpp ', h('code', {}, '--server'), ', vLLM, Groq, OpenAI…'),
        field('URL base', url, 'Debe terminar en /v1 en la mayoría de servidores.'),
        field('API key', key),
        field('Modelo', h('div', {}, modelInput, modelSel)),
        h('div', { class: 'connect-row' },
          btn('🔄 Listar modelos', () => probe(status, modelSel), 'small'),
          btn('💬 Probar generación', () => openTest(status), 'small primary')),
        status, saveRow(status, true));
      llm.setConfig({ provider: 'openai' });
      return;
    }
  }

  async function probe(status, modelSel) {
    setStatus(status, '⏳ Conectando…');
    const res = await llm.testConnection(provider);
    setStatus(status, (res.ok ? '✅ ' : '❌ ') + res.detail, res.ok);
    if (res.ok && res.models?.length) {
      clear(modelSel);
      modelSel.style.display = '';
      const cur = llm.getConfig().model;
      res.models.forEach(m => modelSel.append(h('option', { value: m, selected: m === cur }, m)));
      if (!cur || !res.models.includes(cur)) { modelSel.value = res.models[0]; llm.setConfig({ model: res.models[0] }); }
    }
  }

  async function warmup(status) {
    setStatus(status, '⏳ Descargando/cargando modelo… (puede tardar la primera vez)');
    try {
      await llm.warmupWebLLM(p => setStatus(status, `⏳ ${p.text || 'Cargando…'} ${p.progress ? Math.round(p.progress * 100) + '%' : ''}`));
      setStatus(status, '✅ Modelo listo en el navegador.', true);
    } catch (e) { setStatus(status, '❌ ' + e.message); }
  }

  function openTest(status) {
    setStatus(status, '');
    const input = h('input', { type: 'text', class: 'lab-input', value: '¿Qué es la atención en un transformer? Responde en una frase.' });
    const out = h('div', { class: 'connect-test-out' }, '…');
    const send = btn('Enviar ▶', async () => {
      out.textContent = '';
      let prog = '';
      try {
        await llm.chat({
          messages: [{ role: 'user', content: input.value }],
          temperature: 0.7, max_tokens: 200,
          onToken: t => { out.textContent += t; },
          onProgress: p => { prog = `${p.text || ''} ${p.progress ? Math.round(p.progress * 100) + '%' : ''}`; if (!out.textContent) out.textContent = '⏳ ' + prog; },
        });
        if (!out.textContent.trim()) out.textContent = '(respuesta vacía)';
      } catch (e) { out.textContent = '❌ ' + e.message; }
    }, 'small primary');
    setStatus(status, '');
    status.replaceChildren(h('div', { class: 'connect-test' },
      h('div', { class: 'connect-row' }, input, send), out));
  }

  function saveRow(status, showClose) {
    return h('div', { class: 'connect-save' },
      h('span', { class: 'connect-current' }, 'Activo: ', llm.statusLabel()),
      btn('Listo ✓', () => { toast(`${llm.statusLabel()} conectado`); close(); }, 'primary'));
  }

  function suggest(list) {
    return h('div', { class: 'connect-suggest' }, 'Modelos sugeridos: ',
      list.map(m => h('code', {}, m)).flatMap((c, i) => i ? [' · ', c] : [c]));
  }

  function setStatus(el, msg, ok) {
    if (!msg) { el.replaceChildren(); return; }
    el.replaceChildren(h('div', { class: `connect-statusline ${ok ? 'ok' : ''}` }, msg));
  }

  function close() {
    document.removeEventListener('keydown', onKey);
    overlay?.remove();
    overlay = null;
  }
}
