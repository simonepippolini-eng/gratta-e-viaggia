// Il file degli Spostamenti di dodici anni pesa più di 100 MB: aperto tutto insieme un telefono resta senza memoria.
// Si legge a pezzi da 4 MB, una voce alla volta, e si saltano le parti che non servono (i segnali grezzi sono la metà del file).
import { pausa } from './base.js';

const PEZZO = 4194304, BUONE = /^(semanticSegments|timelineObjects|locations)$/;
const V = 34, B = 92, GA = 123, GC = 125, QA = 91, QC = 93, DP = 58, VI = 44;
// voce(x, dove): una voce per volta. Ritorna { n voci, intero: il file arriva in fondo }
export async function leggiAPezzi(file, voce, avanti = () => {}) {
  const testo = new TextDecoder(); let prof = 0, dentro = false, salta = false, chiave = '', dove = null, cheVoci = -1, prendi = null, stringa = null, attesaChiave = false, n = 0, tot = 0, visto = false, chiuso = false;
  const fine = (c, a, b) => { prendi.push(c.subarray(a, b)); const l = prendi.reduce((s, q) => s + q.length, 0), u = new Uint8Array(l); let k = 0; prendi.forEach((q) => { u.set(q, k); k += q.length; }); prendi = null; voce(JSON.parse(testo.decode(u)), dove); n++; };
  for (let da = 0; da < file.size; da += PEZZO) {
    const c = new Uint8Array(await file.slice(da, da + PEZZO).arrayBuffer()); let i = 0, inizio = 0; const lun = c.length;
    while (i < lun) {
      if (dentro) { // dentro un testo: si salta alle prossime virgolette
        if (salta) { salta = false; i++; continue; }
        let j = c.indexOf(V, i), k = (j < 0 ? lun : j) - 1, barre = 0; while (k >= i && c[k] === B) { barre++; k--; } // un numero dispari di barre: le virgolette fanno parte del testo
        if (j < 0) { if (stringa) stringa.push(...c.subarray(i)); salta = barre % 2 === 1; i = lun; break; }
        if (barre % 2) { if (stringa) stringa.push(...c.subarray(i, j + 1)); i = j + 1; continue; }
        if (stringa) stringa.push(...c.subarray(i, j));
        dentro = false; i = j + 1; if (stringa) { chiave = testo.decode(new Uint8Array(stringa)); stringa = null; attesaChiave = false; } continue;
      }
      const q = c[i];
      if (q === V) { dentro = true; if (prof === 1 && attesaChiave && !prendi) stringa = []; }
      else if (q === GA || q === QA) {
        if (!visto) { visto = true; if (q === QA) { cheVoci = 1; dove = 'lista'; } else attesaChiave = true; }
        else if (prof === 1 && cheVoci < 0 && q === QA && BUONE.test(chiave)) { cheVoci = 2; dove = chiave; }
        else if (prof === cheVoci && !prendi) { prendi = []; inizio = i; }
        prof++;
      } else if (q === GC || q === QC) {
        prof--; if (prendi && prof === cheVoci) fine(c, inizio, i + 1); else if (cheVoci === 2 && prof === 1) cheVoci = -1; if (prof === 0) { chiuso = true; i = lun; break; }
      } else if (q === VI && prof === 1) attesaChiave = cheVoci !== 1; else if (q === DP && prof === 1) attesaChiave = false;
      else if (!visto && q > 32 && q < 128) throw new Error('formato');
      i++;
    }
    if (prendi) prendi.push(c.slice(inizio)); // la voce continua nel pezzo dopo
    tot += lun; avanti(Math.min(1, tot / file.size)); await pausa(0); if (chiuso) break;
  }
  if (!visto) throw new Error('formato'); return { n, intero: chiuso };
}
