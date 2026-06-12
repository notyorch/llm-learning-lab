/* Glosario contextual: términos marcados en el contenido muestran
   un popover con definición al hacer clic o pasar el cursor. */

import { h } from './dom.js';

export const TERMS = {
  token: 'Unidad mínima de texto que procesa el modelo. Puede ser una palabra, un fragmento de palabra o un símbolo. El modelo nunca ve letras ni palabras: solo IDs de tokens.',
  embedding: 'Vector de números que representa un token. Tokens con significados parecidos terminan con vectores parecidos tras el entrenamiento.',
  vector: 'Lista ordenada de números. En LLMs, cada token se representa con un vector de cientos o miles de dimensiones.',
  logits: 'Puntuaciones crudas (sin normalizar) que el modelo asigna a cada token del vocabulario antes de aplicar softmax.',
  softmax: 'Función que convierte una lista de puntuaciones en una distribución de probabilidad: todos los valores entre 0 y 1 y suman 1.',
  atención: 'Mecanismo que permite a cada token "mirar" a otros tokens de la secuencia y decidir cuánta información tomar de cada uno.',
  query: 'Vector que representa "qué estoy buscando" desde la perspectiva de un token, en el mecanismo de atención.',
  key: 'Vector que representa "qué ofrezco" de cada token; se compara con las queries para calcular afinidad.',
  value: 'Vector con el contenido que realmente se transmite cuando un token recibe atención.',
  parámetro: 'Número ajustable del modelo (pesos y sesgos). GPT-3 tiene 175 mil millones; se aprenden durante el entrenamiento.',
  gradiente: 'Dirección y magnitud en la que cambiar cada parámetro para reducir la loss. Se calcula con backpropagation.',
  loss: 'Número que mide cuán equivocadas son las predicciones del modelo. Entrenar = minimizar la loss.',
  'cross-entropy': 'Loss estándar para next-token prediction: penaliza dar poca probabilidad al token correcto. Es −log p(token correcto).',
  overfitting: 'El modelo memoriza los datos de entrenamiento en vez de aprender patrones generales: loss de entrenamiento baja, loss de validación sube.',
  contexto: 'Ventana de tokens que el modelo puede "ver" a la vez. Lo que queda fuera no existe para el modelo.',
  temperatura: 'Parámetro de sampling que reescala los logits: T<1 concentra la probabilidad (más determinista), T>1 la aplana (más diverso).',
  'top-k': 'Estrategia de sampling: solo se consideran los k tokens más probables; el resto se descarta antes de muestrear.',
  'top-p': 'Sampling de núcleo: se consideran los tokens más probables hasta acumular probabilidad p (ej. 0.9); el conjunto cambia de tamaño según la confianza del modelo.',
  RLHF: 'Reinforcement Learning from Human Feedback: se entrena un modelo de recompensa con preferencias humanas y luego se optimiza el LLM contra él.',
  DPO: 'Direct Preference Optimization: alternativa a RLHF que optimiza directamente sobre pares de respuestas preferida/rechazada, sin modelo de recompensa explícito.',
  SFT: 'Supervised Fine-Tuning: ajustar el modelo con ejemplos de (instrucción → respuesta deseada) escritos o curados por humanos.',
  RAG: 'Retrieval-Augmented Generation: recuperar documentos relevantes y dárselos al modelo en el contexto, en vez de esperar que "lo sepa" de memoria.',
  alucinación: 'Salida fluida y segura pero factualmente falsa. El modelo genera el token más plausible, no el más verdadero.',
  cuantización: 'Reducir la precisión numérica de los pesos (ej. de 16 bits a 4 bits) para ahorrar memoria y acelerar inferencia, con pérdida pequeña de calidad.',
  'KV cache': 'Caché de los vectores Key y Value ya calculados, para no recomputar toda la secuencia en cada nuevo token generado.',
  throughput: 'Cantidad de trabajo por unidad de tiempo, ej. tokens/segundo o peticiones/minuto que sirve un sistema.',
  latencia: 'Tiempo que tarda en llegar la respuesta. En LLMs importan dos: tiempo al primer token (TTFT) y tiempo por token.',
  benchmark: 'Conjunto de pruebas estandarizado para medir capacidades de un modelo (MMLU, HumanEval…). Útil pero manipulable.',
  'fine-tuning': 'Continuar el entrenamiento de un modelo preentrenado con datos específicos para especializarlo.',
  transformer: 'Arquitectura de red neuronal basada en atención (Vaswani et al., 2017) que procesa todos los tokens en paralelo. Base de todos los LLMs modernos.',
  'layer norm': 'Normalización que reescala las activaciones de cada token para estabilizar el entrenamiento de redes profundas.',
  residual: 'Conexión que suma la entrada de un bloque a su salida (x + f(x)), permitiendo que el gradiente fluya en redes muy profundas.',
  BPE: 'Byte-Pair Encoding: algoritmo de tokenización que fusiona iterativamente los pares de símbolos más frecuentes del corpus para construir el vocabulario.',
  'masking causal': 'Máscara que impide que un token atienda a tokens futuros: garantiza que el modelo solo use el pasado para predecir.',
  MLP: 'Perceptrón multicapa (feed-forward): dos capas lineales con una no-linealidad en medio. Procesa cada token de forma independiente dentro del bloque transformer.',
  perplejidad: 'Métrica de modelado de lenguaje: exponencial de la cross-entropy media. Más baja = el modelo predice mejor el texto.',
  guardrails: 'Controles alrededor del modelo (validación de entrada/salida, filtros, políticas) que limitan comportamientos indeseados en producción.',
};

let pop = null;

function hidePop() {
  pop?.remove();
  pop = null;
}

function showPop(anchor, key) {
  hidePop();
  const def = TERMS[key];
  if (!def) return;
  pop = h('div', { class: 'glossary-pop', role: 'tooltip' }, h('b', {}, key), def);
  document.getElementById('popover-layer').append(pop);
  const r = anchor.getBoundingClientRect();
  const pw = pop.offsetWidth;
  let left = r.left + window.scrollX + r.width / 2 - pw / 2;
  left = Math.max(10, Math.min(left, window.scrollX + document.documentElement.clientWidth - pw - 10));
  pop.style.left = `${left}px`;
  pop.style.top = `${r.bottom + window.scrollY + 8}px`;
}

/* Crea un término de glosario: term('softmax') o term('la softmax', 'softmax') */
export function term(text, key = null) {
  key = key || text.toLowerCase();
  const el = h('span', { class: 'term', tabindex: '0', role: 'button', 'aria-label': `Definición de ${key}` }, text);
  el.addEventListener('mouseenter', () => showPop(el, key));
  el.addEventListener('mouseleave', hidePop);
  el.addEventListener('click', e => { e.stopPropagation(); pop ? hidePop() : showPop(el, key); });
  el.addEventListener('focus', () => showPop(el, key));
  el.addEventListener('blur', hidePop);
  return el;
}

document.addEventListener('click', hidePop);
document.addEventListener('scroll', hidePop, { passive: true });
