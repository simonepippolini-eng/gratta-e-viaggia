// Dopo aver letto il file di Google: una domanda per volta, per essere sicuri di viaggi, uscite, scali e mezzi prima di salvare.
import { dico, tx, LOC } from './lingua.js';
import { dataLunga, periodo, plurale } from './base.js';
import { h, metti, bottone, apriFoglio, chiudiFoglio, avviso } from './fogli.js';
import { icona } from './icone.js';
import { info } from './geo.js';
import { USCITE, dati } from './dati.js';
import { MEZZI, perMezzo, decodifica, conMezzo } from './mosse.js';
import { TIPI } from './tipi.js';
import { giriDa, tipoGiro, mete, rigaCatena } from './giri.js';
import { apriControllo } from './tratte.js';
import { tratteDelGiorno } from './percorsi.js';
import { puntiDi } from './attivita.js';
import { profilo } from './quote.js';
import { mappina } from './mappina.js';
import { tempo } from './viaggi.js';
import { quanti } from './passi.js';

const km = (v) => `${v < 100 ? v.toLocaleString(LOC, { maximumFractionDigits: 1 }) : quanti(v)} km`, ora = (m) => `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
const giornoLungo = (g) => new Date(g + 'T12:00:00').toLocaleDateString(LOC, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const lineeDi = (mosse) => mosse.filter((q) => q.p).map((q) => ({ m: q.m, punti: decodifica(q.p) })).filter((q) => q.punti.length > 1);
// Le domande da fare, dalle più importanti. st: quello che è stato trovato e le scelte fatte finora (vedi cronologia.js)
export function preparaDomande(st) {
  const o = [], nuovi = st.vg.filter((q) => !q.v && !q.scartato), casa = nuovi.filter((q) => q.tipo === 'casa');
  if (casa.length) o.push({ t: 'casa', l: casa });
  st.vg.filter((q) => q.aggiunge).forEach((q) => o.push({ t: 'volo', q }));
  nuovi.filter((q) => q.tipo !== 'casa').forEach((q) => o.push({ t: 'viaggio', q }));
  if (st.pas.length) o.push({ t: 'passaggi', l: st.pas });
  st.us.filter((u) => u.forse || u.t === 'trekking').sort((a, b) => b.g.localeCompare(a.g)).forEach((u) => o.push({ t: 'uscita', u }));
  if (st.tr) {
    const l = st.tr.op.l, giri = giriDa(l.filter((t) => !t.x)).filter((g) => !g.base && !st.vg.some((q) => q.dal <= g.al && q.al >= g.dal)), per = new Map();
    giri.forEach((g) => { const m = mete(g); if (m.length !== 1 || g.dal !== g.al) return; const ch = `${m[0].nome}|${tipoGiro(g)}`; if (!per.has(ch)) per.set(ch, { n: m[0].nome, tipo: tipoGiro(g), l: [] }); per.get(ch).l.push(g); });
    [...per.values()].filter((q) => q.l.length >= 2).sort((a, b) => b.l.length - a.l.length).slice(0, 14).forEach((q) => o.push({ t: 'posto', q }));
    l.filter((t) => t.m === 'altro' && t.km >= 60 && (t.km >= 200 || t.g >= `${new Date().getFullYear() - 4}`)).sort((a, b) => b.g.localeCompare(a.g)).slice(0, 12).forEach((t) => o.push({ t: 'mezzo', q: t }));
  }
  return o;
}
// Le città dove ci si è fermati poco: partono spente, si accendono quelle che contano
export function scegliPassaggi(st) {
  const quando = (z) => (z.giorni.length > 1 ? plurale(z.giorni.length, 'volta', 'volte') : dataLunga(z.giorni[0])), dura = (z) => tempo(Math.round(z.max));
  return h('div.passaggi', st.pas.map((z) => h('label.interruttore', h('span', h('b', `${z.k === dati.casa ? '' : info(z.k).f + ' '}${z.n}`), h('small.piccolo-testo', [quando(z), z.giorni.length > 1 ? tx`al massimo ${dura(z)}` : dura(z)].join(', '))), h('input', { type: 'checkbox', checked: st.siP.has(z), onchange: (e) => { if (e.target.checked) st.siP.add(z); else st.siP.delete(z); } }))));
}
export function apriDomande(st, { salva, elenco, dopo = 0 }) {
  const D = st.domande; let i = Math.min(dopo, D.length), finito = false;
  const foglio = apriFoglio({ nome: 'domande', classe: 'alto', titolo: 'Controlliamo insieme', vivo: false, passo: () => { if (!i || finito) return false; i--; foglio.ridisegna(); foglio.corpoEl.scrollTop = 0; return true; }, alChiudere: () => { if (!finito) avviso('Non ho ancora aggiunto niente', { azione: 'Riprendi', fai: () => apriDomande(st, { salva, elenco, dopo: i }), ms: 15000 }); }, corpo: (c, f) => {
    const n = D.length, vai = (k) => { i = Math.max(0, Math.min(n, k)); f.ridisegna(); f.corpoEl.scrollTop = 0; }, avanti = () => vai(i + 1), q = D[i], chiudi = () => { finito = true; chiudiFoglio(f); };
    const testa = h('div.avanzamento', h('div.barretta', { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': n, 'aria-valuenow': i }, h('i', { style: `width:${(i / Math.max(1, n)) * 100}%` })), h('p.piccolo-testo', { 'aria-live': 'polite' }, q ? tx`Domanda ${i + 1} di ${n}` : 'Finito', q && n - i > 1 ? tx`, poi ne mancano ${n - i - 1}` : ''));
    const scelta = (ico, t, fai, on) => h('button.etichetta', { type: 'button', 'aria-pressed': on == null ? null : String(on), onclick: fai }, ico ? icona(ico, 18) : null, t);
    const carta = !q ? riepilogo() : { casa: dCasa, volo: dVolo, viaggio: dViaggio, uscita: dUscita, posto: dPosto, mezzo: dMezzo, passaggi: dPassaggi }[q.t]();
    metti(c, [testa, carta, h('div.fondo-domande', i ? bottone('.testuale', 'indietro', 'Indietro', () => vai(i - 1)) : null, q && n > 1 ? bottone('.testuale', null, 'Il resto va bene così', () => vai(n)) : null)]);

    function dCasa() {
      const dove = [...new Set(q.l.map((v) => v.nome))].join(', '), on = q.l.every((v) => st.siV.has(v));
      return h('section', h('h3.domanda', tx`${dove} è casa tua?`), h('p.testo', tx`Ci hai abitato o ci dormi spesso: ho trovato ${plurale(q.l.length, 'ritorno', 'ritorni')}. Non li conto come viaggi, ma restano nei tuoi spostamenti.`),
        h('div.etichette', scelta('casa', 'Sì, è casa', () => { q.l.forEach((v) => st.siV.delete(v)); avanti(); }, !on), scelta('viaggi', 'No, sono viaggi', () => { q.l.forEach((v) => { st.siV.add(v); v.tipo = v.notti <= 2 ? 'weekend' : 'vacanza'; }); avanti(); }, on)));
    }
    function dVolo() {
      const m = q.q.aggiunge;
      return h('section', h('h3.domanda', tx`Manca un volo in «${q.q.v.nome}»?`), h('p.testo', m.map((x) => { const p = decodifica(x.p); return tx`${dataLunga(x.g)}, ${quanti(x.km)} km${x.min ? ', ' + tempo(x.min) : ''}`; }).join('; ') + '. ' + dico('Google non l\'aveva segnato, ma sei passato da un aeroporto all\'altro. Il resto del viaggio non lo tocco.')), mappina({ linee: lineeDi(q.q.mosse) }),
        h('div.righe-bottoni', bottone('.primario', null, 'Sì, aggiungilo', () => { st.siV.add(q.q); avanti(); }), bottone('.secondario', null, 'No', () => { st.siV.delete(q.q); avanti(); })));
    }
    function dViaggio() {
      const v = q.q, mz = perMezzo(v.mosse).filter((z) => z.km >= 2 && z.m !== 'altro').slice(0, 4), l = lineeDi(v.mosse);
      return h('section', h('h3.domanda', `${v.paesi.slice(0, 4).map((k) => info(k).f).join(' ')} ${v.nome}`), h('p.testo', [periodo(v.dal, v.al), plurale(v.notti, 'notte', 'notti')].join(', ')), l.length ? mappina({ linee: l, punti: v.tappe.map((z) => [z.lon, z.lat, z.nome]) }) : null,
        h('p.testo', { style: 'margin-top:12px' }, v.tappe.map((z) => z.nome).join(', ')), mz.length ? h('p.con-mezzi.piccolo-testo', mz.flatMap((z) => [icona(z.m, 18), h('span', km(z.km))])) : null,
        v.raccolta ? h('div.etichette', scelta('fatto', tx`È il tuo «${v.raccolta.nome}»`, () => { v.eraRaccolta = v.raccolta; v.raccolta = null; f.ridisegna(); }, true)) : v.eraRaccolta ? h('div.etichette', scelta('viaggi', tx`È il tuo «${v.eraRaccolta.nome}»`, () => { v.raccolta = v.eraRaccolta; f.ridisegna(); }, false)) : null,
        h('h4', 'Che viaggio era?'), h('div.etichette', { role: 'group', 'aria-label': 'Tipo di viaggio' }, Object.entries(TIPI).map(([k, z]) => scelta(z[2], z[0], () => { v.tipo = k; f.ridisegna(); }, v.tipo === k))),
        h('div.righe-bottoni', bottone('.primario', null, 'Giusto, aggiungi', () => { st.siV.add(v); avanti(); }), bottone('.secondario', null, 'Non è un viaggio', () => { st.siV.delete(v); avanti(); })), bottone('.testuale', 'matita', 'Correggi nome, tappe e mezzi', () => apriControllo(v, () => { st.siV.add(v); f.ridisegna(); })));
    }
    function dPassaggi() {
      return h('section', h('h3.domanda', 'Qui sei solo passato: ne segno qualcuna?'), h('p.testo', 'Google ti ha visto in queste città per poco: un cambio, un imbarco, un pranzo. Accendi quelle che per te contano.'),
        scegliPassaggi(st),
        h('div.righe-bottoni', bottone('.primario', null, 'Avanti', avanti)));
    }
    function dUscita() {
      const u = q.u, g = st.pc[u.g], l = g ? tratteDelGiorno(g).filter((t) => t.m === 'piedi' || t.m === 'bici') : [], quota = h('p.testo', { role: 'status' }), v = u.min ? (u.km / u.min) * 60 : 0, linea = l.filter((t) => t.o >= u.o - 2 && t.o <= u.o + u.min + 2);
      if (navigator.onLine && u.su == null) { const pt = puntiDi(u, l); if (pt.length > 3) profilo(pt).then((p) => { u.su = p.su; u.cima = p.max; quota.textContent = tx`Circa ${quanti(p.su)} m di salita, fino a ${quanti(p.max)} m.`; }).catch(() => {}); } else if (u.su != null) quota.textContent = u.cima ? tx`Circa ${quanti(u.su)} m di salita, fino a ${quanti(u.cima)} m.` : tx`Circa ${quanti(u.su)} m di salita.`;
      const metti2 = (t) => { u.t = t; u.c = 1; delete u.x; delete u.forse; avanti(); };
      return h('section', h('h3.domanda', u.forse ? tx`${km(u.km)} a ${Math.round(v)} km/h: come?` : 'Era un trekking?'), h('p.testo', [giornoLungo(u.g), u.n, tx`dalle ${ora(u.o)} alle ${ora((u.o + u.min) % 1440)}`, km(u.km)].filter(Boolean).join(', ')), quota, linea.length ? mappina({ linee: linea }) : null,
        h('div.etichette.grandi', Object.entries(USCITE).map(([k, z]) => scelta(z[1], z[0], () => metti2(k), !!u.c && !u.x && u.t === k))), h('div.etichette', scelta('chiudi', 'Errore di Google, toglila', () => { u.x = 1; u.c = 1; avanti(); }, !!u.x)));
    }
    function dPosto() {
      const z = q.q, anni = [...new Set(z.l.map((g) => g.dal.slice(0, 4)))].sort();
      return h('section', h('h3.domanda', tx`${z.n}, ${plurale(z.l.length, 'volta', 'volte')} in giornata`), h('p.testo', z.l.length <= 4 ? z.l.map((g) => dataLunga(g.dal)).join(', ') + '.' : anni.length > 1 ? tx`Dal ${anni[0]} al ${anni[anni.length - 1]}.` : tx`Tutte nel ${anni[0]}.`, ' ', z.tipo === 'lavoro' ? 'Erano giorni feriali.' : z.tipo === 'camminata' ? 'Hai camminato parecchio.' : 'Erano giorni di festa.'), h('p.catena-ampia', rigaCatena(z.l[z.l.length - 1].c)),
        h('h4', 'Cos\'erano?'), h('div.etichette', { role: 'group', 'aria-label': 'Tipo di viaggio' }, Object.entries(TIPI).filter(([k]) => k !== 'weekend' && k !== 'vacanza').map(([k, y]) => scelta(y[2], y[0], () => { const ids = new Set(z.l.flatMap((g) => g.t.map((t) => t.id))); st.tr.op.l.forEach((t) => { if (ids.has(t.id)) t.tp = k; }); z.tipo2 = k; avanti(); }, (z.tipo2 || z.tipo) === k))));
    }
    function dMezzo() { // la risposta vale anche per la stessa strada dentro un viaggio nuovo
      const t = q.q, nuovi = st.vg.filter((v) => !v.v); return h('section', h('h3.domanda', 'Con che mezzo?'), h('p.testo', [`${t.da.n} – ${t.a.n}`, giornoLungo(t.g), km(t.km)].join(', ')), mappina({ linee: [{ m: t.m, punti: [[t.da.lon, t.da.lat], [t.a.lon, t.a.lat]] }] }),
        h('div.etichette.grandi', Object.entries(MEZZI).filter(([k]) => k !== 'piedi' && k !== 'bici').map(([k, z]) => scelta(k === 'altro' ? 'altro_mezzo' : k, k === 'altro' ? 'Non ricordo' : z, () => { if (k !== 'altro') { t.m = k; t.c = 1; nuovi.forEach((v) => { v.mosse = v.mosse.map((x) => (x.m === 'altro' && x.g === t.g && x.km >= 30 ? conMezzo(x, k) : x)); }); } avanti(); }, t.c ? t.m === k : false))));
    }
    function riepilogo() {
      const vs = [...st.siV], us = st.us.filter((u) => !u.x), trek = us.filter((u) => u.t === 'trekking'), r = [vs.length ? ['viaggi', plurale(vs.length, 'viaggio', 'viaggi')] : null, st.tr ? ['percorso', plurale(st.tr.nuovi, 'spostamento fra città', 'spostamenti fra città')] : null, st.siP.size ? ['posto', plurale(st.siP.size, 'città di passaggio', 'città di passaggio')] : null, us.length ? ['vetta', plurale(us.length, 'uscita', 'uscite') + (trek.length ? tx`, ${trek.length} di trekking` : '')] : null,
        st.conKm ? ['piedi', tx`${quanti(st.km[0])} km a piedi e ${quanti(st.km[1])} in bici`] : null, st.giorniP ? ['mappa', tx`Il percorso di ${quanti(st.giorniP)} giorni`] : null, st.gia ? ['fatto', plurale(st.gia, 'viaggio c\'è già e non lo aggiungo di nuovo', 'viaggi ci sono già e non li aggiungo di nuovo')] : null].filter(Boolean);
      if (!vs.length && !st.si.size && !(st.tr && st.conT) && !us.length && !st.conKm && !st.siP.size) return h('section', h('h3.domanda', 'Niente da aggiungere'), h('p.testo', 'Mi ricordo le tue risposte: non te lo chiedo più.'), h('div.righe-bottoni', bottone('.primario', null, 'Fatto', () => { finito = true; salva(); })));
      return h('section', h('h3.domanda', 'Ecco cosa aggiungo'), h('ul.conto', r.map(([ic, t]) => h('li', icona(ic, 22), h('span', t)))), h('p.piccolo-testo', 'I percorsi restano su questo dispositivo e nel tuo Drive. Puoi cambiare tutto anche dopo, e annullare subito se qualcosa non va.'),
        h('div.righe-bottoni', bottone('.primario', null, 'Aggiungi alla mappa', () => { finito = true; if (!salva()) finito = false; }), bottone('.secondario', null, 'Vedi l\'elenco', () => { chiudi(); elenco(); })));
    }
  } });
  return foglio;
}
