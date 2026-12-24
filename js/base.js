// Attrezzi comuni: pagina, testi, date, memoria del dispositivo.
import { dico, LINGUA, LOC } from './lingua.js';
export const $ = (id) => document.getElementById(id);
export const clona = (o) => JSON.parse(JSON.stringify(o));
export const uid = (p = 'p') => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
export const leggiLS = (k, def) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } };
// Risponde false se il dispositivo non ha salvato (memoria piena o bloccata): chi chiama deve saperlo.
export const scriviLS = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
export const semplifica = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
export const limita = (v, a, b) => Math.max(a, Math.min(b, v));

export const isoDi = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
export const oggi = () => isoDi(new Date());
export const dataOk = (s) => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && isFinite(new Date(s + 'T12:00:00'));
const daData = (s) => (dataOk(s) ? new Date(s + 'T12:00:00') : null);
const formati = new Map();
const formatta = (s, opz) => {
  const d = daData(s);
  if (!d) return '';
  const ch = JSON.stringify(opz);
  if (!formati.has(ch)) formati.set(ch, new Intl.DateTimeFormat(LOC, opz));
  return formati.get(ch).format(d);
};
export const dataLunga = (s) => formatta(s, { day: 'numeric', month: 'long', year: 'numeric' });
export const dataBreve = (s) => formatta(s, { month: 'short', year: 'numeric' });
// «6–8 dicembre 2026», «30 aprile – 3 maggio 2026»
export function periodo(da, a) {
  if (!dataOk(da)) return dataLunga(a);
  if (!dataOk(a) || a === da) return dataLunga(da);
  if (a < da) [da, a] = [a, da];
  if (da.slice(0, 7) === a.slice(0, 7)) return `${+da.slice(8)}–${dataLunga(a)}`;
  if (da.slice(0, 4) === a.slice(0, 4)) return `${formatta(da, { day: 'numeric', month: 'long' })} – ${dataLunga(a)}`;
  return `${dataLunga(da)} – ${dataLunga(a)}`;
}
export const piuRecente = (...l) => l.filter(dataOk).sort().pop() || '';
export const piuVecchia = (...l) => l.filter(dataOk).sort()[0] || '';
export const plurale = (n, uno, tanti) => `${n.toLocaleString(LOC)} ${dico(n === 1 ? uno : tanti)}`;
export const percTesto = (p) => (p < 10 ? p.toLocaleString(LOC, { maximumFractionDigits: 1, minimumFractionDigits: p > 0 ? 1 : 0 }) : Math.round(p).toLocaleString(LOC)) + '%';
export const elenco = (l) => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${LINGUA === 'en' ? 'and' : 'e'} ${l[l.length - 1]}`);
export const bandieraDa = (cc) => (/^[a-z]{2}$/i.test(cc || '') ? String.fromCodePoint(...[...cc.toUpperCase()].map((c) => 0x1F1E6 + c.charCodeAt(0) - 65)) : '📍');
export const nomeFilePulito = (s) => semplifica(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mondo';
export const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));
export const movimentoRidotto = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Chi ascolta cosa (dati cambiati, accesso, avvisi…)
const ascoltatori = new Map();
export const ascolta = (nome, fn) => { if (!ascoltatori.has(nome)) ascoltatori.set(nome, new Set()); ascoltatori.get(nome).add(fn); return () => ascoltatori.get(nome).delete(fn); };
export const avvisa = (nome, x) => { (ascoltatori.get(nome) || []).forEach((fn) => fn(x)); };

export function scarica(file, nome) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = nome || file.name || 'gratta-e-viaggia';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 20000);
}
