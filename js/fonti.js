// La schermata delle fonti: si collega una volta, poi scarica da sola. Lo storico da file resta in fondo, per chi non ha l'app.
import { dico, tx } from './lingua.js';
import { ascolta, plurale } from './base.js';
import { h, metti, bottone, apriFoglio, chiudiFoglio, avviso, conferma } from './fogli.js';
import { icona } from './icone.js';
import { app } from './diario.js';
import { fonti, puoCollegare, scaricaFonti, inCorso, cosaNonVa, ultimaVolta, memoria, apriStrade } from './collega.js';
import { haSalute, svuotaSalute, caricaSalute } from './salute.js';

// I marchi, come li cerca la gente. come: dove si accende l'invio a Connessione Salute, dentro la loro app
const COMUNE = 'Nelle sue impostazioni cerca «Connessione Salute» e consenti tutto.';
const MARCHI = [
  { n: 'Samsung Health', col: '#2f6bff', app: ['com.sec.android.app.shealth'], come: 'Nelle impostazioni di Samsung Health apri «Connessione Salute» e consenti tutto.' },
  { n: 'Strava', col: '#fc5200', app: ['com.strava'], come: 'Scheda «Tu», l\'ingranaggio, «Gestisci app e dispositivi», «Connessione Salute». Manda tempo, distanza e calorie.' },
  { n: 'Google Health e Fitbit', col: '#12a5a5', app: ['com.fitbit.FitbitMobile', 'com.google.android.apps.fitness'], come: COMUNE },
  { n: 'Xiaomi e Amazfit', col: '#ff7a1a', app: ['com.mi.health', 'com.xiaomi.wearable', 'com.huami.watch.hmwatchmanager'], come: COMUNE },
  { n: 'OPPO e OnePlus', col: '#1f9d55', app: ['com.heytap.health.international'], come: COMUNE },
  { n: 'Oura', col: '#8c8f98', app: ['com.ouraring.oura'], come: COMUNE },
  { n: 'Polar', col: '#d5122e', app: ['fi.polar.polarflow'], come: COMUNE },
  { n: 'Suunto', col: '#4b5563', app: ['com.stt.android.suunto'], come: COMUNE },
  { n: 'Coros', col: '#e23b3b', app: ['com.yf.smart.coros.dist'], come: COMUNE },
  { n: 'Withings', col: '#5a6472', app: ['com.withings.wiscale2'], come: COMUNE },
  { n: 'Whoop', col: '#3a3f47', app: ['com.whoop.android'], come: COMUNE },
  { n: 'Huawei', col: '#c7000b', app: ['com.huawei.health', 'nl.appyhapps.healthsync'], come: 'Huawei Health non parla con le altre app: serve un ponte, come Health Sync, e poi arriva tutto.' },
];
const NO = { chiave: 'Garmin non accetta più la chiave: è scaduta o l\'hai cancellata. Creane una nuova.', piano: 'Garmin mi chiede di rallentare: riprovo da solo più tardi.', rete: 'Non sono riuscito a parlare con Garmin: riprovo alla prossima apertura.' };
export function apriFonti() {
  let s = null, fa = '', lascia = null; const st = h('p.piccolo-testo', { role: 'status', 'aria-live': 'polite', style: 'margin-top:10px' });
  const scarica = async (f) => { if (inCorso()) { fa = dico('Sto già scaricando…'); } else fa = dico('Comincio…'); f.ridisegna(); try { const n = await scaricaFonti({ tutto: true, avanti: (t) => { fa = t; st.textContent = t; } }); const no = cosaNonVa(); fa = ''; avviso(no ? NO[no] || NO.rete : n ? tx`Fatto: ${plurale(n, 'attività nuova', 'attività nuove')}` : 'Tutto aggiornato', { ms: 6000 }); } catch (e) { console.warn(e); fa = ''; avviso('Non sono riuscito a scaricare: riprova tra poco'); } if (!f.chiuso) f.ridisegna(); };
  apriFoglio({ nome: 'fonti', titolo: 'Orologio e app', sotto: 'Si collegano una volta, poi scaricano da sole', vivo: false, alChiudere: () => { if (lascia) lascia(); }, corpo: (c, f) => {
    if (!lascia) lascia = ascolta('fonti', () => { if (!f.chiuso && !fa) f.ridisegna(); }); const a = app(); st.textContent = fa;
    const file = h('div.lista', { style: 'margin-top:18px' }, h('button.voce', { type: 'button', onclick: () => import('./orologio.js').then((m) => m.apriOrologio()) }, h('span.segno', icona('cronologia')), h('span.testi', h('b', 'Attività e vecchio archivio'), h('small', 'Quelle già dentro, e lo storico da un file')), icona('avanti', 18)));
    if (!puoCollegare()) { metti(c, [h('p.testo', a ? 'Aggiorna l\'app Android: dalla 2.17 Garmin, Samsung, Strava e le altre si collegano da qui.' : 'Il collegamento lo fa l\'app Android, che può leggere le app della salute del telefono. Quello che scarica lo ritrovi anche qui, se entri con lo stesso account.'), a && a.cerca ? h('div.righe-bottoni', bottone('.primario', 'aggiorna', 'Aggiorna l\'app', () => a.cerca())) : null, file]); return; }
    if (!s) { fonti().then((q) => { s = q; if (!f.chiuso) f.ridisegna(); }); metti(c, [h('p.vuoto', 'Guardo…')]); return; }
    const m = memoria(), arriva = (z) => { const v = memoria().salute.app; return z.app.some((p) => p in v); }, c_e = (z) => z.app.some((p) => s.installate.includes(p)), rifai = async () => { s = await fonti(); if (!f.chiuso) f.ridisegna(); };
    const permesso = async () => { const r = await a.salute.collega().catch(() => null); if (r && r.bloccato) avviso('Android non me lo fa più chiedere: aprilo dalle impostazioni', { azione: 'Apri', fai: () => a.salute.apri(), ms: 12000 }); await rifai(); return s.salute; };
    const collega = async (z) => { const era = s.salute; if (!era && !(await permesso())) return; const n = scarica(f); if (!era) await n; if (!f.chiuso && !arriva(z)) apriMarchio(z); };
    const riga = (z, si, sotto, tasto, fai) => h('div.marchio' + (si ? '.collegato' : ''), h('span.sigla', { style: `background:${z.col}`, 'aria-hidden': 'true' }, z.n[0]), h('div', h('b', z.n), h('small', sotto)), si ? h('button.fatta', { type: 'button', 'aria-label': tx`${z.n}: collegato`, onclick: fai }, icona('fatto', 18)) : h('button.collega', { type: 'button', onclick: fai }, tasto));
    const garmin = riga({ n: 'Garmin', col: '#0b7cc1' }, s.garmin, s.garmin ? (cosaNonVa() ? NO[cosaNonVa()] || NO.rete : 'Collegato: attività, strada, battito, sonno, HRV, Body Battery') : 'Attività con la strada, battito, sonno, HRV, Body Battery', 'Accedi', () => apriGarmin(rifai, () => scarica(f)));
    const tutti = MARCHI.slice().sort((x, y) => arriva(y) - arriva(x) || c_e(y) - c_e(x)), su = tutti.filter((z) => c_e(z) || arriva(z)), altri = tutti.filter((z) => !su.includes(z)), una = (z) => riga(z, s.salute && arriva(z), !s.puo ? 'Serve Android 14 o più nuovo' : s.salute && arriva(z) ? 'Collegato' : c_e(z) ? (s.salute ? 'Accendi l\'invio nella sua app' : 'È su questo telefono') : 'Non è su questo telefono', 'Collega', () => (s.salute && arriva(z) ? apriMarchio(z) : collega(z)));
    const strade = s.salute && m.salute.strade.length && !s.strade ? h('section.fonte', h('p.piccolo-testo', 'Alcuni allenamenti hanno la strada, ma Android vuole il tuo sì a parte: scegli «Consenti sempre».'), h('div.righe-bottoni', bottone('.secondario', 'percorso', 'Consenti i percorsi', async () => { const ok = await apriStrade().catch(() => false); if (ok) scarica(f); else avviso('Scegli «Consenti sempre», così non te lo richiede per ognuno'); await rifai(); }))) : null;
    metti(c, [h('div.marchi', garmin, su.map(una)), altri.length ? h('details.come', { open: !su.length }, h('summary', h('b', su.length ? 'Altri orologi e app' : 'Tutti gli orologi e le app'), icona('giu', 18)), h('div.marchi', altri.map(una))) : null, s.salute && s.mancano ? h('div', { style: 'margin-top:10px' }, bottone('.testuale', null, 'Dai i permessi che mancano', permesso)) : null, strade, s.salute || s.garmin ? h('div', { style: 'margin-top:18px' }, h('div.righe-bottoni', bottone('.primario', 'aggiorna', fa ? 'Scarico…' : 'Scarica adesso', () => scarica(f), fa ? { disabled: true } : {})), st, !fa && ultimaVolta() ? h('p.piccolo-testo', tx`Ultimo scarico: ${ultimaVolta()}. Poi da solo, a ogni apertura.`) : null) : null, file,
      haSalute() ? h('div', { style: 'margin-top:14px' }, bottone('.testuale.pericolo', null, 'Cancella i dati di salute', async () => { if (await conferma({ titolo: 'Cancellare i dati di salute?', testo: 'Battito, sonno e recupero, da qui e dal tuo Drive. Le attività restano.', si: 'Cancella', pericolo: true })) { await svuotaSalute(true); avviso('Dati di salute cancellati'); f.ridisegna(); } })) : null,
      h('p.piccolo-testo', { style: 'margin-top:18px' }, 'I dati stanno su questo telefono e nel tuo Drive, se sei entrato con Google. Mai nei viaggi e nei link che condividi.')]);
  } }); caricaSalute().catch(() => {});
}
// Un marchio: cosa manca perché mandi i dati, e il pulsante che apre la sua app
function apriMarchio(z) {
  const a = app(); apriFoglio({ nome: 'marchio', titolo: z.n, vivo: false, corpo: (c, f) => { metti(c, [h('p.testo', 'Il permesso c\'è. Ora manca solo che la sua app mandi i dati: si accende una volta.'), h('p.testo', { style: 'margin-top:10px' }, z.come), h('div.righe-bottoni', bottone('.primario', 'via', tx`Apri ${z.n}`, async () => { for (const p of z.app) { const ok = await a.salute.app(p).then(() => true, () => false); if (ok) { chiudiFoglio(f); return; } } avviso(tx`${z.n} non è su questo telefono`); }), bottone('.secondario', null, 'Vedi cosa arriva', () => a.salute.apri()))]); } });
}
// Garmin: si entra dal suo sito, e la chiave copiata l'app la trova da sola al ritorno
function apriGarmin(rifai, scarica) {
  const a = app(); let s = null; const fine = async (r) => { await rifai(); if (r && r.collegato) { chiudiFoglio(foglio); scarica(); } };
  const foglio = apriFoglio({ nome: 'garmin', titolo: 'Garmin', vivo: false, corpo: (c, f) => {
    if (!s) { fonti().then((q) => { s = q; if (!f.chiuso) f.ridisegna(); }); metti(c, [h('p.vuoto', 'Guardo…')]); return; }
    if (s.garmin && !cosaNonVa()) { metti(c, [h('p.testo', 'Collegato. Scarico da solo, a ogni apertura.'), h('div.righe-bottoni', bottone('.secondario', null, 'Rinnova l\'accesso', () => a.garmin.accedi().then(fine, () => {})), bottone('.testuale.pericolo', null, 'Scollega', async () => { if (await conferma({ titolo: 'Scollegare Garmin?', testo: 'La chiave si cancella da questo telefono. Quello che è già arrivato resta.', si: 'Scollega' })) { await a.garmin.togli(); await rifai(); chiudiFoglio(f); } }))]); return; }
    metti(c, [cosaNonVa() ? h('p.testo.attenzione', NO[cosaNonVa()] || NO.rete) : null, h('ol.passi', h('li', 'Entra col tuo account Garmin'), h('li', 'Tocca «Create Key», scegli un anno, e copia la chiave'), h('li', 'Torna qui: la trovo io')), h('div.righe-bottoni', bottone('.primario', 'via', 'Accedi a Garmin', () => a.garmin.accedi().then(fine, () => {})), bottone('.testuale', null, 'Ho già la chiave', () => a.garmin.collega().then(fine, () => {}))), h('p.piccolo-testo', { style: 'margin-top:16px' }, 'La chiave è come un pass che Garmin dà a te: legge soltanto, resta cifrata su questo telefono e dura al massimo un anno.')]);
  } });
}
