// Foto dei viaggi: rimpicciolite, tenute sul dispositivo (IndexedDB) e copiate nel Drive di chi usa l'app.
import { uid } from './base.js';
import { dati, viaggioDi, cambia, MAX_FOTO } from './dati.js';
import { collegato, caricaFoto, scaricaFoto, cestinaFoto } from './drive.js';

const LATO = 1800;
let db = null;
const apriDb = () => db || (db = new Promise((ok, ko) => {
  const r = indexedDB.open('gev-foto', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('foto');
  r.onsuccess = () => ok(r.result); r.onerror = () => { db = null; ko(r.error); };
}));
const conDb = async (modo, fn) => { const d = await apriDb(); return new Promise((ok, ko) => { const t = d.transaction('foto', modo), q = fn(t.objectStore('foto')); t.oncomplete = () => ok(q && q.result); t.onerror = t.onabort = () => ko(t.error); }); };
const leggi = (id) => conDb('readonly', (s) => s.get(id)).catch(() => null);
const scrivi = (id, b) => conDb('readwrite', (s) => s.put(b, id));
const cancella = (id) => conDb('readwrite', (s) => s.delete(id)).catch(() => {});

async function rimpicciolisci(file) {
  const im = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const s = Math.min(1, LATO / Math.max(im.width, im.height)), c = document.createElement('canvas');
  c.width = Math.round(im.width * s); c.height = Math.round(im.height * s);
  const x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.drawImage(im, 0, 0, c.width, c.height); im.close();
  return new Promise((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error('foto'))), 'image/jpeg', 0.84));
}
// Aggiunge foto a un viaggio. Ritorna quante ne ha messe e quante ne ha rifiutate.
export async function aggiungiFoto(idV, files) {
  let messe = 0, rotte = 0;
  for (const f of files) {
    const v = viaggioDi(idV);
    if (!v || (v.foto || []).length >= MAX_FOTO) break;
    try { const b = await rimpicciolisci(f), id = uid('f'); await scrivi(id, b); const ora = viaggioDi(idV); if (!ora) break; cambia({ t: 'viaggio', v: { ...ora, foto: [...(ora.foto || []), { id }] } }); messe++; }
    catch (e) { rotte++; }
  }
  mandaFoto();
  return { messe, rotte };
}
export async function mettiBlob(b) { const id = uid('f'); await scrivi(id, b); return id; }
export function togliFoto(idV, id) {
  const v = viaggioDi(idV); if (!v) return;
  const f = (v.foto || []).find((q) => q.id === id);
  cambia({ t: 'viaggio', v: { ...v, foto: (v.foto || []).filter((q) => q.id !== id) } });
  if (f && f.drive && collegato()) cestinaFoto(f.drive).catch(() => {}); // resta 30 giorni nel cestino di Drive
  urls.delete(id); cancella(id);
}
// Indirizzo da mostrare; se la foto non è su questo dispositivo la prende dal Drive
const urls = new Map();
export function urlFoto(f) {
  if (!urls.has(f.id)) urls.set(f.id, (async () => {
    let b = await leggi(f.id);
    if (!b && f.drive && collegato()) { b = await scaricaFoto(f.drive); scrivi(f.id, b).catch(() => {}); }
    if (!b) throw new Error('manca');
    return URL.createObjectURL(b);
  })().catch(() => { urls.delete(f.id); return ''; }));
  return urls.get(f.id);
}
export const blobFoto = async (f) => { const u = await urlFoto(f); return u ? fetch(u).then((r) => r.blob()) : null; };
// Manda al Drive le foto che non ci sono ancora
let manda = null;
export function mandaFoto() {
  if (!collegato() || manda) return manda;
  manda = (async () => {
    for (const v of dati.viaggi.slice()) for (const f of (v.foto || []).filter((q) => !q.drive)) {
      const b = await leggi(f.id); if (!b) continue;
      const drive = await caricaFoto(b, `${v.nome} ${f.id.slice(-4)}.jpg`);
      const ora = viaggioDi(v.id);
      if (!ora || !(ora.foto || []).some((q) => q.id === f.id)) { cestinaFoto(drive).catch(() => {}); continue; }
      cambia({ t: 'viaggio', v: { ...ora, foto: ora.foto.map((q) => (q.id === f.id ? { ...q, drive } : q)) } });
    }
  })().catch(() => {}).finally(() => { manda = null; });
  return manda;
}
export async function svuotaFoto() { urls.clear(); await conDb('readwrite', (s) => s.clear()).catch(() => {}); }
