/* Detección de entorno: ¿corre en local (puede usar Ollama/servidores locales)
   o desplegado en la nube (GitHub Pages, donde no hay servidor de modelos)?
   Se usa para gatear las prácticas con modelos reales. */

export function isLocal() {
  if (typeof location === 'undefined') return true;
  const h = location.hostname || '';
  return h === 'localhost' || h === '127.0.0.1' || h === '0.0.0.0' || h === '' || h.endsWith('.local') || location.protocol === 'file:';
}

export function isDeployed() { return !isLocal(); }

export function envLabel() { return isLocal() ? 'Local' : 'Deployment (nube)'; }
