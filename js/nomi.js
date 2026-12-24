// Nomi delle regioni: quello della mappa se è già scaricata, se no quello salvato con la grattata.
import { infoRegione } from './geo.js';
import { dati } from './dati.js';
export const nomeRegione = (r) => { const f = infoRegione(r); return f ? f.nome : (dati.regioni[r] && dati.regioni[r].n) || r; };
