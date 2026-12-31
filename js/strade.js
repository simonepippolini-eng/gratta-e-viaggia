// Che strada c'era sotto: asfalto o sterrato, galleria o no, passo per passo lungo un percorso. Serve al 3D: la polvere si alza solo dove la terra c'è davvero.
// Dati di OpenStreetMap, dai riquadri di OpenFreeMap: si chiedono i riquadri di mappa, mai il percorso.
import { limita } from './base.js';

const CASA = 'https://tiles.openfreemap.org/planet', Z = 14, LATO = 4096;
let modello = null; const tempo1 = (ms) => (AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined);
const via = () => (modello = modello || fetch(CASA, { signal: tempo1(8000) }).then((r) => (r.ok ? r.json() : Promise.reject(new Error('strade')))).then((j) => j.tiles[0]).catch((e) => { modello = null; throw e; }));
// Un riquadro è scritto fitto, in protobuf. Qui si legge solo quello che serve: le strade, con che fondo hanno
function leggi(b) {
  let i = 0; const num = () => { let v = 0, m = 1, c; do { c = b[i++]; v += (c & 127) * m; m *= 128; } while (c > 127); return v; }, salta = (t) => { if (t === 0) num(); else if (t === 1) i += 8; else if (t === 2) { const n = num(); i += n; } else if (t === 5) i += 4; else throw new Error('riquadro'); };
  const campi = (fine, fai) => { while (i < fine) { const k = num(), t = k & 7, e = i; if (!fai(k >> 3, t)) { i = e; salta(t); } } i = fine; }, testo = () => { const n = num(), s = new TextDecoder().decode(b.subarray(i, i + n)); i += n; return s; }, lista = () => { const n = num() + i, l = []; while (i < n) l.push(num()); return l; };
  const strade = []; campi(b.length, (k, t) => {
    if (k !== 3 || t !== 2) return false; const fine = num() + i; let nome = '', lato = LATO; const chiavi = [], valori = [], pezzi = []; campi(fine, (q, w) => {
      if (q === 1) { nome = testo(); return true; } if (nome && nome !== 'transportation') { i = fine; return true; }
      if (q === 2 && w === 2) { const f = num() + i, x = {}; campi(f, (a) => { if (a === 2) x.t = lista(); else if (a === 3) x.tipo = num(); else if (a === 4) x.g = lista(); else return false; return true; }); if (x.tipo === 2) pezzi.push(x); return true; }
      if (q === 3) { chiavi.push(testo()); return true; } if (q === 4) { const f = num() + i; let v = null; campi(f, (a, c) => { if (a === 1) v = testo(); else if (c === 0) v = num(); else return false; return true; }); valori.push(v); return true; } if (q === 5) { lato = num(); return true; } return false;
    }); if (nome !== 'transportation') return true;
    pezzi.forEach((x) => { const o = {}; for (let k1 = 0; k1 < x.t.length; k1 += 2) o[chiavi[x.t[k1]]] = valori[x.t[k1 + 1]]; let X = 0, Y = 0, j = 0, l = null; const g = x.g, zz = (n) => (n % 2 ? -(n + 1) / 2 : n / 2); while (j < g.length) { const c = g[j++], n = c >> 3; if ((c & 7) === 7) continue; for (let r = 0; r < n; r++) { X += zz(g[j++]); Y += zz(g[j++]); if ((c & 7) === 1) strade.push({ ...tipo(o), l: (l = []) }); l.push(X / lato, Y / lato); } } }); return true;
  }); return strade;
}
const TERRA = /^(path|track|bridleway)$/;
// s: 1 sterrata, 0 asfaltata. a: ci vanno le auto. m: quanto è improbabile, in metri di svantaggio
const tipo = (o) => ({ s: o.surface ? (o.surface === 'unpaved' ? 1 : 0) : o.class === 'track' || (o.class === 'path' && TERRA.test(o.subclass || 'path')) ? 1 : 0, a: o.class !== 'path' && !/rail|transit|ferry|pier|aerialway/.test(o.class || ''), q: !/rail|transit|ferry|aerialway/.test(o.class || ''), m: o.class === 'track' ? 10 : o.class === 'service' ? 6 : 0, g: o.brunnel === 'tunnel' ? 1 : 0 });
const pronti = new Map(); // i riquadri già letti
async function riquadro(x, y) { const k = `${x}/${y}`; if (!pronti.has(k)) { if (pronti.size > 160) pronti.clear(); pronti.set(k, via().then((u) => fetch(u.replace('{z}', Z).replace('{x}', x).replace('{y}', y), { signal: tempo1(10000) })).then(async (r) => { if (r.status === 404 || r.status === 204) return []; if (!r.ok) throw new Error('strade'); return leggi(new Uint8Array(await r.arrayBuffer())); }).catch((e) => { pronti.delete(k); throw e; })); } return pronti.get(k); }

// punti: [lon, lat] a passi uguali lungo il percorso. auto: conta solo dove le auto possono andare. Torna { terra(u), galleria(u) } da 0 a 1, o null se non si sa
export async function fondoDi(punti, auto) {
  const N = 2 ** Z, merc = (la) => (1 - Math.log(Math.tan((la * Math.PI) / 180) + 1 / Math.cos((la * Math.PI) / 180)) / Math.PI) / 2, n = Math.min(auto ? 520 : 640, punti.length), P = Array.from({ length: n }, (_, i) => { const p = punti[Math.round((i / Math.max(1, n - 1)) * (punti.length - 1))]; return [(p[0] / 360 + 0.5) * N, merc(p[1]) * N]; });
  const chi = [...new Set(P.map(([x, y]) => `${Math.floor(x)}/${Math.floor(y)}`))]; if (chi.length > 130) return null; const T = new Map(); let rotti = 0; const fila = chi.slice(); await Promise.all(Array.from({ length: 6 }, async () => { while (fila.length) { const k = fila.shift(); try { T.set(k, await riquadro(...k.split('/').map(Number))); } catch (e) { rotti++; } } })); if (rotti > chi.length * 0.4) return null;
  const metri = (40075016.686 * Math.cos((punti[0][1] * Math.PI) / 180)) / N, terra = new Float32Array(n), gal = new Float32Array(n); let prima = auto ? 0 : 1;
  P.forEach(([x, y], i) => {
    const X = Math.floor(x), Y = Math.floor(y), l = T.get(`${X}/${Y}`) || [], fx = x - X, fy = y - Y; let meglio = auto ? 34 : 26, chi1 = null; l.forEach((s) => { if (auto ? !s.a : !s.q) return; for (let k = 2; k < s.l.length; k += 2) { const ax = s.l[k - 2], ay = s.l[k - 1], bx = s.l[k] - ax, by = s.l[k + 1] - ay, q = bx * bx + by * by, u = q ? limita(((fx - ax) * bx + (fy - ay) * by) / q, 0, 1) : 0, d = Math.hypot(fx - ax - bx * u, fy - ay - by * u) * metri + (auto ? s.m : 0); if (d < meglio) { meglio = d; chi1 = s; } } });
    if (chi1) prima = chi1.s; terra[i] = prima; gal[i] = chi1 ? chi1.g : 0; // dove la mappa non ha niente si continua come prima
  });
  // un punto solo diverso dai vicini è un incrocio, non un cambio di strada
  const piana = (a, r) => { const o = new Float32Array(n); for (let i = 0; i < n; i++) { let s = 0, c = 0; for (let k = -r; k <= r; k++) if (i + k >= 0 && i + k < n) { s += a[i + k]; c++; } o[i] = s / c; } return o; }, S = piana(piana(terra, 3).map((v) => (v > 0.5 ? 1 : 0)), 2), G = piana(gal, 1), da = (a) => (u) => { const f = limita(u, 0, 1) * (n - 1), i = Math.min(n - 2, Math.floor(f)); return a[i] + (a[i + 1] - a[i]) * (f - i); };
  return { terra: da(S), galleria: da(G), quanta: S.reduce((s, v) => s + v, 0) / n };
}
