// Tutto quello che l'app sa fare, in un elenco solo: la ricerca in alto lo usa per portarci in un tocco, e «Dove trovo cosa» lo mostra per intero.
import { dico, LINGUA } from './lingua.js';
import { semplifica, oggi } from './base.js';
import { h, metti, apriFoglio, chiudiTutti, avviso } from './fogli.js';
import { icona } from './icone.js';

const da = (f, fn) => () => import(`./${f}.js`).then(fn).catch(() => avviso('Non riesco a caricare questa parte: controlla la connessione'));
const anno = () => import('./ricordi.js').then((m) => m.anniConDati()[0] || '');
// [icona, nome, dove sta, altre parole con cui la si cerca (italiano e inglese), cosa fa]
export const FUNZIONI = {
  Viaggi: [
    ['piu', 'Aggiungi un viaggio già fatto', 'Viaggi, in alto a destra', 'nuovo creare vecchio passato new trip add past', da('componi', (m) => m.apriComponi())],
    ['calendario', 'Un viaggio da fare', 'Viaggi, Da fare', 'futuro programma conto alla rovescia partenza plan future countdown', da('viaggi', (m) => m.apriViaggi({ parte: 'fare' }))],
    ['casa', 'Il viaggio è finito', 'Nel viaggio in corso', 'chiudere terminare fine ritorno tornato casa end finish close over', da('viaggi', (m) => { const v = m.viaggioInCorso(); if (v) m.apriViaggio(v.id); else { m.apriViaggi(); avviso('Adesso non c\'è nessun viaggio aperto'); } })],
    ['cronologia', 'Ora di partenza e di ritorno', 'Nella pagina di ogni viaggio, sotto la foto', 'quando comincia finisce orario confini start end time', da('viaggi', (m) => m.apriViaggi())],
    ['persone', 'Con chi viaggi', 'Viaggi, Con chi', 'amici compagni persone friends people companions', da('viaggi', (m) => m.apriViaggi({ parte: 'persone' }))],
    ['matita', 'Correggi mezzi e tratte', 'Attività, Uscite, Fra città', 'treno auto aereo sbagliato mezzo dividere unire train car plane wrong fix split', da('tratte', (m) => m.apriRevisione())]],
  Attività: [
    ['attivita', 'La giornata di oggi', 'Attività, Giorno', 'oggi strada percorso mappa passi today route steps', da('attivita', (m) => m.apriAttivita({ periodo: 'giorno', giorno: oggi() }))],
    ['scarpa', 'Passi e chilometri, settimana per settimana', 'Attività, Andamento', 'mese anno grafico media camminare statistiche week month year chart average', da('attivita', (m) => m.apriAttivita({ periodo: 'settimana' }))],
    ['vetta', 'Trekking, corse e camminate', 'Attività, Uscite', 'allenamenti sport bici montagna strava hike run walk ride workout', da('attivita', (m) => m.apriAttivita({ parte: 'uscite' }))],
    ['vetta', 'I trekking', 'Viaggi, Trekking', 'montagna escursioni camminate hiking trek mountains hikes', da('viaggi', (m) => m.apriViaggi({ parte: 'trekking' }))],
    ['etichetta', 'Etichette per i viaggi', 'Viaggi, Ricordi di un viaggio', 'raccolta contenitore gruppo label tag collection cartella danubio', da('raccolte', (m) => m.scegliViaggi(''))],
    ['percorso', 'Le giornate fuori', 'Viaggi, In giornata', 'gite in giornata toccata e fuga andata ritorno day trip giornaliere', da('viaggi', (m) => m.apriViaggi({ parte: 'giornata' }))],
    ['vetta', 'Un viaggio in 3D', 'Viaggi: apri un viaggio, «In 3D»', 'volo animazione auto macchina strada treno film video flyover drive trip car', da('viaggi', (m) => m.apriViaggi())],
    ['vetta', 'Il percorso in 3D', 'Attività, Uscite: apri un\'uscita', 'volo animazione montagne trekking video strava relive flyover terrain mountains', da('attivita', (m) => m.apriAttivita({ parte: 'uscite' }))],
    ['cuore', 'Battito, sonno e recupero', 'Attività, Salute', 'salute hrv body battery stress health sleep heart', da('attivita', (m) => m.apriAttivita({ parte: 'salute' }))],
    ['percorso', 'Gli spostamenti da una città all\'altra', 'Attività, Uscite, Fra città', 'giri anno trasferte trips between cities', da('giri', (m) => m.apriGiri())],
    ['aereo', 'Aggiungi un volo', 'Il pulsante dorato in basso', 'numero volo aereo compagnia ryanair easyjet aeroporto flight number plane airline add', da('voli', (m) => m.apriVolo({}))],
    ['aereo', 'I tuoi voli', 'Attività, Uscite, Voli', 'aereo decollo atterraggio quota rotta flights takeoff landing altitude', da('voli', (m) => m.apriVoli())],
    ['aereo', 'La rotta vera dei voli', 'Attività, Uscite, Voli', 'strada aereo radar quota velocità decollo flight route path altitude', da('voli', (m) => m.apriVoli())],
    ['collega', 'Collega Garmin, Samsung, Strava', 'Attività, il pulsante in alto', 'orologio fitbit xiaomi oura huawei google fit connessione salute watch connect health', da('fonti', (m) => m.apriFonti())]],
  Ricordi: [
    ['ricordi', 'Il racconto dell\'anno', 'Ricordi, Anno per anno', 'wrapped riepilogo storia condividere instagram recap story', () => anno().then((a) => da('riepilogo', (m) => m.apriRiepilogo(a))())],
    ['video', 'Il film dell\'anno', 'Ricordi, Anno per anno', 'video reel spostamenti satellite movie', () => anno().then((a) => da('film', (m) => m.apriFilm({ anno: a }))())],
    ['filtro', 'Scegli cosa mettere nel film', 'Ricordi, sotto il film', 'togliere escludere selezionare spostamenti choose exclude select movie', () => anno().then((a) => da('montaggio', (m) => m.apriMontaggio({ anno: a }, () => import('./film.js').then((q) => q.apriFilm({ anno: a })), true))())],
    ['filtro', 'Scegli cosa mettere nel 3D', 'Viaggi, apri un viaggio, In 3D', 'togliere escludere selezionare chilometri spostamenti video choose exclude select kilometres trip', da('viaggi', (m) => m.apriViaggi())],
    ['stella', 'Traguardi e continenti', 'Ricordi, Traguardi', 'obiettivi premi medaglie goals achievements', da('ricordi', (m) => m.apriRicordi({ parte: 'traguardi' }))],
    ['monete', 'La collezione di metalli', 'Ricordi, Collezione', 'oro argento platino legenda gold silver metals legend', da('ricordi', (m) => m.apriRicordi({ parte: 'collezione' }))],
    ['quadro', 'Poster da stampare', 'Ricordi, Da stampare e condividere', 'stampa quadro cornice print frame', da('poster', (m) => m.apriPoster())],
    ['condividi', 'Manda la tua mappa a un amico', 'Ricordi, Da stampare e condividere', 'confronto link share compare', da('viaggi', (m) => m.mandaMappa())]],
  Mappa: [
    ['strati', 'Cambia stile: globo, satellite, carta antica', 'Sulla mappa, il pulsante a destra', 'vista mondo 3d terra tema style globe antique', () => { chiudiTutti(); da('vedute', (m) => m.apriVedute())(); }],
    ['monete', 'Gratta un paese o una regione', 'Il pulsante dorato in basso', 'aggiungere paese scratch country add', da('schede', (m) => m.apriCerca())]],
  Impostazioni: [
    ['percorso', 'Posizione e percorso preciso', 'Profilo', 'gps registrare traccia batteria permessi location tracking battery', da('posizione', (m) => m.apriPosizione({ solo: 'segui' }))],
    ['casa', 'La tua città e il lavoro', 'Profilo, Posizione', 'abito vivo trasloco ufficio home work moved', da('posizione', (m) => m.apriPosizione({ solo: 'casa' }))],
    ['mondo', 'Widget sulla schermata Home', 'Profilo', 'mappamondo mappa tempo reale orologio widget home screen', da('altro', (m) => m.apriWidget())],
    ['scintille', 'Feste sulla mappa', 'Profilo, Aspetto', 'capodanno fuochi drago cinese holi halloween diwali fireworks new year', da('altro', (m) => m.apriPreferenze('suoni'))],
    ['strati', 'Lingua, sfondo e suoni', 'Profilo, Aspetto', 'inglese italiano tema scuro nome language english theme sound', da('altro', (m) => m.apriPreferenze())],
    ['cronologia', 'Il file degli Spostamenti di Google', 'Profilo, I tuoi dati', 'importare maps timeline takeout caricare import', da('cronologia', (m) => m.apriCronologia())],
    ['copia', 'Copia, ripristina o cancella i dati', 'Profilo, I tuoi dati', 'backup uscire esportare json export delete sign out', da('altro', (m) => m.apriAltro())],
    ['aggiorna', 'Aggiornamenti e novità', 'Profilo, Versione', 'versione aggiornare update version news', da('aggiornamenti', (m) => m.apriNovita())]],
};
const tutte = () => Object.entries(FUNZIONI).flatMap(([s, l]) => l.map((q) => ({ s, q })));
const voceF = ({ q: [ico, t, dove, , fai] }) => h('button.voce', { type: 'button', onclick: fai }, h('span.segno', icona(ico)), h('span.testi', h('b', t), h('small', dove)), icona('avanti', 18));
// Le funzioni che rispondono a quelle parole: tutte le parole scritte devono trovarsi nel nome o fra i sinonimi
export function cercaFunzioni(testo, max = 4) {
  const p = semplifica(testo).split(/\s+/).filter((x) => x.length > 1); if (!p.length || (p.length === 1 && p[0].length < 3)) return [];
  return tutte().map((x) => { const nome = semplifica(`${dico(x.q[1])} ${LINGUA === 'en' ? '' : x.q[1]}`).split(/[^a-z0-9]+/), altre = semplifica(`${x.q[3]} ${dico(x.s)}`).split(/[^a-z0-9]+/); let v = 0; for (const w of p) { if (nome.some((n) => n.startsWith(w))) v += 2; else if (altre.some((n) => n.startsWith(w))) v += 1; else return null; } return { x, v }; }).filter(Boolean).sort((a, b) => b.v - a.v).slice(0, max).map(({ x }) => voceF(x));
}
export function apriGuida() {
  apriFoglio({ nome: 'guida', classe: 'alto', titolo: 'Dove trovo cosa', vivo: false, corpo: (c) => {
    const lista = h('div', { 'aria-live': 'polite' }), campo = h('input', { type: 'search', placeholder: 'Cosa vuoi fare?', 'aria-label': 'Cosa vuoi fare?', autocomplete: 'off', oninput: () => vedi() });
    const SPIEGA = { Viaggi: 'Da quando esci di casa a quando ci torni, uno per uno.', Attività: 'Quello che fai ogni giorno, viaggio o non viaggio.', Ricordi: 'Da riguardare, stampare e mandare.', Mappa: 'Dove sei stato, da grattare.', Impostazioni: 'Il cerchio in alto a destra.' };
    function vedi() { const t = campo.value.trim(), l = t ? cercaFunzioni(t, 12) : null; metti((lista.replaceChildren(), lista), l ? [l.length ? h('div.lista', { style: 'margin-top:12px' }, l) : h('p.vuoto', 'Non lo trovo: prova con un\'altra parola.')] : Object.entries(FUNZIONI).map(([s, v]) => h('section.sezione', h('h3', s), h('p.piccolo-testo', SPIEGA[s]), h('div.lista', v.map((q) => voceF({ s, q })))))); }
    metti(c, [h('div', { style: 'position:sticky;top:-4px;background:var(--piano);padding:4px 0 8px;z-index:1' }, campo), lista]); vedi();
  } });
}
