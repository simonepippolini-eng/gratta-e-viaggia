// Altro: account, poster, video, preferenze, dati.
import { festeAccese, accendiFeste, provaFesta, elencoFeste } from './feste.js';
import { dico, tx, LOC, LINGUA, cambiaLingua } from './lingua.js';
import { scarica, oggi, plurale, dataLunga, leggiLS, scriviLS } from './base.js';
import { h, metti, bottone, apriFoglio, chiudiTutti, avviso, conferma, riga } from './fogli.js';
import { icona } from './icone.js';
import { dati, cfg, coda, cambia, cambiaAnnullabile, normalizza, azzera, mettiCfg, haDati } from './dati.js';
import { info, chiaviPaesi } from './geo.js';
import { configurato, collegato, stato, entra, esci, sincronizzaConTocco, sincronizza, caricaGoogle, quandoSalvato } from './drive.js';
import { preferenze, mettiPreferenza, vibra } from './grattata.js';
import { svuotaFoto, mandaFoto } from './foto.js';
import { svuotaPercorsi, quantiPercorsi, percorsiNelDrive } from './percorsi.js';
import { svuotaSalute } from './salute.js';
import { svuotaArchivio } from './archivio.js';
import { cercaAggiornamenti, apriNovita, versionePronta, versioneMia } from './aggiornamenti.js';
import { apriPosizione, casaDetta, occhi, rimedia, statoPermessi } from './posizione.js';
import { mezziDaVedere, apriRevisione } from './tratte.js';
import { app } from './diario.js';
import { sceltaPosizione, siPuo } from './preciso.js';
import { suAndroid, apriApp, cercaApp } from './app-android.js';

export const SFONDI = { nero: ['Nero', '#060607'], blu: ['Blu notte', '#071020'], grafite: ['Grafite', '#141619'] };
export function applicaSfondo(n) { if (!SFONDI[n]) n = 'nero'; document.documentElement.dataset.sfondo = n; document.querySelector('meta[name="theme-color"]').content = SFONDI[n][1]; return n; }
export const sfondoScelto = () => { const s = leggiLS('gev.sfondo2', null); if (s) return s; try { return localStorage.getItem('gev.sfondo') || 'nero'; } catch (e) { return 'nero'; } };
const carica = (p, fn) => import(p).then(fn).catch(() => avviso('Non riesco a caricare questa parte: controlla la connessione'));
const G = () => { const s = document.createElement('span'); s.innerHTML = '<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.500c3.500 0 6.700 1.200 9.200 3.600l6.900-6.900C35.900 2.400 30.500 0 24 0 14.600 0 6.500 5.400 2.600 13.200l8 6.200C12.400 13.700 17.700 9.500 24 9.500z"/><path fill="#4285F4" d="M47 24.500c0-1.600-.2-3.100-.4-4.500H24v9h12.900c-.6 3-2.200 5.500-4.800 7.200l7.700 6C44.400 38 47 31.900 47 24.500z"/><path fill="#FBBC05" d="M10.500 28.600a14.500 14.500 0 0 1 0-9.200l-8-6.200a24 24 0 0 0 0 21.600z"/><path fill="#34A853" d="M24 48c6.500 0 11.900-2.100 15.900-5.800l-7.700-6c-2.200 1.400-4.900 2.300-8.200 2.300-6.300 0-11.600-4.200-13.500-9.900l-8 6.200C6.500 42.600 14.600 48 24 48z"/></svg>'; s.style.display = 'inline-flex'; return s; };
export function bottoneGoogle(dopo) {
  caricaGoogle().catch(() => {}); // pronta prima del tocco: Safari apre la finestra solo se non si aspetta
  const b = h('button.primario', { type: 'button', style: 'background:#fff;color:#1f1f1f;width:100%', onclick: async () => {
    b.disabled = true;
    try { const ok = await entra(); avviso(ok ? 'Collegato: i tuoi viaggi sono nel tuo Drive' : 'Collegato. Salvo appena possibile.'); mandaFoto(); if (dopo) dopo(); }
    catch (e) { avviso(e.message, { ms: 6000 }); }
    b.disabled = false;
  } }, G(), 'Entra con Google');
  return b;
}
function sezioneAccount(f) {
  if (!collegato()) return h('section.sezione', { style: 'margin-top:0' }, h('p.testo', cfg && cfg.daGithub ? 'I viaggi che stavano su GitHub sono su questo dispositivo. Entra con Google per tenerli nel tuo Drive.' : 'I viaggi sono solo su questo dispositivo. Entra con Google per ritrovarli ovunque: vanno in una cartella del tuo Drive e l\'app non vede nient\'altro.'),
    configurato() ? bottoneGoogle(() => f.ridisegna()) : h('p.piccolo-testo', 'L\'accesso con Google non è ancora attivo su questo sito.'));
  return h('section.sezione', { style: 'margin-top:0' }, h('div.voce', { style: 'padding:0' }, cfg.foto ? h('img', { src: cfg.foto, alt: '', width: 48, height: 48, referrerPolicy: 'no-referrer', style: 'border-radius:50%' }) : h('span.segno', icona('persona')), h('span.testi', h('b', cfg.nome || 'Il tuo account'), h('small', cfg.email || ''))),
    h('p.stato-drive', { role: 'status', 'data-stato': stato.s }, icona(stato.s === 'ok' ? 'nuvola_ok' : stato.s === 'attesa' ? 'nuvola_su' : 'nuvola_no', 22), h('span', stato.t, stato.s === 'ok' && quandoSalvato() ? tx`, alle ${new Date(quandoSalvato()).toLocaleTimeString(LOC, { hour: '2-digit', minute: '2-digit' })}. Si aggiorna da solo.` : null)),
    // il pulsante c'è solo se Google vuole la persona, o se qualcosa è andato storto
    !['accesso', 'errore'].includes(stato.s) ? null : h('div.righe-bottoni', bottone('.primario', 'nuvola', stato.s === 'accesso' ? 'Ricollega Drive' : 'Riprova', async () => { if (await sincronizzaConTocco()) { avviso('Tutto salvato nel tuo Drive'); mandaFoto(); } })));
}
// Quello che l'app non può fare, o che è da ricontrollare: sta in cima finché non si sistema
function sezioneOcchio() {
  const m = mezziDaVedere(), l = occhi().map((p) => [p.occhio, 'Attiva', () => rimedia(p)]);
  if (m) l.push([m.n ? (m.n === 1 ? 'Occhio: una tratta dei tuoi viaggi ha un mezzo impossibile.' : tx`Occhio: ${m.n} tratte dei tuoi viaggi hanno un mezzo impossibile.`) : 'Occhio: nei viaggi caricati da Google qualche mezzo può essere sbagliato. Adesso puoi correggerlo.', 'Controlla', () => apriRevisione()]);
  return l.length ? h('section.occhi', { 'aria-label': 'Da sistemare' }, l.map(([t, b, fai]) => h('div.occhio', { role: 'alert' }, icona('avviso', 24), h('p', t), h('button', { type: 'button', onclick: fai }, b)))) : null;
}
// C'è una versione nuova? Si guarda subito, senza un'altra schermata
async function cercaNuova(b) {
  if (versionePronta()) { apriNovita(); return; } b.disabled = true; avviso('Cerco una versione nuova…', { ms: 20000 }); const [r, a] = await Promise.all([cercaAggiornamenti(), cercaApp()]); b.disabled = false;
  if (a && r !== 'pronta') { avviso('C\'è una versione nuova dell\'app'); return; } if (r === 'pronta') { avviso('C\'è una versione nuova'); apriNovita(); } else avviso(r === 'ultima' ? 'Hai già l\'ultima versione' : 'Non riesco a controllare: guarda la connessione e riprova');
}
const interruttore = (t, v, fai) => h('label.interruttore', h('span', t), h('input', { type: 'checkbox', checked: v, onchange: (e) => fai(e.target.checked) }));
// Nome, paese, sfondo, lingua, suoni
// cosa: 'aspetto' o 'suoni'; niente, tutto insieme
export function apriPreferenze(cosa = '') {
  apriFoglio({ nome: 'preferenze', titolo: cosa === 'aspetto' ? 'Nome, sfondo e lingua' : cosa === 'suoni' ? 'Suoni e feste' : 'Aspetto, lingua e suoni', corpo: (c) => {
    const casa = h('select', { onchange: (e) => cambia({ t: 'casa', k: e.target.value }) }, h('option', { value: '' }, 'Non lo dico'), chiaviPaesi.map((k) => h('option', { value: k }, info(k).n))); casa.value = dati.casa;
    const lin = h('select', { onchange: (e) => cambiaLingua(e.target.value) }, h('option', { value: 'it' }, 'Italiano'), h('option', { value: 'en' }, 'English')); lin.value = LINGUA;
    const sf = h('select', { onchange: (e) => { scriviLS('gev.sfondo2', applicaSfondo(e.target.value)); } }, Object.entries(SFONDI).map(([k, [n]]) => h('option', { value: k }, n))); sf.value = sfondoScelto();
    metti(c, [cosa === 'suoni' ? null : [h('label.campo', h('span', 'Il tuo nome, per poster e viaggi condivisi'), h('input', { type: 'text', maxlength: 30, value: dati.nome, onchange: (e) => { if (e.target.value.trim() !== dati.nome) cambia({ t: 'nome', nome: e.target.value.trim() }); } })), h('label.campo', h('span', 'Dove vivi: non si ossida mai'), casa), h('label.campo', h('span', 'Sfondo'), sf), h('label.campo', h('span', 'Lingua'), lin)], cosa === 'aspetto' ? null : h('div', { style: 'margin-top:10px' }, interruttore('Feste sulla mappa', festeAccese(), accendiFeste), h('p.piccolo-testo', 'Capodanno, il drago cinese, Holi, Halloween, Diwali e le altre: ognuna si accende dove si festeggia, qui e sul widget.'), h('div.righe-bottoni', { style: 'margin-bottom:12px' }, bottone('.secondario', 'scintille', 'Prova i fuochi', () => { chiudiTutti(); provaFesta('capodanno'); }), bottone('.secondario', 'scintille', 'Prova il drago', () => { chiudiTutti(); provaFesta('drago'); })), h('label.campo', h('span', 'Prova le altre'), h('select', { onchange: (e) => { const v = e.target.value; if (v) { chiudiTutti(); provaFesta(v); } } }, h('option', { value: '' }, 'Scegli una festa'), elencoFeste().map(([k, n]) => h('option', { value: k }, n)))), interruttore('Suono mentre gratti', preferenze.suono, (v) => mettiPreferenza('suono', v)), navigator.vibrate ? interruttore('Vibrazione', preferenze.vibra, (v) => { mettiPreferenza('vibra', v); vibra(30); }) : null, interruttore('Proponi i posti nuovi quando apro l\'app', leggiLS('gev.posizione', false), (v) => { scriviLS('gev.posizione', v); if (v) import('./cronologia.js').then((m) => m.controllaPosizione(true)).catch(() => {}); }))]);
  } });
}
// Le impostazioni: gruppi con un titolo, una riga per ogni cosa, e a destra com'è adesso
const voce = (ico, t, val, fai) => h('button.imp', { type: 'button', onclick: fai }, icona(ico, 21), h('span', t), val ? (val instanceof Node ? val : h('em', val)) : null, icona('avanti', 15));
const gruppo = (t, ...l) => h('section.gruppo', h('h3', t), h('div.scatola', l));
export function apriAltro() {
  apriFoglio({ nome: 'altro', titolo: 'Profilo e impostazioni', corpo: (c, f) => {
    const a = app(), s = statoPermessi(), scelta = sceltaPosizione(), v = versioneMia(), nuova = versionePronta(), widget = window.__gevApp && window.__gevApp.widget, si = (x) => (x ? 'Accesi' : 'Spenti'), posto = (l) => apriPosizione({ solo: l }), orologi = h('em');
    if (a) import('./collega.js').then((m) => m.fonti()).then((l) => { if (l) orologi.textContent = [l.garmin ? 'Garmin' : '', l.salute ? dico('telefono') : ''].filter(Boolean).join(', '); }).catch(() => {});
    metti(c, [sezioneOcchio(), sezioneAccount(f),
      gruppo('Cosa registro', scelta ? h('div.imp.alta', h('div', icona('percorso', 21), h('span', 'Posizione'), h('button.testuale', { type: 'button', onclick: () => posto('segui') }, 'Dettagli')), scelta) : null,
        s && s.contapassi ? voce('scarpa', 'Passi e dislivello', si(s.passi), () => posto('passi')) : null, voce('collega', 'Orologio e salute', orologi, () => carica('./fonti.js', (m) => m.apriFonti())),
        voce('casa', 'Casa e lavoro', casaDetta(), () => posto('casa')), s && siPuo() ? voce('campana', 'Messaggi', si(s.precisoAvvisa !== false && s.notifiche), () => posto('messaggi')) : null),
      gruppo('Aspetto', voce('strati', 'Nome, sfondo e lingua', `${dico(SFONDI[sfondoScelto()] ? SFONDI[sfondoScelto()][0] : 'Nero')}, ${LINGUA === 'en' ? 'English' : 'italiano'}`, () => apriPreferenze('aspetto')), voce('suono', 'Suoni e feste', '', () => apriPreferenze('suoni')),
        widget ? voce('mondo', 'Widget sulla Home', '', apriWidget) : suAndroid() ? voce('mondo', 'Metti il mappamondo sulla Home', '', apriApp) : null),
      gruppo('I tuoi dati', voce('cronologia', 'Carica il file di Google Maps', '', () => carica('./cronologia.js', (m) => m.apriCronologia())), voce('matita', 'Correggi come ti sei mosso', '', () => apriRevisione()), voce('scarica', 'Scarica una copia', '', scaricaCopia), voce('copia', 'Ripristina da una copia', '', ripristina), voce('cestino', 'Cancella i percorsi', '', cancellaPercorsi)),
      gruppo('L\'app', nuova ? voce('aggiorna', 'Aggiorna l\'app', nuova.v || '', apriNovita) : voce('aggiorna', 'Cerca aggiornamenti', v ? tx`Hai la ${v.v}` : '', (e) => cercaNuova(e.currentTarget)), voce('stella', 'Novità', '', apriNovita), voce('cerca', 'Dove trovo cosa', '', () => carica('./funzioni.js', (m) => m.apriGuida())), voce('righe', 'Privacy e crediti', '', apriInformazioni)),
      collegato() ? h('div', { style: 'text-align:center;margin-top:18px' }, bottone('.testuale.pericolo', null, 'Esci da questo dispositivo', esciDaQui)) : null]);
  } });
}
// I widget che l'app sa mettere: li chiede il telefono, qui si sceglie quale
export function apriWidget() {
  const w = window.__gevApp && window.__gevApp.widget; if (!w) { if (suAndroid()) apriApp(); else avviso('I widget ci sono nell\'app Android, aggiornata all\'ultima versione', { ms: 6000 }); return; }
  apriFoglio({ nome: 'widget', titolo: 'Widget sulla Home', vivo: false, corpo: (c) => metti(c, [h('div.lista',
    riga('mondo', 'Il mappamondo', 'Gira da solo, con ora, meteo, passi e i tuoi paesi', () => w('globo')),
    riga('mappa', 'La mappa in tempo reale', 'In viaggio la strada del viaggio, gli altri giorni quella di oggi', () => w('mappa')),
    riga('strati', 'Grafica e velocità del mappamondo', 'E lo giri con il dito', () => w('stile'))),
    h('p.piccolo-testo', { style: 'margin-top:14px' }, 'Sul mappamondo ogni cosa si tocca: l\'ora apre l\'orologio, il tempo il meteo, i passi le tue attività.')]) });
}
function apriInformazioni() {
  apriFoglio({ nome: 'informazioni', titolo: 'Privacy e crediti', vivo: false, corpo: (c) => metti(c, [h('p.testo', 'I tuoi viaggi stanno su questo dispositivo e, se entri con Google, in una cartella del tuo Drive. Nessun altro li vede: nemmeno chi fa l\'app.'), h('p.testo', { style: 'margin-top:12px' }, h('a', { href: 'privacy.html' }, 'Privacy: dove finiscono i tuoi dati')), h('h4', { style: 'margin-top:22px' }, 'Da dove vengono mappe e dati'),
    h('p.piccolo-testo', 'Confini, fiumi e strade: Natural Earth. Ricerca dei posti: OpenStreetMap, GeoNames e, per i comuni italiani, Istat. Stazioni: Trainline (ODbL). Fermate della metro: OpenStreetMap (ODbL). Linee e orari: Transitous (transitous.org/sources). Numeri dei voli: adsbdb. Rotte dei voli: adsb.lol (ODbL). Meteo e quote delle città: Open-Meteo e Copernicus (CC BY 4.0). Mappe dei percorsi: OpenStreetMap. Dislivello e terreno in 3D: Mapterhorn (rilievi pubblici) e Terrain Tiles di Mapzen (SRTM, EU-DEM e altri). Strade in 3D: OpenFreeMap © OpenMapTiles, dati OpenStreetMap. Foto dall\'aereo: AGEA, basemap.at, PNOA, PDOK e Bayerische Vermessungsverwaltung (CC BY 4.0), swisstopo, IGN (Licence Ouverte), USGS. Foto dal satellite: Sentinel-2 cloudless di EOX (CC BY 4.0). Bandiere: Twemoji. Foto della Terra e rilievi: NASA. Carattere della carta antica: IM Fell English, di Igino Marini.')]) });
}
// ---------- I dati: quello che entra, quello che esce, quello che si cancella ----------
const scaricaCopia = () => scarica(new File([JSON.stringify(dati, null, 1)], `gratta-e-viaggia-${oggi()}.json`, { type: 'application/json' }));
function ripristina() {
  const imp = h('input', { type: 'file', accept: '.json,application/json', hidden: true, onchange: async (e) => {
    const file = e.target.files[0]; imp.remove(); if (!file) return;
    let d; try { const j = JSON.parse(await file.text()); if (!j || typeof j !== 'object' || !j.paesi) throw new Error('no'); d = normalizza(j); } catch (er) { avviso('Questo file non è una copia dei tuoi viaggi'); return; }
    const cosa = `${plurale(Object.keys(d.paesi).length, 'paese', 'paesi')} e ${plurale(d.posti.length, 'posto', 'posti')}`;
    if (haDati() && !await conferma({ titolo: 'Ripristinare la copia?', testo: tx`La copia contiene ${cosa} e prende il posto di quello che c'è adesso.`, si: 'Ripristina', pericolo: true })) return;
    const an = cambiaAnnullabile({ t: 'tutto', dati: d }); avviso(tx`Ripristinati ${cosa}`, { azione: 'Annulla', fai: an });
  } }); document.body.append(imp); imp.click();
}
async function cancellaPercorsi() {
  const n = await quantiPercorsi(); if (!n && !(await percorsiNelDrive()).length) { avviso('Non ho nessun percorso salvato'); return; }
  if (await conferma({ titolo: 'Cancellare i percorsi?', testo: n ? tx`Spariscono le strade di ${plurale(n, 'giorno', 'giorni')} da questo dispositivo e dal tuo Drive. Viaggi, spostamenti e chilometri restano.` : 'Spariscono le strade salvate nel tuo Drive. Viaggi, spostamenti e chilometri restano.', si: 'Cancella', pericolo: true })) { await svuotaPercorsi(true); avviso('Percorsi cancellati'); }
}
async function esciDaQui() {
  if (coda.length) await sincronizza();
  if (!await conferma({ titolo: 'Uscire?', testo: coda.length ? tx`${plurale(coda.length, 'modifica non è ancora salvata', 'modifiche non sono ancora salvate')} su Drive e ${coda.length === 1 ? 'andrà persa' : 'andranno perse'}.` : 'I viaggi restano nel tuo Drive e spariscono da questo dispositivo.', si: 'Esci', pericolo: true })) return;
  esci(); await svuotaFoto(); await svuotaPercorsi(); await svuotaSalute(); await svuotaArchivio(); azzera(); chiudiTutti(); mettiCfg({ modo: 'locale' });
}
