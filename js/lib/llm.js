/* Capa universal de proveedores de LLM.
   Una sola interfaz chat() para cuatro backends; el proveedor se elige en
   runtime y se persiste en localStorage. Diseño clave del proyecto:
   - El repo es idéntico en GitHub Pages y descargado.
   - Por defecto 'toy' (offline, sin instalar nada) → la app pública funciona para todos.
   - Quien descargue (o use WebGPU) puede conectar un modelo real sin tocar código.

   Backends:
   - toy    : no se gestiona aquí; los módulos tienen su mini-LM. isLive()===false.
   - webllm : modelos en el navegador vía WebGPU (import dinámico desde CDN, lazy).
   - ollama : API local nativa en http://localhost:11434.
   - openai : cualquier endpoint OpenAI-compatible (LM Studio, llama.cpp, vLLM, Groq, OpenAI…).

   La promesa de "cero dependencias" del core se mantiene: WebLLM solo se importa
   dinámicamente si el usuario lo elige; Ollama y OpenAI usan fetch nativo.
*/

const KEY = 'llmlab-llm-v1';

const DEFAULT = {
  provider: 'toy',                         // 'toy' | 'webllm' | 'ollama' | 'openai'
  ollamaUrl: 'http://localhost:11434',
  openaiUrl: 'http://localhost:1234/v1',   // LM Studio por defecto; cámbialo a tu endpoint
  apiKey: '',
  model: '',                               // modelo de ollama/openai elegido
  webllmModel: 'Llama-3.2-3B-Instruct-q4f16_1-MLC',
};

/* Modelos WebLLM recomendados (2–4B y un par ligeros). Corren íntegros en el navegador. */
export const WEBLLM_MODELS = [
  { id: 'Llama-3.2-1B-Instruct-q4f16_1-MLC', label: 'Llama 3.2 · 1B (ligero, ~0.9 GB)' },
  { id: 'Llama-3.2-3B-Instruct-q4f16_1-MLC', label: 'Llama 3.2 · 3B (recomendado, ~2.2 GB)' },
  { id: 'Qwen2.5-3B-Instruct-q4f16_1-MLC', label: 'Qwen 2.5 · 3B (~2.2 GB)' },
  { id: 'gemma-2-2b-it-q4f16_1-MLC', label: 'Gemma 2 · 2B (~1.6 GB)' },
  { id: 'Phi-3.5-mini-instruct-q4f16_1-MLC', label: 'Phi 3.5 mini · 3.8B (~2.6 GB)' },
];

/* Sugerencias de pull para Ollama (solo informativo en la UI). */
export const OLLAMA_SUGGESTIONS = ['llama3.2:3b', 'qwen2.5:3b', 'gemma2:2b', 'phi3.5'];

const PROVIDER_META = {
  toy: { name: 'Simulación', icon: '🎲', dot: '#94a1ba' },
  webllm: { name: 'Navegador (WebGPU)', icon: '🌐', dot: '#a78bfa' },
  ollama: { name: 'Ollama', icon: '🦙', dot: '#34d399' },
  openai: { name: 'OpenAI-compatible', icon: '🔌', dot: '#22d3ee' },
};

let cfg = load();
const listeners = new Set();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULT, ...JSON.parse(raw) };
  } catch (_) { /* sin storage: en memoria */ }
  return { ...DEFAULT };
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (_) { /* noop */ }
  listeners.forEach(fn => fn(cfg));
}

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function getConfig() { return { ...cfg }; }
export function setConfig(patch) { cfg = { ...cfg, ...patch }; save(); }
export function providerMeta(p = cfg.provider) { return PROVIDER_META[p]; }
export function isLive() { return cfg.provider !== 'toy'; }

export function statusLabel() {
  const m = PROVIDER_META[cfg.provider];
  if (cfg.provider === 'toy') return `${m.icon} Simulación`;
  if (cfg.provider === 'webllm') return `${m.icon} ${shortModel(cfg.webllmModel)}`;
  return `${m.icon} ${cfg.model || m.name}`;
}
export function statusDot() { return PROVIDER_META[cfg.provider].dot; }
function shortModel(id) { return id.replace(/-q4f16.*$/, '').replace(/-Instruct.*$/, ''); }

export function webgpuAvailable() { return typeof navigator !== 'undefined' && 'gpu' in navigator; }

/* ---------------- Listar modelos ---------------- */
export async function listModels(provider = cfg.provider, signal) {
  if (provider === 'ollama') {
    const r = await fetch(trim(cfg.ollamaUrl) + '/api/tags', { signal });
    if (!r.ok) throw new Error(`Ollama respondió ${r.status}`);
    const j = await r.json();
    return (j.models || []).map(m => m.name);
  }
  if (provider === 'openai') {
    const r = await fetch(trim(cfg.openaiUrl) + '/models', { signal, headers: authHeaders() });
    if (!r.ok) throw new Error(`Endpoint respondió ${r.status}`);
    const j = await r.json();
    return (j.data || []).map(m => m.id);
  }
  if (provider === 'webllm') return WEBLLM_MODELS.map(m => m.id);
  return [];
}

/* ---------------- Test de conexión ---------------- */
export async function testConnection(provider = cfg.provider) {
  try {
    if (provider === 'webllm') {
      if (!webgpuAvailable()) return { ok: false, detail: 'Este navegador no expone WebGPU. Usa Chrome o Edge recientes (o prueba Ollama).' };
      return { ok: true, detail: 'WebGPU disponible. Al generar por primera vez se descargará el modelo (una sola vez).' };
    }
    const models = await listModels(provider);
    if (!models.length) return { ok: false, detail: 'Conectó, pero no hay modelos. Descarga uno (p. ej. `ollama pull llama3.2:3b`).' };
    return { ok: true, detail: `Conectado · ${models.length} modelo(s) disponible(s).`, models };
  } catch (e) {
    return { ok: false, detail: hint(provider, e) };
  }
}

function hint(provider, e) {
  const msg = String(e.message || e);
  if (provider === 'ollama')
    return `No se pudo conectar a Ollama (${msg}). ¿Está corriendo? Si sirves la app desde otro puerto, arranca Ollama con CORS abierto:  OLLAMA_ORIGINS='*' ollama serve`;
  if (provider === 'openai')
    return `No se pudo conectar (${msg}). Revisa la URL base, que el servidor esté arriba y que permita CORS.`;
  return msg;
}

/* ---------------- Chat unificado (streaming) ----------------
   Devuelve el texto completo; va emitiendo tokens por onToken.
   onProgress se usa solo en webllm para el % de descarga del modelo. */
export async function chat({ messages, temperature = 0.7, top_p = 0.95, max_tokens = 512, signal, onToken, onProgress, onStats }) {
  const t0 = performance.now();
  switch (cfg.provider) {
    case 'ollama': return chatOllama({ messages, temperature, top_p, max_tokens, signal, onToken, onStats, t0 });
    case 'openai': return chatOpenAI({ messages, temperature, top_p, max_tokens, signal, onToken, onStats, t0 });
    case 'webllm': return chatWebLLM({ messages, temperature, top_p, max_tokens, onToken, onProgress, onStats, t0 });
    default: throw new Error('No hay un modelo real conectado (modo simulación).');
  }
}

async function chatOllama({ messages, temperature, top_p, max_tokens, signal, onToken, onStats, t0 }) {
  if (!cfg.model) throw new Error('Elige un modelo de Ollama primero.');
  const res = await fetch(trim(cfg.ollamaUrl) + '/api/chat', {
    method: 'POST', signal, headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: cfg.model, messages, stream: true, options: { temperature, top_p, num_predict: max_tokens } }),
  });
  if (!res.ok) throw new Error(`Ollama ${res.status}: ${(await res.text()).slice(0, 160)}`);
  let stats = null;
  const full = await readLines(res, line => {
    const j = JSON.parse(line);
    if (j.done) {
      stats = {
        model: j.model,
        promptTokens: j.prompt_eval_count ?? null,
        responseTokens: j.eval_count ?? null,
        wallMs: Math.round((performance.now() - t0)),
        tokPerSec: j.eval_count && j.eval_duration ? +(j.eval_count / (j.eval_duration / 1e9)).toFixed(1) : null,
        loadMs: j.load_duration ? Math.round(j.load_duration / 1e6) : null,
      };
    }
    return j.message?.content || '';
  }, onToken);
  if (stats) onStats?.(stats);
  return full;
}

async function chatOpenAI({ messages, temperature, top_p, max_tokens, signal, onToken, onStats, t0 }) {
  if (!cfg.model) throw new Error('Elige/escribe un modelo primero.');
  const res = await fetch(trim(cfg.openaiUrl) + '/chat/completions', {
    method: 'POST', signal,
    headers: { 'Content-Type': 'application/json', ...authHeaders() },
    body: JSON.stringify({ model: cfg.model, messages, temperature, top_p, max_tokens, stream: true, stream_options: { include_usage: true } }),
  });
  if (!res.ok) throw new Error(`API ${res.status}: ${(await res.text()).slice(0, 160)}`);
  let usage = null;
  const full = await readSSE(res, onToken, u => { usage = u; });
  if (usage && onStats) {
    const wallMs = Math.round(performance.now() - t0);
    onStats({
      model: cfg.model,
      promptTokens: usage.prompt_tokens ?? null,
      responseTokens: usage.completion_tokens ?? null,
      wallMs,
      tokPerSec: usage.completion_tokens ? +(usage.completion_tokens / (wallMs / 1000)).toFixed(1) : null,
      loadMs: null,
    });
  }
  return full;
}

/* Info real del modelo (Ollama): parámetros, capas/bloques, contexto, dimensión de embedding. */
export async function modelInfo() {
  if (cfg.provider !== 'ollama' || !cfg.model) return null;
  try {
    const r = await fetch(trim(cfg.ollamaUrl) + '/api/show', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: cfg.model }),
    });
    if (!r.ok) return null;
    const j = await r.json();
    const mi = j.model_info || {};
    const arch = mi['general.architecture'] || j.details?.family || '';
    const pick = suffix => { const k = Object.keys(mi).find(k => k.endsWith(suffix)); return k ? mi[k] : null; };
    return {
      model: cfg.model,
      family: j.details?.family || arch,
      paramSize: j.details?.parameter_size || (pick('.parameter_count') ? humanCount(pick('.parameter_count')) : null),
      quant: j.details?.quantization_level || null,
      layers: pick('.block_count'),
      context: pick('.context_length'),
      embeddingDim: pick('.embedding_length'),
    };
  } catch (_) { return null; }
}

/* Embedding real de un texto (Ollama). Devuelve {dim, vector}. */
export async function embed(text) {
  if (cfg.provider !== 'ollama' || !cfg.model) throw new Error('Embeddings reales requieren Ollama conectado.');
  const r = await fetch(trim(cfg.ollamaUrl) + '/api/embeddings', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model: cfg.model, prompt: text }),
  });
  if (!r.ok) throw new Error(`Ollama embeddings ${r.status}`);
  const j = await r.json();
  const v = j.embedding || [];
  return { dim: v.length, vector: v };
}

function humanCount(n) { n = +n; return n >= 1e9 ? (n / 1e9).toFixed(1) + 'B' : n >= 1e6 ? (n / 1e6).toFixed(0) + 'M' : String(n); }

/* ----- WebLLM: motor en el navegador, cargado bajo demanda ----- */
let _engine = null, _engineModel = null;

async function ensureEngine(onProgress) {
  if (!webgpuAvailable()) throw new Error('WebGPU no disponible en este navegador.');
  const webllm = await import('https://esm.run/@mlc-ai/web-llm');
  if (_engine && _engineModel === cfg.webllmModel) return _engine;
  if (_engine?.unload) { try { await _engine.unload(); } catch (_) {} }
  _engine = await webllm.CreateMLCEngine(cfg.webllmModel, {
    initProgressCallback: p => onProgress?.(p),
  });
  _engineModel = cfg.webllmModel;
  return _engine;
}

async function chatWebLLM({ messages, temperature, top_p, max_tokens, onToken, onProgress, onStats, t0 }) {
  const engine = await ensureEngine(onProgress);
  const stream = await engine.chat.completions.create({ messages, temperature, top_p, max_tokens, stream: true, stream_options: { include_usage: true } });
  let full = '', usage = null;
  for await (const chunk of stream) {
    const t = chunk.choices?.[0]?.delta?.content || '';
    if (t) { full += t; onToken?.(t); }
    if (chunk.usage) usage = chunk.usage;
  }
  if (usage && onStats) {
    const wallMs = Math.round(performance.now() - t0);
    onStats({ model: cfg.webllmModel, promptTokens: usage.prompt_tokens ?? null, responseTokens: usage.completion_tokens ?? null, wallMs, tokPerSec: usage.completion_tokens ? +(usage.completion_tokens / (wallMs / 1000)).toFixed(1) : null, loadMs: null });
  }
  return full;
}

/* Pre-cargar el modelo WebLLM (para mostrar progreso antes de chatear). */
export async function warmupWebLLM(onProgress) { await ensureEngine(onProgress); }

/* ---------------- helpers de streaming ---------------- */
async function readLines(res, parse, onToken) {
  const reader = res.body.getReader(); const dec = new TextDecoder();
  let buf = '', full = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let nl;
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
      if (!line) continue;
      try { const t = parse(line); if (t) { full += t; onToken?.(t); } } catch (_) { /* línea parcial */ }
    }
  }
  return full;
}

async function readSSE(res, onToken, onUsage) {
  const reader = res.body.getReader(); const dec = new TextDecoder();
  let buf = '', full = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let nl;
    while ((nl = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, nl).trim(); buf = buf.slice(nl + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') continue;
      try {
        const j = JSON.parse(data);
        const t = j.choices?.[0]?.delta?.content || '';
        if (t) { full += t; onToken?.(t); }
        if (j.usage) onUsage?.(j.usage);
      } catch (_) { /* keep-alive u otra cosa */ }
    }
  }
  return full;
}

function authHeaders() { return cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}; }
function trim(u) { return u.replace(/\/+$/, ''); }
