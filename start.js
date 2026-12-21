// Alege înainte de prima afișare: animația 3D sau ilustrația. Ilustrația rămâne dacă lipsește ceva.
(() => {
  const root = document.documentElement, film = window.film = { demo: { level: 0, rows: null, done: false }, ore: { now: 0, then: 0 }, sent: false, on: false, ready: false, off(e) { if (!film.on) return; film.on = false; root.classList.remove('film'); document.querySelector('.top')?.classList.remove('over', 'dark', 'noapte'); if (e) console.warn('Animația s-a oprit:', e); } };
  try {
    if (matchMedia('(prefers-reduced-motion:reduce)').matches || navigator.connection?.saveData) return;
    const gl = document.createElement('canvas').getContext('webgl2', { failIfMajorPerformanceCaveat: true }); if (!gl) return;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch { return; }
  film.on = true; root.classList.add('film');
  const l = document.createElement('link'); l.rel = 'modulepreload'; l.href = './scena.js'; document.head.append(l);
  addEventListener('DOMContentLoaded', () => { requestAnimationFrame(() => setTimeout(() => import('./scena.js').catch(film.off))); setTimeout(() => film.ready || film.off('încărcare prea lentă'), 9000); });
})();
