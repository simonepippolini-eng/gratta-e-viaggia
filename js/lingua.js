// Italiano o inglese. I testi nel codice sono in italiano; in inglese si traducono quando arrivano sullo schermo.
const LS = 'gev.lingua';
const scelta = () => { try { return JSON.parse(localStorage.getItem(LS) || '""'); } catch (e) { return ''; } };
// La prima volta decide il browser, poi resta così. Chi usava già l'app resta in italiano.
function decidi() {
  try {
    const prima = localStorage.getItem('gev.dati') || localStorage.getItem('gev.cfg'), l = prima || /^it\b/i.test(navigator.language || 'it') ? 'it' : 'en';
    localStorage.setItem(LS, JSON.stringify(l)); return l;
  } catch (e) { return 'it'; }
}
export const LINGUA = scelta() || decidi();
export const LOC = LINGUA === 'en' ? 'en-GB' : 'it-IT';
let D = null;           // dizionario: frase italiana → frase inglese
export let NOMI = null; // nomi geografici in inglese: { c: città, g: mari, monti e fiumi, r: regioni }
export async function preparaLingua() {
  document.documentElement.lang = LINGUA;
  if (LINGUA !== 'en') return;
  try {
    const [e, n] = await Promise.all([import('./en.js'), fetch('dati/nomi-en.json').then((r) => (r.ok ? r.json() : null)).catch(() => null), import('./en-leggende.js')]);
    D = e.EN; NOMI = n; pagina(document.body);
  } catch (e) { /* senza dizionario l'app resta in italiano */ }
}
export function cambiaLingua(l) { localStorage.setItem(LS, JSON.stringify(l)); location.reload(); }
// una frase intera
export const dico = (s) => (D && typeof s === 'string' && D[s] !== undefined ? D[s] : s);
// una frase con dentro dei valori: tx`${n} su ${m}`
export function tx(p, ...v) {
  const s = p.cooked || p;
  if (!D) return s.reduce((a, q, i) => a + v[i - 1] + q);
  const k = s.reduce((a, q, i) => `${a}{${i - 1}}${q}`), w = D[k];
  return w === undefined ? s.reduce((a, q, i) => a + dico(v[i - 1]) + q) : w.replace(/\{(\d+)\}/g, (_, i) => dico(v[i]));
}
// i testi già scritti nella pagina
function pagina(e) {
  for (const n of e.childNodes) {
    if (n.nodeType === 3) { const t = n.data.trim(); if (t && dico(t) !== t) n.data = n.data.replace(t, dico(t)); }
    else if (n.nodeType === 1 && !/^(SCRIPT|STYLE)$/.test(n.tagName)) { for (const a of ['aria-label', 'title', 'placeholder', 'alt']) if (n.hasAttribute(a)) n.setAttribute(a, dico(n.getAttribute(a))); pagina(n); }
  }
}
