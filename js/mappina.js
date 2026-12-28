// Una mappa piccola, con strade e sentieri, per rivedere un percorso: si trascina, si ingrandisce, si allarga a tutto schermo.
// Lo sfondo è di OpenStreetMap: si scaricano solo i riquadri della zona, il percorso si disegna qui sopra.
import { dico } from './lingua.js';
import { limita } from './base.js';
import { h } from './fogli.js';
import { icona } from './icone.js';

const T = 256, px = (lon, lat, z) => { const n = T * 2 ** z, r = (limita(lat, -85, 85) * Math.PI) / 180; return [((lon + 180) / 360) * n, ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n]; };
export const TINTE = { piedi: '#f8d27a', bici: '#74bda9', auto: '#9fb3cf', treno: '#ec9a72', bus: '#c9a0b4', aereo: '#f3f1ec', nave: '#8fb7c9', altro: '#aeaba4' };
// linee: [{ m, punti: [[lon, lat]] }], punti: [[lon, lat, titolo]]
export function mappina({ linee, punti = [], fuoco = null, etichetta = 'Il percorso sulla mappa' }) {
  const sfondo = h('div.riquadri', { 'aria-hidden': 'true' }), cv = h('canvas', { 'aria-hidden': 'true' }), el = h('div.mappina', { role: 'group', 'aria-label': etichetta, tabindex: 0 }, sfondo, cv), x = cv.getContext('2d'), img = new Map(); let W = 0, H = 0, z = 12, c = [0, 0], evid = null, attesa = 0, accese = null;
  const tutti = linee.flatMap((l) => l.punti).concat(punti);
  const adatta = (pt = tutti) => { if (!pt.length || !W) return; let k = 16; for (; k > 2; k -= 0.25) { const q = pt.map((p) => px(p[0], p[1], k)), a = Math.max(...q.map((v) => v[0])) - Math.min(...q.map((v) => v[0])), b = Math.max(...q.map((v) => v[1])) - Math.min(...q.map((v) => v[1])); if (a < W - 56 && b < H - 56) break; } const q = pt.map((p) => px(p[0], p[1], k)); z = k; c = [(Math.max(...q.map((v) => v[0])) + Math.min(...q.map((v) => v[0]))) / 2, (Math.max(...q.map((v) => v[1])) + Math.min(...q.map((v) => v[1]))) / 2]; chiedi(); };
  const chiedi = () => { if (!attesa) attesa = requestAnimationFrame(() => { attesa = 0; disegna(); }); };
  function disegna() {
    if (!W) return; const Z = limita(Math.round(z), 2, 18), s = 2 ** (z - Z), n = 2 ** Z, lato = T * s, x0 = c[0] - W / 2, y0 = c[1] - H / 2, vivi = new Set();
    for (let i = Math.floor(x0 / lato); i * lato < x0 + W; i++) for (let j = Math.max(0, Math.floor(y0 / lato)); j * lato < y0 + H && j < n; j++) { const g = `${Z}/${((i % n) + n) % n}/${j}`, ch = `${g}@${i}`; vivi.add(ch); let q = img.get(ch); if (!q) { q = h('img', { alt: '', draggable: false, decoding: 'async' }); q.onload = () => q.classList.add('su'); q.onerror = () => q.remove(); q.src = `https://tile.openstreetmap.org/${g}.png`; img.set(ch, q); sfondo.append(q); } q.style.transform = `translate(${i * lato - x0}px,${j * lato - y0}px) scale(${s * 1.002})`; }
    img.forEach((q, ch) => { if (!vivi.has(ch)) { q.remove(); img.delete(ch); } });
    const d = Math.min(3, devicePixelRatio || 1); if (cv.width !== W * d || cv.height !== H * d) { cv.width = W * d; cv.height = H * d; } x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, W, H); x.lineJoin = x.lineCap = 'round'; const q = (p) => { const v = px(p[0], p[1], z); return [v[0] - x0, v[1] - y0]; };
    linee.forEach((l) => { x.globalAlpha = accese && !accese.has(l.punti) && !accese.has(l) ? 0.28 : 1; const via = () => { x.beginPath(); l.punti.forEach((p, i) => { const v = q(p); if (i) x.lineTo(v[0], v[1]); else x.moveTo(v[0], v[1]); }); x.stroke(); }, forte = l.m === 'piedi' || l.m === 'bici'; x.setLineDash([]); x.strokeStyle = 'rgba(6,6,7,.85)'; x.lineWidth = forte ? 7 : 5; via(); x.strokeStyle = TINTE[l.m] || TINTE.altro; x.lineWidth = forte ? 4 : 2.5; if (l.m === 'aereo') x.setLineDash([7, 7]); via(); }); x.setLineDash([]); x.globalAlpha = 1;
    const tondo = (p, r, col) => { const v = q(p); x.beginPath(); x.arc(v[0], v[1], r, 0, 7); x.fillStyle = col; x.fill(); x.lineWidth = 2.5; x.strokeStyle = '#060607'; x.stroke(); }; punti.forEach((p) => tondo(p, 6, '#f3f1ec')); if (evid) tondo(evid, 8, '#e2bd6c');
  }
  const ingrandisci = (k, p = [W / 2, H / 2]) => { const nz = limita(z + k, 3, 18), f = 2 ** (nz - z); c = [(c[0] - W / 2 + p[0]) * f - p[0] + W / 2, (c[1] - H / 2 + p[1]) * f - p[1] + H / 2]; z = nz; chiedi(); };
  const dita = new Map(); let mosso = false;
  el.addEventListener('pointerdown', (e) => { if (e.target.closest('button,a')) return; dita.set(e.pointerId, [e.offsetX, e.offsetY]); el.setPointerCapture(e.pointerId); mosso = false; e.stopPropagation(); });
  el.addEventListener('pointermove', (e) => { const p = dita.get(e.pointerId); if (!p) return; const b = el.getBoundingClientRect(), n = [e.clientX - b.left, e.clientY - b.top]; if (dita.size === 1) { c = [c[0] - (n[0] - p[0]), c[1] - (n[1] - p[1])]; if (Math.hypot(n[0] - p[0], n[1] - p[1]) > 2) mosso = true; } else { const [q] = [...dita].filter(([k]) => k !== e.pointerId).map((v) => v[1]), prima = Math.hypot(p[0] - q[0], p[1] - q[1]), dopo = Math.hypot(n[0] - q[0], n[1] - q[1]); if (prima > 8 && dopo > 8) ingrandisci(Math.log2(dopo / prima), [(n[0] + q[0]) / 2, (n[1] + q[1]) / 2]); c = [c[0] - (n[0] - p[0]) / 2, c[1] - (n[1] - p[1]) / 2]; } dita.set(e.pointerId, n); chiedi(); });
  for (const t of ['pointerup', 'pointercancel']) el.addEventListener(t, (e) => dita.delete(e.pointerId));
  el.addEventListener('wheel', (e) => { e.preventDefault(); ingrandisci(-e.deltaY / 300, [e.offsetX, e.offsetY]); }, { passive: false }); el.addEventListener('dblclick', (e) => ingrandisci(1, [e.offsetX, e.offsetY]));
  el.addEventListener('keydown', (e) => { const p = { ArrowLeft: [-60, 0], ArrowRight: [60, 0], ArrowUp: [0, -60], ArrowDown: [0, 60] }[e.key]; if (e.target !== el) return; if (p) { c = [c[0] + p[0], c[1] + p[1]]; chiedi(); e.preventDefault(); e.stopPropagation(); } else if (e.key === '+') ingrandisci(0.5); else if (e.key === '-') ingrandisci(-0.5); });
  const grande = h('button.tondo', { type: 'button', 'aria-label': dico('Allarga la mappa'), onclick: () => { const si = !el.classList.contains('grande'); el.classList.toggle('grande', si); grande.setAttribute('aria-label', dico(si ? 'Riduci la mappa' : 'Allarga la mappa')); grande.replaceChildren(icona(si ? 'chiudi' : 'allarga', 20)); } }, icona('allarga', 20));
  el.append(h('div.sulla-mappina', grande, h('button.tondo', { type: 'button', 'aria-label': 'Ingrandisci', onclick: () => ingrandisci(1) }, icona('piu', 20)), h('button.tondo', { type: 'button', 'aria-label': 'Rimpicciolisci', onclick: () => ingrandisci(-1) }, icona('meno', 20))), h('a.fonte-mappa', { href: 'https://www.openstreetmap.org/copyright', target: '_blank', rel: 'noopener' }, '© OpenStreetMap'));
  let largo = 0; new ResizeObserver(() => { W = el.clientWidth; H = el.clientHeight; if (W && Math.abs(W * H - largo) > 400) { largo = W * H; adatta(fuoco || tutti); } else chiedi(); }).observe(el);
  el.segna = (p) => { evid = p; chiedi(); }; el.inquadra = (pt) => { fuoco = pt; adatta(pt || tutti); }; el.accendi = (l) => { accese = l ? new Set(l.flatMap((q) => [q, q.punti])) : null; chiedi(); }; el.mosso = () => mosso; return el;
}
