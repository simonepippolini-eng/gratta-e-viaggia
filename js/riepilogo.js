// Il tuo anno in viaggio: un racconto a schermate, da guardare e condividere.
import { LOC, dico, tx } from './lingua.js';
import { scarica, dataLunga, plurale, movimentoRidotto, limita, elenco } from './base.js';
import { h, metti, bottone, apriFoglio, chiudiFoglio, foglioAperto, indietro, avviso } from './fogli.js';
import { icona } from './icone.js';
import { info, CONTINENTI } from './geo.js';
import { dati, aspettoPaese, volteDi, cambiaAnnullabile, USCITE } from './dati.js';
import { numeri } from './ricordi.js';
import { sagoma, adatta, disegnaMetallo } from './grattata.js';
import { METALLI, tesseraOro, caso, tinte } from './metalli.js';
import { ScenaMondo, trattePiatte } from './scene.js';
import { MEZZI, perMezzo } from './mosse.js';
import { linee } from './giri.js';
import { tipoViaggio } from './tipi.js';
import { finta, disegnaScena, TIT, SANS, aCapo, scriviIn, caratteriPronti } from './tela.js';
import { durataViaggio } from './viaggi.js';
import { urlFoto } from './foto.js';
import { passi, salite, quanti } from './passi.js';
import { quotidiani } from './conti.js';
import { sceltaDi } from './montaggio.js';
import { preparaDettagli } from './poster.js';
import * as musica from './musica.js';

const W = 1080, H = 1920;
const e3 = (v) => 1 - (1 - limita(v, 0, 1)) ** 3;
// La durata di ogni schermata è un numero pari di secondi: così cambiano a tempo con la musica
async function filmBreve(anno, via) {
  let s = null; try { const m = await import('./film.js'), R = await m.racconto({ anno }); if (R.passi.length < 2) return null; s = m.scena(R, { breve: R.passi.length > 12 ? 14 : 10 }); const pronto = s.prepara(() => {}, via); await Promise.race([pronto, new Promise((ok) => setTimeout(ok, 9000))]); if (!s.terra.base || via()) throw new Error('foto'); return s; } catch (e) { if (s) s.chiudi(); return null; }
}
export async function costruisci(anno, via = () => false) {
  await Promise.all([preparaDettagli(), caratteriPronti()]);
  const n = numeri(anno, sceltaDi({ anno }).via), s = [], tuttiGiorni = await quotidiani(anno).catch(() => ({ km: 0 }));
  const testo = (x, t, y, { px = 64, peso = 600, col = '#f3f1ec', fam = TIT, al = 1, max = W - 160, inter = 1.18 } = {}) => { t = dico(t); x.save(); x.globalAlpha *= al; x.fillStyle = col; x.textAlign = 'left'; x.font = `${peso} ${px}px ${fam}`; const r = aCapo(x, t, max); r.forEach((q, i) => scriviIn(x, q, 80, y + i * px * inter, max, peso, px, fam)); x.restore(); return y + r.length * px * inter; };
  const conta = (v, t) => quanti(v * e3(t / 1.3));
  const nero = (x) => { x.fillStyle = '#060607'; x.fillRect(0, 0, W, H); };
  const oro = (x, t) => { x.save(); const p = x.createPattern(tesseraOro(), 'repeat'); p.setTransform(new DOMMatrix().translate(-t * 60, -t * 30).scale(1.9)); x.fillStyle = p; x.fillRect(0, 0, W, H); x.restore(); };
  // 1. copertina: la lamina si gratta e sotto c'è l'anno
  const lam = document.createElement('canvas'); lam.width = W; lam.height = H; const segni = (() => { const r = caso(+anno), l = []; for (let i = 0; i < 9; i++) l.push([-120 + r() * 80, 420 + i * 150 + r() * 60, W + 120, 360 + i * 150 + r() * 80]); return l; })();
  s.push({ nome: 'copertina', d: 4, disegna: (x, t) => { nero(x); testo(x, 'Il mio', 760, { px: 92, peso: 500, col: '#aeaba4' }); x.save(); x.fillStyle = '#f8e6b6'; scriviIn(x, anno, 66, 1040, W - 120, 700, 330, TIT); x.restore(); testo(x, 'in viaggio', 1190, { px: 92, peso: 500, col: '#aeaba4' });
    const l = lam.getContext('2d'); l.globalCompositeOperation = 'source-over'; l.fillStyle = '#c9a253'; oro(l, 0); l.globalCompositeOperation = 'destination-out'; l.lineCap = 'round'; l.lineWidth = 190; const v = (t - 0.5) / 2 * segni.length; segni.forEach(([a, b, c, d], i) => { const q = limita(v - i, 0, 1); if (q <= 0) return; l.beginPath(); const inv = i % 2; l.moveTo(inv ? c : a, inv ? d : b); l.lineTo((inv ? c : a) + ((inv ? a : c) - (inv ? c : a)) * q, (inv ? d : b) + ((inv ? b : d) - (inv ? d : b)) * q); l.stroke(); }); x.globalAlpha = 1 - e3((t - 2.7) / 0.6); if (x.globalAlpha > 0.01) x.drawImage(lam, 0, 0); x.globalAlpha = 1; } });
  // 2. i paesi
  if (n.paesi.length) s.push({ nome: 'paesi', d: 6, disegna: (x, t) => { oro(x, t); let y = testo(x, conta(n.paesi.length, t), 560, { px: 420, peso: 700, col: '#1d1405', inter: 0.42 }); y = testo(x, n.paesi.length === 1 ? 'paese' : 'paesi', y, { px: 110, col: '#1d1405' }); const l = n.paesi.slice().sort((a, b) => info(a).n.localeCompare(info(b).n, 'it')).map((k) => `${info(k).f} ${info(k).n}`); const max = 9; l.slice(0, max).forEach((q, i) => testo(x, q, y + 90 + i * 84, { px: 52, peso: 500, fam: SANS, col: '#1d1405', al: e3((t - 0.7 - i * 0.12) / 0.4) })); if (l.length > max) testo(x, tx`e altri ${l.length - max}`, y + 90 + max * 84, { px: 46, peso: 500, fam: SANS, col: '#4a3710', al: e3((t - 2) / 0.4) }); } });
  // 3. la mappa: il film degli spostamenti; se manca la rete o la scheda grafica, la mappa disegnata
  const film = await filmBreve(anno, via); if (film) s.push({ nome: 'film', d: film.durata, disegna: (x, t) => film.su(x, t), chiudi: film.chiudi });
  else if (n.paesi.length) {
    const sc = new ScenaMondo(); sc.spazioScritte = 16000; sc.senzaBordo = true; const r = [Infinity, Infinity, -Infinity, -Infinity]; const PG2 = n.giri.flatMap(linee).flatMap((q) => [q.punti[0], q.punti[q.punti.length - 1]]).map((p) => sc.proj.p(p[0], p[1])).map((q) => [q[0], q[1], q[0], q[1]]); (n.paesi.length > 1 || PG2.length < 2 ? [...n.paesi.map((k) => sc.riquadro(k)), ...PG2] : PG2).forEach((q) => { if (q) { r[0] = Math.min(r[0], q[0]); r[1] = Math.min(r[1], q[1]); r[2] = Math.max(r[2], q[2]); r[3] = Math.max(r[3], q[3]); } });
    const A = { x: 0, y: 0, w: W, h: H }, sca = 2.4, w = W / sca, hh = H / sca, k = Math.min(9, 0.84 * Math.min(w / (r[2] - r[0]), (hh * 0.55) / (r[3] - r[1]))), m = finta(A, sca, { k, x: w / 2 - ((r[0] + r[2]) / 2) * k, y: hh * 0.6 - ((r[1] + r[3]) / 2) * k }), fermo = document.createElement('canvas'); fermo.width = W; fermo.height = H; let fatto = false; const perc = n.giri.map((g) => { const q = linee(g); return q.length ? trattePiatte(q, sc.proj) : []; });
    s.push({ nome: 'mappa', d: 6, disegna: (x, t) => { if (!fatto) { fatto = true; const g = fermo.getContext('2d'); g.fillStyle = '#060607'; g.fillRect(0, 0, W, H); disegnaScena(g, sc, m, A); const o = g.createLinearGradient(0, 0, 0, 640); o.addColorStop(0, 'rgba(6,6,7,.95)'); o.addColorStop(0.6, 'rgba(6,6,7,.75)'); o.addColorStop(1, 'rgba(6,6,7,0)'); g.fillStyle = o; g.fillRect(0, 0, W, 640); } x.drawImage(fermo, 0, 0); x.save(); m.aUnitaTela(x); x.lineWidth = 3 / k; x.strokeStyle = '#ffd76f'; x.lineCap = 'round'; const tot = perc.flat().reduce((a, q) => a + q.lun, 0); let resta = tot * e3((t - 0.4) / 3.4); perc.flat().forEach((q) => { if (resta <= 0) return; const c = resta >= q.lun ? q.p.length : Math.max(2, Math.ceil((q.p.length * resta) / q.lun)); x.beginPath(); q.p.slice(0, c).forEach((z, i) => (i ? x.lineTo(z[0], z[1]) : x.moveTo(z[0], z[1]))); x.stroke(); resta -= q.lun; }); x.restore(); testo(x, n.km > 50 ? `${conta(n.km, t)} km` : 'La tua mappa', 330, { px: 130, peso: 700, col: '#f8e6b6' }); if (n.km > 50) testo(x, n.km >= 40000 ? tx`${(n.km / 40075).toLocaleString(LOC, { maximumFractionDigits: 1 })} volte il giro del mondo` : tx`il ${Math.max(1, Math.round((n.km / 40075) * 100))}% del giro del mondo`, 420, { px: 50, peso: 500, fam: SANS }); } });
  }
  // come ci si è mossi, dal file degli Spostamenti
  const mz = perMezzo(n.mosse).filter((z) => z.km >= 1).slice(0, 5);
  if (mz.length) s.push({ nome: 'mezzi', d: 6, disegna: (x, t) => { nero(x); let y = testo(x, 'Come mi sono mosso', 400, { px: 104, peso: 700, col: '#f8e6b6' }) + 90; const max = Math.sqrt(mz[0].km); mz.forEach((z, i) => { const v = e3((t - 0.3 - i * 0.28) / 0.7), Y = y + i * 236; testo(x, MEZZI[z.m], Y, { px: 58, peso: 500, fam: SANS, col: '#aeaba4', al: v }); testo(x, `${quanti(z.km * v)} km`, Y + 92, { px: 92, peso: 700, al: v }); x.save(); x.beginPath(); const L = (W - 160) * Math.max(0.03, Math.sqrt(z.km) / max) * v; if (x.roundRect) x.roundRect(80, Y + 124, L, 14, 7); else x.rect(80, Y + 124, L, 14); x.fillStyle = '#e2bd6c'; x.fill(); x.restore(); }); if (tuttiGiorni.km >= 200) testo(x, tx`Più ${quanti(tuttiGiorni.km)} km fra casa, lavoro e dintorni`, y + mz.length * 236 + 10, { px: 42, peso: 500, fam: SANS, col: '#aeaba4', al: e3((t - 2) / 0.5) }); } });
  // i passi: tutti quelli dell'anno, e quanti ne sono rimasti in ogni paese
  const ps = passi(anno), su = salite(anno), gm = Object.entries(dati.moto).filter(([g, q]) => g.startsWith(anno) && q[0]), km = n.piedi, usc = dati.uscite.filter((u) => !u.x && u.g.startsWith(anno) && u.t !== 'bici').sort((a, b) => b.km - a.km).slice(0, 5);
  const cotto = (x) => { x.fillStyle = '#4a2415'; x.fillRect(0, 0, W, H); const g = x.createRadialGradient(W * 0.2, H * 0.12, 0, W * 0.2, H * 0.12, W * 1.5); g.addColorStop(0, '#ec9a72'); g.addColorStop(1, 'rgba(74,36,21,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); };
  // il telefono ha contato i passi solo in pochi giorni: raccontano meglio i chilometri del file di Google
  if (km >= 20 && ps.giorni < gm.length * 0.6) s.push({ nome: 'passi', d: 6, disegna: (x, t) => {
    cotto(x); let y = testo(x, 'Ho camminato', 420, { px: 70, peso: 500 }); y = testo(x, `${conta(km, t)} km`, y + 110, { px: km >= 1e3 ? 150 : 190, peso: 700, col: '#fff3e6', inter: 0.62 }) + 60;
    if (usc.length) { testo(x, 'Le uscite più lunghe', y, { px: 50, peso: 500, fam: SANS, col: '#f3d9c6', al: e3((t - 0.7) / 0.5) }); usc.forEach((u, i) => { const v = e3((t - 0.9 - i * 0.25) / 0.6), Y = y + 120 + i * 150; testo(x, u.n || dico(USCITE[u.t][0]), Y, { px: 58, peso: 600, fam: SANS, al: v, max: W - 420 }); testo(x, new Date(u.g + 'T12:00:00').toLocaleDateString(LOC, { day: 'numeric', month: 'long' }), Y + 56, { px: 40, peso: 500, fam: SANS, col: '#f3d9c6', al: v }); x.save(); x.globalAlpha = v; x.textAlign = 'right'; x.fillStyle = '#fff3e6'; x.font = `600 58px ${SANS}`; x.fillText(`${u.km.toLocaleString(LOC, { maximumFractionDigits: 1 })} km`, W - 80, Y); x.restore(); }); }
  } }); else if (ps.tot > 1000) s.push({ nome: 'passi', d: 6, disegna: (x, t) => {
    cotto(x); let y = testo(x, 'Ho camminato', 420, { px: 70, peso: 500 }); y = testo(x, conta(ps.tot, t), y + 110, { px: ps.tot >= 1e6 ? 190 : 230, peso: 700, col: '#fff3e6', inter: 0.62 }); y = testo(x, 'passi', y, { px: 96 }) + 50;
    const l = ps.paesi.slice(0, 5), max = l.length ? l[0].n : 1; l.forEach((q, i) => { const v = e3((t - 0.9 - i * 0.25) / 0.6), Y = y + i * 168; testo(x, `${info(q.k).f} ${info(q.k).n}`, Y, { px: 50, peso: 500, fam: SANS, al: v }); x.save(); x.globalAlpha = v; x.textAlign = 'right'; x.fillStyle = '#fff3e6'; x.font = `600 50px ${SANS}`; x.fillText(Math.round(q.n * v).toLocaleString(LOC), W - 80, Y); x.restore(); x.fillStyle = '#f8e6b6'; x.beginPath(); const L = (W - 160) * Math.max(0.015, q.n / max) * v; if (x.roundRect) x.roundRect(80, Y + 28, L, 12, 6); else x.rect(80, Y + 28, L, 12); x.fill(); });
  } });
  // il dislivello, misurato in campanili: il Torrazzo di Cremona è alto 112 metri
  if (su.tot >= 100) s.push({ nome: 'salita', d: 4, disegna: (x, t) => { nero(x); const v = e3(t / 1.8), b = H - 260; x.fillStyle = '#2b3a34'; x.beginPath(); x.moveTo(0, H); x.lineTo(0, b); [[0.16, 170], [0.3, 90], [0.52, 520], [0.66, 300], [0.8, 430], [1, 120]].forEach(([a, h2]) => x.lineTo(W * a, b - h2 * v)); x.lineTo(W, H); x.fill(); x.fillStyle = '#f3f1ec'; x.beginPath(); const px = W * 0.52, py = b - 520 * v; x.moveTo(px, py); x.lineTo(px - 0.22 * W * 0.3, py + 430 * v * 0.3); x.lineTo(px - 22, py + 88 * v); x.lineTo(px + 12, py + 132 * v); x.lineTo(px + 0.14 * W * 0.4, py + 220 * v * 0.4); x.fill(); let y = testo(x, 'Sono salito di', 440, { px: 70, peso: 500, col: '#aeaba4' }); y = testo(x, `${conta(su.tot, t)} m`, y + 110, { px: su.tot >= 1e4 ? 142 : su.tot >= 1e3 ? 164 : 200, peso: 700, col: '#f8e6b6', inter: 0.62 }); testo(x, su.tot >= 8849 ? tx`${(su.tot / 8849).toLocaleString(LOC, { maximumFractionDigits: 1 })} volte l'Everest` : tx`${Math.max(1, Math.round(su.tot / 112))} volte il Torrazzo di Cremona`, y + 10, { px: 54, peso: 500, fam: SANS, al: e3((t - 0.9) / 0.5) }); } });
  // 4. giorni e viaggio più lungo
  const lungo = n.vs.filter((v) => tipoViaggio(v) !== 'casa').map((v) => ({ v, g: durataViaggio(v) })).sort((a, b) => b.g - a.g)[0];
  if (n.giorni) s.push({ nome: 'giorni', d: 4, disegna: (x, t) => { nero(x); const pct = n.giorni / 365, q = 26, lato = (W - 160) / q; for (let i = 0; i < 365; i++) { const on = i < 365 * pct * e3(t / 1.8), X = 80 + (i % q) * lato, Y = 1180 + Math.floor(i / q) * lato; x.beginPath(); x.arc(X + lato / 2, Y + lato / 2, lato * 0.34, 0, 7); x.fillStyle = on ? '#e2bd6c' : '#1d1f23'; x.fill(); } let y = testo(x, conta(n.giorni, t), 520, { px: 340, peso: 700, col: '#f8e6b6', inter: 0.42 }); y = testo(x, n.giorni === 1 ? 'giorno in viaggio' : 'giorni in viaggio', y, { px: 84 }); if (lungo && lungo.g > 1) testo(x, tx`Il più lungo: ${lungo.v.nome}, ${lungo.g} giorni`, y + 70, { px: 48, peso: 500, fam: SANS, col: '#aeaba4', al: e3((t - 1) / 0.5) }); } });
  // 5. compagno
  if (n.compagno) s.push({ nome: 'compagno', d: 4, disegna: (x, t) => { x.fillStyle = '#24433c'; x.fillRect(0, 0, W, H); const g = x.createRadialGradient(W * 0.8, H * 0.2, 0, W * 0.8, H * 0.2, W * 1.4); g.addColorStop(0, '#74bda9'); g.addColorStop(1, 'rgba(36,67,60,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); let y = testo(x, 'Quasi sempre con', 780, { px: 70, peso: 500 }); y = testo(x, n.compagno.q.nome, y + 110, { px: 170, peso: 700, col: '#fff', al: e3((t - 0.4) / 0.5) }); testo(x, plurale(n.compagno.n, 'viaggio insieme', 'viaggi insieme'), y - 40, { px: 60, peso: 500, fam: SANS, al: e3((t - 0.9) / 0.5) }); } });
  // 6. posto più lontano
  if (n.lontano && n.lontano.km > 200) s.push({ nome: 'lontano', d: 4, disegna: (x, t) => { nero(x); const p = n.lontano.p; const g = x.createRadialGradient(W / 2, H * 1.05, 0, W / 2, H * 1.05, H * 0.75); g.addColorStop(0, '#c07a58'); g.addColorStop(1, 'rgba(6,6,7,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); let y = testo(x, 'Il punto più lontano da casa', 600, { px: 66, peso: 500, col: '#aeaba4' }); y = testo(x, `${info(p.paese).f} ${p.nome}`, y + 90, { px: 130, peso: 700, al: e3((t - 0.3) / 0.5) }); y = testo(x, `${conta(n.lontano.km, t - 0.4)} km`, y + 60, { px: 110, peso: 600, col: '#ec9a72' }); testo(x, dataLunga(p.data), y, { px: 50, peso: 500, fam: SANS, col: '#aeaba4' }); } });
  // 7. foto dell'anno
  const foto = n.vs.flatMap((v) => (v.foto || []).map((f) => ({ f, v }))).slice(0, 4), img = []; for (const q of foto) { const u = await urlFoto(q.f); if (!u) continue; const i = new Image(); i.src = u; try { await i.decode(); img.push(i); } catch (e) { /* foto rotta */ } }
  if (img.length) s.push({ nome: 'foto', d: 2 * Math.ceil(1 + img.length * 0.8), disegna: (x, t) => { nero(x); img.forEach((im, i) => { const v = e3((t - i * 1.4) / 0.5); if (v <= 0) return; const L = 820, z = Math.max(L / im.width, L / im.height), a = (i % 2 ? 1 : -1) * (0.04 + i * 0.012); x.save(); x.translate(W / 2 + (i % 2 ? 40 : -40), 880 + i * 46 + (1 - v) * 1400); x.rotate(a); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = 50; x.fillStyle = '#f3f1ec'; x.fillRect(-L / 2 - 34, -L / 2 - 34, L + 68, L + 150); x.shadowColor = 'transparent'; x.beginPath(); x.rect(-L / 2, -L / 2, L, L); x.clip(); x.drawImage(im, (-im.width * z) / 2, (-im.height * z) / 2, im.width * z, im.height * z); x.restore(); }); testo(x, 'Da tenere', 270, { px: 90 }); } });
  // 8. il metallo dell'anno: il paese più prezioso
  const pz = n.paesi.filter((k) => k !== dati.casa).sort((a, b) => volteDi(b) - volteDi(a))[0] || n.paesi[0];
  if (pz) { const sg = sagoma({ k: pz }), a = aspettoPaese(pz), t0 = sg && adatta(sg, W - 120, 860, 0.9); if (sg) s.push({ nome: 'metallo', d: 4, disegna: (x, t) => { nero(x); const g = x.createRadialGradient(W / 2, 960, 0, W / 2, 960, 900); g.addColorStop(0, tinte(a)[0] + '44'); g.addColorStop(1, 'rgba(6,6,7,0)'); x.fillStyle = g; x.fillRect(0, 0, W, H); testo(x, `${info(pz).f} ${info(pz).n}`, 330, { px: 110, peso: 700 }); x.save(); const z = 0.9 + 0.1 * e3(t / 0.7); disegnaMetallo(x, sg, { k: t0.k * z, x: 60 + (t0.x - (W - 120) / 2) * z + (W - 120) / 2, y: 520 + (t0.y - 430) * z + 430 }, a, 1); x.restore(); const q = volteDi(pz); testo(x, METALLI[a.liv].nome, 1580, { px: 110, peso: 700, col: tinte(a)[1], al: e3((t - 0.5) / 0.5) }); testo(x, q === 1 ? 'La prima visita. Torna e diventa più prezioso.' : tx`${q} visite: il tuo paese più prezioso.`, 1680, { px: 48, peso: 500, fam: SANS, col: '#aeaba4', al: e3((t - 0.8) / 0.5) }); } }); }
  // 9. riassunto, quello da condividere
  const cont = [...new Set(n.paesi.map((k) => info(k).c).filter(Boolean))].map((c) => CONTINENTI[c]);
  s.push({ nome: 'riassunto', d: musica.FINALE, disegna: (x, t) => { oro(x, t * 0.4); x.fillStyle = 'rgba(6,6,7,.94)'; x.beginPath(); if (x.roundRect) x.roundRect(50, 250, W - 100, H - 500, 56); else x.rect(50, 250, W - 100, H - 500); x.fill(); x.save(); x.translate(40, 0); let y = testo(x, tx`Il mio ${anno}`, 420, { px: 96, peso: 700, col: '#f8e6b6', max: W - 260 }); const r = [[n.paesi.length, n.paesi.length === 1 ? 'paese' : 'paesi'], [n.nuovi.length, n.nuovi.length === 1 ? 'grattato per la prima volta' : 'grattati per la prima volta'], [n.vs.length, n.vs.length === 1 ? 'viaggio' : 'viaggi'], [n.giorni, n.giorni === 1 ? 'giorno in viaggio' : 'giorni in viaggio'], [n.km, 'km']].filter((q) => q[0]); r.forEach(([v, q], i) => { const Y = y + 110 + i * 168; testo(x, quanti(v), Y, { px: 100, peso: 700, max: W - 260 }); testo(x, q, Y + 56, { px: 42, peso: 500, fam: SANS, col: '#aeaba4', max: W - 260 }); }); y += 110 + r.length * 168; testo(x, [n.compagno ? tx`Con ${n.compagno.q.nome}` : '', cont.length ? elenco(cont) : ''].filter(Boolean).join('. '), y + 10, { px: 42, peso: 500, fam: SANS, max: W - 260 }); testo(x, 'Gratta & Viaggia', H - 320, { px: 40, peso: 600, col: '#e2bd6c' }); x.restore(); } });
  return s;
}
export async function apriRiepilogo(anno) {
  const son = musica.suonatore(); // subito, finché vale il tocco che ha aperto il riepilogo
  let chiuso = false, raf = 0, liberaTutto = () => {};
  const f = apriFoglio({ nome: 'riepilogo', etichetta: tx`Il tuo ${anno}`, tutto: true, libero: true, vivo: false, alChiudere: () => { chiuso = true; cancelAnimationFrame(raf); if (son) son.chiudi(); liberaTutto(); document.removeEventListener('visibilitychange', visibile); }, corpo: (c) => { c.style.padding = 0; metti(c, [h('p.vuoto', { style: 'padding:45vh 20px 0;text-align:center;max-width:none', role: 'status' }, 'Metto in fila i ricordi…')]); } });
  const visibile = () => { if (son) son.pausa(document.hidden); };
  document.addEventListener('visibilitychange', visibile);
  const conMusica = son ? son.prepara().catch(() => false) : Promise.resolve(false);
  let s; try { s = await costruisci(anno, () => chiuso); await Promise.race([conMusica, new Promise((ok) => setTimeout(ok, 1500))]); } catch (e) { if (!chiuso) { indietro(); avviso('Non sono riuscito a preparare il riepilogo'); } return; }
  const libera = () => s.forEach((q) => q.chiudi && q.chiudi()); if (chiuso) { libera(); return; } liberaTutto = libera;
  const cv = h('canvas', { width: W, height: H }), x = cv.getContext('2d'), tac = s.map(() => h('i')), vivo = h('p', { 'aria-live': 'polite', style: 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)' }); let i = 0, t = 0, prima = performance.now(), fermo = false;
  const spotify = () => dati.canzoni[anno] || '', ultima = () => i === s.length - 1;
  // la nostra musica segue il racconto: il finale entra con l'ultima schermata
  const suona = (daCapo) => { if (!son || !son.pronto || chiuso) return; if (spotify()) { son.zitto(); return; } if (!son.suona) { son.parti(s.slice(0, i).reduce((a, q) => a + q.d, 0) + t); if (ultima()) son.finale(); } else if (ultima()) { if (!son.inFinale) son.finale(); } else if (son.inFinale || daCapo) son.parti(i ? 4 : 0); };
  const vai = (n) => { if (n >= s.length) { fermo = true; t = s[i].d; return; } const c = n < i && n <= 0 && i > 1; i = Math.max(0, n); t = 0; fermo = false; vivo.textContent = tx`Schermata ${i + 1} di ${s.length}`; suona(c); };
  const passo = (ora) => {
    if (chiuso) return; raf = requestAnimationFrame(passo); const dt = Math.max(0, (ora - prima) / 1000); prima = ora;
    if (foglioAperto() !== f) return; // sopra c'è un altro pannello: il racconto aspetta
    if (!fermo && dt < 0.6) t += dt; if (movimentoRidotto()) t = Math.max(t, s[i].d - 0.01);
    x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; s[i].disegna(x, t); tac.forEach((q, n) => q.style.setProperty('--v', n < i ? '100%' : n > i ? '0%' : limita(t / s[i].d, 0, 1) * 100 + '%'));
    if (!fermo && t >= s[i].d && !movimentoRidotto()) vai(i + 1);
  };
  const manda = async () => { fermo = true; t = s[i].d - 0.01; const q = document.createElement('canvas'); q.width = W; q.height = H; s[i].disegna(q.getContext('2d'), t); const b = await new Promise((ok) => q.toBlob(ok, 'image/png')); await mandaFile(new File([b], `il-mio-${anno}-${s[i].nome}.png`, { type: 'image/png' }), 'Immagine scaricata'); };
  const bMuto = h('button.tondo', { type: 'button', onclick: () => { son.muto(!musica.muto()); if (son.bloccato) son.pausa(false); segnaMuto(); } }), segnaMuto = () => { const v = musica.muto(); bMuto.replaceChildren(icona(v ? 'muto' : 'suono')); bMuto.setAttribute('aria-label', dico(v ? 'Accendi la musica' : 'Spegni la musica')); }; segnaMuto();
  const posto = h('div.lettore'), scena = h('div.storia', { onpointerdown: () => { if (son && son.bloccato) { son.pausa(false); son.zitto(); suona(); } } }, cv, posto, vivo, h('div.tacche', { 'aria-hidden': 'true' }, tac),
    h('div.sopra', bMuto, h('button.tondo', { type: 'button', 'aria-label': 'Scegli la musica', onclick: () => apriMusica(anno, montaLettore) }, icona('nota')), h('button.tondo', { type: 'button', 'aria-label': 'Chiudi', onclick: () => indietro() }, icona('chiudi'))),
    h('div.zone', h('button', { type: 'button', 'aria-label': 'Schermata prima', onclick: () => vai(i - 1) }), h('button', { type: 'button', 'aria-label': 'Schermata dopo', onclick: () => vai(i + 1) })),
    h('div.fondo', bottone('.primario', 'condividi', 'Manda l\'immagine', manda), bottone('.secondario', 'video', 'Fai il video', () => { if (son) son.pausa(true); apriVideoAnno(anno, s, () => { if (son && !chiuso) son.pausa(false); }); })));
  let montato = '';
  const montaLettore = () => { const q = spotify(); bMuto.hidden = !!q || !son; scena.classList.toggle('con-lettore', !!q); if (q !== montato) { montato = q; posto.replaceChildren(...(q ? [musica.lettore(q)] : [])); } suona(); };
  f.corpoEl.replaceChildren(scena); f.prova = { s, vai, son, get i() { return i; }, get t() { return t; } };
  prima = performance.now(); raf = requestAnimationFrame(passo); montaLettore();
  if (son && !son.pronto) conMusica.then((ok) => { if (ok) suona(); });
}
async function mandaFile(file, detto) {
  let puo = false; try { puo = navigator.canShare && navigator.canShare({ files: [file] }); } catch (e) { /* no */ }
  if (puo) { try { await navigator.share({ files: [file] }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  scarica(file); avviso(detto);
}

// ---------- La musica di un anno ----------
export const mettiCanzone = (anno, id) => cambiaAnnullabile({ t: 'canzone', anno, id });
function apriMusica(anno, fatto) {
  apriFoglio({ nome: 'musica', titolo: tx`La musica del ${anno}`, alChiudere: fatto, corpo: (c, f) => {
    const ora = dati.canzoni[anno] || '', campo = h('input', { type: 'url', inputMode: 'url', autocomplete: 'off', placeholder: 'https://open.spotify.com/…', 'aria-label': 'Link di Spotify' }), st = h('p.piccolo-testo', { role: 'status' });
    const usa = () => { const id = musica.daSpotify(campo.value); if (!id) { st.textContent = dico(/spotify\.link/i.test(campo.value) ? 'Questo è un link accorciato: aprilo nel browser e copia l\'indirizzo intero.' : 'Non è un link di Spotify. In Spotify tocca Condividi, poi «Copia link».'); campo.focus(); return; } mettiCanzone(anno, id); chiudiFoglio(f); };
    campo.addEventListener('keydown', (e) => { if (e.key === 'Enter') usa(); });
    metti(c, [
      h('button.brano', { type: 'button', 'aria-pressed': String(!ora), onclick: () => { if (ora) mettiCanzone(anno, ''); chiudiFoglio(f); } }, h('span.disco', icona('nota', 26)), h('span.testi', h('b', 'Giro del mondo'), h('small', 'La nostra colonna sonora: lo stesso tema passa da uno strumento all\'altro, da un continente all\'altro.')), ora ? null : icona('fatto')),
      h('section.sezione', h('h3', 'La tua musica, da Spotify'),
        ora ? h('div', musica.lettore(ora), h('div.righe-bottoni', bottone('.secondario', 'cestino', 'Togli questa musica', () => { mettiCanzone(anno, ''); }))) : null,
        h('div.con-tasto', campo, h('button.primario', { type: 'button', onclick: usa }, 'Usa')), st,
        h('p.testo', { style: 'margin-top:14px' }, 'Per avere la musica del tuo Wrapped:'), h('ol.passi', h('li', tx`Apri Spotify e cerca la playlist con le tue canzoni più ascoltate del ${anno}.`), h('li', 'Tocca Condividi, poi «Copia link».'), h('li', 'Incolla il link qui sopra.')),
        h('p.piccolo-testo', { style: 'margin-top:14px' }, 'Nel riepilogo compare il lettore di Spotify: premi play e la musica resta mentre guardi. Senza accesso a Spotify in questo browser di solito si sente solo un\'anteprima.'))]);
  } });
}

// ---------- Il video con la colonna sonora ----------
function apriVideoAnno(anno, s, fatto) {
  const T = s.reduce((a, q) => a + q.d, 0); let via = false;
  apriFoglio({ nome: 'video-anno', titolo: tx`Il video del ${anno}`, vivo: false, alChiudere: () => { via = true; fatto(); }, corpo: (c, f) => {
    const box = h('div.anteprima.verticale', { hidden: true }), barra = h('i', { style: 'width:0' }), st = h('p.piccolo-testo', { role: 'status', style: 'margin-top:8px' }, 'Preparo il video…'), az = h('div.righe-bottoni');
    metti(c, [h('p.testo', tx`Tutto il racconto in ${T} secondi, in verticale e con la nostra colonna sonora: pronto per le storie.`), box, h('div.barretta', { style: 'margin-top:14px' }, barra), st, az, dati.canzoni[anno] ? h('p.piccolo-testo', { style: 'margin-top:14px' }, 'La tua musica di Spotify qui non c\'è: Spotify non permette di metterla in un video.') : null]);
    (async () => {
      try {
        const v = await import('./video.js'), cv = document.createElement('canvas'); cv.width = W; cv.height = H; const x = cv.getContext('2d');
        const scena = { canvas: cv, disegna: (t) => { let i = 0; while (i < s.length - 1 && t >= s[i].d) { t -= s[i].d; i++; } x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1; s[i].disegna(x, t); } };
        const file = await v.codifica(scena, T, (p) => { if (!via) { barra.style.width = p * 100 + '%'; st.textContent = tx`Creo il video: ${Math.round(p * 100)}%`; } }, `il-mio-${anno}-in-viaggio`, () => via, { musica, qualita: 0.08 }); if (via) return;
        f.file = file; box.replaceChildren(h('video', { src: URL.createObjectURL(file), playsInline: true, controls: true })); box.hidden = false; st.textContent = tx`Pronto: ${T} secondi, ${(file.size / 1048576).toLocaleString(LOC, { maximumFractionDigits: 1 })} MB.`;
        metti(az, [bottone('.primario', 'condividi', 'Condividi il video', () => mandaFile(file, 'Video scaricato')), bottone('.secondario', 'scarica', 'Scarica', () => { scarica(file); avviso('Video scaricato'); })]);
      } catch (e) { if (!via) st.textContent = dico('Il video non è riuscito: ') + (e.message || e); }
    })();
  } });
}
