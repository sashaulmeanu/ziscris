// Transformă dictarea continuă în câmpuri: „alergii, penicilină” merge în Alergii.
import { FIELDS } from './fields.js';
// Păstrează lungimea textului, ca pozițiile să rămână valabile.
const fold = s => [...s].map(c => { const f = c.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); return f.length === c.length ? f : c; }).join('');
const ALL = FIELDS.flatMap(f => f.say.map(s => [fold(s), f.key])).sort((a, b) => b[0].length - a[0].length);
const names = ALL.map(([s]) => s.replace(/ /g, '\\s+')).join('|');
// La început de frază numele câmpului contează mereu. Chrome transcrie însă fără punctuație, deci căutăm și în mijloc,
// unde cuvântul poate fi al frazei: „a urmat tratament cu…”. Acolo hotărăsc vecinii lui.
const START = new RegExp(`(^|[.!?\\n]\\s*)(?:la examenul (?:obiectiv|clinic)|diagnosticul (?:este|e)|(?:(?:campul|treci la)\\s+)?(?:${names}))(?![\\p{L}\\p{N}])[\\s:,.;-]*`, 'gu');
const MID = new RegExp(`(?<![\\p{L}\\p{N}])(campul\\s+|treci la\\s+)?(${names})(?![\\p{L}\\p{N}])[\\s:,.;-]*`, 'gu');
const SURE = new Set(['motivul prezentarii', 'motivul consultatiei', 'istoricul bolii', 'antecedente personale', 'medicatie curenta', 'medicatia curenta', 'examen obiectiv', 'examen clinic', 'schema de tratament', 'revine la control']);
// După aceste cuvinte numele câmpului face parte din frază.
const TIED = new Set('a al ale ai la de din in cu fara sub dupa pentru pe prin spre intre contra un o unui unei unor niste alt alta alte altui acest aceasta aceste orice vreo vreun si sau ori nici nu ca mai tot sa se isi si-a are avea aveau au am avut este e era sunt fost face facut faca urmat urma urmeaza ia luat neaga prezinta necesita cere cerut primit prescris schimbat intrerupt oprit continua repeta repetat refuza ultimul ultima ultimele rezultate rezultatele rezultatul primul noul noua vechi multe multiple cateva'.split(' '));
const NEXT = { control: /^(glicemic|tensional|periodic|al|ale|de|slab|bun)(?![\p{L}])/u, istoric: /^(de|familial)(?![\p{L}])/u, revine: /^(?!peste |in |la |dupa |daca |luni|marti|miercuri|joi|vineri|maine)/u, motiv: /^(de|pentru)(?![\p{L}])/u, examen: /^(de)(?![\p{L}])/u };
const keyOf = s => ALL.find(([n]) => n === s.replace(/\s+/g, ' '))?.[1];
/** Locurile unde începe un câmp nou: [început, sfârșitul numelui, câmp]. */
function heads(f, start) {
  const all = new Map();
  for (const m of f.matchAll(START)) {
    const at = m.index + m[1].length, said = m[0].slice(m[1].length), n = said.replace(/[\s:,.;-]+$/, '').replace(/^(campul|treci la)\s+/, '');
    if (n === said.trim() && NEXT[n]?.test(f.slice(m.index + m[0].length)) && n !== 'motiv') continue; // „revine durerea”, „control glicemic bun”
    all.set(at, { at, end: m.index + m[0].length, key: keyOf(n) || (n.startsWith('la') ? 'examen' : 'diagnostic') });
  }
  for (const m of f.matchAll(MID)) if (!all.has(m.index)) all.set(m.index, { at: m.index, end: m.index + m[0].length, key: keyOf(m[2]), mid: true, name: m[2].replace(/\s+/g, ' '), asked: !!m[1] });
  const out = [], seen = new Set(); let key = start, from = 0;
  for (const h of [...all.values()].sort((a, b) => a.at - b.at)) {
    if (h.at < from) continue;
    if (h.mid && !h.asked) {
      const before = f.slice(from, h.at), word = /([\p{L}-]+)\s*$/u.exec(before)?.[1];
      if (!before.trim() ? !SURE.has(h.name) : TIED.has(word) && !(/^(nu|neaga|fara)$/.test(before.trim()) && key !== 'motiv')) continue; // câmpul abia a început: „motivul prezentării control periodic”
      if (!SURE.has(h.name) && (h.key === key || seen.has(h.key) || (!(h.name === 'istoric' && key === 'motiv') && NEXT[h.name]?.test(f.slice(h.end))))) continue; // „alergii nu antecedente nu” sunt răspunsuri scurte
      if (h.key === key) continue;
    }
    out.push(h); seen.add(key = h.key); from = h.end;
  }
  return out;
}

export function commands(text) {
  const out = [];
  const re = /(?:^|[\s,.!?]+)(șterge ultima propoziție|sterge ultima propozitie|linie nouă|linie noua|rând nou|rand nou|punct|virgulă|virgula|două puncte|doua puncte)(?![\p{L}\p{N}])[.,!?]?/giu;
  let last = 0, cur = '';
  for (const m of text.matchAll(re)) {
    cur += text.slice(last, m.index);
    last = m.index + m[0].length;
    const c = fold(m[1]);
    if (c.startsWith('sterge')) {
      const t = cur.trimEnd().replace(/[.!?]+$/, '');
      const i = Math.max(t.lastIndexOf('. '), t.lastIndexOf('! '), t.lastIndexOf('? '), t.lastIndexOf('\n'));
      cur = i < 0 ? '' : t.slice(0, i + 1);
    } else if (c === 'punct') cur = cur.trimEnd() + '.';
    else if (c === 'virgula') cur = cur.trimEnd() + ',';
    else if (c === 'doua puncte') cur = cur.trimEnd() + ':';
    else cur = cur.trimEnd() + '\n';
  }
  cur += text.slice(last);
  out.push(cur);
  return out.join('');
}
function tidy(t, key) {
  // Pauzele dintre fraze devin propoziții; „linie nouă” rămâne rând nou.
  let s = commands(t.trim().replace(/\n+/g, ' \u0001 ')).replace(/([.!?:,])?[ \t]*\u0001[ \t]*(\p{L})?/gu, (_, p, l = '') => (p === ',' || p === ':' ? p + ' ' + l : (p || '.') + ' ' + l.toLocaleUpperCase('ro'))).replace(/^[\s.,;:]+/, '').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').trim().replace(/\.(\s*\.)+$/, '.');
  // „38 cu 5” și „130 cu 80” se scriu cum le scrie medicul; cifrele rămân aceleași.
  s = s.replace(/((?:febr|temperatur)\p{L}*[^.\n\d]{0,20})(3[4-9]|4[0-2]) cu ([1-9])(?!\d| (?:zi|or|săpt|minut))/giu, '$1$2,$3').replace(/((?:tensiun\p{L}*|(?<!\p{L})ta)(?: arterial\p{L}*)?(?: de| este)? )([12]?\d\d) cu (\d{2,3})(?!\d)/giu, '$1$2/$3');
  if (key === 'alergii') s = s.replace(/^la\s+/i, '');
  return s && s[0].toLocaleUpperCase('ro') + s.slice(1);
}
/** Împarte transcrierea pe câmpuri. `start` primește textul rostit înainte de primul nume de câmp. */
export function split(raw, start = 'motiv') {
  const f = fold(raw), parts = [];
  let key = start, from = 0;
  for (const h of heads(f, start)) { parts.push([key, raw.slice(from, h.at)]); key = h.key; from = h.end; }
  parts.push([key, raw.slice(from)]);
  const out = {};
  for (const [k, t] of parts) { const s = tidy(t, k); if (s) out[k] = out[k] ? join(out[k], s) : s; }
  return { fields: out, current: key };
}
export const single = raw => tidy(raw, '');
export function join(a, b) {
  a = (a || '').trimEnd(); b = (b || '').trim();
  if (!a || !b) return a || b;
  return a + (/[.!?:,;]$/.test(a) ? ' ' : '. ') + b;
}
