// Attività: passi, dislivello, km a piedi e in bici, per giorno, settimana, mese, anno o da sempre; e il percorso di ogni giorno sulla mappa.
import { dico, tx, LOC } from './lingua.js';
import { oggi, isoDi, dataLunga, plurale, leggiLS, scriviLS, ascolta } from './base.js';
import { h, metti, bottone, apriFoglio, avviso, linguette, riga } from './fogli.js';
import { icona } from './icone.js';
import { dati, cambia, cambiaAnnullabile, USCITE, orario } from './dati.js';
import { app, giornata } from './diario.js';
import { MEZZI } from './mosse.js';
import { passiDi, salitaDi, salitaStimata, haSalite, haPassi, quanti, leggiPassi, kmPiedi, kmStimati } from './passi.js';
import { percorsoDi, tratteDelGiorno } from './percorsi.js';
import { profilo } from './quote.js';
import { mappina } from './mappina.js';
import { caricaLuoghi, luogo } from './luoghi.js';
import { paeseDi, distanzaKm } from './geo.js';
import { apriPosizione } from './posizione.js';
import { apriGiri, giriDi, apriUnGiro, titolo } from './giri.js';
import { conto } from './conti.js';
import { ore } from './confini.js';
import { tempo } from './viaggi.js';
import { situazione } from './corso.js';
import { rigaFerma, rigaViva } from './diario.js';
import { rigaFile } from './cronologia.js';
import { interruttorePreciso } from './preciso.js';
import { rigaAltezza } from './altezza.js';
import { haSalute, caricaSalute, quando } from './salute.js';
import { appCheMandano } from './collega.js';
import { eTrek } from './trekking.js';

const G = 864e5, T = (g) => Date.parse(g + 'T12:00:00Z'), piu = (g, n) => new Date(T(g) + n * G).toISOString().slice(0, 10), nome = (g, f) => new Date(g + 'T12:00:00').toLocaleDateString(LOC, f);
const ora = (m) => `${Math.floor((m % 1440) / 60)}:${String(m % 60).padStart(2, '0')}`, uno = (v) => (v < 100 ? v.toLocaleString(LOC, { maximumFractionDigits: 1 }) : quanti(v));
export const haMoto = () => Object.keys(dati.moto).length > 0;
export const siVede = () => !!app() || haPassi() || haMoto();
export const passiOggi = () => passiDi(oggi());
caricaSalute().catch(() => {});

// Cosa si misura: nome, unità, valore di un giorno
const MISURE = {
  passi: { t: 'Passi', ico: 'scarpa', di: passiDi, u: '', c_e: haPassi }, salita: { t: 'Dislivello', ico: 'salita', di: salitaDi, u: ' m', c_e: haSalite },
  piedi: { t: 'A piedi', ico: 'piedi', di: kmPiedi, u: ' km', c_e: () => haMoto() || haPassi() }, bici: { t: 'In bici', ico: 'bici', di: (g) => (dati.moto[g] || [0, 0])[1], u: ' km', c_e: () => Object.values(dati.moto).some((q) => q[1]) } };
const scritto = (m, v) => (m === 'piedi' || m === 'bici' ? uno(v) : quanti(v)) + MISURE[m].u;
const PERIODI = { giorno: 'Giorno', settimana: 'Settimana', mese: 'Mese', anno: 'Anno', sempre: 'Sempre' };
const lunedi = (g) => piu(g, -((new Date(T(g)).getUTCDay() + 6) % 7)), giorniDelMese = (m) => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5, 7), 0)).getUTCDate();
const primo = () => [Object.keys(dati.passi), Object.keys(dati.moto), Object.keys(dati.salite)].map((l) => l.reduce((a, g) => (g < a ? g : a), oggi())).sort()[0];
// Le colonne del grafico: [{ g chiave, dal, al, corto }]
function colonne(per, g) {
  if (per === 'settimana') { const l = lunedi(g); return [0, 1, 2, 3, 4, 5, 6].map((i) => { const d = piu(l, i); return { g: d, dal: d, al: d, corto: nome(d, { weekday: 'short' }) }; }); }
  if (per === 'mese') { const m = g.slice(0, 7), n = giorniDelMese(m); return Array.from({ length: n }, (_, i) => { const d = `${m}-${String(i + 1).padStart(2, '0')}`; return { g: d, dal: d, al: d, corto: i % 7 === 0 ? String(i + 1) : '' }; }); }
  if (per === 'anno') return Array.from({ length: 12 }, (_, i) => { const m = `${g.slice(0, 4)}-${String(i + 1).padStart(2, '0')}`; return { g: m + '-01', dal: m + '-01', al: `${m}-${giorniDelMese(m)}`, corto: nome(m + '-01', { month: 'narrow' }) }; });
  const a0 = +primo().slice(0, 4), a1 = +oggi().slice(0, 4); return Array.from({ length: a1 - a0 + 1 }, (_, i) => ({ g: `${a0 + i}-01-01`, dal: `${a0 + i}-01-01`, al: `${a0 + i}-12-31`, corto: a1 - a0 > 6 ? `’${String(a0 + i).slice(2)}` : String(a0 + i) }));
}
function somma(m, dal, al) { const di = MISURE[m].di; let tot = 0, n = 0, rec = null; for (let g = dal, i = 0; g <= al && g <= oggi() && i < 9000; g = piu(g, 1), i++) { const v = di(g); if (!v) continue; tot += v; n++; if (!rec || v > rec.v) rec = { g, v }; } return { tot, n, rec }; }
const passo = { giorno: (g, k) => piu(g, k), settimana: (g, k) => piu(g, 7 * k), mese: (g, k) => { const d = new Date(Date.UTC(+g.slice(0, 4), +g.slice(5, 7) - 1 + k, 1)); return d.toISOString().slice(0, 10); }, anno: (g, k) => `${+g.slice(0, 4) + k}-01-01` };
const inizio = { giorno: (g) => g, settimana: lunedi, mese: (g) => g.slice(0, 7) + '-01', anno: (g) => g.slice(0, 4) + '-01-01', sempre: () => primo() };
function detto(per, g) {
  if (per === 'giorno') return g === oggi() ? dico('Oggi') : g === piu(oggi(), -1) ? dico('Ieri') : nome(g, { weekday: 'short', day: 'numeric', month: 'long', ...(g.slice(0, 4) === oggi().slice(0, 4) ? {} : { year: 'numeric' }) });
  if (per === 'settimana') { const l = lunedi(g), d = piu(l, 6); return lunedi(oggi()) === l ? dico('Questa settimana') : `${nome(l, { day: 'numeric', ...(l.slice(0, 7) === d.slice(0, 7) ? {} : { month: 'short' }) })} – ${nome(d, { day: 'numeric', month: 'short', year: 'numeric' })}`; }
  if (per === 'mese') return nome(g, { month: 'long', year: 'numeric' }); return per === 'anno' ? g.slice(0, 4) : dico('Da sempre');
}

// Attività è il registro di tutti i giorni: gira sempre, viaggio o non viaggio. Quattro linguette: la giornata, l'andamento, le uscite una per una, la salute.
const PARTI = { giorno: 'Giorno', andamento: 'Andamento', uscite: 'Uscite', salute: 'Salute' };
export function apriAttivita({ periodo = '', giorno = '', parte = '' } = {}) {
  const salvato = leggiLS('gev.attivita', 'giorno'); let per = PERIODI[periodo] ? periodo : giorno ? 'giorno' : salvato, g = giorno || oggi(), mis = '', s = null, posti = null, avanza = ''; if (!PERIODI[per]) per = 'giorno'; const a = app();
  let sez = PARTI[parte] ? parte : per === 'giorno' ? 'giorno' : 'andamento', ultimo = per === 'giorno' ? 'settimana' : per; // l'ultimo periodo guardato in «Andamento»
  let soloU = '', tutteU = false; // le uscite: un tipo solo, e tutte o le prime
  const storia = []; // da un anno a un mese a un giorno: «indietro» ripercorre la strada
  const vai = (p, d, dentro = false) => { if (dentro === true) storia.push([per, g, mis, sez]); else if (!dentro && p !== per) storia.length = 0; per = p; if (p !== 'giorno') ultimo = p; sez = p === 'giorno' ? 'giorno' : 'andamento'; g = d > oggi() ? oggi() : d; scriviLS('gev.attivita', p); f0.ridisegna(); f0.corpoEl.scrollTop = 0; };
  let quota = null; // la riga «Altezza adesso»
  const cache = new Map(); // i giorni guardati: percorso, nomi delle soste, profilo
  const lascia = ascolta('percorsi', () => { if (f0.chiuso) { lascia(); return; } cache.clear(); if (sez === 'giorno') f0.ridisegna(); }), lascia2 = ascolta('salute', () => { if (f0.chiuso) { lascia2(); return; } if (sez === 'salute') f0.ridisegna(); });
  const vuoto = (st) => h('div', { style: 'margin-top:18px' }, st && st.contapassi ? (st.passi ? h('p.testo', 'Sto contando i passi: i primi arrivano tra poco. Per vedere anche gli anni passati dammi il file degli Spostamenti di Google.') : h('div', h('p.testo', 'Non sto ancora contando i passi.'), h('div.righe-bottoni', h('button.primario', { type: 'button', onclick: () => apriPosizione() }, 'Conta i miei passi')))) : h('p.testo', 'Qui vedi quanto cammini, giorno per giorno e anno per anno. Per cominciare dammi il file degli Spostamenti di Google.'), h('div.righe-bottoni', bottone('.secondario', 'cronologia', 'Scegli il file', () => import('./cronologia.js').then((m) => m.apriCronologia()))));
  const fonti = () => import('./fonti.js').then((m) => m.apriFonti()), collega = () => h('div.lista', { style: 'margin-top:18px' }, riga('collega', 'Orologio e app collegate', quando().t ? appCheMandano() || 'Garmin' : 'Garmin, Samsung, Strava e le altre: scaricano da sole', fonti));
  let corpo = null; const salute = () => { import('./corpo.js').then((m) => { corpo = m; m.preparaSalute().catch(() => {}).then(() => { if (!f0.chiuso && sez === 'salute') f0.ridisegna(); }); }); };
  const f0 = apriFoglio({ nome: 'attivita', classe: 'alto', titolo: 'Attività', passo: () => { const q = storia.pop(); if (!q) return false; mis = q[2]; vai(q[0], q[1], 'torna'); if (q[3] !== sez) { sez = q[3]; f0.ridisegna(); } return true; }, corpo: (c, f) => {
    if (f.conIndietro) f.conIndietro(storia.length > 0); f.azioni(h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Orologio e app collegate', onclick: fonti }, icona('collega', 20)));
    const ms = Object.keys(MISURE).filter((m) => MISURE[m].c_e()); if (!ms.includes(mis)) mis = '';
    c.append(linguette(PARTI, sez, (k) => { storia.length = 0; if (k === 'giorno') vai('giorno', g); else if (k === 'andamento') vai(ultimo, g); else { sez = k; if (k === 'salute' && !corpo) salute(); f.ridisegna(); f.corpoEl.scrollTop = 0; } }));
    if (sez === 'uscite') { registro(c, f); return; }
    if (sez === 'salute') { if (!corpo) { c.append(h('p.vuoto', 'Guardo…')); salute(); return; } if (haSalute()) corpo.dentroSalute(c, f, { get g() { return g; }, set g(d) { g = d; } }); else metti(c, [h('div.invito', icona('cuore', 40), h('h3', 'Battito, sonno e recupero'), h('p', 'Li prendo dal tuo orologio o dalle app della salute. Si collegano una volta, poi scaricano da sole.'), bottone('.primario', 'collega', 'Collega orologio e app', fonti))]); return; }
    const dentro = per !== 'giorno', barra = dentro ? h('div.etichette.periodi-chip', { role: 'group', 'aria-label': 'Periodo' }, Object.entries(PERIODI).filter(([k]) => k !== 'giorno').map(([k, t]) => h('button.etichetta', { type: 'button', 'aria-pressed': String(k === per), onclick: () => vai(k, g) }, t))) : null;
    const ini = inizio[per](g), dopo = per === 'sempre' ? null : passo[per](ini, 1), campo = h('input', { type: 'date', max: oggi(), min: '2000-01-01', value: g, tabindex: -1, 'aria-hidden': 'true', onchange: (e) => { if (e.target.value) vai(per, e.target.value); } });
    const naviga = per === 'sempre' ? null : h('div.naviga', h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Prima', onclick: () => vai(per, per === 'giorno' ? piu(g, -1) : passo[per](ini, -1)) }, icona('indietro', 20)),
      h('button.quando', { type: 'button', 'aria-label': tx`${detto(per, g)}, scegli un\u2019altra data`, onclick: () => { try { campo.showPicker(); } catch (e) { campo.focus(); campo.click(); } } }, h('span', detto(per, g)), icona('calendario', 18), campo), h('button.tondo.chiaro', { type: 'button', 'aria-label': 'Dopo', disabled: dopo > oggi(), onclick: () => vai(per, dopo) }, icona('avanti', 20)));
    const ferma = rigaFerma(); // se la registrazione si è fermata si dice subito, qualunque giorno si guardi
    if (!ms.length) { metti(c, [ferma, vuoto(s), collega()]); return; }
    if (per === 'giorno') { metti(c, [ferma, naviga, unGiorno(f), g === oggi() ? rigaViva() : null, avanza ? h('p.piccolo-testo', { role: 'status', style: 'margin-top:12px' }, avanza) : null]); return; }
    const col = colonne(per, g); let vista = mis; const dal = col[0].dal, al = col[col.length - 1].al, tot = Object.fromEntries(ms.map((m) => [m, somma(m, dal, al)])); if (!vista) vista = ms.slice().sort((x, y) => tot[y].n - tot[x].n)[0]; // si parte da quello che si sa di più
    const v = col.map((q) => somma(vista, q.dal, q.al).tot), max = Math.max(1e-9, ...v), q = tot[vista];
    const pre = per === 'sempre' ? null : somma(vista, passo[per](dal, -1), piu(dal, -1)), aperto = al >= oggi(), diff = pre && pre.tot > 0 && q.tot > 0 && !aperto ? Math.round((q.tot / pre.tot - 1) * 100) : null;
    const us = dati.uscite.filter((u) => !u.x && u.g >= dal && u.g <= al).length;
    metti(c, [barra, naviga,
      h('div.misure', { role: 'group', 'aria-label': 'Cosa guardare' }, ms.map((m) => h('button', { type: 'button', 'aria-pressed': String(m === vista), onclick: () => { mis = m; f.ridisegna(); } }, icona(MISURE[m].ico, 20), h('b', tot[m].n ? scritto(m, tot[m].tot) : '–'), h('span', MISURE[m].t)))),
      h(`div.colonne.c-${per}`, { role: 'group', 'aria-label': dico(MISURE[vista].t), style: `grid-template-columns:repeat(${col.length},minmax(0,1fr))` }, col.map((k, i) => h('button', { type: 'button', 'aria-label': `${per === 'settimana' || per === 'mese' ? dataLunga(k.g) : per === 'anno' ? nome(k.g, { month: 'long' }) : k.g.slice(0, 4)}: ${scritto(vista, v[i])}`, disabled: k.dal > oggi(), onclick: () => vai(per === 'sempre' ? 'anno' : per === 'anno' ? 'mese' : 'giorno', k.g, true) }, h('i' + (k.dal <= oggi() && k.al >= oggi() ? '.ora' : ''), { style: `height:${v[i] ? Math.max(3, (v[i] / max) * 100) : 0}%` }), h('span', k.corto)))),
      q.n ? h('dl.fatti', [[per === 'sempre' || per === 'anno' ? 'Al giorno, quando li ho' : 'Media al giorno', scritto(vista, q.tot / q.n)], ['Giorni con dati', String(q.n)], q.rec && per !== 'giorno' ? ['Il giorno migliore', scritto(vista, q.rec.v), q.rec.g] : null, diff != null ? ['Rispetto a prima', `${diff > 0 ? '+' : ''}${diff}%`] : null].filter(Boolean).map(([t, b, d]) => h('div', h('dt', t), h('dd', b, d ? h('button.testuale', { type: 'button', onclick: () => vai('giorno', d, true) }, dataLunga(d)) : null)))) : h('p.vuoto', tx`Nessun dato per ${dico(MISURE[vista].t).toLowerCase()} in questo periodo.`),
      vista === 'piedi' && q.n && haPassi() ? h('p.piccolo-testo', { style: 'margin-top:12px' }, 'Google segna solo le camminate che riconosce: quando i passi dicono di più, i km li stimo da lì, 70 centimetri a passo.') : null,
      avanza ? h('p.piccolo-testo', { role: 'status', style: 'margin-top:12px' }, avanza) : null,
      us ? h('div.lista', { style: 'margin-top:14px' }, riga('vetta', 'Le uscite', plurale(us, 'uscita in questo periodo', 'uscite in questo periodo'), () => { storia.push([per, g, mis, sez]); sez = 'uscite'; f.ridisegna(); f.corpoEl.scrollTop = 0; })) : null]);
  } }); if (sez === 'salute') salute();
  // Il registro delle uscite, come un diario di allenamento: a piedi, di corsa, in bici, in montagna. E gli spostamenti da una città all'altra.
  function registro(c, f) {
    const l = dati.uscite.filter((u) => !u.x), giri = giriDi(), k = Object.keys(USCITE).filter((t) => l.some((u) => u.t === t)); if (soloU && soloU !== 'citta' && !k.includes(soloU)) soloU = ''; if (!l.length && giri.length) soloU = 'citta';
    const chip = (t, n, ico, quante) => h('button.etichetta', { type: 'button', 'aria-pressed': String(soloU === t), onclick: () => { soloU = t; tutteU = false; f.ridisegna(); } }, ico ? icona(ico, 18) : null, h('span', n), h('span.volte', String(quante)));
    if (!l.length && !giri.length) { metti(c, [rigaFile(), h('div.invito', icona('vetta', 40), h('h3', 'Ancora nessuna uscita'), h('p', 'Le camminate, le corse, i giri in bici e i trekking finiscono qui da soli: dal telefono, dall\'orologio o dal file di Google.'), bottone('.primario', 'collega', 'Collega orologio e app', fonti))]); return; }
    metti(c, [rigaFile(), h('div.etichette.filtro-tipi', { role: 'group', 'aria-label': 'Che uscite' }, l.length ? chip('', 'Tutte', null, l.length) : null, k.map((t) => chip(t, USCITE[t][1] === 'vetta' ? 'Trekking' : { corsa: 'Corse', camminata: 'Camminate', bici: 'Bici' }[t], USCITE[t][1], l.filter((u) => u.t === t).length)), giri.length ? chip('citta', 'Fra città', 'percorso', giri.length) : null, h('button.etichetta', { type: 'button', onclick: () => import('./voli.js').then((m) => m.apriVoli()) }, icona('aereo', 18), h('span', 'Voli')))]);
    if (soloU === 'citta') { const anni = [...new Set(giri.map((q) => q.dal.slice(0, 4)))].sort().reverse(); metti(c, [h('p.testo', 'Ogni volta che sei uscito dalla tua zona, anche in giornata. Quelli dove hai dormito fuori sono anche in Viaggi.'), h('div.lista', { style: 'margin-top:8px' }, anni.map((y) => { const q = conto(y); return riga('percorso', y, `${plurale(q.tutti.length, 'spostamento', 'spostamenti')}, ${quanti(q.sui)} km`, () => apriGiri(y)); })), h('div.lista', riga('matita', 'Correggi mezzi e tratte', 'Se Google ha scambiato un treno per un\'auto', () => import('./tratte.js').then((m) => m.apriRevisione())))]); return; }
    c.append(elencoUscite(soloU, { tutte: tutteU, mostra: () => { tutteU = true; f.ridisegna(); }, apri: (u) => apriUscita(u, () => vai('giorno', u.g, true)) }));
  }
  function unGiorno(f) {
    const n = passiDi(g), su = salitaDi(g), km = [kmPiedi(g), (dati.moto[g] || [0, 0])[1]], sett = [6, 5, 4, 3, 2, 1, 0].map((i) => piu(g > piu(oggi(), -3) ? oggi() : piu(g, 3), -i)), m0 = haPassi() && (sett.some(passiDi) || !haMoto()) ? 'passi' : 'piedi', max = Math.max(1e-9, ...sett.map(MISURE[m0].di)), d = cache.get(g), us = dati.uscite.filter((u) => u.g === g && !u.x), giro = giriDi(g.slice(0, 4)).filter((r) => r.dal <= g && r.al >= g && (!r.base || r.v)).sort((x, y) => T(x.al) - T(x.dal) - T(y.al) + T(y.dal))[0];
    if (!d) { cache.set(g, { attesa: true }); caricaGiorno(g).then((r) => { cache.set(r.g, r); if (f.chiuso || per !== 'giorno' || r.g !== g) return; f.ridisegna(); }).catch(() => {}); }
    const misura = (ico, b, t, nota) => h('div', icona(ico, 20), h('b', b), h('span', t, nota ? h('small', nota) : null));
    return h('div', h('div.misure.ferme', haPassi() ? misura('scarpa', n || g === oggi() ? quanti(n) : '–', 'Passi') : null, haSalite() ? misura('salita', su || n || km[0] || g === oggi() ? `${quanti(su)} m` : '–', 'Dislivello', su ? (salitaStimata(g) ? 'stimato' : '') : g === oggi() && s && s.barometro && !s.precisoVivo ? 'si misura con «Precisa»' : '') : null, MISURE.piedi.c_e() ? misura('piedi', `${uno(km[0])} km`, 'A piedi', kmStimati(g) ? 'dai passi' : '') : null, km[1] ? misura('bici', `${uno(km[1])} km`, 'In bici') : null),
      h('div.settimana', { role: 'group', 'aria-label': 'I giorni vicini' }, sett.map((k) => h('button', { type: 'button', 'aria-pressed': String(k === g), 'aria-label': `${dataLunga(k)}: ${scritto(m0, MISURE[m0].di(k))}`, onclick: () => vai('giorno', k) }, h('i', { style: `height:${MISURE[m0].di(k) ? Math.max(4, (MISURE[m0].di(k) / max) * 96) : 0}px` }), h('span', nome(k, { weekday: 'short' }), h('small', String(+k.slice(8))))))),
      d && d.linee ? h('section.sezione', h('h3', 'Dove sei stato'), d.scelta, d.mappa, h('div.righe-bottoni', bottone('.primario', 'via', 'Entra nella giornata', () => import('./giorno.js').then((m) => m.apriGiorno(g)))), d.graf, h('ol.tappe-oggi', d.righe.map((r) => h('li' + (r.m ? '.va' : ''), { 'data-m': r.m || '' }, r.m ? h('button.apri-tratta', { type: 'button', onclick: () => import('./tratta.js').then((m) => m.apriTratta(g, { o: r.lunga.o, m: r.m, km: r.lunga.km })) }, h('b', r.t), h('span', r.q), icona('avanti', 16)) : [h('b', r.t), h('span', r.q)]))), g === oggi() && a ? coda() : null) : g === oggi() && a ? diOggi() : d && !d.attesa ? h('p.piccolo-testo', { style: 'margin-top:18px' }, haMoto() ? 'Per questo giorno non ho il percorso.' : 'Per vedere il percorso di un giorno dammi il file degli Spostamenti di Google: è nel profilo, «I tuoi dati».') : null,
      us.length ? h('section.sezione', h('h3', us.length > 1 ? 'Le uscite di quel giorno' : 'L\'uscita di quel giorno'), us.map((u) => [cartaUscita(u, f), bottone('.secondario', 'via', 'Guardala da vicino', () => apriUscita(u, () => {}))])) : null, giro ? h('div.lista', { style: 'margin-top:14px' }, riga('viaggi', titolo(giro), giro.v ? nelGiro(giro.v) : 'In giro quel giorno', () => apriUnGiro(giro))) : null, g === oggi() ? altezza() : null);
  }
  // Il viaggio di cui fa parte quel giorno, e fino a che ora
  function nelGiro(v) { const [da, a1] = orario(v, g); return a1 < 1440 ? tx`Questo giorno è del viaggio fino alle ${ore(a1)}, poi sono attività tue` : da > 0 ? tx`Questo giorno è del viaggio dalle ${ore(da)}` : dico('Questo giorno fa parte del viaggio'); }
  // La stessa riga per tutto il tempo che la schermata resta aperta: si aggiorna da sola
  function altezza() { quota = quota ? quota.parti() : rigaAltezza(() => apriPosizione()); return quota; }
  // Oggi, nell'app: da quanto è fuori casa e a quando risale l'ultima posizione
  function coda() {
    return s && s.diario && posti ? h('div', interruttorePreciso(), posti.fuori && !situazione() ? h('p.testo', { style: 'margin-top:14px' }, 'Sei fuori casa. Se resti a dormire ti chiedo se è un viaggio.') : null,
    posti.ultimo ? h('p.piccolo-testo', { style: 'margin-top:12px' }, isoDi(new Date(posti.ultimo)) === oggi() ? tx`Ultima posizione segnata alle ${new Date(posti.ultimo).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' })}` : tx`Ultima posizione segnata il ${dataLunga(isoDi(new Date(posti.ultimo)))} alle ${new Date(posti.ultimo).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' })}`) : null) : null;
  }
  // Quello che il telefono ha segnato da solo, quando un percorso ancora non c'è
  function diOggi() {
    const quando = (t) => new Date(Math.round(t / 6e5) * 6e5).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' }); // ai dieci minuti: di più non si sa
    return h('section.sezione', h('h3', 'Dove sei stato'), !s ? h('p.testo', 'Guardo…') : !s.diario ? h('div', h('p.testo', 'Non sto segnando gli spostamenti: il registro automatico è spento.'), h('div.righe-bottoni', h('button.primario', { type: 'button', onclick: () => apriPosizione() }, 'Accendi')))
      : !posti ? h('p.testo', 'Guardo…') : !posti.luoghi.length ? h('p.testo', 'Oggi non ho ancora segnato niente.')
        : h('div', h('ol.tappe-oggi', posti.luoghi.map((q, i) => h('li', h('b', q.n), h('span', q.a <= posti.dal && i === posti.luoghi.length - 1 ? 'tutto il giorno' : q.a <= posti.dal ? tx`fino alle ${quando(q.b)}` : i === posti.luoghi.length - 1 ? tx`dalle ${quando(q.a)}` : tx`dalle ${quando(q.a)} alle ${quando(q.b)}`))))),
      coda());
  }
  async function caricaGiorno(q) {
    const v = await percorsoDi(q); if (!v || !(v.s.length || (v.w || []).length)) return { g: q }; await caricaLuoghi(); const l = tratteDelGiorno(v).filter((t) => t.punti.length > 1), z = dati.zona;
    const chiama = (p) => { const k = paeseDi(p[0], p[1], 15), c = luogo(p, k); return c ? c.n : z ? z.n : ''; }, soste = v.f.map(([lat, lon, da, al]) => ({ p: [lon, lat], da, al, n: chiama([lon, lat]) }));
    const righe = [...l.filter((t) => t.km >= 0.3).map((t) => ({ o: t.o, m: t.m, km: t.km, min: t.min, lunga: t, t: dico(eTrek(q, t) ? 'Trekking' : t.m === 'altro' ? 'Spostamento' : MEZZI[t.m]) })), ...soste.map((t, i) => ({ o: t.da, t: t.n, q: t.da <= 5 && t.al >= 1435 ? dico('tutto il giorno') : t.da <= 5 ? tx`fino alle ${ora(t.al)}` : t.al >= 1435 || (q === oggi() && i === soste.length - 1) ? tx`dalle ${ora(t.da)}` : `${ora(t.da)} – ${ora(t.al)}` }))].sort((x, y) => x.o - y.o), unite = []; righe.forEach((t) => { const p = unite[unite.length - 1]; if (t.m && p && p.m === t.m && p.t === t.t) { p.km += t.km; p.min += t.min; if (t.lunga.km > p.lunga.km) p.lunga = t.lunga; } else unite.push(t); }); // due tratte in auto di fila sono un viaggio solo
    unite.forEach((t) => { if (t.m) t.q = [`${uno(t.km)} km`, t.min ? tempo(t.min) : ''].filter(Boolean).join(', '); });
    const u = dati.uscite.filter((x) => x.g === q && !x.x).sort((x, y) => y.km - x.km)[0], pt = u ? puntiDi(u, l) : [], fuoco = pt.length > 3 ? pt : null, mappa = mappina({ linee: l, punti: soste.map((t) => [...t.p, t.n]), fuoco }), r = { g: q, linee: l, righe: unite, mappa, graf: null, scelta: null };
    if (fuoco) { const b = [[USCITE[u.t][0], pt], ['Tutto il giorno', null]].map(([t, p], i) => h('button.etichetta', { type: 'button', 'aria-pressed': String(!i), onclick: (e) => { mappa.inquadra(p); b.forEach((x) => x.setAttribute('aria-pressed', String(x === e.currentTarget))); } }, t)); r.scelta = h('div.etichette', { role: 'group', 'aria-label': 'Cosa guardare sulla mappa' }, b); }
    if (u && navigator.onLine) { if (fuoco) { const gr = await profilo(pt).then((p) => grafico(p, pt, mappa)).catch(() => null); r.graf = gr; } }
    return r;
  }
  // nell'app: numeri freschi dal telefono, all'apertura e quando si torna sull'app
  const leggi = async () => { if (f0.chiuso) return; s = await a.permessi(); if (s.passi) await leggiPassi(a).catch(() => {}); if (s.diario) posti = await giornata(await a.punti(Date.now() - 60 * G), oggi()).catch(() => ({ luoghi: [], ultimo: 0 })); if (!f0.chiuso) f0.ridisegna(); };
  if (a) { leggi().catch(() => {}); const torna = () => { if (f0.chiuso) document.removeEventListener('visibilitychange', torna); else if (document.visibilityState === 'visible') leggi().catch(() => {}); }; document.addEventListener('visibilitychange', torna); }
  calcolaSalite((fatte, tot) => { if (f0.chiuso) return; avanza = fatte < tot ? tx`Calcolo il dislivello delle uscite: ${fatte} di ${tot}` : ''; const e = f0.corpoEl.querySelector('[role=status]'); if (e && avanza) e.textContent = avanza; else f0.ridisegna(); });
  return f0;
}
// Un'uscita si apre nella sua schermata; se di quel giorno la strada non c'è, si va alla giornata
async function apriUscita(u, altrimenti) { const p = await percorsoDi(u.g).catch(() => null), l = p ? tratteDelGiorno(p) : []; if (!puntiDi(u, l).length) { altrimenti(); return; } import('./tratta.js').then((m) => m.apriTratta(u.g, { uscita: u })); }
// ---------- Le uscite ----------
const sottoUscita = (u) => [nome(u.g, { day: 'numeric', month: 'short', year: 'numeric' }), `${uno(u.km)} km`, u.min ? tempo(u.min) : '', u.su ? tx`${quanti(u.su)} m di salita` : ''].filter(Boolean).join(', ');
export const nomeUscita = (u) => u.n || dico(USCITE[u.t][0]);
// La forma del percorso, piccola, al posto dell'icona: arriva quando la riga si vede
const forme = new Map(), guardiano = typeof IntersectionObserver === 'function' ? new IntersectionObserver((l) => l.forEach((q) => { if (q.isIntersecting) { guardiano.unobserve(q.target); q.target.disegna(); } }), { rootMargin: '200px' }) : null;
async function forma(u) {
  if (!forme.has(u.id)) forme.set(u.id, percorsoDi(u.g).then((v) => { const pt = v ? puntiDi(u, tratteDelGiorno(v)) : []; if (pt.length < 6) return ''; const c = Math.cos((pt[0][1] * Math.PI) / 180), X = pt.map((p) => p[0] * c), Y = pt.map((p) => -p[1]), a = Math.min(...X), b = Math.min(...Y), l = Math.max(Math.max(...X) - a, Math.max(...Y) - b) || 1, ox = (l - (Math.max(...X) - a)) / 2, oy = (l - (Math.max(...Y) - b)) / 2, k = Math.max(1, Math.floor(pt.length / 90)); return pt.filter((_, i) => i % k === 0 || i === pt.length - 1).map((p, i) => `${i ? 'L' : 'M'}${(((p[0] * c - a + ox) / l) * 34 + 5).toFixed(1)} ${(((-p[1] - b + oy) / l) * 34 + 5).toFixed(1)}`).join(''); }).catch(() => ''));
  return forme.get(u.id);
}
export function segnoUscita(u) { const e = h('span.segno', icona(USCITE[u.t][1])); e.disegna = () => forma(u).then((d) => { if (!d) return; const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path'); s.setAttribute('viewBox', '0 0 44 44'); s.setAttribute('class', 'traccia'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.append(p); e.classList.add('con-traccia'); e.replaceChildren(s); }); if (guardiano) guardiano.observe(e); else e.disegna(); return e; }
export const rigaUscita = (u, fai) => h('button.voce', { type: 'button', onclick: fai }, segnoUscita(u), h('span.testi', h('b', `${dico(USCITE[u.t][0])}${u.n ? ', ' + u.n : ''}`), h('small', sottoUscita(u))), icona('avanti', 18));
// Tutte le uscite, o di un tipo solo, da sempre: i totali in cima e poi anno per anno
function elencoUscite(t, { tutte, mostra, apri }) {
  const l = dati.uscite.filter((u) => !u.x && (!t || u.t === t)).sort((a, b) => b.g.localeCompare(a.g) || b.o - a.o), km = l.reduce((s, u) => s + u.km, 0), su = l.reduce((s, u) => s + (u.su || 0), 0), vedi = tutte ? l : l.slice(0, 40), anni = [...new Set(vedi.map((u) => u.g.slice(0, 4)))], lungo = l.slice().sort((a, b) => b.km - a.km)[0], alto = l.filter((u) => u.su).sort((a, b) => b.su - a.su)[0];
  return h('div', h('div.misure.ferme', h('div', icona(t ? USCITE[t][1] : 'attivita', 20), h('b', quanti(l.length)), h('span', t ? USCITE[t][0] : 'Uscite')), h('div', icona('percorso', 20), h('b', `${uno(km)} km`), h('span', 'In tutto')), su ? h('div', icona('salita', 20), h('b', `${quanti(su)} m`), h('span', 'Dislivello')) : null, l.some((u) => u.min) ? h('div', icona('cronologia', 20), h('b', `${quanti(l.reduce((s, u) => s + (u.min || 0), 0) / 60)} h`), h('span', 'In movimento')) : null),
    l.length > 1 ? h('dl.fatti', h('div', h('dt', 'Il più lungo'), h('dd', `${uno(lungo.km)} km`, h('button.testuale', { type: 'button', onclick: () => apri(lungo) }, [lungo.n, dataLunga(lungo.g)].filter(Boolean).join(', ')))), alto ? h('div', h('dt', 'Quello con più salita'), h('dd', `${quanti(alto.su)} m`, h('button.testuale', { type: 'button', onclick: () => apri(alto) }, [alto.n, dataLunga(alto.g)].filter(Boolean).join(', ')))) : null) : null,
    anni.map((a) => { const q = l.filter((u) => u.g.startsWith(a)); return h('section.sezione', h('h3.anno', a, h('small', `${q.length}, ${uno(q.reduce((s, u) => s + u.km, 0))} km`)), h('div.lista', vedi.filter((u) => u.g.startsWith(a)).map((u) => rigaUscita(u, () => apri(u))))); }), l.length > vedi.length ? bottone('.secondario', 'piu', tx`Mostrale tutte, ${l.length}`, mostra) : null);
}
function cartaUscita(u, f) {
  const scelte = h('div.etichette', { role: 'group', 'aria-label': 'Che uscita era' }, Object.entries(USCITE).map(([k, [t, i]]) => h('button.etichetta', { type: 'button', 'aria-pressed': String(k === u.t), onclick: () => { cambia({ t: 'uscita', id: u.id, u: { t: k } }); f.ridisegna(); } }, icona(i, 18), t)));
  const campo = h('input', { type: 'text', maxlength: 60, value: u.n, 'aria-label': 'Nome dell\'uscita', placeholder: 'Dove eri', onchange: (e) => cambia({ t: 'uscita', id: u.id, u: { n: e.target.value.trim() } }) });
  return h('details.uscita', h('summary', h('span.segno', icona(USCITE[u.t][1])), h('span.testi', h('b', `${dico(USCITE[u.t][0])}${u.n ? ', ' + u.n : ''}`), h('small', [tx`dalle ${ora(u.o)}`, `${uno(u.km)} km`, u.min ? tempo(u.min) : '', u.su ? tx`${quanti(u.su)} m di salita` : ''].filter(Boolean).join(', '))), icona('matita', 18)),
    h('div.cambia', scelte, h('label.campo', h('span', 'Nome'), campo), bottone('.testuale.pericolo', 'cestino', 'Non è un\'uscita', () => { const an = cambiaAnnullabile({ t: 'uscita', id: u.id, u: { x: 1 } }); avviso('Uscita tolta', { azione: 'Annulla', fai: () => { an(); f.ridisegna(); } }); f.ridisegna(); })));
}
// I punti di un'uscita dentro il percorso del giorno
export function puntiDi(u, l) { const o = []; l.forEach((t) => { if ((t.m === 'piedi' || t.m === 'bici') && (u.t === 'bici') === (t.m === 'bici') && t.o >= u.o - 2 && t.o <= u.o + u.min + 2) t.punti.forEach((p) => { const v = o[o.length - 1]; if (!v || distanzaKm(v, p) > 0.005) o.push(p); }); }); return o; }
export function grafico(p, pt, mappa) {
  if (!p || p.max - p.min < 40) return null; const W = 340, H = 92, alto = Math.max(60, Math.max(...p.q) - Math.min(...p.q)), b = Math.min(...p.q), tot = p.km[p.km.length - 1] || 1, X = (k) => (k / tot) * W, Y = (q) => H - 6 - ((q - b) / alto) * (H - 16), NS = 'http://www.w3.org/2000/svg', E = (t, o) => { const e = document.createElementNS(NS, t); Object.entries(o).forEach(([k, v]) => e.setAttribute(k, v)); return e; };
  const d = p.q.map((q, i) => `${i ? 'L' : 'M'}${X(p.km[i]).toFixed(1)} ${Y(q).toFixed(1)}`).join(''), svg = E('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' }), riga = E('line', { y1: 0, y2: H, class: 'qui', visibility: 'hidden' }); svg.append(E('path', { d: `${d}L${W} ${H}L0 ${H}Z`, class: 'sotto' }), E('path', { d, class: 'sopra' }), riga);
  const testo = tx`Da ${quanti(p.min)} a ${quanti(p.max)} m, ${quanti(p.su)} m in salita e ${quanti(p.giu)} in discesa`, dice = h('p.piccolo-testo', testo), box = h('div.profilo', { role: 'img', 'aria-label': testo }, svg), fine = pt.reduce((l, q, i) => { l.push(i ? l[i - 1] + distanzaKm(pt[i - 1], q) : 0); return l; }, []);
  const muovi = (e) => { const r = box.getBoundingClientRect(), k = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * tot; let i = 0; while (i < p.km.length - 1 && p.km[i] < k) i++; let j = 0; while (j < fine.length - 1 && fine[j] < k) j++; riga.setAttribute('x1', X(p.km[i])); riga.setAttribute('x2', X(p.km[i])); riga.setAttribute('visibility', 'visible'); dice.textContent = tx`${uno(p.km[i])} km: ${quanti(p.q[i])} m di quota`; mappa.segna(pt[j]); };
  box.addEventListener('pointermove', muovi); box.addEventListener('pointerdown', muovi); box.addEventListener('pointerleave', () => { riga.setAttribute('visibility', 'hidden'); dice.textContent = testo; mappa.segna(null); }); return h('div', box, dice);
}
// Il dislivello delle uscite che non ce l'hanno: dai punti del percorso e dalle quote del terreno. Si fa una volta sola, poi resta nei dati.
let lavora = false;
export async function calcolaSalite(avanti = () => {}) {
  if (lavora || !navigator.onLine) return 0; const l = dati.uscite.filter((u) => u.su == null && !u.x && u.km < 80).reverse(); if (!l.length) return 0; lavora = true; let fatte = 0, buone = [], errori = 0;
  const salva = () => { if (buone.length) cambia({ t: 'uscite', l: buone }); buone = []; };
  try {
    for (const u of l) {
      const v = await percorsoDi(u.g); if (v) { const pt = puntiDi(u, tratteDelGiorno(v)); if (pt.length > 1) { try { const p = await profilo(pt), ora2 = dati.uscite.find((x) => x.id === u.id); if (ora2) buone.push({ ...ora2, su: p.su, }); errori = 0; } catch (e) { if (++errori > 2) break; } } else buone.push({ ...u, su: 0 }); }
      fatte++; if (buone.length >= 25) salva(); avanti(fatte, l.length);
    }
  } finally { salva(); lavora = false; await import('./trekking.js').then((m) => m.riconosci()).catch(() => {}); avanti(l.length, l.length); } return fatte;
}
ascolta('percorsi', () => { calcolaSalite().catch(() => {}); });
