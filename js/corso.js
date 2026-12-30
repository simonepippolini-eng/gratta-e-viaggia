// Il viaggio in corso: il telefono si accorge che sei lontano da casa, l'app te lo dice e chiede se è un viaggio. Se dici di sì lo crea subito e lo tiene aggiornato finché non torni.
import { dico, tx, LOC } from './lingua.js';
import { leggiLS, scriviLS, avvisa, oggi, dataLunga, isoDi, periodo } from './base.js';
import { h, metti, bottone, apriFoglio, chiudiFoglio, chiudiTutti, avviso, foglioAperto, conferma } from './fogli.js';
import { icona } from './icone.js';
import { distanzaKm, paeseDi } from './geo.js';
import { daPunti } from './diario.js';
import { dati, cambia, cambiaAnnullabile, viaggioDi, dateViaggio, postiDelViaggio, viaggioVero } from './dati.js';
import { MEZZI } from './mosse.js';
import { applicaViaggi, continua, stesseMosse } from './spostamenti.js';
import { caricaLuoghi, luogo } from './luoghi.js';
import { sceltaTipo, tipoViaggio } from './tipi.js';
import { interruttorePreciso } from './preciso.js';
import { giornoNoto } from './colma.js';
import { trovaConfini, ritaglia, apriConfini, ore } from './confini.js';
import { abituale, aggiungiAbituale } from './zona.js';
import { stimaSalite } from './altezza.js';
import { apriViaggio, numeriViaggio, durataViaggio, tappe } from './viaggi.js';

// La risposta: { dal, r: 'si' | 'no' | 'fine', id viaggio, nato: l'ha creato l'app, mezzo, tp: il tipo messo dall'app, visto: fino a quando il telefono aveva guardato,
// salta: la sosta a casa che per la persona non chiude il viaggio, chiuso: l'ha chiuso lei mentre era ancora via }
const K = 'gev.corso', G = 864e5, LONTANO = 60, giorniFra = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / G);
const risposta = () => leggiLS(K, null), segna = (c) => scriviLS(K, c);
let ora = null; // { q viaggio trovato, dal, qui, citta, ultimo, fresco, v viaggio della mappa }
export const situazione = () => ora;
const daQuando = (dal) => { const n = giorniFra(dal, oggi()); return n < 1 ? dico('da oggi') : n === 1 ? dico('da ieri') : tx`da ${n} giorni`; };

// Le tratte senza mezzo prendono quello detto dalla persona
const conMezzi = (l, m) => (m ? l.map((x) => (x.m === 'altro' && !x.c ? { ...x, m } : x)) : l);
// Porta il viaggio della mappa a quello che il telefono sa adesso; null se non cambia niente. intero: q racconta tutto il viaggio, non un pezzo
function allunga(v, q, c, intero = true) {
  const d = dateViaggio(v), inizio = d.dal && d.dal < q.dal ? d.dal : q.dal, al = d.al && d.al > q.al ? d.al : q.al, mie = v.mosse || [], mosse = conMezzi(continua(mie, q.mosse.filter((x) => !giornoNoto(x.g)), v.gd || (mie.length && d.al < q.al ? d.al : mie.length ? q.al : q.dal), (x) => !!giornoNoto(x.g)), c.mezzo), posti = postiDelViaggio(v.id), tutto = intero && inizio === q.dal;
  const nuove = q.tappe.filter((z) => !posti.some((p) => distanzaKm([p.lon, p.lat], [z.lon, z.lat]) < 20)), ops = applicaViaggi([{ ...q, v, dal: inizio, al, mosse, tappe: nuove }], []), o = ops.find((x) => x.t === 'viaggio').v;
  Object.assign(o, { dal: inizio, al }); if (!v.nome || (tutto && v.nome === v.gn)) o.nome = q.nome; if (q.finito) { delete o.gd; delete o.gn; } else { o.gd = v.gd && v.gd > q.al ? v.gd : q.al; o.gn = o.nome; }
  if (tutto && q.tipo && q.tipo !== 'casa' && (!v.tipo || v.tipo === c.tp)) { o.tipo = q.tipo; c.tp = q.tipo; } else if (v.tipo) o.tipo = v.tipo; // il tipo scelto dalla persona resta
  const uguale = !nuove.length && inizio === d.dal && al === d.al && (o.gd || '') === (v.gd || '') && o.nome === v.nome && (o.tipo || '') === (v.tipo || '') && stesseMosse(mie, mosse) && o.paesi.length === v.paesi.length;
  return uguale ? null : ops;
}
const metti1 = (ops) => { if (ops) cambia({ t: 'insieme', ops }); };
// A ogni lettura del diario. tutti: i viaggi visti dal telefono; l: i punti. Restituisce quelli che restano da proporre.
export async function guardaCorso(tutti, l) {
  const n = l.length, casa = dati.zona && [dati.zona.lon, dati.zona.lat]; if (!n || !casa) { ora = null; return tutti.filter((q) => q.finito); }
  let c = risposta(), ult = { t: 0 }; for (let i = 0; i + 3 < n; i += 4) if (l[i] >= ult.t) ult = { t: l[i], p: [l[i + 1] / 1e5, l[i + 2] / 1e5] };
  const via = new Set(), aCasa = daPunti(l).visite.filter((v) => { const d = distanzaKm(casa, v.p); return (d < 15 || (d < 40 && v.b - v.a >= 3 * 36e5)) && !(c && c.salta && v.a <= c.salta + 9e5); }) /* una cena in città prima di rientrare non è ancora casa */, rientro = aCasa.reduce((t, v) => Math.max(t, v.b), 0), quando = rientro ? isoDi(new Date(rientro)) : '', tornato = !!c && rientro > (c.visto || 0); // l'ultima volta che era a casa
  const q = distanzaKm(casa, ult.p) > LONTANO && !abituale(ult.p) ? tutti.filter((x) => !x.finito).sort((x, y) => y.al.localeCompare(x.al) || y.dal.localeCompare(x.dal))[0] || null : null;
  if (c && c.r === 'si') {
    if (!viaggioDi(c.id)) c = { ...c, r: 'no' }; // l'ha tolto dai viaggi: non era un viaggio
    else {
      const d = dateViaggio(viaggioDi(c.id)), pezzi = tutti.filter((x) => x.dal <= (viaggioDi(c.id).gd || d.al) && x.al >= d.dal && !(tornato && x === q) || (!tornato && x === q)).sort((x, y) => x.dal.localeCompare(y.dal));
      pezzi.forEach((x) => { via.add(x); metti1(allunga(viaggioDi(c.id), { ...x, finito: tornato }, c, pezzi.length === 1)); });
      if (tornato) c.quando = await tornaACasa(c.id, aCasa.find((v) => v.b > (c.visto || 0)));
      c = { ...c, r: tornato ? 'fine' : 'si', visto: Math.max(c.visto || 0, ult.t) };
    }
    segna(c);
  }
  if (c && c.r === 'no' && tornato) { // è tornato da quello che non era un viaggio: non si propone più, nemmeno da un file
    tutti.filter((x) => x !== q && (x.dal === c.dal || (x.dal <= c.dal && x.al > c.dal))).forEach((x) => { via.add(x); cambia({ t: 'scartati', l: [`v|${x.dal}|${x.al}`] }); }); c = null; segna(null);
  }
  ora = null; if (!q) return tutti.filter((x) => x.finito && !via.has(x));
  await caricaLuoghi(); const z = luogo(ult.p, paeseDi(ult.p[0], ult.p[1], 15));
  // il viaggio c'è già: creato prima di partire, o arrivato dal file di Google quando era ancora aperto
  const v = c && c.r === 'si' ? viaggioDi(c.id) : dati.viaggi.filter((x) => viaggioVero(x) && !(c && c.r === 'fine' && c.id === x.id)).map((x) => ({ x, d: dateViaggio(x) })).filter(({ x, d }) => d.dal && d.dal <= oggi() && (d.al > q.dal || (d.al === q.dal && d.dal === q.dal) || (x.gd && giorniFra(d.al, q.dal) <= 3 && !(quando > x.gd)))).sort((x, y) => y.d.al.localeCompare(x.d.al)).map(({ x }) => x)[0] || null;
  const dal = v && dateViaggio(v).dal < q.dal ? dateViaggio(v).dal : q.dal, citta = [...new Set(q.tappe.slice().sort((x, y) => y.n - x.n).map((t) => t.nome))].slice(0, 3);
  ora = { q, dal, qui: z ? z.n : citta[0] || '', citta, ultimo: ult.t, fresco: Date.now() - ult.t < 3 * G, v };
  if (v && !c && !v.gd && dateViaggio(v).al >= oggi()) { c = { dal, r: 'si', id: v.id, mezzo: '', tp: '', visto: ult.t }; metti1(allunga(v, q, c)); segna(c); } // l'aveva già segnato lui per questi giorni
  return tutti.filter((x) => x.finito && !via.has(x));
}
// È rientrato: il viaggio finisce nel momento in cui è arrivato a casa. Il percorso di quel giorno lo sa al minuto, i punti radi a grandi linee
async function tornaACasa(id, sosta) {
  const { gd, gn, ...senza } = viaggioDi(id), t = new Date(sosta ? sosta.a : Date.now()), g = isoDi(t), d = dateViaggio(senza), v = { ...senza, al: d.dal && g < d.dal ? d.dal : g };
  const q = await trovaConfini(v).catch(() => null), nuovo = { ...v, ...(q && q.parte ? { parte: q.parte } : {}), torna: q && q.torna ? q.torna : { g: v.al, o: v.al === g ? t.getHours() * 60 + t.getMinutes() : 1439 } }, r = await ritaglia(nuovo); if (r.tolte.length) nuovo.mosse = r.mosse; cambia({ t: 'viaggio', v: nuovo }); return sosta ? sosta.a : Date.now();
}
// «No, continua»: quella sosta a casa non conta, il viaggio resta aperto finché non torna un'altra volta
function continuaViaggio() { const c = risposta(), v = mio(); if (!v) return; const { torna, ...senza } = v; cambia({ t: 'viaggio', v: { ...senza, gd: dateViaggio(v).al } }); segna({ ...c, r: 'si', salta: c.quando || Date.now() }); avvisa('diario'); }
// «È finito»: l'ha detto lui. Se è ancora lontano da casa quello che fa da adesso sono attività, e non glielo chiedo di nuovo
export function finito1(v) { apriConfini(v.id, { solo: 'fine', fatto: () => { const c = risposta(); if (c && c.id === v.id) segna(ora ? { dal: ora.dal, r: 'no', chiuso: v.id, visto: ora.ultimo } : null); if (foglioAperto() && foglioAperto().nome === 'corso') chiudiFoglio(foglioAperto()); } }); }
// Cosa c'è da dire: 'chiedi' | 'si' | 'no' | 'casa' (è in una casa di prima) | 'fine' (è tornato) | ''
export function stato() {
  const c = risposta(); if (c && c.r === 'fine' && viaggioDi(c.id)) return 'fine'; if (c && c.r === 'si' && viaggioDi(c.id)) return ora || dateViaggio(viaggioDi(c.id)).al >= isoDi(new Date(Date.now() - 2 * G)) ? 'si' : '';
  if (!ora || (c && c.chiuso)) return ''; if (c && c.r === 'no') return 'no'; return ora.q.tipo === 'casa' ? 'casa' : 'chiedi';
}
export const daRispondere = () => stato() === 'chiedi' && ora.fresco;
const mio = () => { const c = risposta(); return c && viaggioDi(c.id); };
export const giornoNumero = (v) => giorniFra(dateViaggio(v).dal, oggi()) + 1;

function si() {
  const c = { dal: ora.dal, r: 'si', id: ora.v ? ora.v.id : ora.q.id, mezzo: '', nato: !ora.v, tp: '', visto: ora.ultimo }, q = ora.q; let ops;
  if (ora.v) ops = allunga(ora.v, q, c); else { if (q.tipo === 'casa') q.tipo = 'vacanza'; c.tp = q.tipo || ''; ops = applicaViaggi([{ ...q, v: null }], []); }
  segna(c); metti1([...(ops || []), { t: 'scartati', l: [], via: dati.scartati.filter((x) => { const [t, da, al] = x.split('|'); return t === 'v' && da < q.al && al > q.dal; }) }]); ora.v = viaggioDi(c.id); avvisa('diario'); // aveva detto di no e ci ha ripensato
}
function no() {
  const c = risposta(), v = c && c.r === 'si' && c.nato ? viaggioDi(c.id) : null, dal = ora ? ora.dal : c.dal; segna({ dal, r: 'no', visto: ora ? ora.ultimo : c.visto });
  if (v) cambia({ t: 'togli-viaggio', id: v.id, posti: postiDelViaggio(v.id).filter((p) => p.id.startsWith(v.id + '-')).map((p) => p.id) }); if (ora) { if (v) ora.v = null; cambia({ t: 'scartati', l: [`v|${ora.q.dal}|${ora.q.al}`] }); } avvisa('diario');
}
// «Qui è casa»: un'altra casa, dove le notti non sono un viaggio; «ho cambiato casa»: quella vera adesso è questa
async function eCasa(nuova) {
  await caricaLuoghi(); const n = ora.qui, t = ora.q.tappe.slice().sort((a, b) => b.n - a.n).find((z) => z.nome === n) || ora.q.tappe[0], z = { n: n || t.nome, lat: t.lat, lon: t.lon, k: t.k };
  if (nuova && !await conferma({ titolo: tx`Ora vivi a ${z.n}?`, testo: 'Da adesso i giri in quella zona non contano come viaggi, e quelli attorno alla casa di prima sì.', si: 'Sì, vivo qui' })) return;
  const annulla = cambiaAnnullabile(nuova ? { t: 'insieme', ops: [{ t: 'zona', z }, ...(z.k ? [{ t: 'casa', k: z.k }] : [])] } : { t: 'scartati', l: [`b|${z.n}`, `b|${z.n}|${z.lat}|${z.lon}`] }), prima = { ora, c: risposta() };
  if (nuova) { ora = null; segna(null); avvisa('zona'); } else { ora.q.tipo = 'casa'; segna(null); } avvisa('diario'); chiudiTutti();
  avviso(nuova ? tx`Fatto: casa tua è ${z.n}` : tx`Va bene: a ${z.n} sei a casa, non in viaggio`, { azione: 'Annulla', fai: () => { annulla(); ora = prima.ora; if (ora && !nuova) ora.q.tipo = ''; segna(prima.c); avvisa('diario'); }, ms: 9000 });
}
function mezzo(m) {
  const c = risposta(), v = mio(); if (!v) return; const l = (v.mosse || []).map((x) => (!x.c && (x.m === 'altro' || (c.mezzo && x.m === c.mezzo)) ? { ...x, m } : x)); segna({ ...c, mezzo: m }); cambia({ t: 'viaggio', v: { ...v, mosse: l } });
}

// La riga che sta sempre in cima ad Attività e a Viaggi; toccandola si apre la scheda. Quando c'è da rispondere, si risponde lì.
export function rigaCorso() {
  const s = stato(); if (!s) return null; const v = mio(), apri = () => apriCorso();
  if (s === 'chiedi') return h('section.corso.chiede', h('h3', icona('viaggi', 22), h('span', 'Sei in viaggio?')), h('p', racconto()), h('div.righe-bottoni', bottone('.primario', null, 'Sì, sono in viaggio', () => { si(); apriCorso(); }), bottone('.secondario', null, 'No, ti sbagli', () => { no(); apriCorso(); })));
  const [ico, t, d] = s === 'si' ? ['viaggi', tx`In viaggio: ${v.nome}`, [tx`giorno ${giornoNumero(v)}`, ora && ora.qui ? tx`adesso a ${ora.qui}` : ''].filter(Boolean).join(', ')] : s === 'fine' ? ['fatto', tx`Bentornato da ${v.nome}`, v.torna ? tx`Finito alle ${ore(v.torna.o)}, giusto?` : dico('Guarda com\'è andata')] : s === 'casa' ? ['casa', tx`Sei a ${ora.qui} ${daQuando(ora.dal)}`, dico('Per me è casa, non un viaggio')] : ['qui', tx`Fuori casa ${daQuando(ora.dal)}`, dico('Non lo conto come viaggio')];
  return h(`button.corso.voce.c-${s}`, { type: 'button', onclick: apri }, h('span.segno', icona(ico)), h('span.testi', h('b', t), h('small', d)), icona('avanti', 18));
}
const racconto = () => { const l = ora.citta.filter((x) => x !== ora.qui); return [ora.qui ? tx`Ho notato che sei fuori casa ${daQuando(ora.dal)}, adesso a ${ora.qui}.` : tx`Ho notato che sei fuori casa ${daQuando(ora.dal)}.`, l.length ? tx`Sei passato da ${l.join(', ')}.` : '', ora.v ? tx`Nella mappa c'è già «${ora.v.nome}»: continua ancora?` : '', ora.fresco ? '' : tx`L'ultima posizione è del ${dataLunga(isoDi(new Date(ora.ultimo)))}.`].filter(Boolean).join(' '); };

export function apriCorso() {
  if (!stato() || (foglioAperto() && foglioAperto().nome === 'corso')) return null;
  return apriFoglio({ nome: 'corso', titolo: 'Sei in viaggio?', alChiudere: () => { const c = risposta(); if (c && c.r === 'fine') { segna(null); avvisa('diario'); } }, corpo: (c, f) => {
    const s = stato(), v = mio(), r = risposta() || {}, rifai = (fai) => () => { fai(); f.ridisegna(); }; if (!s) { setTimeout(() => chiudiFoglio(f)); return; }
    f.titolo({ chiedi: 'Sei in viaggio?', si: v ? tx`In viaggio: ${v.nome}` : '', fine: 'Bentornato', casa: 'Sei a casa?', no: 'Non è un viaggio' }[s], s === 'si' ? tx`Giorno ${giornoNumero(v)}, dal ${dataLunga(dateViaggio(v).dal)}` : s === 'fine' ? `${v.nome}, ${periodo(dateViaggio(v).dal, dateViaggio(v).al)}` : '');
    if (s === 'chiedi') { metti(c, [h('p.testo', racconto()), h('div.righe-bottoni', bottone('.primario', null, 'Sì, sono in viaggio', rifai(si)), bottone('.secondario', null, 'No, ti sbagli', rifai(no)))]); return; }
    if (s === 'casa') { metti(c, [h('p.testo', tx`Sei a ${ora.qui} ${daQuando(ora.dal)}. Lì ci hai abitato o ci dormi spesso, quindi non lo conto come viaggio.`), h('div.righe-bottoni', bottone('.primario', null, 'Giusto', () => chiudiFoglio(f)), bottone('.secondario', null, 'Stavolta è un viaggio', rifai(si)))]); return; }
    if (s === 'no') {
      metti(c, [h('p.testo', 'Va bene, ho sbagliato io: non lo segno e non te lo chiedo più finché non torni.'), h('h4', 'Dimmi perché, così la prossima volta lo so'), h('div.etichette', h('button.etichetta', { type: 'button', onclick: async () => { const z = ora.q.tappe.find((t) => t.nome === ora.qui) || ora.q.tappe[0]; chiudiTutti(); await aggiungiAbituale({ n: z.nome, lat: z.lat, lon: z.lon, k: z.k }); } }, icona('posto', 18), 'È il lavoro, o ci vado spesso'), h('button.etichetta', { type: 'button', onclick: () => eCasa(false) }, icona('casa', 18), tx`Anche ${ora.qui} è casa mia`), h('button.etichetta', { type: 'button', onclick: () => eCasa(true) }, icona('posto', 18), 'Ho cambiato casa'), h('button.etichetta', { type: 'button', onclick: () => chiudiFoglio(f) }, 'Sono solo in giro')),
        bottone('.testuale', 'viaggi', 'Ho cambiato idea, è un viaggio', rifai(si))]); return;
    }
    const ap = bottone('.primario', 'viaggi', 'Apri il viaggio', () => { chiudiFoglio(f); apriViaggio(v.id); }), senza = (v.mosse || []).some((x) => x.m === 'altro' && !x.c), num = numeriViaggio(v, tappe(v.id), durataViaggio(v)); stimaSalite(v).then((ok) => { if (ok && c.isConnected) f.ridisegna(); }).catch(() => {});
    metti(c, [s === 'si' ? h('p.testo', ora && ora.qui ? tx`Adesso sei a ${ora.qui}. ` : '', 'Lo tengo aggiornato io e lo chiudo quando torni a casa. Se finisce prima, dimmelo tu.') : h('div', h('p.testo', v.torna ? [v.torna.g === oggi() ? tx`Sei tornato a casa alle ${ore(v.torna.o)}` : tx`Sei tornato a casa ${new Date(v.torna.g + 'T12:00:00').toLocaleDateString(LOC, { weekday: 'long', day: 'numeric', month: 'long' })} alle ${ore(v.torna.o)}`, dico(': per me il viaggio finisce lì. Quello che fai dopo resta in Attività.')].join('') : dico('Ho chiuso il viaggio. Ecco com\'è andata.')), h('div.righe-bottoni', bottone('.primario', 'fatto', 'Sì, è finito', () => chiudiFoglio(f)), bottone('.secondario', 'cronologia', 'Cambia l\'ora', () => apriConfini(v.id, { solo: 'fine', fatto: () => f.ridisegna() }))), bottone('.testuale', 'viaggi', 'No, sono ancora in viaggio', () => { continuaViaggio(); f.ridisegna(); })), num,
      s === 'si' || senza ? [h('h4', s === 'si' ? 'Come ti stai muovendo?' : 'Con che mezzo?'), h('div.etichette', { role: 'group', 'aria-label': 'Mezzo' }, ['auto', 'treno', 'metro', 'bus', 'nave'].map((m) => h('button.etichetta', { type: 'button', 'aria-pressed': String(r.mezzo === m), onclick: rifai(() => mezzo(m)) }, icona(m, 18), MEZZI[m]))), h('p.piccolo-testo', { style: 'margin-top:8px' }, 'I voli li riconosco da solo. Le singole tratte le correggi nel viaggio.')] : null,
      s === 'si' ? interruttorePreciso() : null,
      h('h4', 'Che viaggio è?'), sceltaTipo(tipoViaggio(v), (tipo) => { cambia({ t: 'viaggio', v: { ...viaggioDi(v.id), tipo } }); }),
      h('div.righe-bottoni', s === 'si' ? bottone('.primario', 'casa', 'Il viaggio è finito', () => finito1(v)) : null, s === 'si' ? bottone('.secondario', 'viaggi', 'Apri il viaggio', () => { chiudiFoglio(f); apriViaggio(v.id); }) : ap), s === 'si' ? bottone('.testuale', null, 'Non è un viaggio', rifai(no)) : null]);
  } });
}
// La prima volta che se ne accorge, e quando torna, l'app lo dice da sola. Una volta per viaggio.
export function dilloCorso(chiesto = false) {
  if (chiesto) { scriviLS('gev.corso-detto', null); if (stato()) return !!apriCorso(); }
  const s = stato(), c = risposta(); if (s !== 'fine' && !daRispondere()) return false; const chiave = s === 'fine' ? `fine|${c.id}` : `via|${ora.dal}`;
  if (leggiLS('gev.corso-detto', '') === chiave || foglioAperto()) return false; scriviLS('gev.corso-detto', chiave); return !!apriCorso();
}
