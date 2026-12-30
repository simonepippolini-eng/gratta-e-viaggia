// Viaggi e mappe da mandare a qualcuno. Tutto sta nel link, dopo il #: non passa da nessun server.
import { dati, pulisciMosse, viaggioDi, postiDelViaggio, paesiDelViaggio, dateViaggio, personaDi, regioneDiPosto, volteDi } from './dati.js';
import { nomeRegione } from './nomi.js';
import { dataOk, uid } from './base.js';
import { paeseEsiste } from './geo.js';
import { perMezzo } from './mosse.js';

const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const passa = async (u, T, f) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new T(f))).arrayBuffer());
// «z» davanti = compresso, «j» = no (browser vecchi)
export async function impacca(o) {
  const u = new TextEncoder().encode(JSON.stringify(o));
  try { if (window.CompressionStream) return 'z' + b64(await passa(u, CompressionStream, 'deflate-raw')); } catch (e) { /* senza compressione */ }
  return 'j' + b64(u);
}
export async function spacca(s) {
  if (!/^[zj][\w-]+$/.test(s) || s.length > 200000) throw new Error('link');
  let u = unb64(s.slice(1));
  if (s[0] === 'z') { if (!window.DecompressionStream) throw new Error('browser'); u = await passa(u, DecompressionStream, 'deflate-raw'); }
  return JSON.parse(new TextDecoder().decode(u));
}
export const daDataUrl = (u) => new Blob([Uint8Array.from(atob(u.slice(u.indexOf(',') + 1)), (c) => c.charCodeAt(0))], { type: 'image/jpeg' });
const base = () => location.origin + location.pathname.replace(/index\.html$/, '');
const c5 = (n) => Math.round(n * 1e5) / 1e5;
// Il viaggio, senza le note a meno che non lo si voglia
// Mezzi e chilometri ci sono sempre, in totale; con strada anche tratta per tratta con il tracciato
export function pacchettoViaggio(id, { note = false, strada = false } = {}) {
  const v = viaggioDi(id), d = dateViaggio(v), posti = postiDelViaggio(id), regs = [...new Set(posti.map(regioneDiPosto).filter(Boolean))];
  const o = { v: 2, i: v.condiviso || v.id, n: v.nome, d: [d.dal, d.al], m: dati.nome || '', k: paesiDelViaggio(v), c: v.con.map(personaDi).filter(Boolean).map((q) => q.nome),
    p: posti.map((p) => [p.id, p.nome, c5(p.lat), c5(p.lon), p.paese, regioneDiPosto(p), p.data, ...(note && p.nota ? [p.nota] : [])]), r: regs.map((r) => [r, nomeRegione(r)]) };
  if (note && v.nota) o.x = v.nota;
  if (v.mosse) o.y = strada ? v.mosse.map((q) => [q.m, q.g, q.km, q.min, ...(q.p ? [q.p, ...(q.vera ? [1] : [])] : [])]) : perMezzo(v.mosse).map((q) => [q.m, d.dal, Math.round(q.km), q.min]);
  return o;
}
export const linkViaggio = async (id, opz) => base() + '#viaggio=' + await impacca(pacchettoViaggio(id, opz));
export const linkMappa = async () => base() + '#mappa=' + await impacca({ v: 2, m: dati.nome || '', k: Object.fromEntries(Object.keys(dati.paesi).map((k) => [k, volteDi(k)])) });
const t = (x, n) => (typeof x === 'string' ? x : '').slice(0, n);
// Controlla tutto quello che arriva: un link può averlo scritto chiunque
export function controllaViaggio(o) {
  if (!o || o.v !== 2 || !o.n || !o.i) throw new Error('link');
  const l = (x) => (Array.isArray(x) ? x : []);
  return {
    id: t(o.i, 60) || uid('v'), nome: t(o.n, 60), dal: dataOk(l(o.d)[0]) ? o.d[0] : '', al: dataOk(l(o.d)[1]) ? o.d[1] : '', da: t(o.m, 30), nota: t(o.x, 2000),
    con: l(o.c).map((c) => t(c, 40)).filter(Boolean).slice(0, 30), paesi: [...new Set(l(o.k).map(String).filter(paeseEsiste))],
    posti: l(o.p).slice(0, 400).filter((p) => Array.isArray(p) && isFinite(+p[2]) && isFinite(+p[3]) && Math.abs(p[2]) <= 90 && Math.abs(p[3]) <= 180)
      .map((p) => ({ id: t(p[0], 60) || uid(), nome: t(p[1], 80) || 'Posto', lat: +p[2], lon: +p[3], paese: paeseEsiste(String(p[4])) ? String(p[4]) : '', regione: t(p[5], 60), data: dataOk(p[6]) ? p[6] : '', nota: t(p[7], 500) })),
    regioni: Object.fromEntries(l(o.r).filter(Array.isArray).map((r) => [t(r[0], 60), t(r[1], 80)])),
    mosse: pulisciMosse(l(o.y).filter(Array.isArray).map((q) => ({ m: q[0], g: q[1], km: q[2], min: q[3], p: q[4], vera: q[5] }))),
    foto: l(o.f).filter((f) => typeof f === 'string' && /^data:image\/jpeg;base64,[\w+/=]+$/.test(f) && f.length < 3e6).slice(0, 5),
  };
}
export function controllaMappa(o) {
  if (!o || o.v !== 2 || !o.k || typeof o.k !== 'object') throw new Error('link');
  return { nome: t(o.m, 30), mappa: Object.fromEntries(Object.entries(o.k).filter(([k]) => paeseEsiste(k)).map(([k, n]) => [k, Math.max(1, Math.min(99, +n || 1))])) };
}
export async function leggiHash(h) {
  const m = /^#(viaggio|mappa)=(.+)$/.exec(h || '');
  if (!m) return null;
  const o = await spacca(decodeURIComponent(m[2]));
  return m[1] === 'viaggio' ? { tipo: 'viaggio', x: controllaViaggio(o) } : { tipo: 'mappa', x: controllaMappa(o) };
}
