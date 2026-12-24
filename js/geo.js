// Paesi e regioni: confini, nomi, «in che paese è questo punto?».
// I confini sono in formato TopoJSON: linee condivise tra i vicini, così le bordature combaciano sempre.
import { semplifica } from './base.js';

export const CONTINENTI = { EU: 'Europa', AS: 'Asia', AF: 'Africa', NA: 'Nord America', SA: 'Sud America', OC: 'Oceania', AN: 'Antartide' };
import { LINGUA, NOMI } from './lingua.js';
const json = (u) => fetch(u).then((r) => { if (!r.ok) throw new Error(`${u}: errore ${r.status}`); return r.json(); });

export class Topo {
  constructor(t, nome, chiaveDi) {
    this.t = t;
    this.oggetto = t.objects[nome] || t.objects[Object.keys(t.objects)[0]];
    const { scale: [sx, sy], translate: [tx, ty] } = t.transform;
    // linee in gradi: [lon, lat, lon, lat, …]
    this.archi = t.arcs.map((a) => {
      const o = new Float32Array(a.length * 2);
      let x = 0, y = 0;
      for (let i = 0; i < a.length; i++) { x += a[i][0]; y += a[i][1]; o[i * 2] = x * sx + tx; o[i * 2 + 1] = y * sy + ty; }
      return o;
    });
    this.riquadri = this.archi.map(riquadroDi);
    this.uso = this.archi.map(() => []);
    this.forme = [];
    this.oggetto.geometries.forEach((g, i) => {
      if (!g.arcs) return;
      const poli = (g.type === 'Polygon' ? [g.arcs] : g.type === 'MultiPolygon' ? g.arcs : []).map((anelli) => ({ anelli, r: this.riquadroAnelli(anelli) }));
      const f = { i, g, prop: g.properties || {}, key: chiaveDi(g), poli, r: unisciRiquadri(poli.map((p) => p.r)) };
      poli.forEach((p) => p.anelli.forEach((an) => an.forEach((k) => this.uso[k < 0 ? ~k : k].push(f))));
      this.forme.push(f);
    });
  }
  riquadroAnelli(anelli) { return unisciRiquadri(anelli[0].map((k) => this.riquadri[k < 0 ? ~k : k])); }
  // punti di un anello, in gradi
  punti(anello) {
    const o = [];
    anello.forEach((k, n) => {
      const a = this.archi[k < 0 ? ~k : k], m = a.length / 2;
      for (let i = n ? 1 : 0; i < m; i++) { const j = k < 0 ? m - 1 - i : i; o.push([a[j * 2], a[j * 2 + 1]]); }
    });
    return o;
  }
  contiene(f, lon, lat) {
    if (!dentro(f.r, lon, lat)) return false;
    return f.poli.some((p) => dentro(p.r, lon, lat) && this.dentroPoligono(p, lon, lat));
  }
  dentroPoligono(p, lon, lat) {
    let c = false;
    for (const an of p.anelli) for (const k of an) {
      const a = this.archi[k < 0 ? ~k : k];
      for (let i = 2; i < a.length; i += 2) {
        const yi = a[i + 1], yj = a[i - 1];
        if ((yi > lat) !== (yj > lat) && lon < ((a[i - 2] - a[i]) * (lat - yi)) / (yj - yi) + a[i]) c = !c;
      }
    }
    return c;
  }
  // linee tra due forme diverse (facoltativo: solo se «vale»)
  // le linee di un solo paese sono coste; i tagli a ±180° e il polo no
  coste() { return this.archi.map((_, i) => i).filter((i) => { const u = this.uso[i]; if (!u || new Set(u).size !== 1) return false; const a = this.archi[i]; for (let j = 0; j < a.length; j += 2) if (Math.abs(a[j]) < 179.995 && a[j + 1] > -89.99) return true; return false; }); }
  confini(vale = () => true) {
    const o = [];
    this.uso.forEach((u, i) => { if (u.length > 1 && u.some((f) => f !== u[0]) && vale(u[0], u.find((f) => f !== u[0]))) o.push(i); });
    return o;
  }
  // distanza (in km, circa) dal bordo più vicino
  distanza(f, lon, lat) {
    const c = Math.cos((lat * Math.PI) / 180);
    let d = Infinity;
    f.poli.forEach((p) => p.anelli[0].forEach((k) => {
      const a = this.archi[k < 0 ? ~k : k];
      for (let i = 0; i < a.length; i += 2) { const dx = (a[i] - lon) * c, dy = a[i + 1] - lat; const q = dx * dx + dy * dy; if (q < d) d = q; }
    }));
    return Math.sqrt(d) * 111.2;
  }
}
const dentro = (r, x, y) => x >= r[0] && x <= r[2] && y >= r[1] && y <= r[3];
export function riquadroDi(a) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (let i = 0; i < a.length; i += 2) { const x = a[i], y = a[i + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  return [x0, y0, x1, y1];
}
export function unisciRiquadri(l) {
  const r = [Infinity, Infinity, -Infinity, -Infinity];
  for (const b of l) { if (b[0] < r[0]) r[0] = b[0]; if (b[1] < r[1]) r[1] = b[1]; if (b[2] > r[2]) r[2] = b[2]; if (b[3] > r[3]) r[3] = b[3]; }
  return r;
}
export const siToccano = (a, b) => !(a[2] < b[0] || a[0] > b[2] || a[3] < b[1] || a[1] > b[3]);

// ---------- Paesi ----------
export let mondo = null;           // Topo con i confini
export let PAESI = {};             // nomi, bandiere, continente, quota di superficie
export let chiaviPaesi = [];       // in ordine alfabetico
export const formePaese = new Map(); // chiave → [forme]
const perAlpha2 = new Map();
const NOMI_EN = { HK: 'Hong Kong', MO: 'Macao', CD: 'DR Congo', CG: 'Congo', PS: 'Palestine', 'n:N. Cyprus': 'Northern Cyprus', 'n:Indian Ocean Ter.': 'Australian Indian Ocean Territories', 'n:Siachen Glacier': 'Siachen Glacier' };
function inInglese(p) {
  let d = null; try { d = new Intl.DisplayNames(['en'], { type: 'region' }); } catch (e) { return; }
  Object.entries(p).forEach(([k, v]) => { v.i = v.n; v.n = NOMI_EN[v.a || k] || (v.a && d.of(v.a)) || v.n; });
}
export async function caricaMondo() {
  const [t, p] = await Promise.all([json('dati/mondo.json'), json('dati/paesi.json')]);
  if (LINGUA === 'en') inInglese(p);
  PAESI = p;
  mondo = new Topo(t, 'countries', (g) => (g.id ? String(g.id) : 'n:' + g.properties.name));
  mondo.forme.forEach((f) => { if (!formePaese.has(f.key)) formePaese.set(f.key, []); formePaese.get(f.key).push(f); });
  Object.entries(p).forEach(([k, v]) => { if (v.a) perAlpha2.set(v.a.toLowerCase(), k); });
  chiaviPaesi = [...formePaese.keys()].sort((a, b) => info(a).n.localeCompare(info(b).n, 'it'));
}
export const paeseEsiste = (k) => formePaese.has(k);
export const daAlpha2 = (cc) => perAlpha2.get(String(cc || '').toLowerCase()) || '';
const IGNOTO = { n: '', a: '', c: '', f: '📍', s: 0 };
export const info = (k) => (k && PAESI[k]) || IGNOTO;
export function paeseDi(lon, lat, tolleranzaKm = 0) {
  const f = mondo.forme.find((g) => mondo.contiene(g, lon, lat));
  if (f) return f.key;
  if (!tolleranzaKm) return '';
  const g = tolleranzaKm / 111 / Math.max(0.2, Math.cos((lat * Math.PI) / 180));
  let best = '', d = tolleranzaKm;
  mondo.forme.forEach((q) => {
    if (!siToccano(q.r, [lon - g, lat - g, lon + g, lat + g])) return;
    const x = mondo.distanza(q, lon, lat);
    if (x < d) { d = x; best = q.key; }
  });
  return best;
}
// Superficie e centro di un poligono (formula ad area equivalente: basta e avanza)
const memoPoli = new WeakMap();
export function misuraPoli(topo, p) {
  if (memoPoli.has(p)) return memoPoli.get(p);
  const pt = topo.punti(p.anelli[0]);
  let a = 0, cx = 0, cy = 0;
  for (let i = 0, j = pt.length - 1; i < pt.length; j = i++) {
    const y0 = Math.sin((pt[j][1] * Math.PI) / 180), y1 = Math.sin((pt[i][1] * Math.PI) / 180);
    const q = pt[j][0] * y1 - pt[i][0] * y0;
    a += q; cx += (pt[j][0] + pt[i][0]) * q; cy += (y0 + y1) * q;
  }
  const m = Math.abs(a) < 1e-9
    ? { a: 0, c: pt[0] }
    : { a: Math.abs(a) / 2, c: [cx / (3 * a), (Math.asin(Math.max(-1, Math.min(1, cy / (3 * a)))) * 180) / Math.PI] };
  memoPoli.set(p, m);
  return m;
}
export function distanzaKm([lon1, lat1], [lon2, lat2]) {
  const r = Math.PI / 180;
  const h = Math.sin(((lat2 - lat1) * r) / 2) ** 2 + Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin(((lon2 - lon1) * r) / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(h)));
}
// La parte principale di un paese: la Francia senza la Guyana, gli Stati Uniti senza le Hawaii.
const memoCorpo = new Map();
export function corpoPaese(k, stretto = false) {
  const ch = k + (stretto ? '|s' : '');
  if (memoCorpo.has(ch)) return memoCorpo.get(ch);
  const poli = (formePaese.get(k) || []).flatMap((f) => f.poli.map((p) => ({ p, ...misuraPoli(mondo, p) })));
  let o = null;
  if (poli.length) {
    const grande = poli.reduce((a, b) => (b.a > a.a ? b : a));
    // le isole oltre l'antimeridiano stanno comunque vicino (Figi, Russia): conta la distanza vera
    const vicini = poli.filter((q) => { const d = distanzaKm(q.c, grande.c); return q === grande || (d < 1900 && (!stretto || d < 1080 || q.a >= grande.a * 0.02)); });
    o = { poli: vicini.map((q) => q.p), centro: grande.c, r: unisciRiquadri(vicini.map((q) => q.p.r)), grande: grande.p };
  }
  memoCorpo.set(ch, o);
  return o;
}

// ---------- Regioni (un file per continente, scaricato quando serve) ----------
export const REG = { topo: new Map(), perPaese: new Map(), perChiave: new Map() };
const inCorso = new Map();
export function caricaContinente(c) {
  if (!c) return Promise.resolve(false);
  if (!inCorso.has(c)) {
    inCorso.set(c, json(`dati/regioni-${c}.json`).then((t) => {
      const topo = new Topo(t, c, (g) => String(g.properties.rk));
      topo.forme.forEach((f) => {
        f.topo = topo;
        f.ck = String(f.prop.ck);
        const n = String((NOMI && NOMI.r[f.key]) || f.prop.rn || f.key);
        f.nome = n.charAt(0).toUpperCase() + n.slice(1);
        if (!REG.perPaese.has(f.ck)) REG.perPaese.set(f.ck, []);
        REG.perPaese.get(f.ck).push(f);
        REG.perChiave.set(f.key, f);
      });
      new Set(topo.forme.map((f) => f.ck)).forEach((ck) => REG.perPaese.get(ck).sort((a, b) => a.nome.localeCompare(b.nome, 'it')));
      REG.topo.set(c, topo);
      return true;
    }).catch(() => { inCorso.delete(c); return false; }));
  }
  return inCorso.get(c);
}
export const continentePronto = (c) => REG.topo.has(c);
export const regioniDi = (k) => { const l = REG.perPaese.get(k); return l && l.length > 1 ? l : null; };
export const caricaRegioni = (k) => caricaContinente(info(k).c).then(() => regioniDi(k));
export const infoRegione = (r) => REG.perChiave.get(r) || null;
// In che regione è il punto? Sulla costa può cadere appena fuori: vale la più vicina entro 60 km.
export function regioneDi(lon, lat, k) {
  const rs = regioniDi(k);
  if (!rs) return '';
  const f = rs.find((g) => g.topo.contiene(g, lon, lat));
  if (f) return f.key;
  let best = '', d = 60;
  rs.forEach((g) => {
    if (!siToccano(g.r, [lon - 3, lat - 1, lon + 3, lat + 1])) return;
    const x = g.topo.distanza(g, lon, lat);
    if (x < d) { d = x; best = g.key; }
  });
  return best;
}
// Paesi che corrispondono a una ricerca, prima quelli che iniziano così
export function cercaPaesi(q, max = 300) {
  const s = semplifica(q);
  if (!s) return chiaviPaesi.slice(0, max);
  const voto = (n) => (!n ? 9 : n.startsWith(s) ? 0 : n.split(/[\s'-]+/).some((w) => w.startsWith(s)) ? 1 : n.includes(s) ? 2 : 9);
  const voti = chiaviPaesi.map((k) => { const v = info(k); return [k, Math.min(voto(semplifica(v.n)), voto(semplifica(v.i || '')))]; }); // in inglese vale anche il nome italiano
  return voti.filter((v) => v[1] < 9).sort((a, b) => a[1] - b[1]).map((v) => v[0]).slice(0, max);
}
