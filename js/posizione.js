// Dove sei, dove vivi e, nell'app Android, i viaggi segnati da soli e i passi. Ogni permesso si chiede da qui, spiegando a cosa serve.
import { dico, tx } from './lingua.js';
import { leggiLS, scriviLS, avvisa, ascolta } from './base.js';
import { h, metti, bottone, apriFoglio, chiudiFoglio, avviso, foglioAperto, conferma } from './fogli.js';
import { icona } from './icone.js';
import { info } from './geo.js';
import { dati, visto, cambia } from './dati.js';
import { apriCerca } from './schede.js';
import { apriGrattata } from './grattata.js';
import { app, zonaDa, controllaDiario, segnaTragitti, spegniTragitti, registrazione, quandoUltimo, buchi, detto } from './diario.js';
import { leggiPassi, haPassi, passi, quanti } from './passi.js';
import { aggiungiAbituale, listaAbituali } from './zona.js';
import { passoMessaggi, sceltaPosizione, siPuo } from './preciso.js';

// Cosa ha registrato il telefono negli ultimi giorni, per controllare che lo stia facendo
function registrato() {
  const r = registrazione(); if (!r || !r.t) return null; const b = buchi();
  return h('p.piccolo-testo', { style: 'margin:6px 0' }, tx`Ultima posizione: ${quandoUltimo()}.`, ' ', b.length ? tx`Pezzi che mancano: ${b.map(detto).join(', ')}.` : 'Negli ultimi dieci giorni non manca niente.');
}
let qui = null; // dove si trova adesso: { n, lat, lon, k }
const chiediPosizione = () => new Promise((ok, ko) => { if (!navigator.geolocation) { ko(new Error('no')); return; } navigator.geolocation.getCurrentPosition((p) => ok([p.coords.longitude, p.coords.latitude]), ko, { maximumAge: 6e5, timeout: 20000 }); });
export function mettiCasa(z) { cambia({ t: 'insieme', ops: [{ t: 'zona', z }, ...(z && z.k ? [{ t: 'casa', k: z.k }] : [])] }); avvisa('zona'); }
export const scegliCasa = (dopo) => apriCerca({ soloPosti: true, titolo: 'In che città vivi?', scelto: async (p) => { const z = await zonaDa(p.lon, p.lat); mettiCasa({ n: (p.nome || (z && z.n) || '').split(',')[0], lat: p.lat, lon: p.lon, k: p.paese || (z && z.k) || '' }); if (dopo) dopo(); } });

const scegliLavoro = () => apriCerca({ soloPosti: true, titolo: 'Dove lavori?', scelto: async (p) => { const z = await zonaDa(p.lon, p.lat); aggiungiAbituale({ n: (p.nome || (z && z.n) || '').split(',')[0], lat: p.lat, lon: p.lon, k: p.paese || (z && z.k) || '' }); } });
export const passo = (ico, t, s, stato, ...resto) => h('section.passo' + (stato ? '.fatto' : ''), h('span.segno', icona(stato ? 'fatto' : ico)), h('div', h('h3', t), h('p.piccolo-testo', s), ...resto));
// solo: una parte sola, come la vogliono le impostazioni: 'casa', 'segui', 'passi', 'messaggi'
const PARTI = { casa: 'Casa e lavoro', segui: 'Posizione', passi: 'Passi e dislivello', messaggi: 'Messaggi' };
export async function apriPosizione({ primo = false, alChiudere = () => {}, solo = '' } = {}) {
  const a = app(); let s = a ? await a.permessi().catch(() => null) : null, attesa = false; if (foglioAperto() && foglioAperto().nome === 'posizione') return;
  if (primo) scriviLS('gev.dove', true);
  // di ritorno dalle impostazioni del telefono qualcosa può essere cambiato
  const torna = () => { if (a && document.visibilityState === 'visible') a.permessi().then((n) => { if (JSON.stringify({ ...n, id: 0 }) !== JSON.stringify({ ...s, id: 0 })) { s = n; foglio.ridisegna(); } }).catch(() => {}); };
  document.addEventListener('visibilitychange', torna);
  const zitto = ascolta('permessi', () => { if (s && stato && foglio && !foglio.chiuso && ['diario', 'fissa', 'posizione', 'sempre'].some((k) => !!s[k] !== !!stato[k])) { s = { ...stato }; foglio.ridisegna(); } });
  const foglio = apriFoglio({ nome: 'posizione', titolo: primo ? 'Dove sei adesso?' : PARTI[solo] || 'Posizione, spostamenti e passi', alChiudere: () => { zitto(); document.removeEventListener('visibilitychange', torna); alChiudere(); }, corpo: (c, f) => {
    const bloccato = () => avviso('Android non me lo fa più chiedere: attivalo tu dalle impostazioni', { azione: 'Apri', fai: () => a.impostazioni(), ms: 12000 });
    const chiedi = async (cosa) => { s = await a.chiedi(cosa); if (s.bloccato) bloccato(); f.ridisegna(); return s; };
    const usa = async () => {
      if (attesa) return; attesa = true; f.ridisegna();
      try { if (a && !s.posizione) { await chiedi('posizione'); if (!s.posizione) return; } const p = await chiediPosizione(); qui = await zonaDa(p[0], p[1]); scriviLS('gev.posizione', true); if (!qui) avviso('Qui attorno non conosco nessuna città: scrivi tu dove vivi'); }
      catch (e) { avviso(e && e.code === 1 ? 'Senza il permesso non posso sapere dove sei. Puoi scrivere tu dove vivi.' : 'Non riesco a trovare la posizione: riprova tra poco', { ms: 6000 }); }
      finally { attesa = false; f.ridisegna(); }
    };
    const nuovo = qui && qui.k && !visto(qui.k) && dati.zona && qui.k !== dati.casa;
    const se = (k) => !solo || solo === k;
    metti(c, [
      !se('casa') ? null : passo('qui', qui ? tx`Sei a ${qui.n}, ${info(qui.k).n}` : 'Riconosco dove sei', qui ? (dati.zona ? '' : 'È la tua città?') : 'Ti propongo i posti nuovi e so da dove parti.', !!qui || (s ? s.posizione && !!dati.zona : false),
        qui ? null : h('div.righe-bottoni', bottone('.primario', null, attesa ? 'Cerco…' : 'Usa la posizione', usa)),
        qui && !dati.zona ? h('div.righe-bottoni', h('button.primario', { type: 'button', onclick: () => { mettiCasa(qui); f.ridisegna(); } }, 'Sì, vivo qui'), h('button.secondario', { type: 'button', onclick: () => scegliCasa() }, 'No, sono in giro')) : null,
        nuovo ? h('div.righe-bottoni', h('button.primario', { type: 'button', onclick: () => { chiudiFoglio(f); apriGrattata({ k: qui.k }); } }, tx`Gratta ${info(qui.k).n}`)) : null),
      !se('casa') ? null : passo('casa', dati.zona ? tx`Casa: ${dati.zona.n}` : 'Dove vivi', dati.zona ? 'I giri in questa zona non contano come viaggi.' : 'La zona di casa non conta come viaggio.', !!dati.zona, h('button.testuale', { type: 'button', style: 'padding:6px 0', onclick: () => scegliCasa() }, dati.zona ? 'Cambia città' : 'Scrivi la città')),
      !se('casa') ? null : passo('posto', dati.abituali.length ? tx`Tutti i giorni: ${dati.abituali.map((z) => z.n).join(', ')}` : 'Dove lavori', dati.abituali.length ? 'Fra casa e questi posti i chilometri contano, ma non sono viaggi.' : 'Se lavori lontano, dimmi dove: la strada fra casa e lavoro e i dintorni non diventano viaggi. Se è a meno di 60 km da casa non serve.', dati.abituali.length > 0, listaAbituali(scegliLavoro, () => f.ridisegna())),
      s && se('segui') ? passo('percorso', 'Segno i viaggi da solo', s.diario ? 'Acceso. Quando torni da un viaggio te lo propongo già fatto, e segno gli spostamenti fra città e il percorso di ogni giorno.' : 'L\'app raccoglie la posizione anche quando è chiusa, ogni venti minuti circa, per ricostruire i tuoi viaggi. I punti restano su questo telefono: nel tuo Drive vanno i viaggi che confermi, gli spostamenti fra una città e l\'altra e il percorso di ogni giorno.', s.diario, sceltaPosizione(),
        s.diario ? h('div', registrato(), h('label.interruttore', { style: 'padding:6px 0' }, h('span', 'Salva gli spostamenti fra città'), h('input', { type: 'checkbox', checked: !leggiLS('gev.tragitti-no', false), onchange: (e) => { spegniTragitti(!e.target.checked); if (e.target.checked) segnaTragitti(a).catch(() => {}); } })), h('div', { style: 'display:flex;gap:18px;flex-wrap:wrap' }, siPuo() ? null : h('button.testuale', { type: 'button', style: 'padding:6px 0', onclick: async () => { s = await a.diario(false); f.ridisegna(); } }, 'Spegni'), h('button.testuale.pericolo', { type: 'button', style: 'padding:6px 0', onclick: async () => { if (await conferma({ titolo: 'Cancellare i punti?', testo: 'Spariscono dal telefono le posizioni raccolte finora. I viaggi già aggiunti restano.', si: 'Cancella', pericolo: true })) { await a.cancellaDiario(); avviso('Punti cancellati'); } } }, 'Cancella i punti')))
          : siPuo() ? null : h('div', h('p.piccolo-testo', { style: 'margin-top:8px' }, s.sempre ? '' : 'Nella schermata che si apre scegli «Consenti sempre».'), h('div.righe-bottoni', bottone('.primario', null, 'Accendi', async () => { if (s.sempre) { s = await a.diario(true); f.ridisegna(); return; } if (!s.posizione) await chiedi('posizione'); if (s.posizione) await chiedi('sempre'); if (s.diario) controllaDiario().catch(() => {}); })))) : null,
      s && s.contapassi && se('passi') ? passo('scarpa', 'Conto i tuoi passi', s.passi ? (haPassi() ? tx`Finora ${quanti(passi().tot)} passi. Li trovi in Attività.` : 'Acceso. I primi arrivano tra poco.') : 'Quanti ne fai a casa, in ogni paese e in ogni viaggio. Li conta il telefono, senza altre app.', s.passi,
        s.passi ? null : h('div.righe-bottoni', bottone('.primario', null, 'Accendi', async () => { await chiedi('passi'); if (s.passi) { await leggiPassi(a).catch(() => {}); f.ridisegna(); } }))) : null,
      s && s.salitaPuo && se('passi') ? passo('salita', 'Leggo il dislivello', s.salita ? (Object.keys(dati.salite).length ? 'Acceso. Lo trovi in ogni viaggio e in Attività.' : s.barometro ? 'Acceso. Se nessuna app della salute misura le salite, le misuro io col barometro del telefono quando accendi il percorso preciso.' : 'Acceso. Per ora nessuna app della salute ha registrato salite.') : s.barometro ? 'I metri che sali: li prendo da un\'app della salute, se ne hai una. Senza, li misuro io col barometro del telefono quando accendi il percorso preciso.' : 'I metri che sali, se un\'app della salute come Samsung Health o Google Health li registra.', s.salita,
        s.salita ? null : h('div.righe-bottoni', bottone('.primario', null, 'Accendi', async () => { await chiedi('salita'); if (s.salita) { await leggiPassi(a).catch(() => {}); f.ridisegna(); } }))) : null,
      s && se('messaggi') ? passoMessaggi(s) : null,
      !s && /Android/i.test(navigator.userAgent) ? h('p.piccolo-testo', { style: 'margin-top:16px' }, 'Con l\'app Android la mappa segna da sola i viaggi e conta i passi. La trovi nel tuo profilo.') : null,
      primo ? h('div.righe-bottoni', h('button.secondario', { type: 'button', onclick: () => chiudiFoglio(f) }, 'Vai alla mappa')) : null]);
  } });
}
// ---------- Tutti i permessi in una volta, e cosa non si può fare senza ----------
// Vale nell'app Android: sul sito il telefono non dà né passi né posizione ad app chiusa.
let stato = null;
export const statoPermessi = () => stato;
export async function guardaPermessi() { const a = app(); if (!a) return null; stato = await a.permessi().catch(() => stato); avvisa('permessi'); return stato; }
const PERMESSI = [
  { cosa: 'posizione', ico: 'qui', t: 'Posizione', breve: 'Manca la posizione', s: 'Per sapere dove sei, proporti i posti nuovi e disegnare i percorsi. Nella finestra di Android scegli «Esatta».', manca: (s) => !s.posizione, occhio: 'Occhio: non posso segnare i viaggi da solo, perché non mi hai dato la posizione.' },
  { cosa: 'sempre', ico: 'percorso', t: 'Posizione anche ad app chiusa', breve: 'Posizione solo ad app aperta', s: 'Gratta & Viaggia raccoglie la posizione anche quando l\'app è chiusa o non la stai usando, per segnare da solo viaggi, spostamenti e percorsi. Android ti fa scegliere: tocca «Consenti sempre».', manca: (s) => !s.sempre, occhio: 'Occhio: i viaggi non li vedo, perché posso leggere la posizione solo con l\'app aperta. Serve «Consenti sempre».' },
  { cosa: 'esatta', ico: 'mappa', t: 'Posizione esatta', s: 'Per disegnare il percorso di ogni giorno. Con quella approssimativa segno i viaggi, ma le strade no.', c_e: (s) => s.posizione && s.esatta === false, manca: (s) => s.posizione && s.esatta === false },
  { cosa: 'passi', ico: 'scarpa', t: 'Passi', breve: 'Mancano i passi', s: 'Per contare quanto cammini, a casa e in ogni viaggio.', c_e: (s) => s.contapassi, manca: (s) => s.contapassi && !s.passi, occhio: 'Occhio: non posso contare i passi, perché non mi hai dato il permesso.' },
  { cosa: 'salita', ico: 'salita', t: 'Dislivello', s: 'I metri saliti che misura un\'app della salute, come Samsung Health. Quelli dei trekking li stimo anche dal percorso.', c_e: (s) => s.salitaPuo, manca: (s) => s.salitaPuo && !s.salita },
  { cosa: 'notifiche', ico: 'campana', t: 'Notifiche', s: 'Per dirti quando noto un viaggio o un paese nuovo. Al massimo due al giorno, mai di notte e mai mentre ti muovi.', c_e: (s) => s.notifiche !== undefined, manca: (s) => s.notifiche === false }]; // senza dislivello, notifiche o posizione esatta si perde poco: niente triangolo
const mancanti = () => (app() && stato ? PERMESSI.filter((p) => p.manca(stato)) : []);
// Gli avvisi da mettere in cima ad «Altro»: senza la posizione non serve parlare anche di quella ad app chiusa
export const occhi = () => mancanti().filter((p) => p.occhio).filter((p, _, l) => p.cosa !== 'sempre' || !l.some((q) => q.cosa === 'posizione'));
async function chiediUno(a, cosa) { stato = await a.chiedi(cosa); if ((cosa === 'passi' && stato.passi) || (cosa === 'salita' && stato.salita)) await leggiPassi(a).catch(() => {}); if (cosa === 'sempre' && stato.diario) controllaDiario().catch(() => {}); if (cosa === 'posizione' && stato.posizione) scriviLS('gev.posizione', true); avvisa('permessi'); return stato; }
const daImpostazioni = (a) => avviso('Android non me lo fa più chiedere: attivalo tu dalle impostazioni', { azione: 'Apri', fai: () => a.impostazioni(), ms: 12000 });
export async function rimedia(p) { const a = app(); if (!a) return; for (const cosa of p.cosa === 'posizione' ? ['posizione', 'sempre'] : [p.cosa]) { const s = await chiediUno(a, cosa); if (s.bloccato) { daImpostazioni(a); return; } if (PERMESSI.find((q) => q.cosa === cosa).manca(s)) return; } }
export function apriPermessi({ alChiudere = () => {}, primo = false } = {}) {
  const a = app(); if (!a || !stato) return false; scriviLS('gev.permessi', true); if (stato.esatta === false) scriviLS('gev.esatta', true); let lavora = false;
  const torna = () => { if (document.visibilityState === 'visible' && !lavora) guardaPermessi().then(() => { if (!foglio.chiuso) foglio.ridisegna(); }); }; document.addEventListener('visibilitychange', torna);
  const foglio = apriFoglio({ nome: 'permessi', titolo: primo ? 'Prima di iniziare' : 'Cosa mi serve', tutto: true, classe: 'ingresso', vivo: false, alChiudere: () => { document.removeEventListener('visibilitychange', torna); alChiudere(); }, corpo: (c, f) => {
    const m = mancanti(), tutti = PERMESSI.filter((p) => !p.c_e || p.c_e(stato));
    const attiva = async () => {
      if (lavora) return; lavora = true; f.ridisegna(); let bloccato = false;
      try { for (const p of tutti) { if (!p.manca(stato)) continue; if (p.cosa === 'sempre' && !stato.posizione) continue; const s = await chiediUno(a, p.cosa); if (s.bloccato) bloccato = true; f.ridisegna(); } } catch (e) { /* resta com'è: si vede dalle spunte */ }
      lavora = false; if (f.chiuso) return; f.ridisegna(); if (bloccato) daImpostazioni(a); if (mancanti().every((p) => p.cosa === 'esatta' || p.cosa === 'notifiche')) { avviso('Fatto: da adesso penso a tutto io'); setTimeout(() => chiudiFoglio(f), 900); }
    };
    const gravi = m.filter((p) => p.occhio);
    metti(c, [h('div.dentro', h('img', { src: 'marchio.svg', alt: '', width: 72, height: 72 }), h('p.testo', 'Con questi permessi la mappa si riempie da sola: viaggi, percorsi, passi e dislivello. Quello che raccolgo resta sul telefono e nel tuo Drive.'),
      tutti.map((p) => passo(p.ico, p.t, p.s, !p.manca(stato))),
      gravi.length && !lavora && !primo ? h('div.occhio', { role: 'alert', style: 'margin-top:16px' }, icona('avviso', 24), h('p', gravi[0].occhio)) : null),
      h('div.piede', m.length ? bottone('.primario', null, lavora ? 'Aspetto la tua risposta…' : m.length === 1 ? 'Dai il permesso' : 'Consenti tutto', attiva) : bottone('.primario', null, primo ? 'Continua' : 'Fatto', () => chiudiFoglio(f)), m.length ? bottone('.testuale', null, 'Non adesso', () => chiudiFoglio(f)) : null,
        m.length ? h('p.piccolo-testo', 'Senza, resta un triangolo rosso sulla mappa: da lì li attivi quando vuoi.') : null)]);
  } });
  return true;
}
// All'avvio, una volta sola: anche a chi aveva già l'app e gli manca qualcosa
export const proponiPermessi = (poi, primo = false) => !!mancanti().length && (!leggiLS('gev.permessi', false) || (stato.posizione && stato.esatta === false && !leggiLS('gev.esatta', false))) && !foglioAperto() && apriPermessi({ alChiudere: poi, primo });
// Senza la città di casa non si sa cosa è un viaggio: si chiede una volta
export const proponiCasa = (poi) => { if (!app() || dati.zona || leggiLS('gev.dove', false) || foglioAperto()) return false; apriPosizione({ primo: true, alChiudere: poi }); return true; };
export const casaDetta = () => (dati.zona ? dati.zona.n : dico('Non lo so ancora'));
