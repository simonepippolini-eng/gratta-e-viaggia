// Servizio facoltativo di Gratta & Viaggia: rinnova il permesso di Google senza riaprire la finestra.
// Non conserva niente: la chiave di rinnovo torna al browser cifrata e solo questo servizio sa riaprirla.
// Variabili: CLIENT_ID, CLIENT_SECRET, CHIAVE (una frase lunga a caso), ORIGINE (es. https://nome.github.io)
import http from 'node:http';
import { createHash, createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';

const { CLIENT_ID, CLIENT_SECRET, CHIAVE, ORIGINE, PORT = 8080 } = process.env;
const chiave = createHash('sha256').update(String(CHIAVE)).digest();
export function cifra(testo) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', chiave, iv), corpo = Buffer.concat([c.update(testo, 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), corpo]).toString('base64url');
}
export function decifra(s) {
  const b = Buffer.from(String(s), 'base64url'), d = createDecipheriv('aes-256-gcm', chiave, b.subarray(0, 12)); d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8');
}
async function google(campi) {
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ client_id: CLIENT_ID, client_secret: CLIENT_SECRET, ...campi }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(j.error || 'google'), { stato: r.status >= 500 ? 502 : 401 });
  return j;
}
export async function rispondi(q) {
  if (q && q.azione === 'scambia' && typeof q.codice === 'string') {
    const j = await google({ grant_type: 'authorization_code', code: q.codice, redirect_uri: 'postmessage' });
    return { permesso: j.access_token, durata: j.expires_in, rinnovo: j.refresh_token ? cifra(j.refresh_token) : null };
  }
  if (q && q.azione === 'rinnova' && typeof q.rinnovo === 'string') {
    let t; try { t = decifra(q.rinnovo); } catch (e) { throw Object.assign(new Error('chiave'), { stato: 401 }); }
    const j = await google({ grant_type: 'refresh_token', refresh_token: t });
    return { permesso: j.access_token, durata: j.expires_in };
  }
  throw Object.assign(new Error('richiesta'), { stato: 400 });
}
export const servizio = http.createServer((q, r) => {
  const manda = (stato, o) => { r.writeHead(stato, { 'Access-Control-Allow-Origin': ORIGINE, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST', Vary: 'Origin', 'Cache-Control': 'no-store', 'Content-Type': 'application/json' }); r.end(o ? JSON.stringify(o) : ''); };
  if (q.headers.origin !== ORIGINE) { manda(403, { errore: 'origine' }); return; }
  if (q.method === 'OPTIONS') { manda(204); return; }
  if (q.method !== 'POST') { manda(405, { errore: 'metodo' }); return; }
  let s = ''; q.on('data', (d) => { s += d; if (s.length > 8000) q.destroy(); });
  q.on('end', async () => { try { manda(200, await rispondi(JSON.parse(s))); } catch (e) { manda(e.stato || 400, { errore: e.stato ? e.message : 'richiesta' }); } });
});
if (CLIENT_ID && CLIENT_SECRET && CHIAVE && ORIGINE) servizio.listen(PORT);
else if (process.env.K_SERVICE) { console.error('Mancano CLIENT_ID, CLIENT_SECRET, CHIAVE o ORIGINE'); process.exit(1); }
