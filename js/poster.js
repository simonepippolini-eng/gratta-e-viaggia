// Poster: anteprima, immagine, PDF e SVG per la stampa, cornice Frameo.
import { dico, tx } from './lingua.js';
import { oggi, scarica, percTesto, plurale, leggiLS, scriviLS, dataBreve, dataLunga, pausa } from './base.js';
import { h, metti, bottone, apriFoglio, avviso } from './fogli.js';
import { info, corpoPaese, caricaRegioni } from './geo.js';
import { dati, statistiche, ultimaPaese, aspettoPaese, titoloMappa } from './dati.js';
import { METALLI, ETICHETTE_VOLTE, PLATINO, sfumatura, ORO } from './metalli.js';
import { ScenaMondo, TEMI } from './scene.js';
import { fabbrica, RAGGIO } from './motore.js';
import { caricaDettagli, caricaDettagliCont, continentiIn } from './dettagli.js';
import { riquadro, disegnaScena, TIT, SANS, caratteriPronti, scriviIn, TelaSvg, SentieroSvg } from './tela.js';

// [pixel dell'immagine, millimetri per la stampa]
const F = {
  frameo: ['Cornice Frameo 10,1″', 2560, 1600], frameov: ['Cornice Frameo verticale', 1600, 2560], frame: ['Cornice 16:9', 1920, 1080], frame4k: ['Cornice 4K', 3840, 2160], framev: ['Cornice 9:16', 1080, 1920], quadro: ['Quadrato', 2160, 2160],
  a4: ['A4 orizzontale', 3508, 2480, 297, 210], a4v: ['A4 verticale', 2480, 3508, 210, 297], a3: ['A3 orizzontale', 4134, 2923, 420, 297], a2: ['A2 orizzontale', 4134, 2923, 594, 420], a1: ['A1 orizzontale', 4134, 2923, 841, 594], a1v: ['A1 verticale', 2923, 4134, 594, 841], a0: ['A0 orizzontale', 4134, 2923, 1189, 841],
  q5070: ['Quadro 70×50 cm', 4134, 2953, 700, 500], q70100: ['Quadro 100×70 cm', 4134, 2894, 1000, 700], q70100v: ['Quadro 70×100 cm', 2894, 4134, 700, 1000],
};
const GRUPPI = [['Cornice digitale', ['frameo', 'frameov', 'frame', 'frame4k', 'framev', 'quadro']], ['Stampa', ['a4', 'a4v', 'a3', 'a2', 'a1', 'a1v', 'a0']], ['Quadro', ['q5070', 'q70100', 'q70100v']]];
const STILI = { nero: ['Nero e oro', { s1: '#17181b', s2: '#050506', t: '#f3f1ec', m: '#a8a59e', a: '#e2bd6c', riga: 'rgba(255,255,255,.14)' }], notte: ['Notte e oro', { s1: '#0f2744', s2: '#060f1d', t: '#f3f1ec', m: '#a5b4c8', a: '#e2bd6c', riga: 'rgba(255,255,255,.16)' }], antica: ['Carta antica', null], carta: ['Carta e rame', { s1: '#f8f1e1', s2: '#eadcc0', t: '#2b2115', m: '#7c6a50', a: '#9c5b2e', riga: 'rgba(80,60,30,.25)' }] };
export async function preparaDettagli() {
  await Promise.all([caricaDettagli(), caratteriPronti(), ...Object.keys(dati.paesi).map(caricaRegioni)]);
  const corpi = Object.keys(dati.paesi).map((k) => corpoPaese(k, true)).filter(Boolean);
  const cs = new Set(corpi.flatMap((c) => continentiIn(c.r)));
  await Promise.all([...cs].map(caricaDettagliCont));
}
// Riquadro che contiene tutti i paesi grattati, senza territori lontani
export function riquadroViaggi(scena) {
  const r = [Infinity, Infinity, -Infinity, -Infinity];
  Object.keys(dati.paesi).forEach((k) => { const c = corpoPaese(k, true), q = c && scena.tr.riquadro(c.poli.flatMap((p) => p.anelli[0])); if (q) { r[0] = Math.min(r[0], q[0]); r[1] = Math.min(r[1], q[1]); r[2] = Math.max(r[2], q[2]); r[3] = Math.max(r[3], q[3]); } });
  return r[0] < r[2] ? r : null;
}
// La zona da ingrandire: il continente dove sei stato di più, se sul mondo intero sarebbe solo una macchia
function riquadroLente(scena) {
  const per = {}; Object.keys(dati.paesi).forEach((k) => { const c = info(k).c; if (c) (per[c] = per[c] || []).push(k); });
  const l = Object.values(per).sort((a, b) => b.length - a.length)[0]; if (!l) return null;
  const rq = l.map((k) => { const c = corpoPaese(k, true); return scena.tr.riquadro(c.poli.flatMap((p) => p.anelli[0])); }), piccoli = rq.filter((q) => q[2] - q[0] < RAGGIO * 0.55), u = piccoli.length ? piccoli : rq;
  const r = u.reduce((a, q) => [Math.min(a[0], q[0]), Math.min(a[1], q[1]), Math.max(a[2], q[2]), Math.max(a[3], q[3])]);
  return r[2] - r[0] < RAGGIO * 1.5 ? r : null;
}
const senzaBandiera = (t) => t.replace(/\p{Regional_Indicator}{2}\s*/gu, '').replace(/\p{Extended_Pictographic}\uFE0F?\s*/gu, '').trim();
let vecchia = null; // il modulo della carta antica, caricato quando serve
export async function preparaStile(s) { if (s === 'antica' && !vecchia) { const m = await import('./antica.js'); await m.antica.carica(); vecchia = m; } }
export function disegnaPoster(x, w, hh, { stile = 'nero', titolo = titoloMappa(), vista = 'mondo' } = {}) {
  if (stile === 'antica') { const s = new ScenaMondo(); vecchia.posterAntico(x, w, hh, { titolo: senzaBandiera(titolo), vista, viaggi: ((vista !== 'casa' || hh > w) && riquadroLente(s)) || riquadroViaggi(s) }); return; }
  const vett = !!x.vettoriale, C = STILI[stile][1], u = Math.min(w, hh) / 100, m = u * 5, vert = hh > w * 1.05, lato = !vert && w > hh * 1.12;
  const sf = x.createRadialGradient(w / 2, hh * 0.3, 0, w / 2, hh * 0.45, Math.max(w, hh) * 0.85); sf.addColorStop(0, C.s1); sf.addColorStop(1, C.s2);
  x.fillStyle = sf; x.fillRect(0, 0, w, hh); x.textBaseline = 'alphabetic';
  const s = statistiche(), chiavi = Object.keys(dati.paesi);
  x.fillStyle = C.t; scriviIn(x, vett ? senzaBandiera(titolo) : titolo, m, m + u * 5.2, w - 2 * m, 600, u * 5.4, TIT);
  x.fillStyle = C.m; scriviIn(x, [plurale(s.paesi, 'paese', 'paesi'), s.regioni ? plurale(s.regioni, 'regione', 'regioni') : '', tx`${percTesto(s.perc)} delle terre emerse`, s.posti ? plurale(s.posti, 'posto', 'posti') : ''].filter(Boolean).join(', '), m, m + u * 9.4, w - 2 * m, 400, u * 2.2, SANS);
  // aree: mappa, dettaglio dei viaggi (se il mondo è grande e i viaggi piccoli), elenco
  const scena = new ScenaMondo(); scena.tema = TEMI[stile]; scena.spazioScritte = 9000; scena.senzaBordo = vista === 'casa';
  const rv = riquadroViaggi(scena), su = m + u * 13, giu = hh - m, soloViaggi = vista === 'casa' && rv;
  const rl = soloViaggi ? null : riquadroLente(scena), lente = !!rl, col = lato ? w * 0.27 : 0, sotto = lato ? 0 : (vert ? hh * 0.36 : hh * 0.3);
  const aM = { x: m, y: su, w: w - 2 * m - (col ? col + u * 4 : 0), h: giu - su - (sotto ? sotto + u * 3 : u * 3.5) };
  const cornice = (a, r) => { x.beginPath(); x.roundRect(a.x, a.y, a.w, a.h, r); x.lineWidth = u * 0.16; x.strokeStyle = C.a; x.globalAlpha = 0.7; x.stroke(); x.globalAlpha = 1; };
  const scala = u / 7.2;
  if (soloViaggi) { const r = u * 1.6; x.save(); x.beginPath(); x.roundRect(aM.x, aM.y, aM.w, aM.h, r); x.clip(); x.fillStyle = TEMI[stile].mare[0]; x.fillRect(aM.x, aM.y, aM.w, aM.h); x.restore(); disegnaScena(x, scena, riquadro(aM, rv, scala, { aria: 0.9, maxK: 40 }), aM, { raggio: r }); cornice(aM, r); }
  else {
    // il mondo sta in alto se avanza spazio, e lascia posto alla lente
    const prop = 1.92, hM = Math.min(aM.h, aM.w / prop); const a = { ...aM, y: aM.y + (lato ? (aM.h - hM) / 2 : 0), h: hM }; aM.y = a.y; aM.h = a.h;
    disegnaScena(x, scena, riquadro(a, scena.limiti, scala, { aria: 1 }), a);
  }
  let L;
  if (lato) L = { x: w - m - col, y: su, w: col, h: giu - su }; else { const y = vert && !soloViaggi ? aM.y + aM.h + u * 4 : giu - sotto; L = { x: m, y, w: w - 2 * m, h: giu - y }; }
  if (lente) {
    const a = lato ? { x: L.x, y: L.y, w: L.w, h: Math.min(L.w * 0.92, L.h * 0.45) } : { x: L.x, y: L.y, w: L.w * (vert ? 1 : 0.4), h: vert ? Math.min(L.h * 0.52, L.w * 0.8) : L.h - u * 4 }, s2 = new ScenaMondo(); s2.tema = TEMI[stile]; s2.spazioScritte = 5200; s2.senzaBordo = true;
    const r = u * 1.4; x.save(); x.beginPath(); x.roundRect(a.x, a.y, a.w, a.h, r); x.clip(); x.fillStyle = TEMI[stile].mare[0]; x.fillRect(a.x, a.y, a.w, a.h); x.restore();
    disegnaScena(x, s2, riquadro(a, rl, scala * 0.92, { aria: 0.9, maxK: 40 }), a, { raggio: r }); cornice(a, r);
    if (lato || vert) { L.y += a.h + u * 3; L.h -= a.h + u * 3; } else { L.x += a.w + u * 4; L.w -= a.w + u * 4; }
  }
  // elenco: prima casa, poi dal viaggio più recente
  const casa = dati.casa && dati.paesi[dati.casa] ? dati.casa : '', hL = L.h - u * 4.2;
  chiavi.sort((a, b) => (b === casa) - (a === casa) || ultimaPaese(b).localeCompare(ultimaPaese(a)) || info(a).n.localeCompare(info(b).n, 'it'));
  let fs = u * 2.3, nc, nr; const largo = () => fs * 15;
  for (;;) { nc = Math.max(1, Math.floor((L.w + fs) / largo())); nr = Math.max(1, Math.floor(hL / (fs * 1.62))); if (nc * nr >= chiavi.length || fs < u * 1.15) break; fs *= 0.94; }
  nr = Math.min(nr, Math.max(1, Math.ceil(chiavi.length / nc))); // colonne pari
  const cap = nc * nr, wc = L.w / nc, quanti = chiavi.length > cap ? cap - 1 : chiavi.length;
  chiavi.slice(0, quanti).forEach((k, i) => {
    let X = L.x + Math.floor(i / nr) * wc; const Y = L.y + fs * 1.1 + (i % nr) * fs * 1.62;
    X += bandiera(x, info(k).f, X, Y, fs, vett);
    x.textAlign = 'left'; const ul = k === casa ? dico('casa') : dataBreve(ultimaPaese(k)); x.font = `400 ${fs * 0.86}px ${SANS}`; const wu = ul ? x.measureText(ul).width + fs * 0.5 : 0, inizio = L.x + Math.floor(i / nr) * wc;
    const corona = aspettoPaese(k).liv === PLATINO, spazio = wc - (X - inizio) - wu - (corona ? fs * 1.3 : 0) - fs * 0.6;
    x.fillStyle = C.t; let n = info(k).n; x.font = `500 ${fs}px ${SANS}`; if (x.measureText(n).width > spazio) { while (n.length > 4 && x.measureText(n + '…').width > spazio) n = n.slice(0, -1); n = n.trimEnd() + '…'; }
    x.fillText(n, X, Y); X += x.measureText(n).width + fs * 0.5;
    if (corona) { disegnaCorona(x, X + fs * 0.42, Y - fs * 0.36, fs * 0.84); X += fs * 1.25; }
    x.fillStyle = k === casa ? C.a : C.m; x.font = `400 ${fs * 0.86}px ${SANS}`; x.fillText(ul, X, Y);
  });
  if (chiavi.length > quanti) { const i = quanti; x.fillStyle = C.m; x.font = `400 ${fs}px ${SANS}`; x.fillText(tx`e altri ${chiavi.length - quanti}`, L.x + Math.floor(i / nr) * wc, L.y + fs * 1.1 + (i % nr) * fs * 1.62); }
  if (!chiavi.length) { x.fillStyle = C.m; x.font = `400 ${u * 2.3}px ${SANS}`; x.fillText(dico('Pronto da grattare'), L.x, L.y + u * 2.4); }
  // legenda e data
  const ly = giu - u * 0.2, q = u * 1.5; let lx = lato ? L.x : m;
  if (chiavi.length) { x.font = `400 ${u * 1.6}px ${SANS}`; const passo = lato ? L.w / 5 : u * 6.4; METALLI.forEach((_, i) => { x.beginPath(); x.arc(lx + q / 2, ly - q * 0.42, q * 0.52, 0, Math.PI * 2); x.fillStyle = sfumatura(x, [lx, ly - q, lx + q, ly], { liv: i, oss: 0 }); x.fill(); x.fillStyle = C.m; x.fillText(ETICHETTE_VOLTE[i], lx + q * 1.45, ly); lx += passo; }); }
  x.fillStyle = C.m; x.font = `400 ${u * 1.5}px ${SANS}`; x.textAlign = lato ? 'left' : 'right'; x.fillText(tx`Aggiornato al ${dataLunga(oggi())}`, lato ? m : w - m, ly); x.textAlign = 'left';
}
const immagini = new Map();
function bandiera(x, f, X, Y, fs, vett) {
  if (!f || !/\p{Regional_Indicator}{2}/u.test(f)) return 0;
  if (!vett) { x.font = `${fs}px ${SANS}`; x.textAlign = 'left'; x.fillStyle = '#fff'; x.fillText(f, X, Y); return x.measureText(f).width + fs * 0.4; }
  let c = immagini.get(f);
  if (!c) { const H = 96; c = document.createElement('canvas'); const g0 = c.getContext('2d'); g0.font = `${H}px ${SANS}`; c.width = Math.ceil(g0.measureText(f).width) || H; c.height = Math.ceil(H * 1.22); const g = c.getContext('2d'); g.font = `${H}px ${SANS}`; g.fillText(f, 0, H * 0.96); immagini.set(f, c); }
  const s = fs / 96; x.drawImage(c, X, Y - fs * 0.96, c.width * s, c.height * s); return c.width * s + fs * 0.4;
}
function disegnaCorona(x, cx, cy, s) {
  const w = s, hh = s * 0.74, a = cx - w / 2, b = cy - hh / 2, g = x.createLinearGradient(a, b, a + w, b + hh); ORO.forEach(([o, c]) => g.addColorStop(o, c)); x.fillStyle = g;
  x.beginPath(); [[0, 0.28], [0.27, 0.6], [0.5, 0.1], [0.73, 0.6], [1, 0.28], [0.88, 0.8], [0.12, 0.8]].forEach(([p, q], i) => (i ? x.lineTo(a + w * p, b + hh * q) : x.moveTo(a + w * p, b + hh * q))); x.closePath(); x.fill();
  x.beginPath(); x.rect(a + w * 0.12, b + hh * 0.86, w * 0.76, hh * 0.14); x.fill();
}
export function posterTela(formato, opz, max = 0) {
  const [, W, H] = F[formato], s = max ? max / Math.max(W, H) : 1, c = document.createElement('canvas'); c.width = Math.round(W * s); c.height = Math.round(H * s);
  disegnaPoster(c.getContext('2d'), c.width, c.height, opz); return c;
}
export function posterVettoriale(formato, opz) {
  const [, W, H, wm, hm] = F[formato], wmm = wm || Math.round((W * 25.4) / 96), hmm = hm || Math.round((H * 25.4) / 96), t = new TelaSvg(Math.round(wmm * 4), Math.round(hmm * 4)), prima = fabbrica.nuovo;
  fabbrica.nuovo = nuovoSvg;
  try { disegnaPoster(t, t.w, t.h, opz); } finally { fabbrica.nuovo = prima; }
  return { testo: t.testo(wmm, hmm), wmm, hmm };
}
const nuovoSvg = () => new SentieroSvg();
let stampaPronta = null;
export const script = (src, nome) => new Promise((ok, ko) => { if (window[nome]) { ok(window[nome]); return; } const s = document.createElement('script'); s.src = src; s.onload = () => ok(window[nome]); s.onerror = () => { s.remove(); ko(new Error('Controlla la connessione.')); }; document.head.append(s); });
export async function posterPdf(formato, opz) {
  const foto = opz.stile === 'antica', { testo, wmm, hmm } = foto ? { wmm: F[formato][3] || Math.round((F[formato][1] * 25.4) / 96), hmm: F[formato][4] || Math.round((F[formato][2] * 25.4) / 96) } : posterVettoriale(formato, opz);
  if (!stampaPronta) stampaPronta = script('lib/stampa.js', 'GVS').catch((e) => { stampaPronta = null; throw e; });
  const S = await stampaPronta;
  if (foto) { const d = new S.jsPDF({ orientation: wmm > hmm ? 'landscape' : 'portrait', unit: 'mm', format: [wmm, hmm] }); d.addImage(posterTela(formato, opz).toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, wmm, hmm); d.setProperties({ title: opz.titolo || titoloMappa(), creator: 'Gratta & Viaggia' }); return d.output('blob'); }
  const el = new DOMParser().parseFromString(testo, 'image/svg+xml').documentElement;
  const doc = new S.jsPDF({ orientation: wmm > hmm ? 'landscape' : 'portrait', unit: 'mm', format: [wmm, hmm], compress: true }), box = h('div', { style: 'position:fixed;left:-99999px;top:0;width:1px;height:1px;overflow:hidden' }, el);
  document.body.append(box); try { await doc.svg(el, { x: 0, y: 0, width: wmm, height: hmm }); } finally { box.remove(); }
  doc.setProperties({ title: opz.titolo || titoloMappa(), creator: 'Gratta & Viaggia' });
  return doc.output('blob');
}
const png = (c) => new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error('Immagine troppo grande per questo dispositivo: scegli un formato più piccolo.'))), 'image/png'));

export function apriPoster() {
  const sc = { formato: 'frameo', stile: 'nero', vista: 'mondo', ...leggiLS('gev.poster', {}) }; if (!F[sc.formato]) sc.formato = 'frameo'; if (!STILI[sc.stile]) sc.stile = 'nero'; if (document.body.dataset.stile === 'antica' && !leggiLS('gev.poster', null)) sc.stile = 'antica';
  let titolo = titoloMappa(), pronto = null, turno = 0;
  apriFoglio({ nome: 'poster', titolo: 'Poster', vivo: false, corpo: (c, f) => {
    const ant = h('img', { alt: 'Anteprima del poster' }), box = h('div.anteprima', h('p.piccolo-testo', 'Preparo l\'anteprima…')), azioni = h('div.righe-bottoni');
    const opz = () => ({ stile: sc.stile, vista: sc.vista, titolo: titolo.trim() || titoloMappa() }), nome = (e) => `gratta-e-viaggia-${sc.formato}-${oggi()}.${e}`;
    const lavora = async (b, fai) => { b.disabled = true; avviso('Preparo il file…', { ms: 20000 }); await pausa(40); try { await fai(); } catch (e) { avviso(tx`Non sono riuscito: ${e.message || e}`, { ms: 5000 }); } b.disabled = false; };
    const pieno = async () => pronto || (pronto = new File([await png(posterTela(sc.formato, opz()))], nome('png'), { type: 'image/png' }));
    const disegnaAzioni = () => {
      let puo = false; try { puo = !!(pronto && navigator.canShare && navigator.canShare({ files: [pronto] })); } catch (e) { /* no */ }
      azioni.replaceChildren(...[
        pronto && puo ? bottone('.primario', 'condividi', 'Manda l\'immagine', async () => { try { await navigator.share({ files: [pronto] }); } catch (e) { if (e.name !== 'AbortError') scarica(pronto); } }) : bottone('.primario', 'quadro', 'Prepara l\'immagine', (e) => lavora(e.currentTarget, async () => { await pieno(); avviso('Immagine pronta'); if (!navigator.canShare) scarica(pronto); disegnaAzioni(); })),
        pronto && puo ? bottone('.secondario', 'scarica', 'Scarica', () => scarica(pronto)) : null,
        bottone('.secondario', 'scarica', 'PDF per la stampa', (e) => lavora(e.currentTarget, async () => { scarica(new File([await posterPdf(sc.formato, opz())], nome('pdf'), { type: 'application/pdf' })); avviso('PDF scaricato'); })),
        sc.stile === 'antica' ? null : bottone('.secondario', 'scarica', 'SVG', (e) => lavora(e.currentTarget, async () => { scarica(new File(['<?xml version="1.0" encoding="UTF-8"?>\n' + posterVettoriale(sc.formato, opz()).testo], nome('svg'), { type: 'image/svg+xml' })); avviso('SVG scaricato'); })),
        bottone('.secondario', null, 'Stampa', (e) => lavora(e.currentTarget, async () => { const im = new Image(), u = URL.createObjectURL(await pieno()); im.src = u; await im.decode(); document.getElementById('stampa').replaceChildren(im); await pausa(80); avviso('Apro la stampa'); window.print(); setTimeout(() => URL.revokeObjectURL(u), 60000); }))].filter(Boolean));
    };
    const rifai = async () => { const mio = ++turno; pronto = null; disegnaAzioni(); scriviLS('gev.poster', sc); await pausa(30); await preparaStile(sc.stile).catch(() => { sc.stile = 'nero'; avviso('Non riesco a caricare la carta antica: controlla la connessione'); }); if (mio !== turno || f.chiuso) return; try { ant.src = posterTela(sc.formato, opz(), 1000).toDataURL('image/jpeg', 0.88); box.replaceChildren(ant); } catch (e) { box.replaceChildren(h('p.piccolo-testo', 'Anteprima non disponibile su questo dispositivo.')); } };
    const scelta = (k, voci) => { const s = h('select', { onchange: (e) => { sc[k] = e.target.value; rifai(); } }, voci); s.value = sc[k]; return s; };
    let t = 0;
    metti(c, [box, azioni, h('div.due', h('label.campo', h('span', 'Formato'), scelta('formato', GRUPPI.map(([g, l]) => h('optgroup', { label: g }, l.map((k) => h('option', { value: k }, F[k][0])))))), h('label.campo', h('span', 'Colori'), scelta('stile', Object.entries(STILI).map(([k, [n]]) => h('option', { value: k }, n))))),
      h('label.campo', h('span', 'Cosa si vede'), scelta('vista', [h('option', { value: 'mondo' }, 'Tutto il mondo, con i viaggi in grande'), h('option', { value: 'casa' }, 'Solo dove sono stato')])),
      h('label.campo', h('span', 'Titolo'), h('input', { type: 'text', maxlength: 40, value: titolo, oninput: (e) => { titolo = e.target.value; clearTimeout(t); t = setTimeout(rifai, 400); } })),
      h('p.piccolo-testo', { style: 'margin-top:14px' }, 'Per i quadri grandi usa il PDF: resta nitido a qualsiasi misura (la carta antica è un\'immagine: bene fino al 70×50). Per la Frameo prepara l\'immagine e mandala all\'app Frameo dal telefono.')]);
    disegnaAzioni(); preparaDettagli().then(() => { if (!f.chiuso) rifai(); });
  } });
}
