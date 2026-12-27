// Una volta sola: i nomi di frazioni che le versioni vecchie avevano dato a viaggi, tappe e spostamenti diventano quelli del comune e della sua città.
// Si toccano solo i nomi messi dall'app, mai quelli scritti dalla persona.
import { dati, cambia } from './dati.js';
import { caricaLuoghi, correggiNome, haComuni } from './luoghi.js';

export async function sistemaNomi() {
  if (dati.fatti.includes('nomi') || !(dati.tragitti.length || dati.viaggi.some((v) => /^gm-/.test(v.id)))) return 0;
  await caricaLuoghi(); if (!haComuni()) return 0; const ops = [], capi = {}, giusto = (z) => { const q = correggiNome(z.n, [z.lon, z.lat], z.k); return q ? { n: q.z.n, c: q.n, lat: q.lat, lon: q.lon } : null; };
  dati.tragitti.forEach((t) => { const da = !t.da.h && !t.da.c && giusto(t.da), a = !t.a.h && !t.a.c && giusto(t.a); if (da || a) capi[t.id] = { ...(da ? { da } : {}), ...(a ? { a } : {}) }; });
  if (Object.keys(capi).length) ops.push({ t: 'capi', l: capi });
  dati.viaggi.filter((v) => /^gm-/.test(v.id)).forEach((v) => {
    const suoi = dati.posti.filter((p) => p.viaggio === v.id && p.id.startsWith(`${v.id}-`)); let nome = v.nome;
    suoi.forEach((p) => { const q = correggiNome(p.nome, [p.lon, p.lat], p.paese); if (!q) return; ops.push({ t: 'posto', p: { ...p, nome: q.n, lat: q.lat, lon: q.lon } }); nome = nome.split(', ').map((x) => (x === p.nome ? q.z.n : x)).filter((x, i, l) => l.indexOf(x) === i).join(', '); });
    if (nome !== v.nome) ops.push({ t: 'viaggio', v: { ...v, nome } });
  });
  ops.push({ t: 'fatto', cosa: 'nomi' }); cambia({ t: 'insieme', ops }); return ops.length - 1;
}
