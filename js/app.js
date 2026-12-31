// Avvio dell'app e comandi principali.
import { dico, tx, preparaLingua, LINGUA, cambiaLingua } from './lingua.js';
import { $, ascolta, avvisa, oggi, plurale, leggiLS, scriviLS } from './base.js';
import { h, metti, apriFoglio, chiudiFoglio, chiudiTutti, avviso, alCambioFogli, nomeFoglio, bottone, foglioAperto, riga } from './fogli.js';
import { icona } from './icone.js';
import { caricaMondo, daAlpha2, info } from './geo.js';
import { scordaLarghezze } from './dettagli.js';
import { apriDati, dati, cfg, mettiCfg, statistiche, visto, haDati } from './dati.js';
import { METALLI, css } from './metalli.js';
import { avviaVista, ilGlobo, mappa, mondoS, centra, margini, entraPaese, rinfrescaVista, casa, zoom, toccata } from './vista.js';
import { apriVedute, avviaVedute, scelta } from './vedute.js';
import { apriPaese, apriRegione, schedaPosto, apriMeta, apriCerca, apriLegenda, dopoPaese } from './schede.js';
import { apriGrattata } from './grattata.js';
import { apriViaggi, prossimoViaggio, tra, nomeTra, apriViaggio, viaggioRicevuto, mappaRicevuta, viaggioInCorso, toccoConfronto } from './viaggi.js';
import { apriRicordi, controllaTraguardi, unAnnoFa, anniConDati } from './ricordi.js';
import { daSpotify } from './musica.js';
import { apriAltro, applicaSfondo, sfondoScelto, bottoneGoogle } from './altro.js';
import { avviaDrive, daSalvare, stato, sincronizzaConTocco, collegato, configurato, serveTocco } from './drive.js';
import { mandaFoto } from './foto.js';
import { leggiHash } from './link.js';
import { avviaAggiornamenti, versionePronta, apriNovita } from './aggiornamenti.js';
import { avviaApp } from './app-android.js';
import { tieniAccesa } from './preciso.js';
import { raddrizzaViaggi, rimettiVoli } from './colma.js';
import { app, aspettaApp, aggiornaDiario, daConfermare, apriConferma } from './diario.js';
import { stato as statoCorso, daRispondere, apriCorso, dilloCorso, giornoNumero, situazione } from './corso.js';
import { leggiPassi, quanti, haPassi } from './passi.js';
import { apriAttivita, siVede, passiOggi } from './attivita.js';
import { mandaPercorsi, percorsoDi } from './percorsi.js';
import { scaricaFonti } from './collega.js';
import { sistemaNomi } from './nomi-luoghi.js';
import { apriPosizione, apriPermessi, rimedia, proponiPermessi, proponiCasa, guardaPermessi, occhi } from './posizione.js';
import { proponiRevisione, mezziDaVedere } from './tratte.js';
import { daRicaricare, apriCronologia, novitaDalFile, apriNovitaDalFile, rileggiSeServe } from './cronologia.js';
import { mandaArchivio } from './archivio.js';
import { avviaFeste, pillolaFeste } from './feste.js';

const CORNICE = location.hash === '#cornice';
applicaSfondo(sfondoScelto());

function comandi() {
  const v = (id, ico, t, fai) => h(`button#b-${id}`, { type: 'button', onclick: fai }, icona(ico, 24), h('span', t));
  metti($('barra'), [v('mappa', 'mappa', 'Mappa', () => { chiudiTutti(); if (!nomeFoglio()) centra(); }), v('viaggi', 'viaggi', 'Viaggi', () => apriViaggi()), h('button#moneta', { type: 'button', 'aria-label': 'Aggiungi un paese, un posto o un viaggio', onclick: () => apriCerca() }, icona('piu', 34)), v('attivita', 'attivita', 'Attività', () => apriAttivita()), v('ricordi', 'ricordi', 'Ricordi', () => apriRicordi())]);
  $('cerca').addEventListener('click', () => apriCerca({ tutto: true }));
  $('conto').addEventListener('click', () => { apriAltro(); if (collegato() && (stato.s === 'accesso' || stato.s === 'errore' || stato.s === 'offline')) { avviso(stato.t); sincronizzaConTocco().then((ok) => { if (ok) { avviso('Tutto salvato nel tuo Drive'); mandaFoto(); } }); } });
  metti($('lato'), [h('button#legenda', { type: 'button', 'aria-label': 'Cosa vogliono dire i metalli', onclick: apriLegenda }, METALLI.map((_, i) => h('i', { style: `background:${css({ liv: i, oss: 0 })}` }))),
    h('button#retro.tondo', { type: 'button', 'aria-label': 'Gira la mappa: legenda e luoghi', hidden: true, onclick: () => leggenda((m) => m.apriRetro()) }, icona('gira')), h('button#vedute.tondo', { type: 'button', 'aria-label': 'Cambia vista: stile e globo', onclick: apriVedute }, icona('strati')),
    h('button.tondo.solo-mouse', { type: 'button', 'aria-label': 'Ingrandisci', onclick: () => zoom(1.8) }, icona('piu')), h('button.tondo.solo-mouse', { type: 'button', 'aria-label': 'Rimpicciolisci', onclick: () => zoom(1 / 1.8) }, icona('meno')),
    h('button#centra.tondo', { type: 'button', 'aria-label': 'I miei viaggi', onclick: centra }, icona('casa')),
    h('button#passi-qui', { type: 'button', hidden: true, onclick: () => apriAttivita({ periodo: 'giorno', giorno: oggi() }) })]);
}
const nuvolaDi = () => ({ ok: 'nuvola_ok', attesa: 'nuvola_su', offline: 'nuvola_no', accesso: 'nuvola_no', errore: 'nuvola_no' })[stato.s] || 'nuvola_no';
function mostraConto() {
  const b = $('conto'), iniziale = ((cfg && cfg.nome) || dati.nome || '').trim();
  b.dataset.stato = stato.s; b.title = dico(stato.t); b.setAttribute('aria-label', dico('Salvataggio: ') + dico(stato.t));
  b.replaceChildren(cfg && cfg.foto ? h('img', { src: cfg.foto, alt: '', referrerPolicy: 'no-referrer' }) : iniziale ? [...iniziale][0].toUpperCase() : icona('persona'), h('i.nuvoletta', icona(nuvolaDi(), 14)));
}
// il triangolo rosso su «Altro»: c'è qualcosa che l'app non può fare, o dei mezzi da ricontrollare
const occhio = () => { const b = $('conto'), si = occhi().length > 0 || !!mezziDaVedere(); b.toggleAttribute('data-occhio', si); if (si) b.setAttribute('aria-label', dico('Il tuo profilo, c\'è qualcosa da sistemare')); else b.setAttribute('aria-label', dico('Il tuo profilo e le impostazioni')); };
const leggenda = (fn) => import('./retro.js').then(fn).catch(() => avviso('Non riesco a caricare questa parte: controlla la connessione'));
// la carta antica ha la legenda sul retro
const perStile = () => { const p = scelta().stile === 'antica'; $('retro').hidden = !p; $('legenda').hidden = p; };
let nascosto = leggiLS('gev.ricordo-visto', '');
function pillole() {
  const s = statistiche(), l = [], pr = prossimoViaggio(), corso = viaggioInCorso(), ieri = unAnnoFa();
  const manca = occhi(); if (manca.length) l.push(h('button.pillola.rossa', { type: 'button', onclick: () => (manca.length > 1 ? apriPermessi() : rimedia(manca[0])) }, icona('avviso', 18), manca.length > 1 ? tx`Mancano ${manca.length} permessi` : manca[0].breve));
  const festa = pillolaFeste(); if (festa) l.push(festa);
  if (versionePronta()) l.push(h('button.pillola.calda', { type: 'button', onclick: apriNovita }, icona('aggiorna', 18), 'Aggiornamento pronto'));
  if (daRispondere()) l.push(h('button.pillola.calda', { type: 'button', onclick: apriCorso }, icona('viaggi', 18), tx`Sei in viaggio? ${situazione().qui}`)); else if (statoCorso() === 'fine') l.push(h('button.pillola.calda', { type: 'button', onclick: apriCorso }, icona('fatto', 18), 'Bentornato: com\'è andata'));
  if (daConfermare().length) l.push(h('button.pillola.calda', { type: 'button', onclick: apriConferma }, icona('percorso', 18), tx`Bentornato: aggiungo ${daConfermare()[0].nome}?`));
  if (novitaDalFile()) l.push(h('button.pillola.calda', { type: 'button', onclick: apriNovitaDalFile }, icona('cronologia', 18), 'Novità dal tuo file di Google'));
  if (daRicaricare()) l.push(h('button.pillola', { type: 'button', onclick: apriCronologia }, icona('cronologia', 18), 'Ricarica il file di Google'));
  const quiCasa = LINGUA === 'en' ? daAlpha2((navigator.language || '').split('-')[1]) || '826' : '380';
  if (!s.paesi) l.push(h('button.pillola.calda', { type: 'button', onclick: () => apriGrattata({ k: quiCasa }, { dopo: dopoPaese }) }, LINGUA === 'en' ? `Start at home: ${info(quiCasa).n}` : 'Inizia da casa: gratta l\'Italia'));
  if (corso) l.push(h('button.pillola.calda', { type: 'button', onclick: () => (statoCorso() === 'si' ? apriCorso() : apriViaggio(corso.id)) }, icona('viaggi', 18), tx`${corso.nome}, giorno ${giornoNumero(corso)}`));
  else if (pr && tra(pr.d.dal) <= 120) l.push(h('button.pillola.calda', { type: 'button', onclick: () => apriViaggio(pr.v.id) }, `${pr.v.nome} ${nomeTra(tra(pr.d.dal))}`));
  if (ieri && nascosto !== oggi()) l.push(h('button.pillola', { type: 'button', onclick: () => { nascosto = oggi(); scriviLS('gev.ricordo-visto', nascosto); ieri.apri(); pillole(); } }, icona('cronologia', 18), h('span', `${ieri.quando}: `, h('b', ieri.cosa))));
  if (s.paesi) l.push(h('button.pillola', { type: 'button', onclick: () => apriRicordi({ parte: 'collezione' }) }, h('span', h('b', plurale(s.paesi, 'paese', 'paesi')), tx` su ${mondoS ? mondoS.paesi.size : 240}`)));
  $('pillole').replaceChildren(...l.slice(0, 2)); // due al massimo, dalla più urgente: la mappa resta libera
  // i passi restano sempre in vista, piccoli, nell'angolo in basso a destra
  const p = $('passi-qui'), n = quanti(passiOggi()); p.hidden = !siVede(); p.setAttribute('aria-label', haPassi() ? dico('Attività: ') + n + dico(' passi oggi') : dico('Attività')); p.replaceChildren(icona(haPassi() ? 'scarpa' : 'attivita', 15), haPassi() ? n : dico('Attività'));
}
// La prima schermata: si entra subito con Google, oppure si prova sapendo che non si salva niente
function benvenuto() {
  const dopo = () => casaPrima(), casaPrima = () => { if ('geolocation' in navigator && !dati.zona && (!haDati() || app())) setTimeout(() => apriPosizione({ primo: true }), 350); }; // chi ha già i suoi viaggi va dritto alla mappa
  apriFoglio({ nome: 'benvenuto', titolo: 'Il tuo mondo, da grattare', vivo: false, alChiudere: () => { if (!cfg) mettiCfg({ modo: 'locale' }); }, corpo: (c, f) => metti(c, [
    h('p.testo', 'Il mondo è coperto d\'oro. Gratta i paesi che hai visitato, segna i posti e con chi c\'eri: ogni ritorno rende il metallo più prezioso.'),
    configurato() ? h('section.scelta', bottoneGoogle(() => { chiudiFoglio(f); dopo(); }), h('p.piccolo-testo', 'I viaggi si salvano nel tuo Google Drive e li ritrovi su ogni telefono e computer. L\'app vede solo i file che crea lei.', ' ', h('a', { href: 'privacy.html' }, 'Privacy'))) : null,
    h('section.scelta', h('button' + (configurato() ? '.secondario' : '.primario'), { type: 'button', style: 'width:100%', onclick: () => { mettiCfg({ modo: 'locale' }); chiudiFoglio(f); dopo(); } }, configurato() ? 'Provala senza account' : 'Inizia'),
      h('p.piccolo-testo.avvertenza', icona('avviso', 18), h('span', configurato() ? 'Senza account non salvo niente fuori da qui: se cancelli l\'app o i dati del browser, perdi tutto. Puoi entrare con Google anche dopo.' : 'I viaggi restano solo su questo dispositivo: se cancelli i dati del browser, li perdi.'))),
    h('div', { style: 'text-align:center;margin-top:10px' }, h('button.testuale', { type: 'button', lang: LINGUA === 'en' ? 'it' : 'en', onclick: () => cambiaLingua(LINGUA === 'en' ? 'it' : 'en') }, LINGUA === 'en' ? 'Italiano' : 'English')),
  ]) });
}
// Chi usava l'app da prima trova le cose spostate: glielo si dice una volta sola, con i posti nuovi a un tocco
function spiegaRiordino(poi) {
  if (leggiLS('gev.riordino', 0) >= 1) return false; scriviLS('gev.riordino', 1); if (!dati.viaggi.length) return false;
  const vai = (fai) => () => { chiudiTutti(); fai(); };
  apriFoglio({ nome: 'riordino', titolo: 'Ho rimesso in ordine', vivo: false, alChiudere: poi, corpo: (c, f) => metti(c, [h('p.testo', 'Ogni sezione adesso risponde a una domanda sola.'), h('div.lista', { style: 'margin-top:8px' },
    riga('viaggi', 'Viaggi', 'Da quando esci di casa a quando ci torni. Poi il viaggio è chiuso.', vai(() => apriViaggi())), riga('attivita', 'Attività', 'Quello che fai ogni giorno: strada, passi, uscite, salute.', vai(() => apriAttivita())), riga('ricordi', 'Ricordi', 'Racconto, film, traguardi e tutto quello che si stampa o si manda.', vai(() => apriRicordi())), riga('cerca', 'La ricerca in alto', 'Scrivi cosa vuoi fare, per esempio «film» o «garmin», e ti ci porta.', vai(() => apriCerca({ tutto: true })))),
    h('div.righe-bottoni', bottone('.primario', null, 'Ho capito', () => chiudiFoglio(f)))]) }); return true;
}
async function daLink() {
  if (!/^#(viaggio|mappa)=/.test(location.hash)) return false;
  const hash = location.hash;
  history.replaceState(history.state, '', location.pathname + location.search);
  try { const q = await leggiHash(hash); if (!cfg) mettiCfg({ modo: 'locale' }); chiudiTutti(); if (q.tipo === 'viaggio') viaggioRicevuto(q.x); else mappaRicevuta(q.x); return true; }
  catch (e) { avviso(e.message === 'browser' ? 'Questo browser è troppo vecchio per aprire il link: aggiornalo.' : 'Il link è incompleto: fattelo mandare di nuovo.', { ms: 6000 }); return false; }
}

// Scorciatoie dell'icona (#gratta, #viaggi, #anno) e musica mandata da Spotify con «Condividi» (?testo=…&link=…)
const riepilogo = (fai) => import('./riepilogo.js').then(fai).catch(() => avviso('Non riesco a caricare il riepilogo: controlla la connessione'));
function daIcona() {
  const via = location.hash.slice(1), par = new URLSearchParams(location.search), ricevuto = ['link', 'testo', 'titolo'].map((k) => par.get(k)).filter(Boolean).join(' ');
  if (!['gratta', 'viaggi', 'viaggio', 'anno', 'corso', 'volo', 'attivita', 'oggi', 'salute', 'fonti'].includes(via) && !ricevuto) return false;
  history.replaceState(history.state, '', location.pathname); if (!cfg) mettiCfg({ modo: 'locale' }); chiudiTutti();
  const anno = anniConDati()[0];
  if (ricevuto) {
    const id = daSpotify(ricevuto);
    if (!id) avviso('Qui puoi mandare solo la musica di Spotify, per il riepilogo dell\'anno', { ms: 6000 }); else if (!anno) avviso('Prima segna un viaggio con la data: poi la musica va nel suo riepilogo', { ms: 6000 });
    else riepilogo((m) => { const annulla = m.mettiCanzone(anno, id); avviso(tx`Ora è la musica del ${anno}`, { azione: 'Annulla', fai: annulla, ms: 8000 }); return m.apriRiepilogo(anno); });
  } else if (via === 'corso') dilloCorso(true); // dalla notifica: se il diario non è ancora letto, si apre appena lo è
  else if (via === 'volo') import('./voli.js').then((m) => { scriviLS('gev.voli-chiesti', null); return m.dilloVolo(); }).then((ok) => { if (!ok) apriAttivita({ periodo: 'giorno' }); }); else if (via === 'gratta') apriCerca(); else if (via === 'viaggi') apriViaggi(); else if (via === 'viaggio') { const c = leggiLS('gev.corso', null), v = (c && c.r === 'si' && dati.viaggi.find((x) => x.id === c.id)) || viaggioInCorso(); if (v) apriViaggio(v.id); else apriAttivita({ periodo: 'giorno' }); } else if (via === 'attivita') apriAttivita(); else if (via === 'oggi') { apriAttivita({ periodo: 'giorno' }); percorsoDi(oggi()).then((v) => { if (v && (v.s.length || (v.w || []).length)) import('./giorno.js').then((m) => m.apriGiorno(oggi())); }).catch(() => {}); } else if (via === 'salute') apriAttivita({ parte: 'salute' }); else if (via === 'fonti') import('./fonti.js').then((m) => m.apriFonti()); else if (anno) riepilogo((m) => m.apriRiepilogo(anno)); else apriRicordi();
  return true;
}

async function avvia() {
  // la pagina non si ingrandisce mai: lo zoom è solo della mappa
  document.addEventListener('gesturestart', (e) => e.preventDefault());
  document.addEventListener('touchmove', (e) => { if (e.touches.length > 1 && e.cancelable) e.preventDefault(); }, { passive: false });
  document.addEventListener('wheel', (e) => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
  await preparaLingua();
  try { await caricaMondo(); } catch (e) { $('avvio-testo').replaceChildren('Non riesco a scaricare la mappa. Controlla la connessione. ', h('button.secondario', { type: 'button', style: 'margin-top:16px', onclick: () => location.reload() }, 'Riprova')); return; }
  apriDati();
  comandi(); mostraConto();
  avviaVista({
    paese: async (k) => { if (!visto(k)) { apriGrattata({ k }, { dopo: dopoPaese }); return; } if (!await entraPaese(k)) apriPaese(k); },
    regione: apriRegione, posto: (p) => (dati.mete.includes(p) || dati.mete.some((q) => q.id === p.id) ? apriMeta(p.id) : schedaPosto(p.id)), scheda: apriPaese, confronto: toccoConfronto, leggenda: (q) => leggenda((m) => m.apriLeggenda(q)),
  });
  pillole(); perStile();
  await Promise.race([avviaVedute(), new Promise((ok) => setTimeout(ok, 5000))]);
  $('avvio').classList.add('via'); setTimeout(() => $('avvio').remove(), 500);
  if (document.fonts) document.fonts.load('600 11px Onest').then(() => { scordaLarghezze(); mondoS.vers = -1; mappa.rinfresca(); }).catch(() => {});
  let primo = true;
  ascolta('dati', () => { rinfrescaVista(); pillole(); occhio(); mostraConto(); const f = foglioAperto(); if (f && f.vivo !== false) f.ridisegna(); controllaTraguardi(primo); primo = false; });
  ascolta('veduta', perStile); ascolta('feste', pillole); avviaFeste();
  ascolta('da-salvare', daSalvare);
  ascolta('stato', () => { mostraConto(); if (nomeFoglio() === 'altro') foglioAperto().ridisegna(); });
  ascolta('versione', (p) => { pillole(); $('conto').toggleAttribute('data-nuova', !!p); if (nomeFoglio() === 'altro') foglioAperto().ridisegna(); });
  ascolta('diario', () => { pillole(); const f = foglioAperto(); if (f && (f.nome === 'viaggi' || f.nome === 'attivita')) f.ridisegna(); }); ascolta('permessi', () => { occhio(); pillole(); if (nomeFoglio() === 'altro') foglioAperto().ridisegna(); }); occhio();
  ascolta('sincronizzato', () => { mandaFoto(); mandaPercorsi(); mandaArchivio(); if (!toccata() && !foglioAperto()) casa(); });
  ascolta('memoria-piena', () => avviso('Il dispositivo non ha più spazio per i dati del sito: libera memoria o collega Google.', { ms: 8000 }));
  alCambioFogli((f) => { margini(); const n = f ? f.nome : ''; const dove = f ? foglioAperto().sezione || n : 'mappa', q = ['viaggi', 'attivita', 'ricordi'].includes(dove) ? dove : n === 'viaggio' ? 'viaggi' : n === 'giorno' || n === 'giri' || n === 'numero' ? 'attivita' : n ? '' : 'mappa'; for (const id of ['mappa', 'viaggi', 'attivita', 'ricordi']) $('b-' + id).setAttribute('aria-current', String(q === id)); });
  $('b-mappa').setAttribute('aria-current', 'true');
  controllaTraguardi(true); primo = false;
  if (cfg && cfg.modo === 'github') import('./da-github.js').then((m) => m.lasciaGithub()).then((ok) => { if (ok) { mostraConto(); if (configurato()) avviso('Ora i viaggi vanno nel tuo Google Drive', { azione: 'Collega', fai: apriAltro, ms: 12000 }); } }).catch(() => {});
  avviaDrive();
  if (CORNICE) { import('./cornice.js').then((m) => m.avviaCornice()); avviaAggiornamenti({ cornice: true }); return; }
  window.addEventListener('hashchange', () => { if (location.hash === '#cornice') location.reload(); else if (!daIcona()) daLink(); });
  // Appena arrivati da Gratta & Viaggia (lo dice l'app): per Android è un'app nuova, quindi i permessi si richiedono anche se erano già stati dati
  if (new URLSearchParams(location.search).has('trasloco')) { history.replaceState(history.state, '', location.pathname); scriviLS('gev.permessi', null); scriviLS('gev.esatta', null); if (haDati()) setTimeout(() => avviso('Eccoti in Maparasa: c\'è tutto. Restano i permessi e i widget.', { ms: 9000 }), 1200); }
  const link = daIcona() || await daLink();
  if (!link && !cfg && !haDati()) {
    // nell'app, la prima volta: prima di entrare si danno i permessi, poi si sceglie dove salvare
    if (await aspettaApp()) { await guardaPermessi(); if (!proponiPermessi(() => setTimeout(benvenuto, 300), true)) benvenuto(); } else benvenuto();
  } else if (!cfg) mettiCfg({ modo: 'locale' });
  if (leggiLS('gev.posizione', false) && !link) setTimeout(() => import('./cronologia.js').then((m) => m.controllaPosizione()).catch(() => {}), 2500);
  avviaAggiornamenti(); avviaApp(); setTimeout(() => sistemaNomi().catch(() => {}), 4000); setTimeout(() => { rileggiSeServe().then((ok) => { if (ok && novitaDalFile()) avviso('Ho riletto il tuo file di Google e ho trovato qualcosa di nuovo', { azione: 'Vedi', fai: apriNovitaDalFile, ms: 12000 }); }); }, 9000);
  // nell'app Android: i viaggi trovati dal telefono e i passi, a ogni apertura e quando si torna sull'app
  if (!link) setTimeout(() => raddrizzaViaggi().then(async (n) => { if ((await rimettiVoli()) || n) avvisa('diario'); }).catch((e) => console.warn('capi', e)), 3500);
  aspettaApp().then(async (a) => {
    // una cosa per volta: prima i permessi che mancano, poi la città di casa, poi i mezzi da ricontrollare
    const chiedi = () => { if (!dilloCorso()) import('./voli.js').then((m) => m.dilloVolo()).catch(() => {}); };
    const inFila = [spiegaRiordino, (poi) => proponiPermessi(poi), proponiCasa, proponiRevisione], prossima = () => { while (inFila.length && !foglioAperto()) if (inFila.shift()(() => setTimeout(prossima, 600))) return; if (a && !foglioAperto()) chiedi(); }; // per ultima la domanda sul viaggio o sul volo, se nel frattempo il diario è stato letto
    if (a) await guardaPermessi(); if (!link && cfg && haDati()) setTimeout(prossima, 2200);
    if (!a) return; let ultimo = 0;
    const guarda = () => { if (document.visibilityState !== 'visible') return; guardaPermessi().then(tieniAccesa).catch(() => {}); if (Date.now() - ultimo < 6e4) return; ultimo = Date.now(); leggiPassi(a).catch(() => {}).then(pillole).catch(() => {}).then(aggiornaDiario).then(() => setTimeout(chiedi, 900)).catch(() => {}).then(() => scaricaFonti()).then((n) => { if (n > 0) { pillole(); avviso(tx`${plurale(n, 'attività nuova', 'attività nuove')} dalle app collegate`, { azione: 'Vedi', fai: () => apriAttivita({ parte: 'uscite' }), ms: 6000 }); } }).catch((e) => console.warn('fonti', e)); };
    guarda(); document.addEventListener('visibilitychange', guarda);
  });
}
avvia();
// Attrezzi per le prove automatiche
window.__gev = { get mappa() { return mappa; }, get globo() { return ilGlobo(); }, get mondo() { return mondoS; }, get dati() { return dati; }, get stato() { return stato; }, get cfg() { return cfg; }, foglio: foglioAperto, avvisa, serveTocco, info, bottone };
