// Accesso con Google e salvataggio nel Drive di chi usa l'app.
// Permesso chiesto: «drive.file», cioè solo i file che l'app crea. Il resto del Drive è invisibile.
import { dico, tx } from './lingua.js';
import { leggiLS, scriviLS, avvisa, pausa } from './base.js';
import { cfg, mettiCfg, base, coda, dati, conCoda, normalizza, nuovaBase, vuoto, haDati, cambia } from './dati.js';
import { GOOGLE_CLIENT_ID, SERVIZIO_RINNOVO } from './config.js';

const PERMESSO = 'https://www.googleapis.com/auth/drive.file';
const API = 'https://www.googleapis.com/drive/v3', CARICA = 'https://www.googleapis.com/upload/drive/v3';
const LT = 'gev.permesso', LD = 'gev.drive';
export const configurato = () => !!GOOGLE_CLIENT_ID;
export const collegato = () => !!cfg && cfg.modo === 'drive';
export let stato = { s: 'locale', t: 'Solo su questo dispositivo' };
function metti(s, t) { stato = { s, t }; avvisa('stato', stato); }
class Errore extends Error { constructor(codice, testo) { super(testo || codice); this.codice = codice; } }

// ---------- Permesso ----------
let permesso = null; // { t, scade }
const valido = () => { if (!permesso) permesso = leggiLS(LT, null); return permesso && permesso.scade > Date.now() + 60000 ? permesso.t : ''; };
function tieni(t, secondi) { permesso = { t, scade: Date.now() + (secondi || 3600) * 1000 }; scriviLS(LT, permesso); return t; }
let libreria = null;
export function caricaGoogle() {
  if (!libreria) libreria = new Promise((ok, ko) => {
    if (window.google && google.accounts && google.accounts.oauth2) { ok(); return; }
    const s = document.createElement('script'); s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = () => ok(); s.onerror = () => { libreria = null; s.remove(); ko(new Errore('rete', 'Non riesco a raggiungere Google: controlla la connessione.')); };
    document.head.append(s);
  });
  return libreria;
}
let richiesta = null;
// Va chiamata da un tocco: il browser apre la finestra di Google solo così.
function chiediPermesso(primaVolta) {
  if (richiesta) return richiesta;
  richiesta = (async () => {
    await caricaGoogle();
    const hint = cfg && cfg.email ? cfg.email : undefined;
    const r = await new Promise((ok, ko) => {
      const errore = (e) => ko(new Errore(e && e.type === 'popup_failed_to_open' ? 'bloccata' : 'annullato', e && e.type === 'popup_failed_to_open' ? 'Il browser ha bloccato la finestra di Google: tocca di nuovo «Salva su Drive».' : 'Accesso annullato.'));
      const opz = { client_id: GOOGLE_CLIENT_ID, scope: PERMESSO, login_hint: hint, error_callback: errore };
      if (SERVIZIO_RINNOVO) google.accounts.oauth2.initCodeClient({ ...opz, ux_mode: 'popup', callback: (x) => (x.code ? ok(x) : errore()) }).requestCode();
      else google.accounts.oauth2.initTokenClient({ ...opz, prompt: primaVolta ? 'select_account' : '', callback: (x) => (x.access_token ? ok(x) : errore()) }).requestAccessToken();
    });
    if (r.scope && !r.scope.split(' ').includes(PERMESSO)) throw new Errore('permesso', 'Serve il permesso di salvare i file dell\'app nel tuo Drive: riprova e lascia la spunta.');
    if (r.access_token) return tieni(r.access_token, +r.expires_in);
    const s = await servizio({ azione: 'scambia', codice: r.code });
    if (s.rinnovo) scriviLS('gev.rinnovo', s.rinnovo);
    return tieni(s.permesso, s.durata);
  })().finally(() => { richiesta = null; });
  return richiesta;
}
async function servizio(corpo) {
  const r = await fetch(SERVIZIO_RINNOVO, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  if (r.status === 401) { scriviLS('gev.rinnovo', null); throw new Errore('accesso'); }
  if (!r.ok) throw new Errore('rete');
  return r.json();
}
async function permessoSilenzioso() {
  const t = valido();
  if (t) return t;
  const r = SERVIZIO_RINNOVO && leggiLS('gev.rinnovo', null);
  if (!r) throw new Errore('accesso');
  const s = await servizio({ azione: 'rinnova', rinnovo: r });
  return tieni(s.permesso, s.durata);
}

// ---------- Drive ----------
async function drive(url, opz = {}, ritenta = 2) {
  const t = await permessoSilenzioso();
  let r;
  try { r = await fetch(url, { ...opz, headers: { ...(opz.headers || {}), Authorization: 'Bearer ' + t }, cache: 'no-store' }); }
  catch (e) { throw new Errore('rete'); }
  if (r.status === 401) { permesso = null; scriviLS(LT, null); throw new Errore('accesso'); }
  if ((r.status === 429 || r.status >= 500) && ritenta) { await pausa(700 * (3 - ritenta)); return drive(url, opz, ritenta - 1); }
  if (!r.ok) {
    const j = await r.json().catch(() => ({})), m = (j.error && j.error.errors && j.error.errors[0] && j.error.errors[0].reason) || '';
    if (/rateLimit/i.test(m) && ritenta) { await pausa(1200); return drive(url, opz, ritenta - 1); }
    throw new Errore(r.status === 404 ? 'manca' : m === 'storageQuotaExceeded' ? 'pieno' : 'http', tx`Google Drive risponde ${r.status}${m ? ' (' + m + ')' : ''}`);
  }
  return r;
}
const j = (r) => r.json();
const cerca = (tipo) => drive(`${API}/files?` + new URLSearchParams({ q: `appProperties has { key='gev' and value='${tipo}' } and trashed = false`, orderBy: 'createdTime', fields: 'files(id,version)', pageSize: '20', spaces: 'drive' })).then(j).then((r) => r.files || []);
function corpoMisto(meta, contenuto, tipo) {
  const l = 'gev' + Math.random().toString(36).slice(2);
  return { body: new Blob([`--${l}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n--${l}\r\nContent-Type: ${tipo}\r\n\r\n`, contenuto, `\r\n--${l}--`]), headers: { 'Content-Type': `multipart/related; boundary=${l}` } };
}
let ids = leggiLS(LD, {}) || {};
const tieniIds = () => scriviLS(LD, ids);
async function cartella() {
  if (ids.cartella) return ids.cartella;
  const [c] = await cerca('cartella');
  ids.cartella = c ? c.id : (await drive(`${API}/files?fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Gratta & Viaggia', mimeType: 'application/vnd.google-apps.folder', appProperties: { gev: 'cartella' } }) }).then(j)).id;
  tieniIds();
  return ids.cartella;
}
const scaricaTesto = (id) => drive(`${API}/files/${id}?alt=media`).then((r) => r.text());
const apriJson = (t) => { try { return JSON.parse(t); } catch (e) { throw new Errore('rotto', 'Il file dei viaggi nel tuo Drive non si legge. Non lo tocco: puoi ripristinare una versione precedente da Drive.'); } };
// Legge i dati dal Drive. Se due dispositivi hanno creato due file, li unisce nel primo.
async function leggiRemoto() {
  if (ids.file) {
    try {
      const m = await drive(`${API}/files/${ids.file}?fields=version,trashed`).then(j);
      if (m.trashed) throw new Errore('manca');
      if (m.version === ids.versione && ids.letto) return { d: base, uguale: true };
      const d = normalizza(apriJson(await scaricaTesto(ids.file)));
      ids.versione = m.version; ids.letto = true;
      return { d };
    } catch (e) { if (e.codice !== 'manca') throw e; ids = {}; tieniIds(); }
  }
  const l = await cerca('dati');
  if (!l.length) return { d: null };
  let d = normalizza(apriJson(await scaricaTesto(l[0].id)));
  for (const f of l.slice(1)) {
    d = conCoda(d, [{ t: 'unisci', dati: apriJson(await scaricaTesto(f.id)) }]);
    ids.daCestinare = [...(ids.daCestinare || []), f.id];
  }
  ids.file = l[0].id; ids.versione = l[0].version; ids.letto = true;
  return { d, sporco: l.length > 1 };
}
async function scriviRemoto(d) {
  const testo = new Blob([JSON.stringify(d, null, 1)], { type: 'application/json' });
  if (ids.file) {
    const m = await drive(`${CARICA}/files/${ids.file}?uploadType=media&fields=version`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: testo }).then(j);
    ids.versione = m.version;
  } else {
    const c = corpoMisto({ name: 'viaggi.json', parents: [await cartella()], appProperties: { gev: 'dati' } }, testo, 'application/json');
    const m = await drive(`${CARICA}/files?uploadType=multipart&fields=id,version`, { method: 'POST', ...c }).then(j);
    ids.file = m.id; ids.versione = m.version;
  }
  ids.letto = true;
  while (ids.daCestinare && ids.daCestinare.length) { const id = ids.daCestinare.pop(); await drive(`${API}/files/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) }).catch(() => {}); }
  tieniIds();
}

// ---------- Sincronizzazione ----------
let inCorso = null, timer = 0, ultima = 0, daRifare = false, recenti = [];
const diversi = (a, b) => JSON.stringify({ ...a, aggiornato: 0 }) !== JSON.stringify({ ...b, aggiornato: 0 });
const spiega = (e) => {
  const n = coda.length, attesa = n ? (n === 1 ? ' Una modifica in attesa.' : tx` ${n} modifiche in attesa.`) : '';
  if (e.codice === 'accesso') caricaGoogle().catch(() => {}); // servirà al prossimo tocco
  if (e.codice === 'accesso') metti('accesso', n ? dico('Da salvare su Drive.') + attesa : 'Tocca per aggiornare da Drive.');
  else if (e.codice === 'rete') metti('offline', dico('Senza rete.') + (attesa || dico(' Uso i dati di questo dispositivo.')));
  else if (e.codice === 'pieno') metti('errore', dico('Il tuo Drive è pieno: libera spazio per salvare.') + attesa);
  else metti('errore', (e.message || dico('Qualcosa non ha funzionato.')) + attesa);
};
export function sincronizza() {
  if (!collegato()) { metti('locale', 'Solo su questo dispositivo'); return Promise.resolve(false); }
  if (inCorso) { daRifare = true; return inCorso; }
  clearTimeout(timer);
  inCorso = (async () => {
    if (coda.length || stato.s !== 'ok') metti('attesa', coda.length ? 'Salvo su Drive…' : 'Aggiorno da Drive…');
    try {
      do {
        daRifare = false;
        const { d, sporco, uguale } = await leggiRemoto();
        // Drive non sa rifiutare una scrittura arrivata tardi: se un altro dispositivo ha scritto nello stesso momento,
        // le modifiche appena salvate da qui potrebbero essere sparite. Le riapplico, e se mancavano riscrivo.
        recenti = recenti.filter((r) => Date.now() - r.t < 90000);
        const n = coda.length, partenza = d || base; // senza file su Drive valgono i dati di questo dispositivo
        const conRecenti = uguale || !d ? partenza : conCoda(partenza, recenti.map((r) => r.op));
        const nuovo = conCoda(conRecenti, coda.slice(0, n));
        if (n || sporco || !d || diversi(conRecenti, partenza)) {
          await scriviRemoto(nuovo);
          coda.slice(0, n).forEach((op) => recenti.push({ op, t: Date.now() }));
          clearTimeout(timer); timer = setTimeout(sincronizza, 2600); // controllo che sia rimasto tutto
        }
        nuovaBase(nuovo, n);
        tieniIds();
      } while (daRifare || coda.length);
      ultima = Date.now();
      metti('ok', 'Salvato nel tuo Drive');
      avvisa('sincronizzato');
      return true;
    } catch (e) { spiega(e); return false; }
  })().finally(() => { inCorso = null; });
  return inCorso;
}
export function daSalvare() {
  if (!collegato()) { if (!cfg || cfg.modo !== 'github') metti('locale', 'Solo su questo dispositivo'); return; }
  clearTimeout(timer);
  timer = setTimeout(sincronizza, 900);
}
// Da chiamare durante un tocco: se il permesso è scaduto apre la finestra di Google, poi salva.
export async function sincronizzaConTocco() {
  if (!collegato()) return entra();
  try { await permessoSilenzioso(); }
  catch (e) { if (e.codice === 'accesso') { try { await chiediPermesso(false); } catch (e2) { spiega(e2.codice === 'annullato' ? new Errore('accesso') : e2); return false; } } else { spiega(e); return false; } }
  return sincronizza();
}
export const serveTocco = () => collegato() && !valido() && !(SERVIZIO_RINNOVO && leggiLS('gev.rinnovo', null));

export async function entra() {
  if (!configurato()) throw new Errore('config', 'L\'accesso con Google non è ancora attivo su questo sito.');
  await chiediPermesso(true);
  const u = (await drive(`${API}/about?fields=user(displayName,emailAddress,photoLink,permissionId)`).then(j)).user || {};
  const locali = haDati() || dati.nome ? dati : null;
  ids = {}; tieniIds();
  mettiCfg({ modo: 'drive', id: u.permissionId || '', nome: u.displayName || '', email: u.emailAddress || '', foto: /^https:\/\/[\w.-]*googleusercontent\.com\//.test(u.photoLink || '') ? u.photoLink : '' });
  // quello che c'era sul dispositivo entra nell'account
  nuovaBase(vuoto(), coda.length);
  if (locali) coda.push({ t: 'unisci', dati: locali, ora: new Date().toISOString() });
  nuovaBase(base, 0);
  const ok = await sincronizza();
  if (ok && !dati.nome && u.displayName) cambia({ t: 'nome', nome: u.displayName.split(' ')[0] });
  return ok;
}
export async function esci() {
  const t = valido();
  if (t && window.google && google.accounts) { try { google.accounts.oauth2.revoke(t); } catch (e) { /* resta da myaccount.google.com */ } }
  clearTimeout(timer); recenti = []; permesso = null; ids = {}; [LT, LD, 'gev.rinnovo'].forEach((k) => scriviLS(k, null));
  metti('locale', 'Solo su questo dispositivo');
}

// ---------- Foto ----------
export async function caricaFoto(blob, nome) {
  const c = corpoMisto({ name: nome, parents: [await cartella()], appProperties: { gev: 'foto' } }, blob, blob.type || 'image/jpeg');
  return (await drive(`${CARICA}/files?uploadType=multipart&fields=id`, { method: 'POST', ...c }).then(j)).id;
}
export const scaricaFoto = (id) => drive(`${API}/files/${id}?alt=media`).then((r) => r.blob());
export const cestinaFoto = (id) => drive(`${API}/files/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) });

// ---------- Avvio ----------
export function avviaDrive() {
  if (collegato()) sincronizza(); else metti('locale', 'Solo su questo dispositivo');
  window.addEventListener('online', () => { if (collegato()) sincronizza(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && collegato() && Date.now() - ultima > 60000) sincronizza(); });
}
