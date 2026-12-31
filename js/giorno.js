// Una giornata vista da dentro: la mappa del percorso, i numeri, e ogni pezzo in fila. Ogni pezzo si apre nella sua schermata (tratta.js), dove si guarda e si corregge.
import { dico, tx, LOC } from './lingua.js';
import { oggi, dataLunga, limita } from './base.js';
import { h, metti, bottone, apriFoglio } from './fogli.js';
import { icona } from './icone.js';
import { dati, dateViaggio, viaggioVero, nelViaggio, giornoIntero, orario, quotaDi } from './dati.js';
import { distanzaKm, paeseDi } from './geo.js';
import { MEZZI, decodifica } from './mosse.js';
import { percorsoDi, tratteDelGiorno } from './percorsi.js';
import { caricaLuoghi, luogo } from './luoghi.js';
import { mappina, TINTE } from './mappina.js';
import { quanti, passiDi, salitaDi, salitaStimata, kmPiedi, kmStimati } from './passi.js';
import { eTrek } from './trekking.js';
import { apriTratta, domandaFermata, conRisposta, salvaTratte, puntaDi } from './tratta.js';

export const piu = (g, n) => new Date(Date.parse(g + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const ora = (m) => `${Math.floor((((m % 1440) + 1440) % 1440) / 60)}:${String(Math.floor(m % 60)).padStart(2, '0')}`, uno = (v) => (v < 100 ? v.toLocaleString(LOC, { maximumFractionDigits: 1 }) : quanti(v)), dura = (min) => { const o = Math.floor(min / 60), m = Math.round(min % 60); return o ? (m ? `${o} h ${m} min` : `${o} h`) : `${Math.max(1, m)} min`; };
export const segnoMezzo = (m, l = 20) => icona(m === 'altro' ? 'altro_mezzo' : m, l);
const aPiedi = (m) => m === 'piedi', cache = new Map(); // giorno → racconto

const viaggiDel = (g) => dati.viaggi.filter((w) => { const d = dateViaggio(w); return viaggioVero(w) && d.dal && d.dal <= g && (d.al || d.dal) >= g; }).sort((a, b) => Date.parse(dateViaggio(a).al) - Date.parse(dateViaggio(a).dal) - Date.parse(dateViaggio(b).al) + Date.parse(dateViaggio(b).dal));
// Tutto quello che si sa di un giorno: { g, l tratte, soste, luoghi in ordine, km per mezzo, circa }. Se manca il percorso vero si usano le tratte del viaggio.
export async function racconta(g, v = null) {
  v = v || viaggiDel(g)[0] || null; const sue = v ? (v.mosse || []).filter((q) => q.g === g) : [], p = await percorsoDi(g).catch(() => null), firma = JSON.stringify([p && [p.r, p.u, p.d, p.t, p.s.map((q) => [q[0], q[1], q[3]]), (p.w || []).map((a) => [a.id, a.i, a.via])], sue.map((q) => [q.m, q.km])]), c = cache.get(g); if (c && c.firma === firma) return c;
  await caricaLuoghi(); let l = p ? tratteDelGiorno(p).filter((t) => t.punti.length > 1) : [], circa = false;
  if (!(p && p.u)) l = l.reduce((o, t) => { const u = o[o.length - 1]; if (u && u.m === 'piedi' && t.m === 'piedi' && !u.w && !t.w && t.o - u.o - u.min < 4 && distanzaKm(u.punti[u.punti.length - 1], t.punti[0]) < 0.4) o[o.length - 1] = { ...u, min: t.o + t.min - u.o, km: Math.round((u.km + t.km) * 10) / 10, punti: [...u.punti, ...t.punti], x: u.x && t.x ? { v: [...u.x.v, ...t.x.v] } : u.x || t.x }; else o.push(t); return o; }, []); // tre passeggiate di fila sono una sola
  l.forEach((t) => { if (t.m !== 'altro') return; const q = sue.find((x) => x.m !== 'altro' && Math.abs(x.km - t.km) < Math.max(0.3, t.km * 0.02)); if (q) t.m = q.m; }); // il mezzo già detto nel viaggio vale anche qui
  const soloVoli = !!p && !p.s.length && l.length > 0 && l.every((t) => t.m === 'aereo'); // in un viaggio di prima si è messo un volo: il resto del giorno lo sa sempre e solo il viaggio
  if ((!l.length || soloVoli) && v) { let m = 540; circa = true; const voli = l; l = sue.filter((q) => q.p && !(voli.length && q.m === 'aereo')).map((q) => { const min = q.min || Math.max(10, q.km * (aPiedi(q.m) ? 13 : q.m === 'aereo' ? 0.15 : 1)), z = { m: q.m, o: q.o == null ? m : q.o, min, km: q.km, punti: decodifica(q.p), circa: q.o == null }; m += min + 30; return z; }).concat(voli).sort((x, y) => x.o - y.o); }
  const chiama = (q) => { const c1 = luogo(q, paeseDi(q[0], q[1], 15)); return c1 ? c1.n : ''; }, zona = (q) => { const c1 = luogo(q, paeseDi(q[0], q[1], 15)); return c1 ? c1.z.n : ''; }, soste = ((p && p.f) || []).map(([lat, lon, da, al]) => ({ p: [lon, lat], da, al, n: chiama([lon, lat]), z: zona([lon, lat]) })).flatMap((q) => ((p && p.w) || []).filter((a) => a.p && a.t !== 'linea' && !a.circa && !a.via).reduce((o, a) => o.flatMap((z) => (a.o + a.min <= z.da || a.o >= z.al ? [z] : [{ ...z, al: a.o }, { ...z, da: a.o + a.min }].filter((x) => x.al - x.da >= 10))), [q])).reduce((o, q) => { const u = o[o.length - 1]; if (u && u.n === q.n && q.da - u.al < 12 && !l.some((t) => t.o >= u.al - 2 && t.o < q.da + 2)) u.al = q.al; else o.push(q); return o; }, []), km = {}; l.forEach((t) => { km[t.m] = (km[t.m] || 0) + t.km; });
  // dove si è stati davvero: le soste e le passeggiate, per quanto tempo
  const stati = [...soste.map((q) => ({ n: q.z, da: q.da, min: q.al - q.da })), ...l.filter((t) => aPiedi(t.m)).map((t) => ({ n: zona(t.punti[0]), da: t.o, min: t.min })), ...(soste.length ? [] : l.map((t) => ({ n: zona(t.punti[t.punti.length - 1]), da: t.o + t.min, min: 30 })))].filter((q) => q.n && q.min >= 20).sort((a, b) => a.da - b.da);
  const r = { g, firma, l, soste, stati, luoghi: inFila(stati), km, circa, mano: !!(p && p.u), p }; cache.set(g, r); return r;
}
const inFila = (stati) => stati.reduce((o, q) => { if (o[o.length - 1] !== q.n) o.push(q.n); return o; }, []);
// La giornata vista da un viaggio: il giorno della partenza e quello del ritorno valgono solo per il loro pezzo
function pezzoDi(r, v, g) {
  if (!r || !v || giornoIntero(v, g)) return r; const [da, a] = orario(v, g), l = r.l.filter((t) => nelViaggio(v, g, t.o, t.min)), km = {}; l.forEach((t) => { km[t.m] = (km[t.m] || 0) + t.km; });
  return { ...r, l, km, soste: r.soste.filter((q) => q.al > da + 1 && q.da < a - 1), luoghi: inFila(r.stati.filter((q) => q.da + q.min / 2 >= da && q.da + q.min / 2 <= a)), parte: l.length < r.l.length };
}
// Una riga per giorno, nell'elenco del viaggio
export function rigaGiorno(g, v, apri) {
  const d = new Date(g + 'T12:00:00'), t = h('b', '…'), s = h('span.fatti-giorno'), el = h('button.riga-giorno', { type: 'button', 'aria-label': dataLunga(g), onclick: apri }, h('span.data-giorno', h('b', String(d.getDate())), h('small', d.toLocaleDateString(LOC, { weekday: 'short' }))), h('span.testi', t, s), icona('avanti', 18));
  const numeri = (r) => { const n = Math.round(passiDi(g) * quotaDi(v, g)), kp = kmPiedi(g) * quotaDi(v, g), f = []; if (r) Object.entries(r.km).filter(([m, k]) => !aPiedi(m) && k >= 1).sort((a, b) => b[1] - a[1]).slice(0, 2).forEach(([m, k]) => f.push([segnoMezzo(m, 16), `${uno(k)} km`])); if (n) f.push([icona('scarpa', 16), quanti(n)]); else if (kp >= 0.3) f.push([icona('piedi', 16), `${uno(kp)} km`]); s.replaceChildren(...f.map(([i, x]) => h('span', i, x))); if (!f.length) s.textContent = dico('Niente di registrato'); };
  numeri(null); racconta(g, v).then((r0) => { const r = pezzoDi(r0, v, g), uniche = r.luoghi.filter((x, i, l) => l.indexOf(x) === i); t.textContent = uniche.length ? uniche.slice(0, 4).join(', ') : d.toLocaleDateString(LOC, { day: 'numeric', month: 'long' }); numeri(r); }).catch(() => { t.textContent = d.toLocaleDateString(LOC, { day: 'numeric', month: 'long' }); }); return el;
}

// Quello che di quel pezzo interessa subito: la punta di un viaggio, il passo di una camminata, il numero di un volo
const detta = (t) => { if (t.m === 'aereo') return t.w && t.w.n ? t.w.n : ''; if (t.w && t.w.t === 'linea') return t.w.li; if (t.m === 'piedi') return t.w && t.w.b ? tx`battito ${t.w.b}` : ''; const p = puntaDi(t), m = Math.round(t.km / Math.max(t.min / 60, 0.02)); return p > m * 1.1 ? tx`punta ${p} km/h` : t.min >= 3 ? `${m} km/h` : ''; };

// ---------- La giornata ----------
// giorni: quelli fra cui ci si sposta con le frecce (un viaggio); senza, si va avanti e indietro nel calendario
export function apriGiorno(g, { v = null, giorni = null } = {}) {
  let r = null, mappa = null, fermo = null, tutta = false; // tutta: anche quello che non è del viaggio
  const w = () => (v && dati.viaggi.find((x) => x.id === v.id)) || v, parziale = () => !!v && !giornoIntero(w(), g), vede = () => (parziale() && !tutta ? pezzoDi(r, w(), g) : r), quota = () => (parziale() && !tutta ? quotaDi(w(), g) : 1);
  const cambiaGiorno = (n) => { if (fermo) fermo(); g = n; tutta = false; r = null; mappa = null; f0.ridisegna(); f0.corpoEl.scrollTop = 0; carica(); };
  const vicino = (n) => { if (giorni) { const i = giorni.indexOf(g); return giorni[i + n] || ''; } const x = piu(g, n); return x > oggi() ? '' : x; };
  const carica = () => racconta(g, v).then((x) => { if (f0.chiuso || x.g !== g) return; r = x; mappa = null; f0.ridisegna(); }).catch((e) => { console.warn('giorno', e); r = { g, l: [], soste: [], luoghi: [], km: {} }; f0.ridisegna(); });
  const f0 = apriFoglio({ nome: 'giorno', titolo: dataLunga(g), vivo: false, corpo: (c, f) => {
    const R = vede(), uniche = R ? R.luoghi.filter((x, i, l) => l.indexOf(x) === i) : []; f.titolo(new Date(g + 'T12:00:00').toLocaleDateString(LOC, { weekday: 'long', day: 'numeric', month: 'long', ...(g.slice(0, 4) === oggi().slice(0, 4) ? {} : { year: 'numeric' }) }), uniche.slice(0, 5).join(', '));
    const pr = vicino(-1), dp = vicino(1); f.azioni(h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Il giorno prima', disabled: !pr, onclick: () => cambiaGiorno(pr) }, icona('indietro', 20)), h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Il giorno dopo', disabled: !dp, onclick: () => cambiaGiorno(dp) }, icona('avanti', 20)));
    if (R && R.l.length) { if (!mappa) { mappa = mappina({ linee: R.l.map((t) => (t.m === 'aereo' && t.punti.length > 2 ? { ...t, vera: true } : t)), punti: R.soste.map((q) => [...q.p, q.n]), etichetta: 'Il percorso della giornata' }); mappa.classList.add('alta'); } metti(c, [mappa, rivedi()]); }
    metti(c, [numeri(), !r ? h('p.vuoto', 'Rimetto in fila la giornata…') : R.l.length ? h('section.sezione', h('h3', 'Com\'è andata', h('small', r.mano ? 'corretta da te' : 'tocca un pezzo per aprirlo')), fila()) : h('p.vuoto', { style: 'margin-top:18px' }, 'Di questo giorno non ho il percorso. Se Google Maps ce l\'ha, arriva con il file degli Spostamenti.'), r && parziale() ? confine() : null]);
  } });
  carica(); return f0;

  // Il giorno in cui il viaggio comincia o finisce: si vede solo il suo pezzo, il resto è a un tocco
  function confine() {
    const [da, a] = orario(w(), g), l = []; if (da > 0) l.push(tx`Il viaggio comincia alle ${ora(da)}`); if (a < 1440) l.push(tx`Il viaggio finisce alle ${ora(a)}`); const altre = r.l.length - pezzoDi(r, w(), g).l.length;
    return h('div.confine-giorno', icona('casa', 20), h('p', h('b', l.join('. ')), h('small', altre ? (altre === 1 ? 'Quel giorno c\'è anche uno spostamento che non ne fa parte.' : tx`Quel giorno ci sono anche ${altre} spostamenti che non ne fanno parte.`) : 'Il resto della giornata non ne fa parte.')), h('div.righe-bottoni', altre ? bottone('.secondario', null, tutta ? 'Solo il viaggio' : 'Tutta la giornata', () => { tutta = !tutta; mappa = null; f0.ridisegna(); }) : null, bottone('.secondario', 'cronologia', 'Cambia l\'ora', () => import('./confini.js').then((m) => m.apriConfini(v.id, { fatto: () => { mappa = null; carica(); } })))));
  }
  // I passi li conta il telefono, la strada la vede chi segna i punti: se non tornano si dice perché
  function numeri() {
    const R = vede(), n = Math.round(passiDi(g) * quota()), su = Math.round(salitaDi(g) * quota()), km = R ? R.km : {}, kp = Math.max(kmPiedi(g) * quota(), km.piedi || 0), mezzi = Object.entries(km).filter(([m]) => !aPiedi(m)), tot = mezzi.reduce((s, [, k]) => s + k, 0), m1 = (ico, b, t, nota) => h('div', icona(ico, 20), h('b', b), h('span', t, nota ? h('small', nota) : null)), vista = km.piedi || 0;
    return h('div', h('div.misure.ferme', n ? m1('scarpa', quanti(n), 'Passi') : null, kp >= 0.1 ? m1('piedi', `${uno(kp)} km`, 'A piedi', kmStimati(g) && kmPiedi(g) * quota() > (km.piedi || 0) ? 'dai passi' : '') : null, tot >= 0.5 ? h('div', segnoMezzo(mezzi.sort((a, b) => b[1] - a[1])[0][0]), h('b', `${uno(tot)} km`), h('span', 'Sui mezzi')) : null, su ? m1('salita', `${quanti(su)} m`, 'Dislivello', salitaStimata(g) ? 'stimato' : '') : null),
      R && R.l.length && kp > 2 && kp > vista * 1.5 ? h('p.piccolo-testo', { style: 'margin-top:10px' }, vista < 0.3 ? tx`I ${uno(kp)} km a piedi li so dai passi: la strada non è stata registrata.` : tx`Sulla mappa vedi ${uno(vista)} dei ${uno(kp)} km a piedi: i punti erano radi, uno ogni 5-15 minuti, e gli angoli si perdono. Con la posizione «Precisa» accesa si vede ogni strada.`) : null);
  }
  // Rivedere la giornata: un dito sull'ora, o il pulsante che la fa scorrere da sola
  function rivedi() {
    const r = vede(), da = r.l[0].o, a = Math.max(...r.l.map((t) => t.o + t.min)), dice = h('span.ora-giorno', ora(da)), cursore = h('input', { type: 'range', min: String(da), max: String(a), step: '1', value: String(da), 'aria-label': 'L\'ora della giornata' });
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
    const R = vede(), righe = [...R.l.map((t) => ({ o: t.o, t, i: r.l.indexOf(t) })), ...R.soste.map((q) => ({ o: q.da, q }))].sort((x, y) => x.o - y.o || (x.q ? -1 : 1));
    return h('ol.fila-giorno', righe.map(({ t, i, q }, k) => (q ? h('li.sosta', h('b', q.n || dico('Una sosta')), h('span', q.da <= 5 && q.al >= 1435 ? dico('tutto il giorno') : q.da <= 5 ? tx`fino alle ${ora(q.al)}` : q.al >= 1435 || (g === oggi() && k === righe.length - 1) ? tx`dalle ${ora(q.da)}` : `${ora(q.da)} – ${ora(q.al)}`))
      : h('li.pezzo', { style: `--c:${TINTE[t.m] || TINTE.altro}` }, h('button.testa-pezzo', { type: 'button', onclick: () => apri(t) },
        h('span.segno', eTrek(g, t) ? icona('vetta') : segnoMezzo(t.m)), h('span.testi', h('b', dico(eTrek(g, t) ? 'Trekking' : t.m === 'altro' ? 'Spostamento' : MEZZI[t.m]), h('em', `${uno(t.km)} km`)), h('small', [t.circa || (t.w && t.w.circa === 2) ? '' : `${ora(t.o)} – ${ora(t.o + t.min)}`, detta(t) || dura(t.min)].filter(Boolean).join(', '))), icona('avanti', 18)), domanda(t, i)))));
  }
  // Quella più lunga si chiede subito, senza aprire niente
  function domanda(t, i) {
    const q = ((t.x && t.x.s) || []).filter((z) => !z[3] && z[1] >= 10).sort((a, b) => b[1] - a[1])[0]; if (!q) return null; const y = f0.corpoEl.scrollTop;
    return domandaFermata(t, q, { rispondi: (z) => salvaTratte(r, r.l.map((k, n) => (n === i ? conRisposta(t, q, z) : k)), 'Segnato', async () => { await carica(); f0.corpoEl.scrollTop = y; }), cambio: (u) => apri(t, { taglio: u }) });
  }
  function apri(t, altro = {}) { if (fermo) fermo(); apriTratta(g, { o: t.o, m: t.m, km: t.km }, { v, fatto: carica, ...altro }); }
}
