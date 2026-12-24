// Modalità cornice: la mappa a tutto schermo gira da sola tra i tuoi posti e si aggiorna.
import { tx } from './lingua.js';
import { dataLunga, oggi, percTesto, plurale } from './base.js';
import { h } from './fogli.js';
import { info } from './geo.js';
import { dati, statistiche, titoloMappa } from './dati.js';
import { margini, tuttoIlMondo, vaiPunto, vaiPaese } from './vista.js';
import { sincronizza, collegato } from './drive.js';
export function avviaCornice() {
  document.body.classList.add('cornice'); margini();
  const esci = () => { location.replace(location.pathname + location.search); }, b = h('button.secondario.esci-cornice', { type: 'button', onclick: esci }, 'Esci dalla cornice'), piede = h('div.piede-cornice'), tappa = h('div.tappa-cornice', { style: 'opacity:0' });
  document.body.append(b, piede, tappa); let te = 0;
  const mostra = () => { b.classList.add('visibile'); clearTimeout(te); te = setTimeout(() => b.classList.remove('visibile'), 5000); };
  document.addEventListener('pointerdown', mostra); document.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') mostra(); }); document.addEventListener('keydown', (e) => { if (e.key === 'Escape') esci(); });
  for (const id of ['mappa', 'globo']) document.getElementById(id).style.pointerEvents = 'none';
  const veglia = async () => { try { if (navigator.wakeLock && document.visibilityState === 'visible') await navigator.wakeLock.request('screen'); } catch (e) { /* non supportato */ } }; veglia(); document.addEventListener('visibilitychange', veglia);
  let i = 0; tuttoIlMondo(0);
  const giro = async () => {
    const s = statistiche(); piede.replaceChildren(titoloMappa(), h('small', tx`${plurale(s.paesi, 'paese', 'paesi')}, ${percTesto(s.perc)} del mondo`));
    const con = new Set(dati.posti.map((p) => p.paese)), l = [...dati.posti.filter((p) => !(p.data > oggi())).sort((a, z) => String(z.data).localeCompare(String(a.data))).map((p) => ({ p })), ...Object.keys(dati.paesi).filter((k) => !con.has(k)).map((k) => ({ k }))];
    if (l.length) {
      const q = l[i++ % l.length];
      if (q.p) await vaiPunto(q.p.lon, q.p.lat, 9, { durata: 3200 }); else await vaiPaese(q.k, 3200);
      tappa.replaceChildren(q.p ? `${info(q.p.paese).f} ${q.p.nome}` : `${info(q.k).f} ${info(q.k).n}`, h('small', dataLunga(q.p ? q.p.data : dati.paesi[q.k].data))); tappa.style.opacity = 1;
      setTimeout(() => { tappa.style.opacity = 0; if (i % 3 === 0) tuttoIlMondo(2600); }, 9500);
    }
    setTimeout(giro, 14000);
  };
  setTimeout(giro, 3000);
  setInterval(() => { if (collegato()) sincronizza(); }, 30 * 60 * 1000);
  setInterval(() => location.reload(), 12 * 60 * 60 * 1000);
}
