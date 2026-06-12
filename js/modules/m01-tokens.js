/* Módulo 1 — De texto a tokens: tokenizador subword interactivo de juguete. */

import { h } from '../lib/dom.js';
import { panel, dual, hero, insight, quiz, recap, checkpoint, simplified, segmented, hint, formula } from '../lib/components.js';
import { term } from '../lib/glossary.js';

/* ---------- Tokenizador de juguete (greedy longest-match, estilo WordPiece) ---------- */

const COMMON_WORDS = [
  'de', 'la', 'el', 'en', 'que', 'los', 'se', 'del', 'las', 'un', 'una', 'con', 'por', 'para', 'es',
  'al', 'lo', 'como', 'más', 'pero', 'le', 'ya', 'este', 'esta', 'entre', 'cuando', 'muy', 'sin',
  'sobre', 'también', 'hasta', 'hay', 'donde', 'desde', 'todo', 'nos', 'todos', 'uno', 'ni', 'eso',
  'yo', 'otro', 'otra', 'mucho', 'nada', 'poco', 'ella', 'algo', 'gato', 'perro', 'casa', 'hola',
  'mundo', 'datos', 'modelo', 'texto', 'cada', 'the', 'and', 'is', 'of', 'to', 'in', 'it', 'you',
];

const SUBWORDS = [
  'ización', 'amiento', 'imiento', 'ciones', 'mente', 'encia', 'ancia', 'idad', 'ista', 'ismo',
  'ción', 'sión', 'ando', 'iendo', 'ador', 'edor', 'able', 'ible', 'ante', 'aje', 'oso', 'osa',
  'ura', 'ero', 'era', 'ado', 'ada', 'ido', 'ida', 'token', 'program', 'aprend', 'entren',
  'comput', 'intelig', 'artific', 'transform', 'gener', 'estructur', 'resum', 'document', 'electr',
  'tion', 'ing', 'ed', 'er', 'es', 'os', 'as', 'an', 'ar', 'ir', 'al', 'or', 'on', 'en', 'in',
  'pre', 'des', 'dis', 'sub', 're', 'co', 'tra', 'ex', 'qu', 'ch', 'll', 'rr', 'ia', 'io', 'ue', 'ie',
];

const PALETTE = ['#22d3ee', '#fbbf24', '#a78bfa', '#34d399', '#fb7185', '#38bdf8', '#fb923c', '#e879f9', '#a3e635', '#2dd4bf'];

/* Tokeniza una palabra con greedy longest-match sobre el vocabulario dado. */
function tokenizeWord(word, vocabSet, maxLen) {
  const lower = word.toLowerCase();
  if (vocabSet.has(lower)) return [word];
  const out = [];
  let i = 0;
  while (i < lower.length) {
    let found = null;
    for (let len = Math.min(maxLen, lower.length - i); len >= 2; len--) {
      const piece = lower.slice(i, i + len);
      if (vocabSet.has(piece)) { found = word.slice(i, i + len); break; }
    }
    if (!found) found = word.slice(i, i + 1); // fallback: carácter suelto
    out.push(found);
    i += found.length;
  }
  return out;
}

/* Devuelve [{text, isWordStart}] para un texto completo. */
export function tokenize(text, level = 2) {
  const vocab = level === 0 ? [] : level === 1 ? COMMON_WORDS : [...COMMON_WORDS, ...SUBWORDS];
  const vocabSet = new Set(vocab);
  const maxLen = vocab.reduce((m, v) => Math.max(m, v.length), 1);
  const tokens = [];
  // separar en palabras / espacios / puntuación
  const parts = text.match(/[\p{L}\p{N}]+|[^\s\p{L}\p{N}]|\s+/gu) || [];
  for (const part of parts) {
    if (/^\s+$/.test(part)) continue; // los espacios van "pegados" al siguiente token, como en BPE real (simplificado)
    if (/^[\p{L}\p{N}]+$/u.test(part)) {
      const pieces = level === 0 ? part.split('') : tokenizeWord(part, vocabSet, maxLen);
      pieces.forEach((p, idx) => tokens.push({ text: p, wordStart: idx === 0 }));
    } else {
      tokens.push({ text: part, wordStart: true });
    }
  }
  return tokens;
}

function fakeId(s) {
  let hsh = 7;
  for (const c of s) hsh = (hsh * 31 + c.charCodeAt(0)) % 50257;
  return hsh;
}

function tokenChips(tokens, { showIds = false, withSpecial = false } = {}) {
  const chips = [];
  const mk = (text, i, special = false) => {
    const color = special ? '#fb7185' : PALETTE[i % PALETTE.length];
    return h('span', {
      class: 'tok',
      style: { borderColor: color, color, background: color + '14', animationDelay: `${Math.min(i * 25, 600)}ms` },
      title: special ? 'token especial' : `id ≈ ${fakeId(text.toLowerCase())}`,
    }, text + (showIds && !special ? ` · ${fakeId(text.toLowerCase())}` : ''));
  };
  if (withSpecial) chips.push(mk('<s>', 0, true));
  tokens.forEach((t, i) => chips.push(mk((t.wordStart && i > 0 ? '▁' : '') + t.text, i + 1)));
  if (withSpecial) chips.push(mk('</s>', tokens.length + 1, true));
  return h('div', { style: { lineHeight: '2.1', minHeight: '44px' } }, chips.length > (withSpecial ? 2 : 0) ? chips : h('span', { style: { color: 'var(--faint)' } }, 'Escribe algo arriba…'));
}

/* ---------- Módulo ---------- */

export default {
  icon: '🧩',
  title: 'De texto a tokens',
  lede: 'El modelo nunca ve letras ni palabras: ve números. La tokenización es la frontera entre tu mundo (texto) y el suyo (IDs). Y esa frontera explica costos, límites de contexto y varios comportamientos raros.',

  render(root, ctx) {
    root.append(hero(this));

    /* --- Explicación dual --- */
    root.append(panel({ icon: '✂️', title: '¿Por qué partir el texto en piezas?' },
      dual({
        intuition: h('div', {},
          h('p', {}, 'Imagina un diccionario con exactamente 50.000 fichas. Cada ficha es un ', term('token'), ': palabras frecuentes completas ("casa"), pedazos de palabras ("ción", "pre") y símbolos. Para procesar cualquier texto, el tokenizador lo reconstruye como un ', h('b', {}, 'mosaico de fichas existentes'), '.'),
          h('p', {}, 'Palabras comunes = 1 ficha. Palabras raras o inventadas = varias fichas pequeñas. Así el vocabulario es finito pero puede representar ', h('b', {}, 'cualquier'), ' texto, incluso "supercalifragilístico" o código.'),
        ),
        formal: h('div', {},
          h('p', {}, 'Los LLM usan típicamente ', term('BPE'), ' (Byte-Pair Encoding) o variantes (WordPiece, Unigram). BPE construye el vocabulario fusionando iterativamente el par de símbolos adyacentes más frecuente del corpus, hasta alcanzar el tamaño objetivo (p. ej. 50.257 en GPT-2, ~128k en modelos recientes).'),
          h('p', {}, 'Propiedades clave: (1) sin tokens "desconocidos" — todo byte es representable; (2) compresión: el español medio ronda ~1 token por cada 3–4 caracteres; (3) el vocabulario refleja el corpus: idiomas poco representados se fragmentan más y ', h('b', {}, 'cuestan más tokens por frase'), '.'),
          formula('texto &nbsp;→&nbsp; [t<sub>1</sub>, t<sub>2</sub>, …, t<sub>n</sub>] &nbsp;→&nbsp; [id<sub>1</sub>, id<sub>2</sub>, …, id<sub>n</sub>] , &nbsp; id<sub>i</sub> ∈ {0 … |V|−1}', 'El modelo solo recibe la lista de IDs. Las letras desaparecen aquí.'),
        ),
      }),
    ));

    /* --- Widget: tokenizador en vivo --- */
    const input = h('textarea', { class: 'lab-input', rows: '2', placeholder: 'Escribe aquí y mira cómo se fragmenta…' });
    input.value = 'La tokenización transforma electrodomésticos en fichas.';

    let level = 2, showIds = false, special = false;
    const out = h('div', {});
    const stats = h('div', { class: 'grid-3', style: { marginTop: '12px' } });

    function update() {
      const toks = tokenize(input.value, level);
      out.replaceChildren(tokenChips(toks, { showIds, withSpecial: special }));
      const chars = input.value.length;
      const words = (input.value.match(/[\p{L}\p{N}]+/gu) || []).length;
      stats.replaceChildren(
        h('div', { class: 'mini-card' }, h('h4', {}, 'Caracteres'), h('div', { class: 'big' }, chars)),
        h('div', { class: 'mini-card' }, h('h4', {}, 'Palabras'), h('div', { class: 'big' }, words)),
        h('div', { class: 'mini-card' }, h('h4', {}, 'Tokens'), h('div', { class: 'big', style: { color: 'var(--warn)' } }, toks.length + (special ? 2 : 0)),
          h('p', {}, chars ? `≈ ${(chars / Math.max(toks.length, 1)).toFixed(1)} caracteres/token` : '')),
      );
    }
    input.addEventListener('input', update);

    root.append(panel({
      icon: '⌨️', title: 'Laboratorio: tokeniza en vivo',
      sub: 'Escribe cualquier cosa. Prueba palabras raras ("electroencefalografista"), inglés, números, emojis. El símbolo ▁ marca inicio de palabra.',
    },
      simplified('tokenizador de juguete con vocabulario reducido — los reales usan BPE con 50k–200k entradas, misma mecánica'),
      input,
      h('div', { class: 'ctl-row', style: { marginTop: '12px' } },
        h('div', {},
          h('div', { style: { fontSize: '11px', color: 'var(--muted)', marginBottom: '5px' } }, 'Tamaño de vocabulario'),
          segmented(['Solo caracteres', 'Palabras comunes', 'Palabras + subwords'], i => { level = i; update(); }, 2)),
        h('label', { class: 'ctl-toggle', style: { cursor: 'pointer' } },
          h('input', { type: 'checkbox', style: { display: 'none' }, onchange: e => { showIds = e.target.checked; update(); } }),
          '🔢 Mostrar IDs'),
        h('label', { class: 'ctl-toggle', style: { cursor: 'pointer' } },
          h('input', { type: 'checkbox', style: { display: 'none' }, onchange: e => { special = e.target.checked; update(); } }),
          '⭐ Tokens especiales'),
      ),
      h('div', { class: 'stage', style: { display: 'block' } }, out),
      stats,
      insight('con vocabulario pequeño, el mismo texto necesita MÁS tokens. Por eso los modelos "piensan" mejor en idiomas bien representados en su vocabulario: la misma idea cabe en menos piezas y deja más espacio de ', term('contexto'), '.'),
    ));

    /* --- Tokens especiales --- */
    root.append(panel({
      icon: '⭐', title: 'Tokens especiales: la señalización del modelo',
      sub: 'Algunos IDs no representan texto, sino estructura.',
    },
      h('div', { class: 'grid-3' },
        h('div', { class: 'mini-card' }, h('h4', {}, '<s> / </s>'), h('p', {}, 'Inicio y fin de secuencia. Cuando el modelo genera </s> (o <|endoftext|>), deja de escribir. Es un token aprendido, como cualquier otro.')),
        h('div', { class: 'mini-card' }, h('h4', {}, '<|user|> <|assistant|>'), h('p', {}, 'Los chats se serializan con tokens de rol. "Conversación" es una ilusión construida sobre un único texto plano con marcadores.')),
        h('div', { class: 'mini-card' }, h('h4', {}, '[PAD] / herramientas'), h('p', {}, 'Relleno para igualar longitudes en batch, y en modelos modernos, marcadores para llamadas a herramientas y secciones de sistema.')),
      ),
    ));

    /* --- Mini reto --- */
    const TARGET = 16;
    const REQUIRED = ['resumen', 'json', 'fecha'];
    const retoInput = h('textarea', { class: 'lab-input', rows: '3' });
    retoInput.value = 'Hola, por favor, ¿serías tan amable de generarme un resumen del documento que te paso y me lo devuelves en formato JSON incluyendo también la fecha del documento? Muchas gracias.';
    const retoStatus = h('div', { style: { marginTop: '10px' } });
    const retoChips = h('div', {});

    function checkReto() {
      const toks = tokenize(retoInput.value, 2);
      const lower = retoInput.value.toLowerCase();
      const hasAll = REQUIRED.every(w => lower.includes(w));
      const ok = toks.length <= TARGET && hasAll;
      retoChips.replaceChildren(tokenChips(toks));
      retoStatus.replaceChildren(
        h('div', { class: 'mini-card', style: { borderColor: ok ? 'var(--good)' : 'var(--line-soft)' } },
          h('h4', {}, ok ? '🏆 ¡Reto superado!' : '🎯 Objetivo'),
          h('p', {},
            `Tokens: `, h('b', { style: { color: toks.length <= TARGET ? 'var(--good)' : 'var(--bad)' } }, String(toks.length)),
            ` / ${TARGET} máximo · Palabras obligatorias (resumen, JSON, fecha): `,
            h('b', { style: { color: hasAll ? 'var(--good)' : 'var(--bad)' } }, hasAll ? 'todas ✔' : 'faltan ✘'),
            ok ? ' — Acabas de hacer prompt-compression manual, una técnica real de reducción de costos.' : '')));
    }
    retoInput.addEventListener('input', checkReto);

    root.append(panel({
      icon: '🏋️', title: 'Mini reto: comprime el prompt',
      sub: `Cada token cuesta dinero y espacio de contexto. Reescribe este prompt en ≤ ${TARGET} tokens conservando las palabras "resumen", "JSON" y "fecha".`,
    }, retoInput, retoChips, retoStatus,
      hint('La cortesía es carísima en tokens. "Resumen del documento en JSON con fecha." sobra y basta. Las instrucciones telegráficas suelen funcionar igual de bien.'),
    ));

    /* --- Caso real --- */
    root.append(panel({ icon: '🌍', title: 'Esto explica cosas que ya viste' },
      h('div', { class: 'grid-2' },
        h('div', { class: 'mini-card' }, h('h4', {}, '🍓 ¿Cuántas R tiene "strawberry"?'), h('p', {}, 'El modelo no ve s-t-r-a-w-b-e-r-r-y; ve quizá 2 tokens opacos como [straw][berry]. Contar letras dentro de un token es como pedirte contar átomos en una silla: la unidad no es visible desde fuera.')),
        h('div', { class: 'mini-card' }, h('h4', {}, '💸 Pricing por token'), h('p', {}, 'Las APIs cobran por token de entrada y salida. Un prompt verboso en un sistema con millones de peticiones diarias es una decisión de costos: comprimir prompts del sistema es trabajo real de AI Engineer.')),
      ),
    ));

    /* --- Quiz --- */
    root.append(quiz(this.id, [
      {
        q: 'Una palabra inventada como "blursamiento" será tokenizada como…',
        options: [
          'Un token desconocido [UNK]',
          'Varios subwords pequeños que ya existen en el vocabulario',
          'Se rechaza el texto',
          'Un token nuevo que se añade al vocabulario',
        ],
        answer: 1,
        explain: 'BPE garantiza cobertura total: lo que no existe como pieza grande se reconstruye con piezas pequeñas (incluso bytes sueltos). El vocabulario es fijo tras el entrenamiento.',
      },
      {
        q: '¿Por qué un mismo prompt puede costar 30 tokens en inglés y 55 en un idioma poco representado?',
        options: [
          'Porque el modelo traduce internamente al inglés',
          'Porque el vocabulario BPE se construyó con un corpus dominado por inglés: sus palabras frecuentes tienen ficha propia y las del otro idioma se fragmentan',
          'Porque los caracteres no latinos pesan más bytes',
          'Es un error de la API',
        ],
        answer: 1,
        explain: 'El vocabulario refleja la frecuencia en el corpus de entrenamiento del tokenizador. Menos representación → más fragmentación → más tokens → más costo y menos contexto útil.',
      },
      {
        q: '¿Qué ve realmente el modelo tras la tokenización?',
        options: [
          'Las palabras en minúsculas',
          'Una secuencia de IDs enteros',
          'Las letras una a una',
          'Un árbol sintáctico',
        ],
        answer: 1,
        explain: 'Solo enteros. Todo el "significado" tendrá que reconstruirse a partir de esos IDs — ese es exactamente el trabajo de los embeddings (siguiente módulo).',
      },
    ]));

    root.append(recap([
      ['Vocabulario finito, cobertura total', 'Palabras frecuentes = 1 ficha; raras = mosaico de subwords. Nunca hay "desconocido".'],
      ['Tokens = costo y contexto', 'Se factura y se limita por tokens, no por palabras. Comprimir prompts es ingeniería real.'],
      ['El modelo ve IDs, no letras', 'De ahí que contar letras o hacer juegos de palabras le cueste tanto.'],
      ['BPE refleja su corpus', 'Idiomas y dominios poco representados se fragmentan más.'],
    ]));

    root.append(checkpoint(this, ctx));
  },
};
