// Il volo in 3D sopra un'uscita: le montagne vere, la traccia che si disegna e la camera che la segue. Si gira col dito, si salva in video.
import { LOC, dico, tx } from './lingua.js';
import { limita, movimentoRidotto } from './base.js';
import { h, metti, bottone, apriFoglio, indietro, avviso, foglioAperto } from './fogli.js';
import { icona } from './icone.js';
import { dati } from './dati.js';
import { distanzaKm } from './geo.js';
import { quanti } from './passi.js';
import { TIT, SANS, caratteriPronti, scriviIn, aCapo } from './tela.js';
import { Rilievo, guarda } from './rilievo.js';
import * as musica from './musica.js';

const W = 1080, H = 1920, HZ = 30, INIZIO = 3.6, liscio = (v) => { v = limita(v, 0, 1); return v * v * (3 - 2 * v); }, e3 = (v) => 1 - (1 - limita(v, 0, 1)) ** 3, uno = (v) => (v < 100 ? v.toLocaleString(LOC, { maximumFractionDigits: 1, minimumFractionDigits: 1 }) : quanti(v));
const orario = (m) => `${Math.floor((((m % 1440) + 1440) % 1440) / 60)}:${String(Math.floor((((m % 1440) + 1440) % 1440) % 60)).padStart(2, '0')}`, durata1 = (m) => `${Math.floor(Math.round(m) / 60)}:${String(Math.round(m) % 60).padStart(2, '0')}`;
export const siPuo3D = (t) => !!t && !['aereo', 'nave', 'metro'].includes(t.m) && t.punti.length > 7 && t.km >= 0.5 && t.km <= 90;
// Una media pesata lungo una fila di valori: la campana è larga s passi
function sfuma(l, s) { const r = Math.ceil(s * 2.5), p = Array.from({ length: 2 * r + 1 }, (_, i) => Math.exp(-((i - r) ** 2) / (2 * s * s))), n = l.length; return Array.from({ length: n }, (_, i) => { let a = 0, w = 0; for (let k = -r; k <= r; k++) { const j = i + k; if (j < 0 || j >= n) continue; a += l[j] * p[k + r]; w += p[k + r]; } return a / w; }); }
// Vicino a casa la traccia comincia dopo e finisce prima: si vede il paese, non la porta
function lontanoDaCasa(p) {
  const z = dati.zona; if (!z) return p; const casa = [z.lon, z.lat], togli = (l) => { if (distanzaKm(l[0], casa) > 4) return l; let k = 0, i = 1; for (; i < l.length - 6 && k < 0.3; i++) k += distanzaKm(l[i - 1], l[i]); return l.slice(i - 1); }; let tot = 0; for (let i = 1; i < p.length; i++) tot += distanzaKm(p[i - 1], p[i]); return tot < 1.5 ? p : togli(togli(p).slice().reverse()).reverse();
}

// D: { punti, km, min, o minuto di partenza, g giorno, titolo, sotto, m mezzo, tempo(d) dalla strada al tempo, b battiti, salita, passi }
export function scena3d(D) {
  const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const cx = cv.getContext('2d'), ril = new Rilievo(W, H), mano = { giro: 0, alza: 0, zoom: 1 }, FINE = musica.FINALE, corsa = limita(15 + Math.sqrt(D.km) * 3.6, 17, 40), durata = 2 * Math.ceil((INIZIO + corsa + FINE) / 2), stop = durata - FINE;
  let P = [], tot = 1, Q = [], G = [], V = null, cima = 0, ticche = [], salita = 0;
  // quanta strada è fatta al secondo t: parte piano, va regolare, arriva piano
  const strada = (t) => { const u = limita((t - INIZIO) / (stop - INIZIO), 0, 1), r = 0.1, v = 1 / (1 - r); return u < r ? (v * u * u) / (2 * r) : u > 1 - r ? 1 - (v * (1 - u) ** 2) / (2 * r) : v * (u - r / 2); };
  function percorso() {
    const L = lontanoDaCasa(D.punti).map(ril.locale), s = [0]; for (let i = 1; i < L.length; i++) s.push(s[i - 1] + Math.hypot(L[i][0] - L[i - 1][0], L[i][1] - L[i - 1][1])); tot = s[s.length - 1] || 1; const n = Math.round(limita(tot / 7, 160, 3200)), X = [], Y = [];
    for (let k = 0, i = 1; k <= n; k++) { const d = (tot * k) / n; while (i < s.length - 1 && s[i] < d) i++; const u = limita((d - s[i - 1]) / Math.max(1e-6, s[i] - s[i - 1]), 0, 1); X.push(L[i - 1][0] + (L[i][0] - L[i - 1][0]) * u); Y.push(L[i - 1][1] + (L[i][1] - L[i - 1][1]) * u); }
    const g = Math.max(1, 16 / (tot / n)), sx = sfuma(X, g), sy = sfuma(Y, g), z = sfuma(sx.map((x, i) => ril.terra(x, sy[i])), 1.2); P = sx.map((x, i) => [x, sy[i], Math.max(z[i], ril.terra(x, sy[i])) + 3]);
    Q = sfuma(z.map((v) => v / ril.tira + ril.z0), Math.max(1, 35 / (tot / n))); G = [0]; let base = Q[0], su = 0; for (let i = 1; i <= n; i++) { if (Q[i] > base + 6) { su += Q[i] - base; base = Q[i]; } else if (Q[i] < base) base = Q[i]; G.push(su); } salita = D.salita > 0 ? D.salita : Math.round(su); if (su > 0) G = G.map((v) => (v / su) * salita); cima = Q.indexOf(Math.max(...Q));
    const passo = D.km < 6 ? 1 : D.km < 16 ? 2 : D.km < 45 ? 5 : 10; ticche = []; for (let k = passo; k < D.km - passo * 0.35; k += passo) ticche.push(k); ril.traccia(P, P.map((_, i) => i / n));
  }
  const lungo = (l, u) => { const f = limita(u, 0, 1) * (l.length - 1), i = Math.min(l.length - 2, Math.floor(f)), a = f - i, x = l[i], y = l[i + 1]; return Array.isArray(x) ? x.map((v, k) => v + (y[k] - v) * a) : x + (y - x) * a; };
  // La regia, calcolata tutta prima: si guarda dove si va, da dietro e un po' di lato; se una cresta copre la traccia la camera sale; alla fine si allontana e gira attorno
  function regia() {
    const n = P.length - 1, ds = tot / n, S1 = sfumaPunti(limita(tot * 0.012, 40, 240) / ds), S2 = sfumaPunti(limita(tot * 0.05, 120, 1100) / ds), F = Math.ceil(durata * HZ) + 2, xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), cx0 = (Math.min(...xs) + Math.max(...xs)) / 2, cy0 = (Math.min(...ys) + Math.max(...ys)) / 2, esteso = Math.max(Math.max(...xs) - Math.min(...xs), (Math.max(...ys) - Math.min(...ys)) * 0.8, 500), zMedia = P.reduce((s, p) => s + p[2], 0) / n;
    const DT = limita(esteso * 2.95, 2600, ril.L2 * 0.42), D0 = limita(640 + tot * 0.125, 850, 5200), tutto = [cx0, cy0, zMedia], T = [], yaw = [], alza = [], dist = []; let prec = null;
    for (let f = 0; f < F; f++) { const t = f / HZ, u = strada(t), a = lungo(S2, u - 0.012), b = lungo(S2, u + 0.035), y = Math.atan2(b[0] - a[0], b[1] - a[1]); let q = y; if (prec != null) { while (q - prec > Math.PI) q -= 2 * Math.PI; while (q - prec < -Math.PI) q += 2 * Math.PI; } prec = q; yaw.push(q); T.push(lungo(S1, u + 0.004)); dist.push(D0 * (1 + 0.16 * Math.sin(t * 0.42 + 0.6))); }
    let giri = sfuma(yaw, HZ * 1.5).map((v, f) => v + 0.42 * Math.sin((f / HZ) * 0.31 + 0.4)); const Z = sfuma(T.map((p) => p[2]), HZ * 0.6), base = 0.35;
    for (let f = 0; f < F; f++) { const p = [T[f][0], T[f][1], Z[f]]; let i = base; for (; i < 1.25; i += 0.06) { const c = dove(p, giri[f], i, dist[f]); if (c[2] > ril.terra(c[0], c[1]) + Math.max(50, dist[f] * 0.09) && ril.libero(c, [p[0], p[1], p[2] + 18])) break; } alza.push(i); }
    const largo = Math.round(HZ * 0.8), max = alza.map((_, f) => { let m = 0; for (let k = -largo; k <= largo; k++) if (alza[f + k] > m) m = alza[f + k]; return m; }), alz = sfuma(max, HZ * 0.5); V = new Float32Array(F * 7); // nel finale si gira dove il percorso si vede tutto e ben disteso, meglio se col sole davanti
    let versoSole = 0, meglio = -9; const gf = giri[Math.round(stop * HZ)], az = Math.atan2(ril.S[0], ril.S[1]); for (let a = -2.6; a <= 2.61; a += 0.2) { const C = dove(tutto, gf + a, 0.60, DT), v = guarda(C, [tutto[0], tutto[1], tutto[2] + DT * 0.075], W, H, 10, 1e6); let visti = 0, su = 1e9, giu = -1e9; for (let k = 0; k < 30; k++) { const p = P[Math.round((k / 29) * n)], s = v.su(p); if (ril.libero(C, [p[0], p[1], p[2] + 15])) visti++; if (s) { su = Math.min(su, s[1]); giu = Math.max(giu, s[1]); } } const voto = (visti / 30) * 2.4 + Math.min(1, (giu - su) / 520) * 1.9 + 0.5 * Math.cos(gf + a - az) - 0.12 * Math.abs(a); if (voto > meglio) { meglio = voto; versoSole = a; } } const fi = Math.round(INIZIO * HZ), fs = Math.round(stop * HZ);
    for (let f = 0; f < F; f++) {
      const t = f / HZ; let p = [T[f][0], T[f][1], Z[f]], y = giri[f], i = alz[f], d = dist[f];
      if (f < fi) { const k = liscio((t - 0.35) / (INIZIO - 0.35)), g = giri[fi]; p = [0, 1, 2].map((j) => tutto[j] + ([T[fi][0], T[fi][1], Z[fi]][j] - tutto[j]) * liscio(k * 1.15)); y = g - 1.25 * (1 - k) - 0.05 * (INIZIO - t); i = 0.86 + (alz[fi] - 0.86) * k; d = Math.exp(Math.log(DT * 1.12) * (1 - k) + Math.log(dist[fi]) * k); }
      if (f > fs) { const k = liscio((t - stop) / 3.4), g = giri[fs]; p = [0, 1, 2].map((j) => p[j] + (tutto[j] - p[j]) * k); y = g + versoSole * liscio((t - stop) / 6.5) + 0.05 * (t - stop); i = alz[fs] + (0.60 - alz[fs]) * k; d = Math.exp(Math.log(dist[fs]) * (1 - k) + Math.log(DT) * k); }
      V.set([...p, y, i, d, f < fi ? 0.105 * liscio((t - 0.35) / (INIZIO - 0.35)) : f > fs ? 0.105 + 0.03 * liscio((t - stop) / 3) : 0.105], f * 7); // si mira un po' sopra la traccia: in alto resta il cielo
    }
    function sfumaPunti(s) { const g = Math.max(1, s), a = sfuma(P.map((p) => p[0]), g), b = sfuma(P.map((p) => p[1]), g), c = sfuma(P.map((p) => p[2]), g); return a.map((x, i) => [x, b[i], c[i]]); }
  }
  const dove = (p, y, i, d) => [p[0] - Math.sin(y) * Math.cos(i) * d, p[1] - Math.cos(y) * Math.cos(i) * d, p[2] + Math.sin(i) * d];
  function camera(t) {
    const f = limita(t * HZ, 0, V.length / 7 - 1.001), a = Math.floor(f), u = f - a, q = [0, 1, 2, 3, 4, 5, 6].map((k) => V[a * 7 + k] * (1 - u) + V[a * 7 + 7 + k] * u), p = q.slice(0, 3), d = q[5] * mano.zoom, y = q[3] + mano.giro; let i = limita(q[4] + mano.alza, 0.12, 1.45), c = dove(p, y, i, d);
    if (mano.giro || mano.alza || mano.zoom !== 1) for (; i < 1.45 && c[2] < ril.terra(c[0], c[1]) + 40; i += 0.05) c = dove(p, y, i, d); return [c, [p[0], p[1], p[2] + d * (q[6] || 0)]];
  }
  // ---------- quello che si scrive sopra ----------
  const ombra = (x, si) => { x.shadowColor = si ? 'rgba(0,0,0,.6)' : 'transparent'; x.shadowBlur = si ? 20 : 0; };
  const cifre = (x, s, X, Y, px) => { x.font = `700 ${px}px ${SANS}`; const l = Math.max(...'0123456789'.split('').map((c) => x.measureText(c).width)); [...s].forEach((c) => { const w = /\d/.test(c) ? l : x.measureText(c).width; x.textAlign = 'center'; x.fillText(c, X + w / 2, Y); X += w; }); x.textAlign = 'left'; return X; };
  const pillola = (x, s, testo, al, { px = 34, col = '#fff', alto = 62 } = {}) => { if (al < 0.02) return; x.save(); x.globalAlpha = al; x.font = `600 ${px}px ${SANS}`; const w = x.measureText(testo).width + 40, hh = px * 1.75, X = limita(s[0] - w / 2, 24, W - 24 - w), Y = s[1] - alto - hh; x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 3; x.beginPath(); x.moveTo(s[0], Y + hh); x.lineTo(s[0], s[1] - 8); x.stroke(); x.shadowColor = 'rgba(0,0,0,.4)'; x.shadowBlur = 18; x.beginPath(); if (x.roundRect) x.roundRect(X, Y, w, hh, hh / 2); else x.rect(X, Y, w, hh); x.fillStyle = 'rgba(12,15,20,.86)'; x.fill(); ombra(x, false); x.fillStyle = col; x.textBaseline = 'middle'; x.fillText(testo, X + 20, Y + hh / 2 + 2); x.restore(); };
  const PX0 = 76, PW = W - 152, PY = H - 640, PH = 190;
  function disegna(x, t) {
    t = limita(t, 0, durata); const [C, T] = camera(t), u = strada(t), fin = t >= stop, tf = t - stop, vista = ril.disegna(C, T, { u: t < INIZIO ? 0 : u, tutto: t < INIZIO ? 1 : fin ? 0 : 0.85, spesso: fin || t < INIZIO ? 10 : 12, t }), k = ril.canvas.width / W, su = (p) => { const s = vista.su(p); return s && [s[0] / k, s[1] / k, s[2]]; };
    x.save(); x.drawImage(ril.canvas, 0, 0, W, H); const gr = x.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, 'rgba(4,8,16,.40)'); gr.addColorStop(0.2, 'rgba(4,8,16,.26)'); gr.addColorStop(0.33, 'rgba(4,8,16,0)'); gr.addColorStop(0.6, 'rgba(4,8,16,0)'); gr.addColorStop(1, 'rgba(4,8,16,.72)'); x.fillStyle = gr; x.fillRect(0, 0, W, H);
    // i chilometri già fatti e la cima
    const gira = t >= INIZIO; ticche.forEach((q) => { const w = q / D.km; if (!gira || (u < w && !fin)) return; const p = lungo(P, w), s = su([p[0], p[1], p[2] + 8]); if (!s || s[0] < -40 || s[0] > W + 40 || !ril.libero(C, [p[0], p[1], p[2] + 20])) return; const al = fin ? 1 : limita((u - w) * 60, 0, 1), g = limita(5200 / s[2], 0.55, 1.15); x.globalAlpha = al; x.beginPath(); x.arc(s[0], s[1], 21 * g, 0, 7); x.fillStyle = 'rgba(12,15,20,.88)'; x.fill(); x.lineWidth = 3; x.strokeStyle = '#ffb27a'; x.stroke(); x.fillStyle = '#fff'; x.font = `700 ${22 * g}px ${SANS}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(q), s[0], s[1] + 1); x.textAlign = 'left'; x.textBaseline = 'alphabetic'; x.globalAlpha = 1; });
    const capo = (p, piena) => { const s = su(p); if (!s) return; x.beginPath(); x.arc(s[0], s[1], 13, 0, 7); x.fillStyle = '#fff'; x.fill(); x.beginPath(); x.arc(s[0], s[1], 8, 0, 7); x.fillStyle = piena ? '#35b46f' : '#e2483d'; x.fill(); }; capo(P[0], true); if (fin) capo(P[P.length - 1], false);
    const uc = cima / (P.length - 1), alta = Q[cima], pc = P[cima]; if (alta - Math.min(...Q) > 60 && gira && (u > uc - 0.02 || fin)) { const s = su([pc[0], pc[1], pc[2] + 12]); if (s && s[0] > -60 && s[0] < W + 60) pillola(x, s, `▲ ${quanti(alta)} m`, (fin ? 1 : limita((u - uc + 0.02) * 40, 0, 1) * limita(1 - (u - uc - 0.1) * 12, 0, 1)) * (ril.libero(C, [pc[0], pc[1], pc[2] + 25]) ? 1 : 0.35), { px: 38 }); }
    // chi cammina
    if (gira && !fin) { const p = lungo(P, u), s = su([p[0], p[1], p[2] + 6]); if (s) { const b = 1 + 0.12 * Math.sin(t * 7), a = x.createRadialGradient(s[0], s[1], 4, s[0], s[1], 74 * b); a.addColorStop(0, 'rgba(255,190,110,.85)'); a.addColorStop(0.35, 'rgba(255,130,50,.35)'); a.addColorStop(1, 'rgba(255,120,40,0)'); x.fillStyle = a; x.beginPath(); x.arc(s[0], s[1], 74 * b, 0, 7); x.fill(); x.beginPath(); x.arc(s[0], s[1], 20, 0, 7); x.fillStyle = '#fff'; x.fill(); x.beginPath(); x.arc(s[0], s[1], 13, 0, 7); x.fillStyle = '#ff6a1f'; x.fill(); } }
    // i numeri
    ombra(x, true); const X0 = 76, Y0 = 322, fatti = fin ? 1 : gira ? u : 0, entra = fin ? 1 : liscio((t - INIZIO + 0.7) / 0.8);
    if (entra > 0) {
      x.globalAlpha = entra; x.fillStyle = '#fff'; const X1 = cifre(x, uno(D.km * fatti), X0, Y0, 132); x.fillStyle = '#eef2f7'; x.font = `500 52px ${SANS}`; x.fillText('km', X1 + 18, Y0);
      if (!fin) { const l = [[`${quanti(lungo(Q, u))} m`, 'quota'], salita > 15 ? [`+${quanti(lungo(G, u))} m`, 'saliti'] : null, D.min && D.tempo ? [orario(D.o + D.min * D.tempo(u)), 'ora'] : null, D.b ? [String(Math.round(D.b[Math.min(D.b.length - 1, Math.floor(D.tempo(u) * D.b.length))])), 'bpm'] : null].filter(Boolean); let X = X0 + 4; l.forEach(([a, b]) => { x.fillStyle = '#fff'; x.font = `700 46px ${SANS}`; x.fillText(a, X, Y0 + 82); const w = Math.max(x.measureText(a).width, 0); x.fillStyle = '#cfd9e6'; x.font = `500 32px ${SANS}`; x.fillText(dico(b), X, Y0 + 124); X += Math.max(w, x.measureText(dico(b)).width) + 52; }); }
      else { const R = [[D.min < 60 ? `${Math.round(D.min)} min` : tx`${durata1(D.min)} ore`, 'in tutto', D.min > 0], [`+${quanti(salita)} m`, 'di salita', salita > 15], [`${quanti(Q[cima])} m`, 'il punto più alto', salita > 15], [D.passi ? quanti(D.passi) : '', 'passi', !!D.passi], [D.b ? String(Math.round(D.b.reduce((s, v) => s + v, 0) / D.b.length)) : '', 'battito medio', !!D.b]].filter((q) => q[2]); let y = Y0 + 96; R.forEach(([a, b], i) => { const al = e3((tf - 0.6 - i * 0.2) / 0.5); if (al <= 0) return; x.globalAlpha = al; x.fillStyle = '#fff'; x.font = `700 58px ${SANS}`; const X = X0 + (1 - al) * -30; x.fillText(a, X, y); const w = x.measureText(a).width; x.fillStyle = '#dce4ee'; x.font = `500 40px ${SANS}`; x.fillText(dico(b), X + w + 18, y); y += 82; }); }
      x.globalAlpha = 1;
    }
    // il profilo, con quello che è già fatto; alla fine lascia il posto al percorso intero
    const resta = fin ? 1 - liscio((tf - 1.2) / 0.8) : entra; if (resta > 0) {
      const min = Math.min(...Q), max = Math.max(...Q, min + 60), n = 180, Y = (q) => PY + PH - ((q - min) / (max - min)) * (PH - 24) - 6, linea = (a, b) => { x.beginPath(); for (let i = 0; i <= n; i++) { const w = a + ((b - a) * i) / n; x[i ? 'lineTo' : 'moveTo'](PX0 + PW * w, Y(lungo(Q, w))); } }, area = (a, b) => { linea(a, b); x.lineTo(PX0 + PW * b, PY + PH); x.lineTo(PX0 + PW * a, PY + PH); x.closePath(); };
      x.globalAlpha = resta; ombra(x, false); area(0, 1); x.fillStyle = 'rgba(255,255,255,.20)'; x.fill(); if (fatti > 0.002) { area(0, fatti); const g = x.createLinearGradient(0, PY, 0, PY + PH); g.addColorStop(0, 'rgba(255,150,70,.92)'); g.addColorStop(1, 'rgba(255,120,40,.30)'); x.fillStyle = g; x.fill(); } ombra(x, true); linea(0, 1); x.lineWidth = 4; x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineJoin = 'round'; x.stroke(); ombra(x, false);
      if (!fin) { const X = PX0 + PW * fatti, y = Y(lungo(Q, fatti)); x.beginPath(); x.arc(X, y, 15, 0, 7); x.fillStyle = '#fff'; x.fill(); x.beginPath(); x.arc(X, y, 9, 0, 7); x.fillStyle = '#ff6a1f'; x.fill(); } ombra(x, true); x.fillStyle = '#dce4ee'; x.font = `500 30px ${SANS}`; x.fillText(`${quanti(min)} m`, PX0, PY + PH + 44); x.textAlign = 'right'; x.fillText(`${uno(D.km)} km`, PX0 + PW, PY + PH + 44); x.textAlign = 'left'; x.globalAlpha = 1;
    }
    // il titolo
    if (t < INIZIO) { const al = limita(Math.min(t / 0.4 + 0.4, (INIZIO - 0.9 - t) / 0.4), 0, 1); if (al > 0) { x.globalAlpha = al; x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = `700 104px ${TIT}`; const r = aCapo(x, D.titolo, W - 150).slice(0, 4), y = H * 0.42 - (r.length - 1) * 60; r.forEach((q, i) => scriviIn(x, q, W / 2, y + i * 122, W - 130, 700, 104, TIT, 'center')); x.font = `500 50px ${SANS}`; if (D.sotto) x.fillText(D.sotto, W / 2, y + r.length * 122 - 26); x.textAlign = 'left'; x.globalAlpha = 1; } }
    x.textAlign = 'center'; x.fillStyle = 'rgba(255,255,255,.92)'; x.font = `600 38px ${TIT}`; x.fillText('Gratta & Viaggia', W / 2, H - 316); if (fin) { x.globalAlpha = limita(tf - 1, 0, 1) * 0.8; x.font = `400 24px ${SANS}`; x.fillText('Sentinel-2 cloudless - https://s2maps.eu by EOX IT Services GmbH', W / 2, H - 268); x.fillText('(Contains modified Copernicus Sentinel data 2016 & 2017). Terrain Tiles: Mapzen', W / 2, H - 236); x.globalAlpha = 1; } x.textAlign = 'left'; ombra(x, false); x.restore();
  }
  const prepara = async (passo, via) => { await ril.prepara({ punti: D.punti, quando: Date.parse(`${D.g}T00:00:00`) + (D.o + D.min * 0.5) * 6e4 }, passo, via); if (via()) return; percorso(); regia(); disegna(cx, 0); };
  return { canvas: cv, durata, mano, ril, INIZIO, stop, disegna: (t) => disegna(cx, t), su: disegna, camera, prepara, pronto: () => !!V, daStriscia: (X, Y) => (Y > PY - 40 && Y < PY + PH + 60 ? limita((X - PX0) / PW, 0, 1) : -1), quandoA: (u) => { let a = INIZIO, b = stop; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; if (strada(m) < u) a = m; else b = m; } return a; }, chiudi: () => ril.chiudi() };
}

// ---------- Lo schermo ----------
export async function apriSorvolo(D) {
  const son = musica.suonatore(); let chiuso = false, raf = 0, s = null, fermo = movimentoRidotto(), t = 0, prima = 0, finale = false; const visibile = () => { if (son) son.pausa(document.hidden || fermo); };
  const attesa = h('p.vuoto', { style: 'padding:45vh 20px 0;text-align:center;max-width:none', role: 'status' }, 'Preparo le montagne…');
  const f = apriFoglio({ nome: 'sorvolo', etichetta: 'Il percorso in 3D', tutto: true, libero: true, vivo: false, alChiudere: () => { chiuso = true; cancelAnimationFrame(raf); document.removeEventListener('visibilitychange', visibile); if (son) son.chiudi(); if (s) s.chiudi(); }, corpo: (c) => { c.style.padding = 0; metti(c, [h('div.storia', attesa, h('div.sopra', h('button.tondo', { type: 'button', 'aria-label': 'Chiudi', onclick: () => indietro() }, icona('chiudi'))))]); } });
  document.addEventListener('visibilitychange', visibile);
  try {
    const conMusica = son ? son.prepara().catch(() => false) : null; await caratteriPronti(); if (chiuso) return; s = scena3d(D); await s.prepara((p) => { attesa.textContent = tx`Scarico il terreno e le foto dal satellite: ${Math.round(p * 100)}%`; }, () => chiuso); await Promise.race([conMusica, new Promise((ok) => { setTimeout(ok, 1200); })]); if (chiuso) return;
  } catch (e) { console.warn('3d', e); if (!chiuso) { indietro(); avviso(/webgl|shader|programma/.test(e.message) ? 'Questo dispositivo non può mostrare il 3D' : 'Non riesco a scaricare il terreno: controlla la connessione e riprova', { ms: 6000 }); } return; }
  const cv = h('canvas', { width: W, height: H, 'aria-label': 'Il percorso in 3D: trascina per girare', role: 'img', style: 'touch-action:none' }), x = cv.getContext('2d'), tacca = h('i'); if (fermo) t = s.durata - 0.1;
  const suona = () => { if (!son || !son.pronto || fermo) return; finale = t >= s.stop; son.parti(finale ? 0 : t); if (finale) son.finale(); };
  const bPlay = h('button.tondo', { type: 'button', onclick: () => ferma(!fermo) }), segna = () => { bPlay.replaceChildren(icona(fermo ? 'suona' : 'pausa')); bPlay.setAttribute('aria-label', dico(fermo ? 'Riprendi' : 'Pausa')); };
  function ferma(v) { if (!v && t >= s.durata - 0.05) t = 0; fermo = v; if (son) son.pausa(v); if (!v) { if (son && (!son.suona || t === 0)) suona(); } segna(); }
  const bMuto = son ? h('button.tondo', { type: 'button', onclick: () => { son.muto(!musica.muto()); segnaMuto(); } }) : null, segnaMuto = () => { if (!bMuto) return; const v = musica.muto(); bMuto.replaceChildren(icona(v ? 'muto' : 'suono')); bMuto.setAttribute('aria-label', dico(v ? 'Accendi la musica' : 'Spegni la musica')); }; segnaMuto(); segna();
  f.corpoEl.replaceChildren(h('div.storia.film.sorvolo', cv, h('div.tacche', { 'aria-hidden': 'true' }, tacca), h('div.sopra', bMuto, bPlay, h('button.tondo', { type: 'button', 'aria-label': 'Chiudi', onclick: () => indietro() }, icona('chiudi'))),
    h('div.fondo', bottone('.secondario', 'cronologia', 'Da capo', () => { t = 0; fermo = false; Object.assign(s.mano, { giro: 0, alza: 0, zoom: 1 }); if (son) son.pausa(false); suona(); segna(); }), bottone('.primario', 'video', 'Fai il video', () => { ferma(true); Object.assign(s.mano, { giro: 0, alza: 0, zoom: 1 }); s.ril.misura(W, H); import('./film.js').then((m) => m.apriVideo(s, null, { titolo: 'Il video del percorso', nota: 'Vicino a casa la traccia si ferma prima: si vede il paese, non la via.', nome: 'gratta-e-viaggia-3d' })); })),
    h('a.fonte-mappa', { href: 'https://s2maps.eu', target: '_blank', rel: 'noopener' }, 'Foto: Sentinel-2 cloudless di EOX')));
  // Il dito: trascina e gira, due dita per avvicinarsi, un tocco per fermare; sul profilo si scorre il percorso
  const dita = new Map(); let mosso = 0, largo0 = 0, zoom0 = 1, scorre = false, tieni = 0; const qui = (e) => { const r = cv.getBoundingClientRect(), k = Math.min(r.width / W, r.height / H); return [(e.clientX - r.left - (r.width - W * k) / 2) / k, (e.clientY - r.top - (r.height - H * k) / 2) / k]; }, vai = (u) => { t = s.quandoA(u); finale = false; };
  cv.addEventListener('pointerdown', (e) => { cv.setPointerCapture(e.pointerId); dita.set(e.pointerId, qui(e)); mosso = 0; const u = dita.size === 1 ? s.daStriscia(...qui(e)) : -1; scorre = u >= 0; if (scorre) { if (!fermo) ferma(true); vai(u); } if (dita.size === 2) { const [a, b] = [...dita.values()]; largo0 = Math.hypot(a[0] - b[0], a[1] - b[1]); zoom0 = s.mano.zoom; } });
  cv.addEventListener('pointermove', (e) => { const p = dita.get(e.pointerId); if (!p) return; const q = qui(e); mosso += Math.hypot(q[0] - p[0], q[1] - p[1]); dita.set(e.pointerId, q); tieni = performance.now(); if (scorre) { vai(limita((q[0] - 76) / (W - 152), 0, 1)); return; } if (dita.size === 2) { const [a, b] = [...dita.values()]; s.mano.zoom = limita((zoom0 * largo0) / Math.max(40, Math.hypot(a[0] - b[0], a[1] - b[1])), 0.35, 2.6); return; } s.mano.giro -= (q[0] - p[0]) * 0.0032; s.mano.alza = limita(s.mano.alza + (q[1] - p[1]) * 0.0016, -0.6, 0.9); });
  const via = (e) => { if (!dita.delete(e.pointerId)) return; if (!dita.size && mosso < 24 && !scorre && e.type === 'pointerup') ferma(!fermo); }; cv.addEventListener('pointerup', via); cv.addEventListener('pointercancel', via); cv.addEventListener('wheel', (e) => { e.preventDefault(); s.mano.zoom = limita(s.mano.zoom * Math.exp(e.deltaY * 0.001), 0.35, 2.6); tieni = performance.now(); }, { passive: false });
  let conti = 0, lento = 0, prima1 = ''; const passo = (ora) => {
    if (chiuso) return; raf = requestAnimationFrame(passo); const dt = Math.max(0, (ora - prima) / 1000); prima = ora; if (foglioAperto() !== f || !s.pronto()) return;
    if (!fermo) t += Math.min(dt, 0.3); // dopo una pausa del telefono si riprende da qui, senza salti
    if (dt < 0.4 && conti < 45 && ++conti > 5) { lento += dt; if (conti === 45 && lento / 40 > 0.036) s.ril.misura(720, 1280); } // un telefono che arranca disegna un po' meno fitto; il video resta pieno
    if (!fermo && !dita.size && performance.now() - tieni > 1600 && (s.mano.giro || s.mano.alza || s.mano.zoom !== 1)) { const k = Math.exp(-dt * 1.1); s.mano.giro *= k; s.mano.alza *= k; s.mano.zoom = 1 + (s.mano.zoom - 1) * k; if (Math.abs(s.mano.giro) + Math.abs(s.mano.alza) + Math.abs(s.mano.zoom - 1) < 0.004) Object.assign(s.mano, { giro: 0, alza: 0, zoom: 1 }); } // mentre va, la camera torna da sola al suo posto
    if (!fermo && !finale && son && son.suona && t >= s.stop) { finale = true; son.finale(); } if (t >= s.durata - 0.05 && !fermo) { t = s.durata - 0.05; fermo = true; segna(); }
    const stato = [t, s.mano.giro, s.mano.alza, s.mano.zoom, s.ril.canvas.width].join(); if (stato === prima1) return; prima1 = stato; // fermo e senza dita: non si ridisegna, e la batteria ringrazia
    s.su(x, t); tacca.style.setProperty('--v', (t / s.durata) * 100 + '%');
  };
  f.prova = { s, get t() { return t; }, set t(v) { t = v; }, ferma }; prima = performance.now(); raf = requestAnimationFrame(passo); suona();
}
