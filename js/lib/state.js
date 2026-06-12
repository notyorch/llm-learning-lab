/* Estado global: progreso, quizzes, badges y modo de navegación.
   Persistido en localStorage; la app funciona igual si el storage falla. */

const KEY = 'llmlab-v1';

const defaults = () => ({
  mode: 'guiada',           // 'guiada' | 'explorar'
  modules: {},              // id -> { visited, completed, quiz: {score,total}, exam? }
  badges: [],               // ids de badges ganados
  checks: {},               // id de criterio de rúbrica -> bool
});

let data = load();
const listeners = new Set();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...defaults(), ...JSON.parse(raw) };
  } catch (_) { /* storage no disponible: seguimos en memoria */ }
  return defaults();
}

function save() {
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (_) { /* noop */ }
  listeners.forEach(fn => fn(data));
}

export function subscribe(fn) { listeners.add(fn); return () => listeners.delete(fn); }

function mod(id) {
  if (!data.modules[id]) data.modules[id] = { visited: false, completed: false, quiz: null };
  return data.modules[id];
}

export function visit(id) { mod(id).visited = true; save(); }

export function complete(id) {
  if (mod(id).completed) return false;
  mod(id).completed = true;
  save();
  return true;
}

export function isComplete(id) { return !!data.modules[id]?.completed; }
export function quizResult(id) { return data.modules[id]?.quiz || null; }

export function setQuiz(id, score, total) {
  mod(id).quiz = { score, total };
  save();
}

export function setExam(result) {
  mod('m14').exam = result;
  save();
}
export function examResult() { return data.modules.m14?.exam || null; }

export function completedCount() {
  return Object.values(data.modules).filter(m => m.completed).length;
}

export function getMode() { return data.mode; }
export function setMode(m) { data.mode = m; save(); }

/* ----- Rúbricas de talleres (checklist persistente) ----- */
export function getCheck(id) { return !!data.checks?.[id]; }
export function setCheck(id, v) { data.checks = data.checks || {}; data.checks[id] = !!v; save(); }
export function countChecks(ids) { return ids.filter(id => getCheck(id)).length; }

/* ----- Badges ----- */
export const BADGES = [
  { id: 'first',   icon: '🔬', name: 'Primer experimento', desc: 'Completaste tu primer módulo.' },
  { id: 'attn',    icon: '🧲', name: 'Atención dominada', desc: 'Quiz de self-attention perfecto.' },
  { id: 'half',    icon: '⚗️', name: 'Medio laboratorio', desc: 'Completaste la mitad de los módulos.' },
  { id: 'all',     icon: '🏆', name: 'Laboratorio completo', desc: 'Completaste todos los módulos.' },
  { id: 'exam',    icon: '🎓', name: 'AI Engineer en ruta', desc: 'Aprobaste la evaluación final.' },
];

export function earnedBadges() { return data.badges; }

export function checkBadges(totalModules) {
  const earned = [];
  const has = id => data.badges.includes(id);
  const give = id => { if (!has(id)) { data.badges.push(id); earned.push(BADGES.find(b => b.id === id)); } };

  const done = completedCount();
  if (done >= 1) give('first');
  if (done >= Math.ceil(totalModules / 2)) give('half');
  if (done >= totalModules) give('all');
  const q4 = quizResult('m04');
  if (q4 && q4.score === q4.total) give('attn');
  const ex = examResult();
  if (ex && ex.score / ex.total >= 0.7) give('exam');

  if (earned.length) save();
  return earned;
}

export function resetAll() {
  data = defaults();
  save();
}
