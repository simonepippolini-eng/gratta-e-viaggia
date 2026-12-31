// I dati di chi usa l'app: paesi, regioni, posti, viaggi e persone.
// Ogni modifica è un'operazione che entra in una coda. La coda si applica ai dati di base e poi va nell'account:
// così si lavora anche senza rete e due dispositivi non si cancellano le modifiche a vicenda.
import { dico } from './lingua.js';
import { clona, uid, leggiLS, scriviLS, dataOk, oggi, piuRecente, piuVecchia, semplifica, avvisa } from './base.js';
import { paeseEsiste, regioneDi, regioniDi, info } from './geo.js';
import { aspetto } from './metalli.js';
import { MEZZI, MAX_TRATTE, tracciatoBuono } from './mosse.js';

export const LS = { cfg: 'gev.cfg', dati: 'gev.dati', coda: 'gev.coda', viaggio: 'gev.viaggio' };
const testo = (v, n) => (typeof v === 'string' ? v : v == null ? '' : String(v)).slice(0, n);
const data = (v) => (dataOk(v) ? v : '');
const volte = (v) => Math.max(1, Math.min(99, Math.floor(+v) || 1));

export const MAX_FOTO = 5;
export const vuoto = () => ({ versione: 2, nome: '', casa: '', paesi: {}, regioni: {}, posti: [], viaggi: [], persone: [], desideri: [], canzoni: {}, zona: null, abituali: [], passi: {}, salite: {}, moto: {}, uscite: [], mete: [], tragitti: [], scartati: [], fatti: [], archivio: null, aggiornato: null });
const canzoneOk = (a, c) => /^\d{4}$/.test(a) && /^(track|album|playlist|artist):[A-Za-z0-9]{22}$/.test(c); // la musica del riepilogo di un anno, da Spotify
// la città da cui partono i viaggi, e i passi di ogni giorno: stanno solo nei dati di chi usa l'app, mai nei link condivisi
const pulisciAbituali = (l) => (Array.isArray(l) ? l : []).map((z) => pulisciZona(z)).filter(Boolean).slice(0, 12);
const pulisciZona = (z) => (z && isFinite(+z.lat) && isFinite(+z.lon) && Math.abs(+z.lat) <= 90 && Math.abs(+z.lon) <= 180 && testo(z.n, 60).trim() ? { n: testo(z.n, 60).trim(), lat: Math.round(+z.lat * 100) / 100, lon: Math.round(+z.lon * 100) / 100, k: paeseEsiste(String(z.k)) ? String(z.k) : '' } : null);
const mettiPassi = (d, g, dove = 'passi') => { const m = d[dove], max = dove === 'passi' ? 200000 : 9000; for (const [k, n] of Object.entries(g || {})) { const v = Math.round(+n); if (data(k) && v > 0 && v <= max && v > (m[k] || 0)) m[k] = v; } };
// km a piedi e in bici di ogni giorno, dal file di Google: [piedi, bici]. Come i passi, contano solo in salita.
const mettiMoto = (d, g) => { for (const [k, l] of Object.entries(g || {})) { if (!data(k) || !Array.isArray(l)) continue; const v = [0, 1].map((i) => { const n = Math.round(+l[i] * 10) / 10; return n > 0 && n <= [150, 500][i] ? n : 0; }), u = d.moto[k] || [0, 0], m = [Math.max(v[0], u[0]), Math.max(v[1], u[1])]; if (m[0] || m[1]) d.moto[k] = m; } };
// un'uscita: { id, g, o minuto, min, km, t tipo, n dove, lat, lon, su metri saliti (stimati dal terreno), x tolta, c vista dalla persona }
export const USCITE = { trekking: ['Trekking', 'vetta'], camminata: ['Camminata', 'piedi'], corsa: ['Corsa', 'corsa'], bici: ['Bici', 'bici'] };
function pulisciUscita(u) {
  if (!u || !data(u.g) || !USCITE[u.t] || !(+u.km > 0) || +u.km > 400) return null; const o = { id: testo(u.id, 40) || uid('u'), g: u.g, o: Math.max(0, Math.min(1439, Math.round(+u.o) || 0)), min: Math.max(0, Math.min(2880, Math.round(+u.min) || 0)), km: Math.round(+u.km * 10) / 10, t: u.t, n: testo(u.n, 60) };
  if (isFinite(+u.lat) && isFinite(+u.lon) && Math.abs(+u.lat) <= 90 && Math.abs(+u.lon) <= 180) { o.lat = Math.round(+u.lat * 1e3) / 1e3; o.lon = Math.round(+u.lon * 1e3) / 1e3; }
  if (+u.su >= 0 && +u.su < 9000 && u.su != null) o.su = Math.round(+u.su); if (u.x) o.x = 1; if (u.c) o.c = 1; if (u.forse) o.forse = 1; return o;
}
const mettiUscite = (d, l) => { const m = new Map(d.uscite.map((u) => [u.id, u])); (Array.isArray(l) ? l : []).map(pulisciUscita).forEach((u) => { if (!u) return; const p = m.get(u.id); if (p && (p.c || p.x) && !u.c && !u.x) { if (u.su != null) m.set(p.id, { ...p, su: u.su }); return; } m.set(u.id, p && p.su != null && u.su == null ? { ...u, su: p.su } : u); }); d.uscite = [...m.values()].sort((a, b) => a.g.localeCompare(b.g) || a.o - b.o).slice(-6000); };
const TIPO = /^(vacanza|weekend|gita|camminata|lavoro|casa)$/; // vedi tipi.js
function pulisciVisita(x) {
  const o = { data: data(x.data), nota: testo(x.nota, 140) };
  if (volte(x.volte) > 1) o.volte = volte(x.volte);
  if (data(x.ultima)) o.ultima = x.ultima;
  return o;
}
// Nella prima versione il viaggio di un posto era solo un nome: diventa un viaggio vero, con lo stesso id su ogni dispositivo.
function idViaggio(d, v) {
  const s = testo(v, 60).trim();
  if (!s) return '';
  const t = d.viaggi.find((q) => q.id === s) || d.viaggi.find((q) => semplifica(q.nome) === semplifica(s));
  if (t) return t.id;
  if (/^(v(?=[a-z]*\d)[a-z0-9]{12,13}$|v:|c_)/.test(s)) return ''; // un id di un viaggio tolto, non un nome
  const id = 'v:' + (semplifica(s).replace(/[^a-z0-9]+/g, '-') || dico('viaggio'));
  d.viaggi.push(pulisciViaggio({ id, nome: s }));
  return id;
}
function pulisciPosto(d, p) {
  const o = {
    id: testo(p.id, 60) || uid(), nome: testo(p.nome, 80).trim() || 'Posto', lat: +p.lat, lon: +p.lon,
    paese: paeseEsiste(String(p.paese)) ? String(p.paese) : '', regione: testo(p.regione, 60),
    data: data(p.data), viaggio: '', nota: testo(p.nota, 500),
  };
  o.viaggio = idViaggio(d, p.viaggio);
  return o;
}
const postoValido = (p) => p && p.lat != null && p.lon != null && isFinite(+p.lat) && isFinite(+p.lon) && Math.abs(+p.lat) <= 90 && Math.abs(+p.lon) <= 180;
// come ci si è mossi: tratte { m mezzo, g giorno, o minuto di partenza se si sa, km, min, p tracciato, c guardata dalla persona }
export function pulisciMosse(l) {
  return (Array.isArray(l) ? l : []).filter((q) => q && MEZZI[q.m] && +q.km > 0 && +q.km < 45000).slice(0, MAX_TRATTE).map((q) => ({ m: q.m, g: data(q.g), km: Math.round(+q.km * 10) / 10, min: Math.max(0, Math.min(99999, Math.round(+q.min) || 0)), ...(q.p && tracciatoBuono(q.p) ? { p: q.p } : {}), ...(q.c ? { c: 1 } : {}), ...(q.o != null && +q.o >= 0 && +q.o < 1440 ? { o: Math.round(+q.o) } : {}), ...(q.vera && q.m === 'aereo' ? { vera: 1 } : {}) }));
}
// il tempo che faceva: [giorno, codice, massima, minima, millimetri, città]
const pulisciMeteo = (l) => (Array.isArray(l) ? l : []).filter((q) => Array.isArray(q) && data(q[0]) && [1, 2, 3, 4].every((i) => typeof q[i] === 'number' && isFinite(q[i]) && Math.abs(q[i]) < 3000)).slice(0, 62).map((q) => [q[0], Math.round(q[1]), Math.round(q[2]), Math.round(q[3]), Math.round(q[4] * 10) / 10, testo(q[5], 80)]);
// L'ora della partenza e quella del ritorno: { g giorno, o minuto, f quanta parte dei passi di quel giorno è del viaggio, e l'ha detto il contapassi, c l'ha detto la persona }
const pulisciOra = (q) => (q && data(q.g) && +q.o >= 0 && +q.o <= 1440 ? { g: q.g, o: Math.round(+q.o), ...(q.f != null && +q.f >= 0 && +q.f <= 1 ? { f: Math.round(+q.f * 1e3) / 1e3 } : {}), ...(q.e ? { e: 1 } : {}), ...(q.c ? { c: 1 } : {}) } : null);
function pulisciViaggio(v) {
  const o = {
    id: testo(v.id, 80) || uid('v'), nome: testo(v.nome, 60).trim() || 'Viaggio', dal: data(v.dal), al: data(v.al), nota: testo(v.nota, 2000),
    con: [...new Set((Array.isArray(v.con) ? v.con : []).map((q) => testo(q, 80)).filter(Boolean))].slice(0, 60),
    paesi: [...new Set((Array.isArray(v.paesi) ? v.paesi : []).map(String).filter(paeseEsiste))],
  };
  if (o.dal && o.al && o.al < o.dal) [o.dal, o.al] = [o.al, o.dal];
  if (v.condiviso) o.condiviso = testo(v.condiviso, 80); // id del viaggio in comune con chi c'era
  const foto = (Array.isArray(v.foto) ? v.foto : []).filter((f) => f && f.id).slice(0, MAX_FOTO).map((f) => ({ id: testo(f.id, 60), ...(f.drive ? { drive: testo(f.drive, 120) } : {}) }));
  if (foto.length) o.foto = foto;
  const mosse = v.mosse ? pulisciMosse(v.mosse) : []; if (mosse.length) o.mosse = mosse;
  const meteo = pulisciMeteo(v.meteo); if (meteo.length) o.meteo = meteo;
  if (v.quota && isFinite(+v.quota.m) && Math.abs(+v.quota.m) < 9000) o.quota = { m: Math.round(+v.quota.m), n: testo(v.quota.n, 60) };
  if (data(v.gd)) { o.gd = v.gd; if (v.gn) o.gn = testo(v.gn, 60).trim(); } // nel file di Google questo viaggio era ancora in corso: qui si fermava
  if (TIPO.test(v.tipo)) o.tipo = v.tipo;
  if ((v.circa === 'a' || v.circa === 'm') && o.dal) o.circa = v.circa; // si ricorda solo l'anno, o il mese
  for (const k of ['parte', 'torna']) { const q = pulisciOra(v[k]); if (q) o[k] = q; }
  const tag = [...new Set((Array.isArray(v.tag) ? v.tag : []).map((q) => testo(q, 40).trim()).filter(Boolean))].slice(0, 12); if (tag.length) o.tag = tag; // le etichette: vedi raccolte.js
  if (v.mano) o.mano = true; // spostamenti corretti a mano: un nuovo file di Google non li tocca
  return o;
}
// un tragitto da una città all'altra: { id, g giorno, o minuto del giorno, m mezzo, km, min, da, a, f fonte: g Google, d diario; c corretto dalla persona, x tolto, s scali, w km a piedi all'arrivo, tp tipo scelto dalla persona }
// da, a: { n città, c comune se è un altro, lat, lon, k, h: 1 casa, 2 una casa di prima }
const capo = (z) => (z && isFinite(+z.lat) && isFinite(+z.lon) && Math.abs(+z.lat) <= 90 && Math.abs(+z.lon) <= 180 ? { n: testo(z.n, 60), lat: Math.round(+z.lat * 1e3) / 1e3, lon: Math.round(+z.lon * 1e3) / 1e3, k: paeseEsiste(String(z.k)) ? String(z.k) : '', ...(z.c && z.c !== z.n ? { c: testo(z.c, 60) } : {}), ...(z.h ? { h: +z.h === 2 ? 2 : 1 } : {}) } : null);
// Le case di prima: quelle trovate nel file di Google e quelle dette dalla persona («b|nome|lat|lon»)
export const altreCase = () => [...dati.tragitti.flatMap((t) => [t.da, t.a]).filter((z) => z.h === 2).map((z) => [z.lon, z.lat]), ...dati.scartati.filter((x) => x.startsWith('b|')).map((x) => x.split('|')).filter((x) => x.length === 4 && isFinite(x[2]) && isFinite(x[3])).map((x) => [+x[3], +x[2]])];
export function pulisciTragitto(t) {
  const s = (t && Array.isArray(t.s) ? t.s : []).map((z) => capo(z)).filter((z) => z && z.n).slice(0, 6).map(({ n, lat, lon }) => ({ n, lat, lon })), w = t ? Math.round(+t.w * 10) / 10 : 0;
  const da = t && capo(t.da), a = t && capo(t.a); if (!da || !a || !da.n || !a.n || !data(t.g) || !MEZZI[t.m]) return null;
  return { id: testo(t.id, 90) || uid('t'), g: data(t.g), o: Math.max(0, Math.min(1439, Math.round(+t.o) || 0)), m: t.m, km: Math.max(0, Math.min(45000, Math.round(+t.km) || 0)), min: Math.max(0, Math.min(99999, Math.round(+t.min) || 0)), da, a, f: t.f === 'd' ? 'd' : 'g', ...(t.c ? { c: 1 } : {}), ...(t.x ? { x: 1 } : {}), ...(s.length ? { s } : {}), ...(w > 0 && w < 500 ? { w } : {}), ...(TIPO.test(t.tp) ? { tp: t.tp } : {}) };
}
const MAX_TRAGITTI = 4000;
// in fila per giorno e ora; dove c'è il file di Google il diario del telefono non aggiunge doppioni
// l'ultimo giorno del file è a metà: quello che il telefono ha visto dopo l'ultimo tragitto di Google resta
export const inCoda = (t, l, al) => !!al && t.g === al && l.every((u) => u.f !== 'g' || u.g !== t.g || (t.o >= u.o + u.min && !(t.da.n === u.da.n && t.a.n === u.a.n)));
export const ultimoG = (l) => l.reduce((m, t) => (t.f === 'g' && t.g > m ? t.g : m), '');
function inFila(l, al = ultimoG(l)) { const g = new Set(l.filter((t) => t.f === 'g').map((t) => t.g)); return l.filter((t) => t.f === 'g' || t.c || t.x || !g.has(t.g) || inCoda(t, l, al)).sort((x, y) => x.g.localeCompare(y.g) || x.o - y.o).slice(-MAX_TRAGITTI); }
// l: nuovi o cambiati, via: id da togliere. Quello che la persona ha corretto o tolto non si tocca mai.
function mettiTragitti(d, op) {
  const m = new Map(d.tragitti.map((t) => [t.id, t])), suo = (id) => m.has(id) && (m.get(id).c || m.get(id).x);
  (Array.isArray(op.via) ? op.via : []).forEach((id) => { if (!suo(id)) m.delete(id); });
  (Array.isArray(op.l) ? op.l : []).map(pulisciTragitto).forEach((t) => { if (!t || suo(t.id)) return; const u = m.get(t.id); if (u && u.tp && !t.tp) t.tp = u.tp; m.set(t.id, t); });
  d.tragitti = inFila([...m.values()]);
}
// La copia del file di Google: che giorni racconta
const pulisciArchivio = (q) => (q && data(q.dal) && data(q.al) ? { dal: q.dal, al: q.al } : null);
// Cosa la persona ha lasciato fuori o tolto: un file caricato di nuovo non glielo ripropone acceso. «v|dal|al», «k|paese», «r|regione», «p|lat|lon», «t|giorno|da|a» una tratta tolta
const scarta = (d, l) => { d.scartati = [...new Set([...d.scartati, ...l.map((x) => testo(x, 80)).filter((x) => /^[vkrptb]\|/.test(x))])].slice(-1500); };
const vicini = (p, q) => Math.abs(p.lat - q.lat) < 0.1 && Math.abs(p.lon - q.lon) < 0.14;
export const metaVicina = (p) => dati.mete.find((q) => vicini(p, q)) || null;
export const segnoPosto = (p) => `p|${(+p.lat).toFixed(1)}|${(+p.lon).toFixed(1)}`;
export const segnoTratta = (g, a, b) => `t|${g}|${[a, b].map((p) => p.map((v) => v.toFixed(1)).join()).join('|')}`;
const pulisciMeta = (p) => ({ id: testo(p.id, 60) || uid('m'), nome: testo(p.nome, 80).trim() || 'Posto', lat: +p.lat, lon: +p.lon, paese: paeseEsiste(String(p.paese)) ? String(p.paese) : '', nota: testo(p.nota, 500) });
const pulisciPersona = (q) => { const o = { id: testo(q.id, 80) || uid('a'), nome: testo(q.nome, 40).trim() || 'Senza nome' }; if (q.mappa && typeof q.mappa === 'object') { // la sua mappa, se me l'ha mandata: { paese: visite }
  o.mappa = Object.fromEntries(Object.entries(q.mappa).filter(([k]) => paeseEsiste(k)).map(([k, n]) => [k, volte(n)])); o.mappaDel = data(q.mappaDel); }
  return o; };

export function normalizza(d) {
  const v = vuoto();
  if (!d || typeof d !== 'object') return v;
  v.nome = testo(d.nome, 30);
  v.casa = paeseEsiste(String(d.casa)) ? String(d.casa) : '';
  for (const [k, p] of Object.entries(d.paesi || {})) if (p && paeseEsiste(k)) v.paesi[k] = pulisciVisita(p);
  for (const [r, x] of Object.entries(d.regioni || {})) if (x && r.length <= 60 && paeseEsiste(String(x.p))) v.regioni[r] = { p: String(x.p), n: testo(x.n, 80), ...pulisciVisita(x) };
  const visti = new Set();
  for (const t of Array.isArray(d.viaggi) ? d.viaggi : []) if (t) { const p = pulisciViaggio(t); if (!visti.has(p.id)) { visti.add(p.id); v.viaggi.push(p); } }
  for (const p of Array.isArray(d.posti) ? d.posti : []) if (postoValido(p)) { const q = pulisciPosto(v, p); if (!visti.has(q.id)) { visti.add(q.id); v.posti.push(q); } }
  for (const q of Array.isArray(d.persone) ? d.persone : []) if (q) { const p = pulisciPersona(q); if (!visti.has(p.id)) { visti.add(p.id); v.persone.push(p); } }
  v.desideri = [...new Set((Array.isArray(d.desideri) ? d.desideri : []).map(String).filter(paeseEsiste))];
  for (const [a, c] of Object.entries(d.canzoni || {})) if (canzoneOk(a, c)) v.canzoni[a] = c;
  for (const p of Array.isArray(d.mete) ? d.mete : []) if (postoValido(p) && v.mete.length < 500) { const q = pulisciMeta(p); if (!visti.has(q.id)) { visti.add(q.id); v.mete.push(q); } }
  { const ids = new Set(); v.tragitti = inFila((Array.isArray(d.tragitti) ? d.tragitti : []).map(pulisciTragitto).filter((t) => t && !ids.has(t.id) && ids.add(t.id))); }
  if (Array.isArray(d.scartati)) scarta(v, d.scartati);
  v.fatti = [...new Set((Array.isArray(d.fatti) ? d.fatti : []).map((x) => testo(x, 30)).filter(Boolean))].slice(0, 200);
  v.archivio = pulisciArchivio(d.archivio); v.zona = pulisciZona(d.zona); v.abituali = pulisciAbituali(d.abituali); mettiPassi(v, d.passi); mettiPassi(v, d.salite, 'salite'); mettiMoto(v, d.moto); mettiUscite(v, d.uscite);
  v.aggiornato = typeof d.aggiornato === 'string' ? d.aggiornato : null;
  return v;
}
const metti = (lista, x) => { const i = lista.findIndex((q) => q.id === x.id); if (i >= 0) lista[i] = x; else lista.push(x); };
const mettiVolte = (x, n) => { if (volte(n) > 1) x.volte = volte(n); else delete x.volte; };
// Applica un'operazione ai dati (li modifica sul posto)
function applica(d, op) {
  switch (op.t) {
    case 'gratta': { const c = d.paesi[op.k]; if (paeseEsiste(op.k)) d.paesi[op.k] = { ...(c || {}), data: data(op.data), nota: testo(op.nota, 140) }; break; }
    case 'ricopri': scarta(d, [`k|${op.k}`]); delete d.paesi[op.k]; for (const r of Object.keys(d.regioni)) if (d.regioni[r].p === op.k) delete d.regioni[r]; if (d.casa === op.k) d.casa = ''; break;
    case 'gratta-r':
      if (!paeseEsiste(op.p)) break;
      d.regioni[op.r] = { ...(d.regioni[op.r] || {}), p: op.p, n: testo(op.n, 80), data: data(op.data), nota: testo(op.nota, 140) };
      if (!d.paesi[op.p]) d.paesi[op.p] = { data: data(op.data), nota: '' };
      break;
    case 'ricopri-r': scarta(d, [`r|${op.r}`]); delete d.regioni[op.r]; break;
    // date e nota di una visita; la prima non può venire dopo l'ultima
    case 'visita': {
      const x = op.r ? d.regioni[op.r] : d.paesi[op.k];
      if (!x) break;
      if ('data' in op) { x.data = data(op.data); if (x.ultima && x.data > x.ultima) delete x.ultima; }
      if ('ultima' in op) { if (data(op.ultima)) { x.ultima = op.ultima; if (x.data && x.data > op.ultima) x.data = op.ultima; } else delete x.ultima; }
      if ('nota' in op) x.nota = testo(op.nota, 140);
      break;
    }
    case 'ultima': case 'ultima-r': applica(d, { t: 'visita', k: op.k, r: op.r, ultima: op.data }); break; // nome usato dalla prima versione
    case 'volte': if (d.paesi[op.k]) mettiVolte(d.paesi[op.k], op.n); break;
    case 'volte-r': if (d.regioni[op.r]) mettiVolte(d.regioni[op.r], op.n); break;
    case 'posto': if (postoValido(op.p)) { const p = pulisciPosto(d, op.p); metti(d.posti, p); if (d.mete.length && !(p.data > oggi())) d.mete = d.mete.filter((q) => !vicini(p, q)); } break; // ci sei stato: non è più un desiderio
    case 'meta': if (postoValido(op.p)) metti(d.mete, pulisciMeta(op.p)); break; // una città dove si vuole andare
    case 'togli-meta': d.mete = d.mete.filter((p) => p.id !== op.id); break;
    case 'tragitti': mettiTragitti(d, op); break;
    case 'tragitto': d.tragitti = d.tragitti.map((t) => (t.id === op.id ? { ...t, ...(MEZZI[op.m] ? { m: op.m, km: op.km > 0 ? Math.round(op.km) : t.km } : {}), ...(op.x ? { x: 1 } : {}), c: 1 } : t)); break;
    case 'tipo-giro': if (TIPO.test(op.tipo)) d.tragitti = d.tragitti.map((t) => (op.ids.includes(t.id) ? { ...t, tp: op.tipo } : t)); break; // il tipo scelto dalla persona vale per tutto il giro
    case 'capi': d.tragitti = d.tragitti.map((t) => { const q = op.l[t.id]; return q ? pulisciTragitto({ ...t, da: { ...t.da, ...(q.da || {}) }, a: { ...t.a, ...(q.a || {}) } }) || t : t; }); break; // nomi corretti
    case 'scartati': if (Array.isArray(op.via)) d.scartati = d.scartati.filter((x) => !op.via.includes(x)); scarta(d, Array.isArray(op.l) ? op.l : []); break;
    case 'fatto': if (!d.fatti.includes(op.cosa)) d.fatti = [...d.fatti, testo(op.cosa, 30)]; break; // una cosa da controllare è stata controllata
    case 'togli': { const p = d.posti.find((q) => q.id === op.id); if (p && !op.doppio) scarta(d, [segnoPosto(p)]); d.posti = d.posti.filter((q) => q.id !== op.id); break; }
    case 'viaggio': metti(d.viaggi, pulisciViaggio(op.v)); break;
    case 'meteo': { const v = d.viaggi.find((q) => q.id === op.id); if (!v) break; const nuovi = pulisciMeteo(op.l), g = new Set(nuovi.map((q) => q[0])), l = [...(v.meteo || []).filter((q) => !g.has(q[0])), ...nuovi].sort((a, b) => a[0].localeCompare(b[0])).slice(0, 62); metti(d.viaggi, pulisciViaggio({ ...v, meteo: l, ...(op.quota ? { quota: op.quota } : {}) })); break; }
    case 'viaggio-paese': { const v = d.viaggi.find((q) => q.id === op.id); if (v && paeseEsiste(op.k) && !v.paesi.includes(op.k)) v.paesi.push(op.k); break; }
    case 'togli-viaggio': { const v = d.viaggi.find((q) => q.id === op.id); if (v && v.dal && /^gm-/.test(v.id)) scarta(d, [`v|${v.dal}|${v.al || v.dal}`]); } d.viaggi = d.viaggi.filter((v) => v.id !== op.id); d.posti.forEach((p) => { if (p.viaggio === op.id) p.viaggio = ''; }); if (op.posti) d.posti = d.posti.filter((p) => !op.posti.includes(p.id)); break;
    case 'persona': metti(d.persone, pulisciPersona(op.q)); break;
    case 'togli-persona': d.persone = d.persone.filter((q) => q.id !== op.id); d.viaggi.forEach((v) => { v.con = v.con.filter((q) => q !== op.id); }); break;
    case 'desiderio': d.desideri = d.desideri.filter((k) => k !== op.k); if (op.si && paeseEsiste(op.k)) d.desideri.push(op.k); break;
    case 'canzone': d.canzoni = { ...d.canzoni }; if (canzoneOk(op.anno, op.id)) d.canzoni[op.anno] = op.id; else delete d.canzoni[op.anno]; break;
    case 'abituali': d.abituali = pulisciAbituali(op.l); break;
    case 'zona': d.zona = pulisciZona(op.z); break;
    case 'archivio': d.archivio = pulisciArchivio(op.q); break;
    case 'passi': d.passi = { ...d.passi }; mettiPassi(d, op.g); break; // contano solo in salita: un telefono che ne sa meno non toglie niente
    case 'salite': d.salite = { ...d.salite }; mettiPassi(d, op.g, 'salite'); break; // i metri saliti, giorno per giorno
    case 'moto': d.moto = { ...d.moto }; mettiMoto(d, op.g); break;
    case 'uscite': mettiUscite(d, op.l); break;
    case 'uscita': d.uscite = d.uscite.map((u) => (u.id === op.id ? pulisciUscita({ ...u, ...op.u, c: 1, forse: 0 }) || u : u)); break;
    case 'nome': d.nome = testo(op.nome, 30); break;
    case 'casa':
      d.casa = op.k && paeseEsiste(op.k) ? op.k : '';
      if (d.casa && !d.paesi[d.casa]) d.paesi[d.casa] = { data: '', nota: '' }; // dove vivi è già grattato
      break;
    case 'tutto': { const n = normalizza(op.dati); Object.keys(d).forEach((k) => delete d[k]); Object.assign(d, n); break; }
    case 'unisci': unisci(d, normalizza(op.dati)); break;
    case 'rimetti': // annulla: rimette com'erano solo le voci toccate
      for (const [m, voci] of Object.entries(op.mappe || {})) for (const [k, x] of Object.entries(voci)) if (x) d[m][k] = x; else delete d[m][k];
      for (const [l, voci] of Object.entries(op.liste || {})) for (const [id, x] of Object.entries(voci)) if (x) metti(d[l], x); else d[l] = d[l].filter((q) => q.id !== id);
      Object.assign(d, op.campi || {});
      break;
    case 'insieme': op.ops.forEach((o) => applica(d, o)); break;
    default: return d;
  }
  d.aggiornato = op.ora || new Date().toISOString();
  return d;
}
function unisciVisita(a, b) {
  if ((b.volte || 1) > (a.volte || 1)) a.volte = b.volte;
  const prima = piuVecchia(a.data, b.data), ultima = piuRecente(a.data, a.ultima, b.data, b.ultima);
  a.data = prima; if (ultima && ultima !== prima) a.ultima = ultima; else delete a.ultima;
  if (!a.nota) a.nota = b.nota;
}
function unisci(d, o) {
  for (const [k, v] of Object.entries(o.paesi)) if (d.paesi[k]) unisciVisita(d.paesi[k], v); else d.paesi[k] = v;
  for (const [r, x] of Object.entries(o.regioni)) if (d.regioni[r]) unisciVisita(d.regioni[r], x); else d.regioni[r] = x;
  for (const l of ['viaggi', 'persone', 'posti', 'mete', 'tragitti']) for (const x of o[l]) if (!d[l].some((q) => q.id === x.id)) d[l].push(x);
  for (const k of o.desideri) if (!d.desideri.includes(k)) d.desideri.push(k);
  d.tragitti = inFila(d.tragitti); scarta(d, o.scartati); d.fatti = [...new Set([...d.fatti, ...o.fatti])]; d.canzoni = { ...o.canzoni, ...d.canzoni };
  mettiPassi(d, o.passi); mettiPassi(d, o.salite, 'salite'); mettiMoto(d, o.moto); mettiUscite(d, o.uscite); if (!d.zona) d.zona = o.zona; if (!d.abituali.length) d.abituali = o.abituali; if (!d.archivio) d.archivio = o.archivio;
  if (!d.nome) d.nome = o.nome;
  if (!d.casa) d.casa = o.casa;
}
export const conCoda = (base, coda) => coda.reduce(applica, clona(base));

// ---------- Stato ----------
export let cfg = null;    // { modo: 'locale' } oppure { modo: 'nuvola', uid, email }
export let base = vuoto();
export let coda = [];
export let dati = vuoto();
export let memoriaPiena = false;
const persisti = () => { const ok = scriviLS(LS.dati, base) && scriviLS(LS.coda, coda); if (!ok && !memoriaPiena) avvisa('memoria-piena'); memoriaPiena = !ok; return ok; };
export function apriDati() {
  cfg = leggiLS(LS.cfg, null);
  base = normalizza(leggiLS(LS.dati, null));
  const c = leggiLS(LS.coda, []);
  coda = Array.isArray(c) ? c : [];
  try { dati = conCoda(base, coda); } catch (e) { coda = []; dati = clona(base); }
  indicizza();
  // un'altra scheda dello stesso browser ha cambiato qualcosa
  window.addEventListener('storage', (e) => {
    if (e.key !== null && ![LS.dati, LS.coda, LS.cfg].includes(e.key)) return;
    cfg = leggiLS(LS.cfg, null); base = normalizza(leggiLS(LS.dati, null)); coda = leggiLS(LS.coda, []) || [];
    ricalcola();
  });
}
export function mettiCfg(c) { cfg = c; scriviLS(LS.cfg, c); }
function ricalcola() { dati = conCoda(base, coda); indicizza(); avvisa('dati'); }
export function cambia(op) {
  op.ora = new Date().toISOString();
  coda.push(op);
  applica(dati, op);
  indicizza();
  if (!cfg || cfg.modo === 'locale') { base = clona(dati); coda = []; }
  persisti();
  avvisa('dati'); avvisa('da-salvare');
}
function differenza(prima, dopo) {
  const op = { t: 'rimetti', mappe: {}, liste: {}, campi: {} }, diverso = (a, b) => JSON.stringify(a) !== JSON.stringify(b);
  for (const m of ['paesi', 'regioni']) { op.mappe[m] = {}; for (const k of new Set([...Object.keys(prima[m]), ...Object.keys(dopo[m])])) if (diverso(prima[m][k], dopo[m][k])) op.mappe[m][k] = prima[m][k] || null; }
  for (const l of ['posti', 'viaggi', 'persone', 'mete']) {
    op.liste[l] = {};
    const a = new Map(prima[l].map((x) => [x.id, x])), b = new Map(dopo[l].map((x) => [x.id, x]));
    for (const id of new Set([...a.keys(), ...b.keys()])) if (diverso(a.get(id), b.get(id))) op.liste[l][id] = a.get(id) || null;
  }
  for (const c of ['nome', 'casa', 'desideri', 'canzoni', 'zona', 'abituali', 'passi', 'salite', 'moto', 'uscite', 'tragitti', 'scartati', 'fatti', 'archivio']) if (diverso(prima[c], dopo[c])) op.campi[c] = prima[c];
  return op;
}
// Come cambia(), ma restituisce la funzione che annulla solo questa modifica
export function cambiaAnnullabile(op) {
  const prima = clona(dati);
  cambia(op);
  const inversa = differenza(prima, clona(dati));
  let fatta = false;
  return () => { if (!fatta) { fatta = true; cambia(inversa); } };
}
// Dopo un salvataggio o una lettura dall'account: nuova base, e tolgo dalla coda le operazioni già salvate
export function nuovaBase(b, salvate = 0) { base = b; coda = coda.slice(salvate); persisti(); ricalcola(); }
export function azzera() { [LS.dati, LS.coda, LS.cfg, LS.viaggio, 'gev.sha', 'gev.traguardi', 'gev.proposto', 'gev.ricordo-visto', 'gev.diario', 'gev.dove', 'gev.permessi', 'gev.esatta', 'gev.mezzi', 'gev.tragitti', 'gev.tragitti-detto'].forEach((k) => scriviLS(k, null)); cfg = null; base = vuoto(); coda = []; ricalcola(); }
export const haDati = (d = dati) => Object.keys(d.paesi).length > 0 || d.posti.length > 0 || d.viaggi.length > 0;

// ---------- Domande sui dati (con un indice, per non ripassare tutti i posti ogni volta) ----------
let ind = null;
function indicizza() {
  const pp = new Map(), pv = new Map(), rp = new Map();
  const agg = (m, k, x) => { if (!k) return; if (!m.has(k)) m.set(k, []); m.get(k).push(x); };
  dati.posti.forEach((p) => { agg(pp, p.paese, p); agg(pv, p.viaggio, p); });
  Object.entries(dati.regioni).forEach(([r, x]) => agg(rp, x.p, r));
  ind = { pp, pv, rp, asp: new Map(), vg: new Map(dati.viaggi.map((v) => [v.id, v])), ps: new Map(dati.persone.map((q) => [q.id, q])) };
}
export const postiDi = (k) => ind.pp.get(k) || [];
export const postiDelViaggio = (id) => ind.pv.get(id) || [];
export const regioniGrattate = (k) => ind.rp.get(k) || [];
export const viaggioDi = (id) => ind.vg.get(id) || null;
export const personaDi = (id) => ind.ps.get(id) || null;
export const visto = (k) => !!dati.paesi[k];
export const vistaR = (r) => !!dati.regioni[r];
export const volteDi = (k) => volte(dati.paesi[k] && dati.paesi[k].volte);
export const volteR = (r) => volte(dati.regioni[r] && dati.regioni[r].volte);
const cacheReg = new Map();
export function regioneDiPosto(p) {
  if (p.regione) return p.regione;
  if (!p.paese || !regioniDi(p.paese)) return '';
  const c = `${p.lat}|${p.lon}`;
  if (!cacheReg.has(c)) cacheReg.set(c, regioneDi(p.lon, p.lat, p.paese));
  return cacheReg.get(c);
}
const adOggi = (d) => (d && d > oggi() ? '' : d); // un viaggio futuro non è ancora una visita
const ultimoGiorno = (v) => (v.dal && v.dal > oggi() ? '' : v.al && v.al > oggi() ? (v.dal ? oggi() : '') : v.al || v.dal); // in viaggio adesso: vale oggi
export const paesiDelViaggio = (v) => [...new Set([...v.paesi, ...postiDelViaggio(v.id).map((p) => p.paese).filter(Boolean)])];
export function dateViaggio(v) {
  const ps = postiDelViaggio(v.id).map((p) => p.data), g = v.dal ? [] : (v.mosse || []).map((q) => q.g).filter(Boolean).sort();
  // senza date sue ma con gli spostamenti: valgono i giorni in cui si è mosso, non quando ha segnato i posti
  if (g.length) { const u = v.al || g[g.length - 1], dopo = ps.filter((x) => x > u && Date.parse(x) - Date.parse(u) <= 2 * 864e5); return { dal: g[0], al: piuRecente(u, ...dopo) }; }
  const ds = ps;
  return { dal: v.dal || piuVecchia(...ds), al: v.al || piuRecente(...ds, v.dal) };
}
// Un viaggio va da quando si esce di casa a quando ci si rientra. Quello che si fa prima e dopo, anche lo stesso giorno, è un'attività di tutti i giorni.
const vale = (v, k, g) => (v && v[k] && v[k].g === g ? v[k] : null);
export function orario(v, g) { const d = dateViaggio(v), a = g === d.dal && vale(v, 'parte', g), b = g === d.al && vale(v, 'torna', g); return [a ? a.o : 0, b ? b.o : 1440]; }
export const nelViaggio = (v, g, o, min = 0) => { const [a, b] = orario(v, g), m = o + min / 2; return m >= a && m <= b; };
export const giornoIntero = (v, g) => { const [a, b] = orario(v, g); return a <= 0 && b >= 1440; };
// Quanta parte dei passi e delle salite di quel giorno appartiene al viaggio
export function quotaDi(v, g) { const d = dateViaggio(v), b = g === d.al && vale(v, 'torna', g), a = g === d.dal && vale(v, 'parte', g), q = b || a; return q && q.f != null ? q.f : 1; }
export function finito(v) { const d = dateViaggio(v), q = vale(v, 'torna', d.al), t = new Date(); return !!d.al && ((d.al < oggi() && (!v.gd || !!q)) || (!!q && d.al === oggi() && q.o <= t.getHours() * 60 + t.getMinutes())); }
// Le tappe che cadono nei giorni del viaggio; i posti aggiunti con una data di anni prima o dopo non raccontano il giro
export function tappeNeiGiorni(v) {
  const d = dateViaggio(v), l = postiDelViaggio(v.id); if (!d.dal) return l; const a = Date.parse(d.dal) - 3 * 864e5, b = Date.parse(d.al || d.dal) + 3 * 864e5, o = l.filter((p) => !p.data || (Date.parse(p.data) >= a && Date.parse(p.data) <= b)); return o.length ? o : l;
}
// Un viaggio vero ha le sue date o dura al massimo tre mesi. Una raccolta di posti sparsi negli anni («Roma», 2018-2026) non è un viaggio in corso.
export function viaggioVero(v) { const d = dateViaggio(v); return !v.circa && !!d.dal && (!!(v.dal && v.al) || Date.parse(d.al || d.dal) - Date.parse(d.dal) <= 92 * 864e5); }
export const ultimaPaese = (k) => {
  if (!visto(k)) return '';
  if (k === dati.casa) return oggi();
  const x = dati.paesi[k];
  return piuRecente(x.data, x.ultima, ...regioniGrattate(k).flatMap((r) => [dati.regioni[r].data, dati.regioni[r].ultima]), ...postiDi(k).map((p) => adOggi(p.data)),
    ...dati.viaggi.filter((v) => v.paesi.includes(k)).map(ultimoGiorno));
};
export const ultimaRegione = (r) => {
  const x = dati.regioni[r];
  return x ? piuRecente(x.data, x.ultima, ...postiDi(x.p).filter((p) => regioneDiPosto(p) === r).map((p) => adOggi(p.data))) : '';
};
export function aspettoPaese(k) { const c = 'p' + k; if (!ind.asp.has(c)) ind.asp.set(c, aspetto(volteDi(k), ultimaPaese(k))); return ind.asp.get(c); }
export function aspettoRegione(r) { const c = 'r' + r; if (!ind.asp.has(c)) ind.asp.set(c, aspetto(volteR(r), dati.regioni[r] && dati.regioni[r].p === dati.casa ? oggi() : ultimaRegione(r))); return ind.asp.get(c); }
// Compagni di viaggio in un paese
export const compagniIn = (k) => [...new Set(dati.viaggi.filter((v) => paesiDelViaggio(v).includes(k)).flatMap((v) => v.con))].map(personaDi).filter(Boolean);
export function statistiche(d = dati) {
  const chiavi = Object.keys(d.paesi);
  return {
    paesi: chiavi.length, perc: chiavi.reduce((s, k) => s + info(k).s, 0), continenti: new Set(chiavi.map((k) => info(k).c).filter(Boolean)).size,
    posti: d.posti.length, regioni: Object.keys(d.regioni).length, viaggi: d.viaggi.length,
  };
}
// Un posto di un viaggio nuovo in un paese già grattato vale una visita in più
export function visiteInPiu(p) {
  const ops = [];
  if (!p.viaggio || !p.paese) return ops;
  const nuovo = (posti) => { const v = new Set(posti.filter((q) => q.id !== p.id && q.viaggio).map((q) => q.viaggio)); return v.size > 0 && !v.has(p.viaggio); };
  if (visto(p.paese) && p.paese !== dati.casa && nuovo(postiDi(p.paese))) ops.push({ t: 'volte', k: p.paese, n: volteDi(p.paese) + 1 });
  if (p.regione && vistaR(p.regione) && nuovo(postiDi(p.paese).filter((q) => regioneDiPosto(q) === p.regione))) ops.push({ t: 'volte-r', r: p.regione, n: volteR(p.regione) + 1 });
  return ops;
}
export const titoloMappa = () => (dati.nome ? dico('Il mondo di ') + dati.nome : 'Il mio mondo grattato');
