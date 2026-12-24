// Passaggio dalla prima versione: legge un'ultima volta i dati dal repository privato e poi dimentica la chiave.
import { cfg, mettiCfg, base, coda, conCoda, normalizza, nuovaBase } from './dati.js';
import { scriviLS } from './base.js';
export async function lasciaGithub() {
  const { owner, repo, token } = cfg;
  let r;
  try { r = await fetch(`https://api.github.com/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}/contents/viaggi.json`, { cache: 'no-store', headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token, 'X-GitHub-Api-Version': '2022-11-28' } }); }
  catch (e) { return false; } // senza rete: si riprova alla prossima apertura
  if (r.status >= 500 || r.status === 429) return false;
  if (r.ok) {
    try {
      const j = await r.json();
      const t = new TextDecoder().decode(Uint8Array.from(atob(String(j.content || '').replace(/\s/g, '')), (c) => c.charCodeAt(0)));
      nuovaBase(conCoda(normalizza(JSON.parse(t || '{}')), coda), coda.length);
    } catch (e) { return false; }
  }
  mettiCfg({ modo: 'locale', daGithub: true });
  scriviLS('gev.sha', null);
  if (coda.length) nuovaBase(conCoda(base, coda), coda.length);
  return true;
}
