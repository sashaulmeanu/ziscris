import { FIELDS } from './fields.js';
import { split } from './voice.js';
import { listen, browserSpeech } from './speech.js';
const $ = s => document.querySelector(s);
// Linkurile vechi către aplicație (invitații, fișe) merg mai departe.
const old = () => { if (/^#(invite-|c-|setari)/.test(location.hash)) location.replace('/app' + location.hash); };
old(); addEventListener('hashchange', old);

/* demo: același motor de dictare ca în aplicație */
const KEYS = ['motiv', 'istoric', 'alergii', 'examen', 'diagnostic', 'tratament', 'control'], dd = {};
for (const k of KEYS) { const d = document.createElement('div'), t = document.createElement('dt'); t.textContent = FIELDS.find(f => f.key === k).label; dd[k] = document.createElement('dd'); d.append(t, dd[k]); $('#fisa').append(d); }
const EX = ['Motivul prezentării, durere în gât de trei zile.', 'Istoric, febră 38 cu 5, înghite greu.', 'Alergii, neagă.', 'Examen obiectiv, amigdale roșii, mărite.', 'Diagnostic, amigdalită acută.', 'Tratament, paracetamol la nevoie, hidratare.', 'Control, peste o săptămână.'];
const heard = $('#heard'), tip = $('#tip'), play = $('#play'), talk = $('#talk'), stamp = $('#parafa'), calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
let run = 0, eng = null; const film = window.film, D = film.demo; // scena 3D citește de aici
function paint(raw, live = true) { const r = split(raw); for (const k of KEYS) { dd[k].textContent = r.fields[k] || ''; dd[k].parentNode.classList.toggle('now', live && r.current === k); } D.level = live ? 1 : 0; D.rows = KEYS.map(k => { const t = r.fields[k] || ''; return [FIELDS.find(f => f.key === k).label, t.length > 46 ? t.slice(0, 45) + '…' : t]; }); }
const wait = ms => new Promise(r => setTimeout(r, ms));
async function example() {
  const n = ++run; await eng?.stop(); stamp.hidden = true; D.done = false; play.textContent = 'De la capăt'; tip.textContent = 'Exemplu cu un pacient inventat.'; let done = '';
  for (const s of EX) { const w = s.split(' '); for (let i = 1; i <= w.length; i++) { const p = w.slice(0, i).join(' '); heard.textContent = `„${p}${i === w.length ? '”' : ''}`; paint(done + p); if (!calm) await wait(130); if (n !== run) return; } done += s + '\n'; if (!calm) await wait(420); if (n !== run) return; }
  paint(done, false); stamp.hidden = false; D.done = true; $('#apoi').hidden = false;
}
play.onclick = example;
if (browserSpeech()) {
  talk.hidden = false; tip.textContent = 'La „Vorbesc eu”, browserul trimite sunetul la serviciul lui de dictare (în Chrome, Google).';
  talk.onclick = async () => {
    if (eng) return eng.stop(); run++; stamp.hidden = true; D.done = false; let raw = ''; paint(''); heard.textContent = 'Te ascult. Spune: „Diagnostic, gripă.”';
    try { eng = await listen('browser', { partial(t) { if (t) { heard.textContent = '„' + t; paint(raw + t); } }, final(t) { raw += t; heard.textContent = `„${t}”`; paint(raw); }, pause() { raw += '\n'; }, end(e) { eng = null; talk.textContent = 'Vorbesc eu'; paint(raw, false); if (raw.trim()) $('#apoi').hidden = false; if (e) heard.textContent = e; } }); talk.textContent = 'Oprește'; } catch (e) { eng = null; heard.textContent = e.message; }
  };
}
paint(EX[0]); D.level = 0;

/* calculator: 21 de zile lucrătoare */
const r = [1, 2, 3].map(i => $('#r' + i)), nf = new Intl.NumberFormat('ro-RO');
function calc() { const [p, a, b] = r.map(x => +x.value); r.forEach((x, i) => ($('#o' + (i + 1)).textContent = x.value)); const h = Math.round(p * a * 21 / 60), s = Math.round(p * Math.max(0, a - b) * 21 / 60); film.ore.now = h; film.ore.then = h - s; $('#e1').textContent = nf.format(h) + ' h'; $('#e2').textContent = nf.format(h - s) + ' h'; $('#ore').textContent = nf.format(h); $('#oretext').textContent = s ? `ore pe lună scrii la fișe. Dacă doar le citești și le corectezi, rămân ${nf.format(h - s)} și ai ${nf.format(s)} înapoi.` : 'ore pe lună scrii la fișe. Cu cifrele astea, Ziscris nu te ajută.'; }
r.forEach(x => (x.oninput = calc)); calc();

if ($('#cere')) $('#cere').onsubmit = async e => {
  e.preventDefault(); const f = e.target, b = f.querySelector('button'), m = $('#spus'); b.disabled = true;
  try { const q = await fetch('/api/leads', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(f))) }), j = await q.json(); if (!q.ok) throw Error(j.error); f.reset(); m.textContent = 'Am primit. Te sunăm noi.'; m.className = 'ok'; film.sent = true; }
  catch (x) { m.className = 'ok bad'; m.textContent = x instanceof TypeError ? 'Nu a plecat. Verifică internetul și încearcă din nou.' : x.message; } finally { b.disabled = false; }
};

/* antetul: transparent peste animație, întunecat peste secțiunile de noapte */
const track = $('#track'), top = $('.top'), dark = ['#proba', '#limite', '#demo'].map($);
function over() {
  const h = top.offsetHeight, on = film.on && track.getBoundingClientRect().bottom >= $('#stage').offsetHeight - 1;
  top.classList.toggle('over', on); top.classList.toggle('noapte', !on && dark.some((x, i) => { const b = x.getBoundingClientRect(); return b.bottom > h && (b.top <= h || (film.on && !i)); }));
}
addEventListener('scroll', over, { passive: true }); addEventListener('resize', over); over();
/* săriturile lungi din meniu nu derulează toată animația */
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'), to = a && $(a.getAttribute('href')); if (!to || !film.on || Math.abs(to.getBoundingClientRect().top) < innerHeight * 1.5) return;
  e.preventDefault(); history.pushState(null, '', a.hash); to.scrollIntoView({ behavior: 'instant' });
  const f = to.querySelector('h2'); f.tabIndex = -1; f.focus({ preventScroll: true });
});
