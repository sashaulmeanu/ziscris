// Câmpurile fișei: folosite de server, interfață, dictare și export.
export const FIELDS = [
  { key: 'motiv', label: 'Motivul prezentării', say: ['motivul prezentării', 'motivul consultației', 'motiv'], loinc: ['10154-3', 'Chief complaint Narrative - Reported'] },
  { key: 'istoric', label: 'Istoric', say: ['istoricul bolii', 'istoric', 'anamneză'], loinc: ['10164-2', 'History of Present illness Narrative'] },
  { key: 'alergii', label: 'Alergii', say: ['alergii', 'alergie'], loinc: ['48765-2', 'Allergies and adverse reactions Document'] },
  { key: 'antecedente', label: 'Antecedente', say: ['antecedente personale', 'antecedente'], loinc: ['11348-0', 'History of Past illness Narrative'] },
  { key: 'medicatie', label: 'Medicație curentă', say: ['medicație curentă', 'medicația curentă', 'medicație'], loinc: ['10160-0', 'History of Medication use Narrative'] },
  { key: 'examen', label: 'Examen obiectiv', say: ['examen obiectiv', 'examen clinic', 'examen'], loinc: ['29545-1', 'Physical findings Narrative'] },
  { key: 'diagnostic', label: 'Diagnostic', say: ['diagnostic'], loinc: ['51848-0', 'Evaluation note'] },
  { key: 'investigatii', label: 'Investigații', say: ['investigații', 'analize'], loinc: ['30954-2', 'Relevant diagnostic tests/laboratory data Narrative'] },
  { key: 'tratament', label: 'Tratament', say: ['tratament', 'schemă de tratament', 'rețetă'], loinc: ['18776-5', 'Plan of care note'] },
  { key: 'recomandari', label: 'Recomandări', say: ['recomandări', 'recomandare'], loinc: ['69730-0', 'Instructions'] },
  { key: 'control', label: 'Control', say: ['control', 'revine la control', 'revine'], loinc: null }
];
export const KEYS = FIELDS.map(f => f.key);
export const SPECIALTIES = ['Medicină de familie', 'Medicină internă', 'Pediatrie', 'Cardiologie', 'ORL', 'Dermatologie', 'Ginecologie', 'Ortopedie', 'Neurologie', 'Psihiatrie', 'Altă specialitate'];
export const emptyDoc = () => ({ rezumat: '', verificari: [], campuri: Object.fromEntries(KEYS.map(k => [k, { text: '', sursa: '' }])) });
const str = (v, max) => (typeof v === 'string' ? v.slice(0, max) : '');
export function cleanDoc(d) {
  const out = emptyDoc();
  out.rezumat = str(d?.rezumat, 4000);
  for (const k of KEYS) out.campuri[k] = { text: str(d?.campuri?.[k]?.text, 20000), sursa: str(d?.campuri?.[k]?.sursa, 2000), ...(d?.campuri?.[k]?.medic === true && { medic: true }) };
  const cod = d?.campuri?.diagnostic?.cod; if (cod && /^\d{1,3}$/.test(cod.cod)) out.campuri.diagnostic.cod = { cod: cod.cod, text: str(cod.text, 300) };
  out.verificari = (Array.isArray(d?.verificari) ? d.verificari : []).slice(0, 12).map(v => ({ text: str(v?.text, 1000), sursa: str(v?.sursa, 2000) })).filter(v => v.text);
  return out;
}
/** Fișa generată din conversație nu suprascrie ce a scris sau a dictat medicul. */
export function mergeDoc(mine, ai) {
  const out = cleanDoc(ai), same = s => s.toLowerCase().replace(/[\s.,;]+/g, ' ').trim();
  for (const f of FIELDS) {
    const a = mine.campuri[f.key], b = out.campuri[f.key];
    if (!a.medic || !a.text.trim()) continue;
    if (b.text.trim() && same(a.text) !== same(b.text)) out.verificari.unshift({ text: `${f.label}: am păstrat textul tău. Din discuție reiese: „${b.text}”`, sursa: b.sursa });
    out.campuri[f.key] = a;
  }
  return out;
}
/** Textul unui câmp, cu codul de boală (lista de 999 de coduri) ales de medic. */
export const full = (c, k) => { const f = c.doc.campuri[k], t = f.text.trim(); return t && f.cod ? `${t} (cod boală ${f.cod.cod})` : t; };
export function toText(c) {
  return ['FIȘĂ DE CONSULTAȚIE', `Pacient: ${c.patient?.name || '[de completat]'}`, `Data nașterii: ${c.patient?.birth || '[de completat]'}`, `Data consultației: ${c.date}`, `Specialitate: ${c.specialty}`, `Medic: ${c.doctor}`, '',
    ...FIELDS.map(f => `${f.label}: ${full(c, f.key) || '[nemenționat]'}`)].join('\n');
}
