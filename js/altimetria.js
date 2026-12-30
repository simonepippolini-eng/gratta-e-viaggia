// Dentro un viaggio, tutto quello che si sa del movimento: passi, dislivello, giorno per giorno; la mappa del percorso e l'altimetria che scorre di lato, ora per ora.
import { dico, tx, LOC } from './lingua.js';
import { oggi, dataLunga, leggiLS, scriviLS, limita, movimentoRidotto } from './base.js';
import { h, metti } from './fogli.js';
import { icona } from './icone.js';
import { dati, dateViaggio, viaggioVero, nelViaggio, quotaDi } from './dati.js';
import { distanzaKm } from './geo.js';
import { MEZZI, decodifica } from './mosse.js';
import { percorsoDi, tratteDelGiorno } from './percorsi.js';
import { quoteDi } from './quote.js';
import { mappina, TINTE } from './mappina.js';
import { quanti, passiDi, salitaDi, kmPiedi, salitaStimata } from './passi.js';
import { apriAttivita, rigaUscita, puntiDi, nomeUscita } from './attivita.js';

const piu = (g, n) => new Date(Date.parse(g + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10), nome = (g, f) => new Date(g + 'T12:00:00').toLocaleDateString(LOC, f), uno = (v) => (v < 100 ? v.toLocaleString(LOC, { maximumFractionDigits: 1 }) : quanti(v)), ora = (m) => `${Math.floor((m % 1440) / 60)}:${String(Math.floor(m % 60)).padStart(2, '0')}`;
const MAX_GIORNI = 60, MISURE = { passi: ['scarpa', 'Passi', passiDi, (v) => quanti(v)], salita: ['salita', 'Dislivello', salitaDi, (v) => `${quanti(v)} m`], piedi: ['piedi', 'A piedi', kmPiedi, (v) => `${uno(v)} km`], bici: ['bici', 'In bici', (g) => (dati.moto[g] || [0, 0])[1], (v) => `${uno(v)} km`] };
function giorni(v) { const d = dateViaggio(v), o = []; if (!d.dal || !viaggioVero(v)) return o; for (let g = d.dal, i = 0; g <= (d.al || d.dal) && g <= oggi() && i < 400; g = piu(g, 1), i++) o.push(g); return o; }

// Le tratte di ogni giorno: il percorso vero, o quelle del viaggio messe in fila se il percorso non c'è
async function tratte(v, l) {
  const o = []; for (const g of l) {
    const p = await percorsoDi(g).catch(() => null); let t = p ? tratteDelGiorno(p).filter((q) => q.punti.length > 1 && nelViaggio(v, g, q.o, q.min)) : [];
    if (!t.length) { let m = 540; t = (v.mosse || []).filter((q) => q.g === g && q.p).map((q) => { const min = q.min || Math.max(20, q.km * (q.m === 'piedi' ? 13 : q.m === 'aereo' ? 0.15 : 1)), z = { m: q.m, o: m, min, km: q.km, punti: decodifica(q.p), circa: true }; m += min + 30; return z; }); }
    o.push({ g, t: t.sort((a, b) => a.o - b.o) });
  } return o;
}
// ---------- Le quote ----------
// Un giorno: [[minuto, quota, mezzo, lon, lat]…]. Restano su questo dispositivo, così la volta dopo si vedono subito.
const LS = 'gev.profili', peso = (d) => d.t.reduce((s, q) => s + q.punti.length * 7 + Math.round(q.km), 1);
const lettere = ['aereo', 'treno', 'auto', 'bus', 'nave', 'bici', 'piedi', 'altro', 'metro', 'tram']; // l'ordine è quello dei profili già salvati: i mezzi nuovi vanno in fondo
function campioni(t) { // punti a distanza uguale lungo la tratta
  const a = t.punti, l = [0]; for (let i = 1; i < a.length; i++) l.push(l[i - 1] + distanzaKm(a[i - 1], a[i])); const tot = l[l.length - 1]; if (!(tot > 0.02)) return [];
  const n = Math.round(t.m === 'piedi' || t.m === 'bici' ? limita(tot / 0.08, 6, 110) : limita(tot / 2, 10, 60)), o = []; for (let k = 0, i = 1; k <= n; k++) { const d = (tot * k) / n; while (i < l.length - 1 && l[i] < d) i++; const u = limita((d - l[i - 1]) / Math.max(1e-9, l[i] - l[i - 1]), 0, 1); o.push([a[i - 1][0] + (a[i][0] - a[i - 1][0]) * u, a[i - 1][1] + (a[i][1] - a[i - 1][1]) * u, k / n]); } return o;
}
async function quoteGiorno(d) {
  const p = peso(d), m = leggiLS(LS, null) || {}, c = m[d.g]; if (c && c[0] === p) return c[1].map(([t, q, k, lo, la]) => [t, q, lettere[k], lo / 1e4, la / 1e4]);
  const o = []; for (const t of d.t) { if (t.m === 'aereo') continue; const s = campioni(t); if (!s.length) continue; const lento = t.m === 'piedi' || t.m === 'bici', q = await quoteDi(s, lento ? 12 : 9); s.forEach((x, i) => o.push([t.o + t.min * x[2], Math.max(-430, q[i]), t.m, x[0], x[1]])); } // in auto e in treno basta il terreno a grandi linee
  m[d.g] = [p, o.map(([t, q, k, lo, la]) => [Math.round(t), Math.round(q), lettere.indexOf(k), Math.round(lo * 1e4), Math.round(la * 1e4)])]; const ks = Object.keys(m); if (ks.length > 160) ks.slice(0, ks.length - 160).forEach((k) => delete m[k]); if (!scriviLS(LS, m)) scriviLS(LS, null); return o;
}
// ---------- Il profilo che scorre ----------
const NS = 'http://www.w3.org/2000/svg', E = (t, o, f = []) => { const e = document.createElementNS(NS, t); Object.entries(o).forEach(([k, v]) => e.setAttribute(k, v)); e.append(...f); return e; };
function striscia(l, { segna, giorno }) {
  const pieni = l.filter((d) => d.q.length), H = 176, SU = 26, tutti = pieni.flatMap((d) => d.q.map((p) => p[1])), bassa = Math.min(...tutti), alta = Math.max(...tutti), passo = [50, 100, 200, 250, 500, 1000, 2000].find((p) => Math.max(160, alta - bassa) / p <= 3.6) || 2000, y0 = Math.floor(bassa / passo) * passo - (bassa < passo * 0.15 && bassa >= 0 ? passo * 0.12 : 0), y1 = Math.max(y0 + 200, alta + (alta - y0) * 0.08), Y = (q) => H - ((q - y0) / (y1 - y0)) * (H - SU);
  const L = Math.max(206, Math.floor(348 / Math.max(1, l.length))), W = L * l.length, id = 'mt' + Math.random().toString(36).slice(2, 7), svg = E('svg', { viewBox: `0 0 ${W} ${H + 46}`, width: W, height: H + 46, 'aria-hidden': 'true' }), punti = [];
  svg.append(E('defs', {}, [E('linearGradient', { id, x1: 0, y1: 0, x2: 0, y2: 1 }, [E('stop', { offset: 0, 'stop-color': '#f1cf86', 'stop-opacity': 0.72 }), E('stop', { offset: 0.55, 'stop-color': '#a9803a', 'stop-opacity': 0.4 }), E('stop', { offset: 1, 'stop-color': '#3a2c14', 'stop-opacity': 0.25 })])]));
  for (let q = Math.ceil(y0 / passo) * passo; q < y1; q += passo) svg.append(E('line', { x1: 0, x2: W, y1: Y(q), y2: Y(q), class: 'quota' }));
  const cime = [];
  l.forEach((d, i) => {
    const X0 = i * L, voli = d.d.t.filter((t) => t.m === 'aereo'), da = Math.min(...d.d.t.map((t) => t.o), 1440), a = Math.max(...d.d.t.map((t) => t.o + t.min), 0), largo = Math.max(240, a - da), inizio = (da + a) / 2 - largo / 2, X = (t) => X0 + 10 + ((t - inizio) / largo) * (L - 20);
    if (i) svg.append(E('line', { x1: X0, x2: X0, y1: 6, y2: H + 40, class: 'giorno' }));
    if (d.q.length) {
      const p = d.q.map(([t, q, m, lo, la]) => ({ x: X(t), y: Y(q), t, q, m, lo, la, g: d.g })); punti.push(...p); const prima = p[0], ultimo = p[p.length - 1];
      // un volo in mezzo spezza la montagna: lì in basso c'è altra terra
      const pezzi = [[]]; p.forEach((z, k) => { if (k && voli.some((v) => v.o >= p[k - 1].t - 2 && v.o + v.min <= z.t + 2)) pezzi.push([]); pezzi[pezzi.length - 1].push(z); });
      pezzi.forEach((z, k) => { const s = [...(k ? [] : [{ x: X0 + 1, y: prima.y }]), ...z, ...(k === pezzi.length - 1 ? [{ x: X0 + L - 1, y: ultimo.y }] : [])], c = s.map((q, j) => `${j ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(''); svg.append(E('path', { d: `${c}L${s[s.length - 1].x.toFixed(1)} ${H}L${s[0].x.toFixed(1)} ${H}Z`, fill: `url(#${id})` }), E('path', { d: c, class: 'fermo' })); });
      let k = 0; while (k < p.length) { let j = k; while (j + 1 < p.length && p[j + 1].m === p[k].m && p[j + 1].t - p[j].t < 45) j++; if (j > k) svg.append(E('path', { d: p.slice(k, j + 1).map((q, n) => `${n ? 'L' : 'M'}${q.x.toFixed(1)} ${q.y.toFixed(1)}`).join(''), class: 'cresta', stroke: TINTE[p[k].m] || TINTE.altro })); k = j + 1; }
      const c = p.reduce((m, q) => (q.q > m.q ? q : m)); cime.push({ ...c, su: Math.max(...p.map((q) => q.q)) - Math.min(...p.map((q) => q.q)) });
    }
    voli.forEach((v) => { const x0 = X(v.o), x1 = Math.max(x0 + 34, X(v.o + v.min)), sx = d.q.filter((q) => q[0] <= v.o + 2).pop(), dx = d.q.find((q) => q[0] >= v.o + v.min - 2), a0 = sx ? Y(sx[1]) : H - 4, a1 = dx ? Y(dx[1]) : H - 4; svg.append(E('path', { d: `M${x0} ${a0}Q${(x0 + x1) / 2} ${40 - (a0 + a1) / 2} ${x1} ${a1}`, class: 'volo' })); const g = E('g', { transform: `translate(${(x0 + x1) / 2 - 9} 2)`, class: 'segno-volo' }); g.innerHTML = icona('aereo', 18).innerHTML; g.setAttribute('transform', g.getAttribute('transform') + ' scale(.75)'); svg.append(g); });
    if (!d.q.length && !voli.length) { const t = E('text', { x: X0 + L / 2, y: H - 14, class: 'niente' }); t.textContent = dico('Nessun percorso'); svg.append(t); }
    const t = E('text', { x: X0 + 10, y: H + 20, class: 'data' }); t.textContent = nome(d.g, { weekday: 'short', day: 'numeric', month: 'short' }); svg.append(t); const su = salitaDi(d.g), s = E('text', { x: X0 + 10, y: H + 38, class: 'sotto-data' }); s.textContent = [su ? `+${quanti(su)} m` : '', passiDi(d.g) ? tx`${quanti(passiDi(d.g))} passi` : kmPiedi(d.g) ? `${uno(kmPiedi(d.g))} km` : ''].filter(Boolean).join('  '); svg.append(s);
  });
  // il nome della quota sulla cima di ogni giorno che ha davvero una cima
  cime.forEach((c) => { if (c.su < Math.max(60, (y1 - y0) * 0.12)) return; const x = c.x, t = E('text', { x: limita(x, 30, W - 30), y: Math.max(12, c.y - 8), class: 'cima' }); t.textContent = `${quanti(c.q)} m`; svg.append(t); });
  const filo = E('line', { y1: 4, y2: H, class: 'filo', visibility: 'hidden' }), palla = E('circle', { r: 5, class: 'palla', visibility: 'hidden' }); svg.append(filo, palla);
  const testo = tx`Da ${quanti(bassa)} a ${quanti(alta)} m di quota. Fai scorrere per rivedere il viaggio.`, dice = h('p.piccolo-testo.dice', testo), scorre = h('div.scorre', { tabindex: 0, role: 'group', 'aria-label': tx`Altimetria: da ${quanti(bassa)} a ${quanti(alta)} metri` }, svg), scala = h('div.scala', { 'aria-hidden': 'true' }); for (let q = Math.ceil(y0 / passo) * passo; q < y1; q += passo) if (Y(q) > 10) scala.append(h('span', { style: `top:${Y(q)}px` }, quanti(q || 0)));
  let sopra = '';
  const mostra = (x) => { if (!punti.length) return; let b = punti[0]; for (const p of punti) if (Math.abs(p.x - x) < Math.abs(b.x - x)) b = p; for (const e of [filo, palla]) e.setAttribute('visibility', 'visible'); filo.setAttribute('x1', b.x); filo.setAttribute('x2', b.x); palla.setAttribute('cx', b.x); palla.setAttribute('cy', b.y); dice.replaceChildren(h('b', `${quanti(b.q)} m`), `  ${nome(b.g, { weekday: 'long', day: 'numeric' })}${l.find((d) => d.g === b.g).circa ? '' : `, ${ora(b.t)}`}, ${dico(MEZZI[b.m]).toLowerCase()}`); segna([b.lo, b.la]); if (sopra !== b.g) { sopra = b.g; giorno(b.g); } };
  const daScorri = () => { const m = scorre.scrollWidth - scorre.clientWidth; mostra(m > 4 ? scorre.scrollLeft + (scorre.scrollLeft / m) * scorre.clientWidth : 0); }; let chiesto = 0, muta = false; // scorrendo si va dal primo all'ultimo momento, senza zone morte ai bordi
  scorre.addEventListener('scroll', () => { if (chiesto || muta) return; chiesto = requestAnimationFrame(() => { chiesto = 0; daScorri(); }); }, { passive: true });
  const dito = (e) => { const r = svg.getBoundingClientRect(); mostra(e.clientX - r.left); }; svg.addEventListener('click', dito); svg.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') dito(e); });
  const el = h('div.altimetria', h('div.quadro', scala, scorre), dice); el.vaiGiorno = (g) => { const i = l.findIndex((d) => d.g === g); if (i < 0) return; sopra = g; muta = true; scorre.scrollTo({ left: i * L - Math.max(0, (scorre.clientWidth - L) / 2), behavior: movimentoRidotto() ? 'auto' : 'smooth' }); setTimeout(() => { muta = false; }, 700); const suoi = punti.filter((p) => p.g === g); if (suoi.length) mostra(suoi.reduce((m, p) => (p.q > m.q ? p : m)).x); }; el.alta = alta; el.bassa = bassa; return el;
}
// ---------- La sezione ----------
const firma = (v) => JSON.stringify([v.dal, v.al, v.parte, v.torna, (v.mosse || []).map((q) => [q.m, q.g, q.km])]);
const fatte = new WeakMap(); // foglio → sezione: ridisegnando la pagina mappa e scorrimento restano dove sono
export function sezioneAttivita(v, f) {
  const era = fatte.get(f); if (era && era.id === v.id && era.firma === firma(v)) { era.numeri(); return era.el; }
  const gs = giorni(v); if (!gs.length) return null; const uscite = () => dati.uscite.filter((u) => !u.x && u.g >= gs[0] && u.g <= gs[gs.length - 1]);
  const el = h('section.sezione.attivita-viaggio'), sopra = h('div'), sotto = h('div'), us = h('div'); el.append(sopra, sotto, us); let scelta = '', profilo = null, mappa = null;
  const numeri = () => {
    const ms = Object.keys(MISURE).filter((m) => gs.some(MISURE[m][2])), tot = Object.fromEntries(ms.map((m) => [m, gs.reduce((s, g) => s + MISURE[m][2](g) * quotaDi(v, g), 0)])), ul = uscite().filter((u) => nelViaggio(v, u.g, u.o, u.min || 0)); if (!ms.includes(scelta)) [scelta = ''] = ms; el.hidden = !ms.length && !profilo && !mappa;
    const col = scelta ? gs.map((g) => MISURE[scelta][2](g) * quotaDi(v, g)) : [], max = Math.max(1e-9, ...col), tante = gs.length > 14;
    metti((sopra.replaceChildren(), sopra), [h('h3', 'Attività del viaggio'),
      ms.length ? h('div.misure', { role: 'group', 'aria-label': 'Cosa guardare' }, ms.map((m) => h('button', { type: 'button', 'aria-pressed': String(m === scelta), onclick: () => { scelta = m; numeri(); } }, icona(MISURE[m][0], 20), h('b', MISURE[m][3](tot[m])), h('span', MISURE[m][1], m === 'salita' && gs.some(salitaStimata) ? h('small', 'stimato') : null))),
        profilo ? h('div', icona('vetta', 20), h('b', `${quanti(profilo.alta)} m`), h('span', 'Punto più alto')) : null) : null,
      gs.length > 1 && scelta ? h(`div.colonne.bassa${tante ? '.c-mese' : ''}`, { role: 'group', 'aria-label': dico(MISURE[scelta][1]), style: `grid-template-columns:repeat(${gs.length},minmax(0,1fr))` }, gs.map((g, i) => h('button', { type: 'button', 'aria-label': `${dataLunga(g)}: ${MISURE[scelta][3](col[i])}`, onclick: () => import('./giorno.js').then((m) => m.apriGiorno(g, { v, giorni: gs })) }, h('i', { style: `height:${col[i] ? Math.max(3, (col[i] / max) * 100) : 0}%` }), h('span', !tante || i % 7 === 0 ? String(+g.slice(8)) : '')))) : null]);
    metti((us.replaceChildren(), us), [ul.length ? h('div', h('h4', 'Trekking e uscite'), h('div.lista', ul.map((u) => rigaUscita(u, () => apriAttivita({ periodo: 'giorno', giorno: u.g }))))) : null]);
  };
  let vaiA = () => {};
  fatte.set(f, { id: v.id, firma: firma(v), el, numeri }); numeri();
  (async () => {
    const l = await tratte(v, gs.slice(0, MAX_GIORNI)); if (!l.some((d) => d.t.length)) return; const attesa = h('p.piccolo-testo', { role: 'status', style: 'margin-top:12px' });
    // la mappa: tutto il viaggio, un giorno o un trekking
    const linee = (d) => d.t.filter((t) => t.m !== 'aereo'), tutte = l.flatMap((d) => d.t.map((t) => (t.m === 'aereo' ? { ...t, punti: [t.punti[0], t.punti[t.punti.length - 1]] } : t))), casa = dati.zona ? [dati.zona.lon, dati.zona.lat] : null, lontane = tutte.filter((t) => t.m !== 'aereo' && !(casa && distanzaKm(casa, t.punti[0]) < 45)).flatMap((t) => t.punti);
    const fuoco = lontane.length > 3 ? lontane : null; mappa = mappina({ linee: tutte, fuoco, etichetta: 'Il percorso del viaggio' }); mappa.classList.add('alta');
    const conStrada = l.filter((d) => linee(d).length), box = h('div.etichette.giorni-viaggio', { role: 'group', 'aria-label': 'Cosa guardare sulla mappa' }), premi = (k) => { [...box.children].forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === k))); const b = box.querySelector(`[data-k="${k}"]`); if (b) box.scrollTo({ left: b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2, behavior: movimentoRidotto() ? 'auto' : 'smooth' }); };
    const chip = (k, t, fai, ico) => h('button.etichetta', { type: 'button', 'data-k': k, 'aria-pressed': String(k === 'tutto'), onclick: () => { premi(k); fai(); } }, ico ? icona(ico, 16) : null, t), vedi = (g, corri = true) => { const d = l.find((q) => q.g === g), pt = d ? linee(d).flatMap((t) => t.punti) : []; if (pt.length) { mappa.accendi(d.t); mappa.inquadra(pt); } premi(g); if (corri && profilo) profilo.vaiGiorno(g); }; vaiA = vedi;
    const trek = uscite().map((u) => ({ u, d: l.find((d) => d.g === u.g) })).filter((q) => q.d).map((q) => ({ ...q, pt: puntiDi(q.u, q.d.t) })).filter((q) => q.pt.length > 3 && q.u.t === 'trekking');
    metti(box, [chip('tutto', 'Tutto il viaggio', () => { mappa.accendi(null); mappa.inquadra(fuoco); }, 'mappa'), ...trek.map((q) => chip('u' + q.u.id, nomeUscita(q.u), () => { mappa.accendi(q.d.t.filter((t) => t.m === 'piedi')); mappa.inquadra(q.pt); if (profilo) profilo.vaiGiorno(q.u.g); }, 'vetta')), ...(conStrada.length > 1 ? conStrada.map((d) => chip(d.g, nome(d.g, { day: 'numeric', month: 'short' }), () => vedi(d.g))) : [])]);
    metti(sotto, [h('h4', 'Il percorso'), box.children.length > 1 ? box : null, mappa, h('div.legenda-mezzi', [...new Set(tutte.map((t) => t.m))].map((m) => h('span', h('i', { style: `background:${TINTE[m] || TINTE.altro}` }), MEZZI[m]))), attesa]); numeri();
    // le quote arrivano dal terreno, un giorno alla volta
    const pronti = l.map((d) => ({ g: d.g, d, q: [], circa: d.t.length > 0 && d.t.every((t) => t.circa) })); let n = 0, errori = 0;
    for (const d of pronti) { n++; if (!d.d.t.length) continue; if (el.isConnected || n < 3) attesa.textContent = tx`Calcolo l'altimetria: giorno ${n} di ${pronti.length}`; try { d.q = await quoteGiorno(d.d); } catch (e) { if (++errori > 2) break; } if (f.chiuso) return; }
    while (pronti.length > 1 && !pronti[0].d.t.length) pronti.shift(); while (pronti.length > 1 && !pronti[pronti.length - 1].d.t.length) pronti.pop();
    if (!pronti.some((d) => d.q.length > 3)) { attesa.textContent = errori ? dico('L\'altimetria ha bisogno della rete: riprova più tardi.') : ''; return; }
    let gia = false; profilo = striscia(pronti, { segna: (p) => mappa.segna(p), giorno: (g) => { if (!gia) { gia = true; return; } const k = box.querySelector('[aria-pressed="true"]'); if (k && k.dataset.k !== 'tutto' && k.dataset.k !== g && !k.dataset.k.startsWith('u')) vedi(g, false); } });
    attesa.replaceWith(h('h4', 'L\'altimetria, momento per momento'), profilo); numeri();
  })().catch((e) => console.warn('attività del viaggio', e));
  return el;
}
