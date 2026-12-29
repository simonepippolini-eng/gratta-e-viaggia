// Una giornata vista da dentro: la mappa del percorso, i numeri, e ogni pezzo in fila. Da qui si corregge tutto: mezzo, dividere, unire, togliere.
import { dico, tx, LOC } from './lingua.js';
import { oggi, dataLunga, limita, movimentoRidotto } from './base.js';
import { h, metti, bottone, apriFoglio, avviso } from './fogli.js';
import { icona } from './icone.js';
import { dati, cambia, dateViaggio, viaggioVero } from './dati.js';
import { distanzaKm, paeseDi } from './geo.js';
import { MEZZI, codifica, decodifica, lunghezza, conMezzo } from './mosse.js';
import { percorsoDi, tratteDelGiorno, scriviGiorno, tutteOrologio } from './percorsi.js';
import { caricaLuoghi, luogo } from './luoghi.js';
import { caricaStazioni, stazione } from './ritmo.js';
import { mappina, TINTE } from './mappina.js';
import { quanti, passiDi, salitaDi, salitaStimata, kmPiedi, kmStimati } from './passi.js';
import { riscriviGiorno } from './colma.js';

export const piu = (g, n) => new Date(Date.parse(g + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const ora = (m) => `${Math.floor((((m % 1440) + 1440) % 1440) / 60)}:${String(Math.floor(m % 60)).padStart(2, '0')}`, uno = (v) => (v < 100 ? v.toLocaleString(LOC, { maximumFractionDigits: 1 }) : quanti(v)), dura = (min) => { const o = Math.floor(min / 60), m = Math.round(min % 60); return o ? (m ? `${o} h ${m} min` : `${o} h`) : `${Math.max(1, m)} min`; };
export const segnoMezzo = (m, l = 20) => icona(m === 'altro' ? 'altro_mezzo' : m, l);
const aPiedi = (m) => m === 'piedi', cache = new Map(); // giorno → racconto

const viaggiDel = (g) => dati.viaggi.filter((w) => { const d = dateViaggio(w); return viaggioVero(w) && d.dal && d.dal <= g && (d.al || d.dal) >= g; }).sort((a, b) => Date.parse(dateViaggio(a).al) - Date.parse(dateViaggio(a).dal) - Date.parse(dateViaggio(b).al) + Date.parse(dateViaggio(b).dal));
// Tutto quello che si sa di un giorno: { g, l tratte, soste, luoghi in ordine, km per mezzo, circa }. Se manca il percorso vero si usano le tratte del viaggio.
export async function racconta(g, v = null) {
  v = v || viaggiDel(g)[0] || null; const sue = v ? (v.mosse || []).filter((q) => q.g === g) : [], p = await percorsoDi(g).catch(() => null), firma = JSON.stringify([p && [p.r, p.u, p.d, p.t, p.s.map((q) => [q[0], q[1], q[3]]), (p.w || []).map((a) => a.id)], sue.map((q) => [q.m, q.km])]), c = cache.get(g); if (c && c.firma === firma) return c;
  await caricaLuoghi(); let l = p ? tratteDelGiorno(p).filter((t) => t.punti.length > 1) : [], circa = false;
  if (!(p && p.u)) l = l.reduce((o, t) => { const u = o[o.length - 1]; if (u && u.m === 'piedi' && t.m === 'piedi' && !u.w && !t.w && t.o - u.o - u.min < 4 && distanzaKm(u.punti[u.punti.length - 1], t.punti[0]) < 0.4) o[o.length - 1] = { ...u, min: t.o + t.min - u.o, km: Math.round((u.km + t.km) * 10) / 10, punti: [...u.punti, ...t.punti], x: u.x && t.x ? { v: [...u.x.v, ...t.x.v] } : u.x || t.x }; else o.push(t); return o; }, []); // tre passeggiate di fila sono una sola
  l.forEach((t) => { if (t.m !== 'altro') return; const q = sue.find((x) => x.m !== 'altro' && Math.abs(x.km - t.km) < Math.max(0.3, t.km * 0.02)); if (q) t.m = q.m; }); // il mezzo già detto nel viaggio vale anche qui
  if (!l.length && v) { let m = 540; circa = true; l = sue.filter((q) => q.p).map((q) => { const min = q.min || Math.max(10, q.km * (aPiedi(q.m) ? 13 : q.m === 'aereo' ? 0.15 : 1)), z = { m: q.m, o: m, min, km: q.km, punti: decodifica(q.p) }; m += min + 30; return z; }); }
  const chiama = (q) => { const c1 = luogo(q, paeseDi(q[0], q[1], 15)); return c1 ? c1.n : ''; }, zona = (q) => { const c1 = luogo(q, paeseDi(q[0], q[1], 15)); return c1 ? c1.z.n : ''; }, soste = ((p && p.f) || []).map(([lat, lon, da, al]) => ({ p: [lon, lat], da, al, n: chiama([lon, lat]), z: zona([lon, lat]) })).flatMap((q) => ((p && p.w) || []).filter((a) => a.p).reduce((o, a) => o.flatMap((z) => (a.o + a.min <= z.da || a.o >= z.al ? [z] : [{ ...z, al: a.o }, { ...z, da: a.o + a.min }].filter((x) => x.al - x.da >= 10))), [q])).reduce((o, q) => { const u = o[o.length - 1]; if (u && u.n === q.n && q.da - u.al < 12 && !l.some((t) => t.o >= u.al - 2 && t.o < q.da + 2)) u.al = q.al; else o.push(q); return o; }, []), km = {}; l.forEach((t) => { km[t.m] = (km[t.m] || 0) + t.km; });
  // dove si è stati davvero: le soste e le passeggiate, per quanto tempo
  const stati = [...soste.map((q) => ({ n: q.z, da: q.da, min: q.al - q.da })), ...l.filter((t) => aPiedi(t.m)).map((t) => ({ n: zona(t.punti[0]), da: t.o, min: t.min })), ...(soste.length ? [] : l.map((t) => ({ n: zona(t.punti[t.punti.length - 1]), da: t.o + t.min, min: 30 })))].filter((q) => q.n && q.min >= 20).sort((a, b) => a.da - b.da);
  const luoghi = []; stati.forEach((q) => { if (luoghi[luoghi.length - 1] !== q.n) luoghi.push(q.n); }); const r = { g, firma, l, soste, luoghi, km, circa, mano: !!(p && p.u), p }; cache.set(g, r); return r;
}
// Una riga per giorno, nell'elenco del viaggio
export function rigaGiorno(g, v, apri) {
  const d = new Date(g + 'T12:00:00'), t = h('b', '…'), s = h('span.fatti-giorno'), el = h('button.riga-giorno', { type: 'button', 'aria-label': dataLunga(g), onclick: apri }, h('span.data-giorno', h('b', String(d.getDate())), h('small', d.toLocaleDateString(LOC, { weekday: 'short' }))), h('span.testi', t, s), icona('avanti', 18));
  const numeri = (r) => { const n = passiDi(g), kp = kmPiedi(g), f = []; if (r) Object.entries(r.km).filter(([m, k]) => !aPiedi(m) && k >= 1).sort((a, b) => b[1] - a[1]).slice(0, 2).forEach(([m, k]) => f.push([segnoMezzo(m, 16), `${uno(k)} km`])); if (n) f.push([icona('scarpa', 16), quanti(n)]); else if (kp >= 0.3) f.push([icona('piedi', 16), `${uno(kp)} km`]); s.replaceChildren(...f.map(([i, x]) => h('span', i, x))); if (!f.length) s.textContent = dico('Niente di registrato'); };
  numeri(null); racconta(g, v).then((r) => { const uniche = r.luoghi.filter((x, i, l) => l.indexOf(x) === i); t.textContent = uniche.length ? uniche.slice(0, 4).join(', ') : d.toLocaleDateString(LOC, { day: 'numeric', month: 'long' }); numeri(r); }).catch(() => { t.textContent = d.toLocaleDateString(LOC, { day: 'numeric', month: 'long' }); }); return el;
}

// Il nome di un punto della strada, e il punto a una certa frazione della strada
const nomeDi = (p) => { const st = stazione(p, 0.5); if (st) return st.n; const c = luogo(p, paeseDi(p[0], p[1], 15)); return c ? c.n : ''; };
const lungoStrada = (t, u) => { let tot = 0; const s = [0]; for (let k = 1; k < t.punti.length; k++) s.push(tot += distanzaKm(t.punti[k - 1], t.punti[k])); let k = 1; while (k < s.length - 1 && s[k] < u * tot) k++; const q = limita((u * tot - s[k - 1]) / Math.max(1e-9, s[k] - s[k - 1]), 0, 1), a = t.punti[k - 1], b = t.punti[k]; return [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q]; };
let battitoMax = 0; // il battito più alto mai visto dall'orologio
const PERCHE = { coda: 'Traffico', ritardo: 'Ritardo', pausa: 'Una pausa', cambio: 'Ho cambiato mezzo', niente: 'Niente di strano' };
const dovEra = (t, q) => nomeDi(lungoStrada(t, q[2] / 1000));

// ---------- La giornata ----------
// giorni: quelli fra cui ci si sposta con le frecce (un viaggio); senza, si va avanti e indietro nel calendario
export function apriGiorno(g, { v = null, giorni = null } = {}) {
  let aperta = -1, taglio = null, matita = false, r = null, mappa = null, fermo = null;
  const cambiaGiorno = (n) => { if (fermo) fermo(); g = n; aperta = -1; taglio = null; r = null; mappa = null; f0.ridisegna(); f0.corpoEl.scrollTop = 0; carica(); };
  const vicino = (n) => { if (giorni) { const i = giorni.indexOf(g); return giorni[i + n] || ''; } const x = piu(g, n); return x > oggi() ? '' : x; };
  tutteOrologio().then((l) => { battitoMax = l.reduce((m, a) => Math.max(m, a.bm || 0), 0); }).catch(() => {});
  const carica = () => racconta(g, v).then((x) => { if (f0.chiuso || x.g !== g) return; r = x; mappa = null; f0.ridisegna(); }).catch((e) => { console.warn('giorno', e); r = { g, l: [], soste: [], luoghi: [], km: {} }; f0.ridisegna(); });
  const f0 = apriFoglio({ nome: 'giorno', titolo: dataLunga(g), vivo: false, corpo: (c, f) => {
    const uniche = r ? r.luoghi.filter((x, i, l) => l.indexOf(x) === i) : []; f.titolo(new Date(g + 'T12:00:00').toLocaleDateString(LOC, { weekday: 'long', day: 'numeric', month: 'long', ...(g.slice(0, 4) === oggi().slice(0, 4) ? {} : { year: 'numeric' }) }), uniche.slice(0, 5).join(', '));
    const pr = vicino(-1), dp = vicino(1); f.azioni(h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Il giorno prima', disabled: !pr, onclick: () => cambiaGiorno(pr) }, icona('indietro', 20)), h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Il giorno dopo', disabled: !dp, onclick: () => cambiaGiorno(dp) }, icona('avanti', 20)));
    if (r && r.l.length) { if (!mappa) { mappa = mappina({ linee: r.l.map((t) => (t.m === 'aereo' ? { ...t, punti: [t.punti[0], t.punti[t.punti.length - 1]] } : t)), punti: r.soste.map((q) => [...q.p, q.n]), etichetta: 'Il percorso della giornata' }); mappa.classList.add('alta'); } metti(c, [mappa, rivedi()]); }
    metti(c, [numeri(), !r ? h('p.vuoto', 'Rimetto in fila la giornata…') : r.l.length ? h('section.sezione', h('h3', 'Com\'è andata', h('small', r.mano ? 'corretta da te' : 'tocca un pezzo per i dettagli')), fila()) : h('p.vuoto', { style: 'margin-top:18px' }, 'Di questo giorno non ho il percorso. Se Google Maps ce l\'ha, arriva con il file degli Spostamenti.')]);
  } });
  carica(); return f0;

  // I passi li conta il telefono, la strada la vede chi segna i punti: se non tornano si dice perché
  function numeri() {
    const n = passiDi(g), su = salitaDi(g), km = r ? r.km : {}, kp = Math.max(kmPiedi(g), km.piedi || 0), mezzi = Object.entries(km).filter(([m]) => !aPiedi(m)), tot = mezzi.reduce((s, [, k]) => s + k, 0), m1 = (ico, b, t, nota) => h('div', icona(ico, 20), h('b', b), h('span', t, nota ? h('small', nota) : null)), vista = km.piedi || 0;
    return h('div', h('div.misure.ferme', n ? m1('scarpa', quanti(n), 'Passi') : null, kp >= 0.1 ? m1('piedi', `${uno(kp)} km`, 'A piedi', kmStimati(g) && kmPiedi(g) > (km.piedi || 0) ? 'dai passi' : '') : null, tot >= 0.5 ? h('div', segnoMezzo(mezzi.sort((a, b) => b[1] - a[1])[0][0]), h('b', `${uno(tot)} km`), h('span', 'Sui mezzi')) : null, su ? m1('salita', `${quanti(su)} m`, 'Dislivello', salitaStimata(g) ? 'stimato' : '') : null),
      r && r.l.length && kp > 2 && kp > vista * 1.5 ? h('p.piccolo-testo', { style: 'margin-top:10px' }, vista < 0.3 ? tx`I ${uno(kp)} km a piedi li so dai passi: la strada non è stata registrata.` : tx`Sulla mappa vedi ${uno(vista)} dei ${uno(kp)} km a piedi: i punti erano radi, uno ogni 5-15 minuti, e gli angoli si perdono. Con la posizione «Precisa» accesa si vede ogni strada.`) : null);
  }
  // Rivedere la giornata: un dito sull'ora, o il pulsante che la fa scorrere da sola
  function rivedi() {
    const da = r.l[0].o, a = Math.max(...r.l.map((t) => t.o + t.min)), dice = h('span.ora-giorno', ora(da)), cursore = h('input', { type: 'range', min: String(da), max: String(a), step: '1', value: String(da), 'aria-label': 'L\'ora della giornata' });
    const lungo = r.l.map((t) => { const s = [0]; for (let i = 1; i < t.punti.length; i++) s.push(s[i - 1] + distanzaKm(t.punti[i - 1], t.punti[i])); return s; });
    const vai = (m) => {
      cursore.value = String(m); const i = r.l.findIndex((t) => m >= t.o && m <= t.o + t.min); let p, cosa;
      if (i >= 0) { const t = r.l[i], s = lungo[i], d = s[s.length - 1] * ((m - t.o) / Math.max(1, t.min)); let k = 1; while (k < s.length - 1 && s[k] < d) k++; const u = limita((d - s[k - 1]) / Math.max(1e-9, s[k] - s[k - 1]), 0, 1), x = t.punti[k - 1], y = t.punti[k]; p = [x[0] + (y[0] - x[0]) * u, x[1] + (y[1] - x[1]) * u]; cosa = dico(t.m === 'altro' ? 'Spostamento' : MEZZI[t.m]); }
      else { const prima = r.l.filter((t) => t.o + t.min < m).pop() || r.l[0], so = r.soste.find((q) => m >= q.da - 3 && m <= q.al + 3); p = so ? so.p : prima.punti[prima.punti.length - 1]; cosa = so ? so.n : ''; }
      mappa.segna(p); dice.replaceChildren(h('b', ora(m)), cosa ? `  ${cosa}` : '');
    };
    let gira = 0; const b = h('button.tondo.oro', { type: 'button', 'aria-label': 'Rivedi la giornata', onclick: () => { if (gira) { ferma(); return; } let m = +cursore.value >= a - 1 ? da : +cursore.value, t0 = performance.now(); b.replaceChildren(icona('pausa', 20)); const passo = (t) => { m += ((t - t0) / 1000) * ((a - da) / 14); t0 = t; if (m >= a || f0.chiuso) { vai(a); ferma(); return; } vai(m); gira = requestAnimationFrame(passo); }; gira = requestAnimationFrame(passo); } }, icona('via', 20));
    const ferma = () => { cancelAnimationFrame(gira); gira = 0; b.replaceChildren(icona('via', 20)); }; if (fermo) fermo(); fermo = ferma; cursore.addEventListener('input', () => { ferma(); vai(+cursore.value); });
    return h('div.rivedi', b, h('div', cursore, dice));
  }
  function fila() {
    const righe = [...r.l.map((t, i) => ({ o: t.o, t, i })), ...r.soste.map((q) => ({ o: q.da, q }))].sort((x, y) => x.o - y.o || (x.q ? -1 : 1));
    return h('ol.fila-giorno', righe.map(({ t, i, q }, k) => (q ? h('li.sosta', h('b', q.n || dico('Una sosta')), h('span', q.da <= 5 && q.al >= 1435 ? dico('tutto il giorno') : q.da <= 5 ? tx`fino alle ${ora(q.al)}` : q.al >= 1435 || (g === oggi() && k === righe.length - 1) ? tx`dalle ${ora(q.da)}` : `${ora(q.da)} – ${ora(q.al)}`))
      : h('li.pezzo' + (aperta === i ? '.aperto' : ''), { style: `--c:${TINTE[t.m] || TINTE.altro}` }, h('button.testa-pezzo', { type: 'button', 'aria-expanded': String(aperta === i), onclick: () => { aperta = aperta === i ? -1 : i; taglio = null; matita = false; if (aperta >= 0) { mappa.accendi([r.l[i]]); mappa.inquadra(t.punti); } else { mappa.accendi(null); mappa.inquadra(null); } mappa.segna(null); f0.ridisegna(); } },
        h('span.segno', segnoMezzo(t.m)), h('span.testi', h('b', dico(t.m === 'altro' ? 'Spostamento' : MEZZI[t.m]), h('em', `${uno(t.km)} km`)), h('small', [r.circa ? '' : `${ora(t.o)} – ${ora(t.o + t.min)}`, dura(t.min), t.min >= 3 && !aPiedi(t.m) ? `${Math.round(t.km / (t.min / 60))} km/h` : ''].filter(Boolean).join(', '))), icona(aperta === i ? 'chiudi' : 'giu', 18)), aperta === i ? dentro(t, i) : domanda(t, i)))));
  }
  // ---------- Il singolo pezzo, da vicino ----------
  function dentro(t, i) {
    if (taglio) return dividi(t, i); const v = t.x && t.x.v, lento = aPiedi(t.m), a = nomeDi(t.punti[0]), b = nomeDi(t.punti[t.punti.length - 1]), ferme = (t.x && t.x.s) || [], media = t.km / Math.max(t.min / 60, 1 / 60), fermo1 = ferme.reduce((s, q) => s + q[1], 0), fatto = (k, x) => h('div', h('dt', k), h('dd', x)), punta = v ? Math.round(Math.max(...v.map((q, k) => (v[k - 1] != null && v[k + 1] != null ? (v[k - 1] + q + v[k + 1]) / 3 : 0)))) : 0, w = t.w || {};
    const alt = h('div'); if ((lento || t.m === 'bici') && t.km >= 0.8 && !(t.x && t.x.q) && navigator.onLine) Promise.all([import('./quote.js'), import('./attivita.js')]).then(async ([q, w]) => { const g1 = w.grafico(await q.profilo(t.punti), t.punti, mappa); if (g1 && alt.isConnected) alt.append(h('h4', 'Salite e discese'), g1); }).catch(() => {});
    return h('div.correggi', a || b ? h('p.testo.catena', a ? h('span', a) : null, a !== b || !a ? [icona('avanti', 15), h('span', b)] : null) : null,
      h('dl.fatti-pezzo', fatto('Durata', dura(t.min)), lento ? fatto('Passo', t.km > 0.05 ? tx`${Math.floor(t.min / t.km)}:${String(Math.round(((t.min / t.km) % 1) * 60) % 60).padStart(2, '0')} al km` : '–') : fatto('Media', `${Math.round(media)} km/h`), punta > media * 1.1 ? fatto('Punta', `${punta} km/h`) : null, fermo1 ? fatto('Da fermo', dura(fermo1)) : null, fermo1 && t.min > fermo1 + 2 ? fatto('In movimento', `${Math.round(t.km / ((t.min - fermo1) / 60))} km/h`) : null, w.moto && w.moto < t.min - 2 ? fatto('In movimento', dura(w.moto)) : null, w.su ? fatto('Salita', `${quanti(w.su)} m`) : null, w.b ? fatto('Battito', tx`${w.b}, max ${w.bm}`) : null, w.cal ? fatto('Calorie', quanti(w.cal)) : null, w.te ? fatto('Effetto', w.te.toLocaleString(LOC)) : null),
      v ? serie(t, v, 'Velocità', 'km/h', { ferme, nota: punta ? tx`punta ${uno(punta)}` : '' }) : null, t.x && t.x.b ? serie(t, t.x.b, 'Battito', 'bpm', { colore: '#ff8f80', sotto: 'min', nota: tx`media ${Math.round(t.x.b.reduce((s, q) => s + q, 0) / t.x.b.length)}` }) : null, t.x && t.x.b ? zone(t) : null, t.x && t.x.q ? serie(t, t.x.q, 'Quota', 'm', { colore: 'var(--oro)', sotto: 'min', nota: `${quanti(Math.min(...t.x.q))}–${quanti(Math.max(...t.x.q))} m` }) : null, t.x && t.x.c ? serie(t, t.x.c, 'Cadenza', dico('passi/min'), { colore: '#c9a0b4' }) : null, t.x && t.x.g ? serie(t, t.x.g, 'Temperatura', '°C', { colore: '#8fb7c9', sotto: 'min' }) : null, alt, ferme.map((q, k) => domandaFermata(t, i, q, k)),
      matita ? correggi(t, i) : h('div.righe-bottoni', bottone('.secondario', 'matita', 'Correggi questo pezzo', () => { matita = true; f0.ridisegna(); })));
  }
  // Una serie lungo il tempo (velocità, battito, quota…): col dito si vede che ora era e, sulla mappa, dove si era
  function serie(t, l, titolo1, unita, { colore = '', ferme = [], sotto = 0, nota = '' } = {}) {
    const max = Math.max(...l), basso = sotto === 'min' ? Math.min(...l) - Math.max(2, (max - Math.min(...l)) * 0.12) : sotto, alto = Math.max(max, basso + (unita === 'm' ? 40 : 10)), W = 320, H = 96, X = (k) => (k / Math.max(1, l.length - 1)) * W, Y = (q) => H - 4 - ((q - basso) / (alto - basso)) * (H - 14), NS = 'http://www.w3.org/2000/svg', E = (n, o) => { const e = document.createElementNS(NS, n); Object.entries(o).forEach(([k, x]) => e.setAttribute(k, x)); return e; }, d = l.map((q, k) => `${k ? 'L' : 'M'}${X(k).toFixed(1)} ${Y(q).toFixed(1)}`).join(''), svg = E('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' }), v = t.x.v || [1], somma = v.reduce((s, q) => s + q, 0) || 1;
    ferme.forEach((q) => svg.append(E('rect', { x: (q[0] / 1000) * W, y: 0, width: Math.max(2, (q[1] / t.min) * W), height: H, class: 'fermata' }))); const qui = E('line', { y1: 0, y2: H, class: 'qui', visibility: 'hidden' }); svg.append(E('path', { d: `${d}L${W} ${H}L0 ${H}Z`, class: 'sotto' }), E('path', { d, class: 'sopra' }), qui);
    const vale = h('small', nota), box = h('div.profilo.velocita', { role: 'img', 'aria-label': `${dico(titolo1)}: ${uno(Math.min(...l))}–${uno(max)} ${unita}`, style: colore ? `--c:${colore}` : '' }, svg);
    const muovi = (e) => { const z = box.getBoundingClientRect(), u = limita((e.clientX - z.left) / z.width, 0, 1), k = Math.round(u * (l.length - 1)); qui.setAttribute('x1', X(k)); qui.setAttribute('x2', X(k)); qui.setAttribute('visibility', 'visible'); vale.replaceChildren(h('b', `${uno(l[k])} ${unita}`), ` ${ora(t.o + t.min * u)}`); mappa.segna(lungoStrada(t, v.reduce((s, q, i) => s + q * limita(u * v.length - i, 0, 1), 0) / somma)); };
    box.addEventListener('pointerdown', muovi); box.addEventListener('pointermove', muovi); box.addEventListener('pointerleave', () => { qui.setAttribute('visibility', 'hidden'); vale.textContent = nota; }); return h('div.serie', h('h4', titolo1, vale), box);
  }
  // Il tempo passato in ogni zona di battito, sulla frequenza massima più alta mai registrata
  function zone(t) {
    const b = t.x.b, max = battitoMax; if (!b || max < 150) return null; const n = [0, 0, 0, 0, 0]; b.forEach((q) => { const p = q / max; if (p >= 0.5) n[Math.min(4, Math.floor((p - 0.5) * 10 + 1e-9))]++; }); const passo = t.min / b.length, tutti = Math.max(1, ...n), nomi = ['Riscaldamento', 'Facile', 'Aerobico', 'Soglia', 'Massimo'], col = ['#9fb3cf', '#74bda9', '#f1cf86', '#ec9a72', '#ff8f80'];
    return h('div', h('h4', 'Zone di battito', h('small', tx`sul tuo massimo, ${max}`)), h('div.zone', n.map((q, i) => h('div', h('span', nomi[i]), h('i', { style: `width:${(q / tutti) * 100}%;background:${col[i]}` }), h('b', q ? dura(q * passo) : '–'))).reverse()));
  }
  // Fermo in mezzo alla strada: la persona sa perché, l'app no
  function domandaFermata(t, i, q, k) {
    const chi = dovEra(t, q), quando1 = ora(t.o + (t.min * q[0]) / 1000), rispondi = (r1) => { if (r1 === 'cambio') { taglio = { u: q[2] / 1000 }; aperta = i; f0.ridisegna(); return; } const s = t.x.s.map((z, n) => (n === k ? [z[0], z[1], z[2], r1] : z)); salva(r.l.map((z, n) => (n === i ? { ...z, x: { ...z.x, s } } : z)), 'Segnato', aperta); };
    return h('div.fermata-chiede', h('p', h('b', tx`Fermo ${dura(q[1])}${chi ? tx` vicino a ${chi}` : ''}`), ` ${tx`alle ${quando1}`}${q[3] ? `: ${dico(PERCHE[q[3]]).toLowerCase()}` : ''}`), q[3] ? null : h('div.etichette', { role: 'group', 'aria-label': 'Cos\'è successo?' }, Object.entries(PERCHE).filter(([z]) => z !== (t.m === 'treno' ? 'coda' : t.m === 'auto' ? 'ritardo' : '')).map(([z, x]) => h('button.etichetta', { type: 'button', onclick: () => rispondi(z) }, x))));
  }
  // Quella più lunga si chiede subito, senza aprire niente
  function domanda(t, i) { const l = ((t.x && t.x.s) || []).map((q, k) => [q, k]).filter(([q]) => !q[3] && q[1] >= 10).sort((a, b) => b[0][1] - a[0][1]); return l.length ? domandaFermata(t, i, l[0][0], l[0][1]) : null; }
  // ---------- Le correzioni ----------
  function salva(l, detto, resta = -1) {
    const era = r.p ? { ...r.p } : null, nuove = l.map((t) => [t.m, Math.round(t.o), Math.round(t.min), Math.round(t.km * 10) / 10, codifica(t.punti), ...(t.x ? [t.x] : [])]); aperta = resta; taglio = null; matita = false; const y = f0.corpoEl.scrollTop;
    const prima = JSON.parse(JSON.stringify(viaggiDel(g))), scrivi = async (p, com = null) => { await scriviGiorno(g, p); for (const w of viaggiDel(g)) riscriviGiorno(w, g, await percorsoDi(g)); if (com) cambia({ t: 'insieme', ops: com.map((w) => ({ t: 'viaggio', v: w })) }); await carica(); f0.corpoEl.scrollTop = y; };
    scrivi({ s: nuove, f: era ? era.f : [] }).then(() => avviso(detto, { azione: 'Annulla', fai: () => scrivi(era ? { s: era.s, f: era.f } : { s: r.l.map((t) => [t.m, t.o, t.min, t.km, codifica(t.punti)]), f: [] }, prima), ms: 8000 })).catch((e) => { console.warn(e); avviso('Non sono riuscito a salvare la correzione'); });
  }
  function correggi(t, i) {
    const senza = (n) => r.l.filter((_, k) => k !== n), con = (n) => r.l.map((q, k) => (k === i ? n : q)), dopo = r.l[i + 1];
    return h('div', h('h4', 'Come ti sei mosso?'), h('div.etichette', { role: 'group', 'aria-label': 'Come ti sei mosso' }, Object.keys(MEZZI).map((m) => h('button.etichetta', { type: 'button', 'aria-pressed': String(m === t.m), onclick: () => { if (m === t.m) return; const q = conMezzo({ m: t.m, km: t.km, p: codifica(t.punti) }, m); salva(con({ ...t, m, km: q.km }), tx`Segnato: ${dico(MEZZI[m]).toLowerCase()}`); } }, segnoMezzo(m, 18), MEZZI[m]))),
      h('div.righe-bottoni', t.punti.length > 2 ? bottone('.primario', 'percorso', 'Dividi in due', () => { taglio = { u: 0.5 }; f0.ridisegna(); }) : null, dopo ? bottone('.secondario', 'piu', 'Unisci al prossimo', () => { const l = r.l.slice(); l.splice(i, 2, { ...t, m: t.km >= dopo.km ? t.m : dopo.m, min: dopo.o + dopo.min - t.o, km: t.km + dopo.km, punti: [...t.punti, ...dopo.punti], x: null }); salva(l, 'Uniti in un pezzo solo'); }) : null),
      bottone('.testuale.pericolo', 'cestino', 'Non è mai successo, toglilo', () => salva(senza(i), 'Tolto dalla giornata')));
  }
  // Dividere: si scorre lungo la strada, il punto si vede sulla mappa; le città attraversate sono già pronte
  function dividi(t, i) {
    const s = [0]; for (let k = 1; k < t.punti.length; k++) s.push(s[k - 1] + distanzaKm(t.punti[k - 1], t.punti[k])); const tot = s[s.length - 1], indice = (u) => { let b = 1; for (let k = 1; k < s.length - 1; k++) if (Math.abs(s[k] - u * tot) < Math.abs(s[b] - u * tot)) b = k; return b; };
    const nome = (k) => { const st = stazione(t.punti[k], 0.6); if (st) return st.n; const c = luogo(t.punti[k], paeseDi(t.punti[k][0], t.punti[k][1], 15)); return c ? c.n : ''; };
    const dice = h('p.testo'), cursore = h('input', { type: 'range', min: '0', max: '1000', value: String(Math.round(taglio.u * 1000)), 'aria-label': 'Dove dividere' }), prima = h('div.etichette'), seconda = h('div.etichette'); taglio.a = taglio.a || t.m; taglio.b = taglio.b || t.m;
    const mostra = () => { const k = indice(taglio.u); taglio.k = k; mappa.segna(t.punti[k]); dice.replaceChildren(h('b', nome(k) || dico('Qui')), `  ${uno((s[k] / Math.max(tot, 1e-6)) * t.km)} km + ${uno((1 - s[k] / Math.max(tot, 1e-6)) * t.km)} km`); };
    cursore.addEventListener('input', () => { taglio.u = +cursore.value / 1000; mostra(); });
    const posti = h('div.etichette'); caricaStazioni().then(() => { // le città più grandi lungo la strada, nel punto della loro stazione se c'è
      const m = new Map(); t.punti.forEach((p, k) => { if (!k || k === t.punti.length - 1 || s[k] < tot * 0.03 || s[k] > tot * 0.97) return; const c = luogo(p, paeseDi(p[0], p[1], 15)); if (!c || !(c.ab > 2e4)) return; const st = stazione(p, 1.2), d = st ? distanzaKm(st.p, p) : 3, e = m.get(c.n); if (!e || d < e.d) m.set(c.n, { n: c.n, ab: c.ab, k, d }); });
      metti((posti.replaceChildren(), posti), [...m.values()].sort((a, b) => b.ab - a.ab).slice(0, 6).sort((a, b) => a.k - b.k).map((q) => h('button.etichetta', { type: 'button', onclick: () => { taglio.u = s[q.k] / tot; cursore.value = String(Math.round(taglio.u * 1000)); mostra(); } }, icona('posto', 16), q.n))); mostra(); });
    const scelta = (el, chi) => metti((el.replaceChildren(), el), ['treno', 'auto', 'bus', 'piedi', 'bici', 'nave', 'aereo'].map((m) => h('button.etichetta', { type: 'button', 'aria-pressed': String(taglio[chi] === m), onclick: () => { taglio[chi] = m; scelta(el, chi); } }, segnoMezzo(m, 18), MEZZI[m]))); scelta(prima, 'a'); scelta(seconda, 'b'); mostra();
    return h('div.correggi', h('h4', 'Dove hai cambiato?'), posti, cursore, dice, h('h4', 'Il primo pezzo'), prima, h('h4', 'Il secondo pezzo'), seconda, h('div.righe-bottoni', bottone('.primario', null, 'Dividi qui', () => {
      const k = taglio.k, q = s[k] / Math.max(tot, 1e-6), v = t.x && t.x.v, sv = v ? v.reduce((z, w) => z + w, 0) : 0; let nv = 0; if (sv) { let z = 0; while (nv < v.length && z + v[nv] < q * sv) z += v[nv++]; } const min = t.min * (sv ? limita(nv / v.length, 0.02, 0.98) : q), A = { ...t, m: taglio.a, min, km: t.km * q, punti: t.punti.slice(0, k + 1), x: nv > 3 ? { v: v.slice(0, nv) } : null }, B = { ...t, m: taglio.b, o: t.o + min, min: t.min - min, km: t.km * (1 - q), punti: t.punti.slice(k), x: sv && v.length - nv > 3 ? { v: v.slice(nv) } : null }; salva(r.l.flatMap((z, n) => (n === i ? [A, B] : [z])), 'Diviso in due'); }), bottone('.secondario', null, 'Annulla', () => { taglio = null; mappa.segna(null); f0.ridisegna(); })));
  }
}
