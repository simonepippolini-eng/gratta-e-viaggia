// Un viaggio già fatto, tutto in una volta: si scelgono paesi, regioni e città con un tocco, si mette una data sola, e si gratta tutto insieme.
import { dico, tx, LOC } from './lingua.js';
import { uid, oggi, plurale, semplifica, dataOk } from './base.js';
import { h, metti, bottone, apriFoglio, chiudiTutti, chiudiFoglio, avviso } from './fogli.js';
import { icona } from './icone.js';
import { dati, cambiaAnnullabile, visto, vistaR, volteDi, viaggioDi, dateViaggio, paesiDelViaggio, postiDelViaggio } from './dati.js';
import { info, cercaPaesi, caricaRegioni, regioniDi, regioneDi, paeseDi, infoRegione } from './geo.js';
import { cittaTutte } from './schede.js';
import { sceltaPersone, apriViaggio } from './viaggi.js';
import { vaiPaese, lampoPaese } from './vista.js';

// id: si aggiunge a un viaggio che c'è già; k: si parte da quel paese
export function apriComponi({ id = '', k = '' } = {}) {
  const v0 = id ? viaggioDi(id) : null, d0 = v0 ? dateViaggio(v0) : { dal: '', al: '' }, s = { paesi: v0 ? paesiDelViaggio(v0).slice() : k ? [k] : [], regioni: new Set(), citta: [], aperti: new Set(k ? [k] : []), quando: d0.dal ? 'giorni' : 'anno', dal: d0.dal || '', al: d0.al || '', anno: String(new Date().getFullYear() - 1), mese: '' };
  const chi = v0 ? null : sceltaPersone(), nome = h('input', { type: 'text', maxlength: 60, placeholder: 'Es. Egitto con gli amici', 'aria-label': 'Nome del viaggio' }); let toccato = false; nome.addEventListener('input', () => { toccato = !!nome.value.trim(); });
  const nomina = () => { if (!toccato && !v0) nome.value = s.paesi.length ? s.paesi.slice(0, 3).map((x) => info(x).n).join(', ') + (s.quando === 'mai' ? '' : ` ${s.quando === 'giorni' ? (s.dal || '').slice(0, 4) : s.anno}`).trimEnd() : ''; };
  const mettiPaese = (x) => { if (!s.paesi.includes(x)) s.paesi.push(x); s.aperti.add(x); caricaRegioni(x).then(() => { if (!f.chiuso) f.ridisegna(); }).catch(() => {}); nomina(); };
  const mettiCitta = async (q) => { const x = paeseDi(q.lon, q.lat, 20); if (!x || s.citta.some((z) => z.n === q.n && z.k === x)) return; mettiPaese(x); await caricaRegioni(x).catch(() => {}); const r = regioneDi(q.lon, q.lat, x) || ''; s.citta.push({ n: q.n, lat: q.lat, lon: q.lon, k: x, r }); if (r && infoRegione(r)) s.regioni.add(r); f.ridisegna(); }; // la regione di una città si gratta da sola
  // una ricerca sola per paesi e città, che resta aperta: si aggiunge una cosa dopo l'altra
  const campo = h('input', { type: 'search', placeholder: 'Scrivi un paese o una città', 'aria-label': 'Cerca un paese o una città', autocomplete: 'off', spellcheck: 'false' }), trovati = h('div.lista', { 'aria-live': 'polite' }); let turno = 0;
  const cerca = async () => {
    const t = semplifica(campo.value), mio = ++turno; if (t.length < 2) { trovati.replaceChildren(); return; } const l = await cittaTutte(); if (mio !== turno) return;
    const cs = l.filter((c) => c.s.startsWith(t)).sort((a, b) => (b.s === t) - (a.s === t) || b.ab - a.ab).slice(0, 5), voce = (segno, b, sotto, fai) => h('button.voce', { type: 'button', onclick: () => { fai(); campo.value = ''; trovati.replaceChildren(); campo.focus(); } }, h('span.segno', segno), h('span.testi', h('b', b), h('small', sotto)), icona('piu', 20));
    trovati.replaceChildren(...cercaPaesi(campo.value, 3).map((x) => voce(info(x).f, info(x).n, 'Paese', () => { mettiPaese(x); f.ridisegna(); })), ...cs.map((c) => { const x = paeseDi(c.lon, c.lat, 20); return voce(icona('posto'), c.n, info(x).n || '', () => mettiCitta(c)); }));
  }; campo.addEventListener('input', cerca);
  const f = apriFoglio({ nome: 'componi', titolo: v0 ? tx`Aggiungi a ${v0.nome}` : 'Un viaggio già fatto', sotto: v0 ? '' : 'Scegli tutto quello che hai visto, poi gratti una volta sola', vivo: false, corpo: (c) => {
    const quante = s.regioni.size, nuovi = s.paesi.filter((x) => !visto(x));
    metti(c, [h('section.sezione', { style: 'margin-top:4px' }, h('h3', 'Dove sei stato?'), campo, trovati), s.paesi.map(paese), s.paesi.length && !v0 ? quando() : null,
      v0 ? null : h('section.sezione', h('h3', 'Come lo chiami?'), nome, h('div.campo', { style: 'margin-top:16px' }, h('span', 'Con chi c\'eri'), chi.el)),
      s.paesi.length ? h('div.piede-foglio', h('button.primario', { type: 'button', onclick: salva }, icona('monete', 20), h('span', nuovi.length || quante ? tx`Gratta tutto: ${[nuovi.length ? plurale(nuovi.length, 'paese', 'paesi') : '', quante ? plurale(quante, 'regione', 'regioni') : ''].filter(Boolean).join(', ')}` : 'Salva il viaggio'))) : null]);
  } });
  s.paesi.forEach((x) => caricaRegioni(x).then(() => { if (!f.chiuso) f.ridisegna(); }).catch(() => {})); if (k) nomina();
  function paese(x) {
    const rs = regioniDi(x) || [], ap = s.aperti.has(x), mie = rs.filter((r) => s.regioni.has(r.key)), cs = s.citta.filter((q) => q.k === x), tutte = rs.length > 0 && rs.every((r) => s.regioni.has(r.key) || vistaR(r.key));
    return h('section.scelta-paese', h('div.testa', h('button.nome', { type: 'button', 'aria-expanded': String(ap), onclick: () => { if (ap) s.aperti.delete(x); else s.aperti.add(x); f.ridisegna(); } }, h('span.segno', info(x).f), h('span.testi', h('b', info(x).n), h('small', [mie.length ? plurale(mie.length, 'regione', 'regioni') : rs.length ? 'Tocca le regioni che hai visto' : '', cs.length ? plurale(cs.length, 'città', 'città') : ''].filter(Boolean).map((q) => dico(q)).join(', ')))),
      h('button.tondo.chiaro', { type: 'button', 'aria-label': tx`Togli ${info(x).n}`, onclick: () => { s.paesi = s.paesi.filter((q) => q !== x); s.citta = s.citta.filter((q) => q.k !== x); rs.forEach((r) => s.regioni.delete(r.key)); nomina(); f.ridisegna(); } }, icona('chiudi', 18))),
    cs.length ? h('div.etichette', cs.map((q) => h('button.etichetta', { type: 'button', 'aria-label': tx`Togli ${q.n}`, onclick: () => { s.citta = s.citta.filter((z) => z !== q); f.ridisegna(); } }, icona('posto', 16), q.n, icona('chiudi', 14)))) : null,
    ap && rs.length ? h('div.etichette.regioni', h('button.etichetta', { type: 'button', 'aria-pressed': String(tutte), onclick: () => { rs.forEach((r) => (tutte ? s.regioni.delete(r.key) : vistaR(r.key) ? 0 : s.regioni.add(r.key))); f.ridisegna(); } }, 'Tutte'), rs.map((r) => h('button.etichetta' + (vistaR(r.key) ? '.gia' : ''), { type: 'button', 'aria-pressed': String(s.regioni.has(r.key)), onclick: () => { if (s.regioni.has(r.key)) s.regioni.delete(r.key); else s.regioni.add(r.key); f.ridisegna(); } }, vistaR(r.key) ? icona('fatto', 14) : null, r.nome))) : null);
  }
  function quando() {
    const modi = { giorni: 'I giorni', anno: 'Solo l\'anno', mai: 'Non ricordo' }, y = new Date().getFullYear();
    return h('section.sezione', h('h3', 'Quando?'), h('div.periodi', { role: 'tablist', 'aria-label': 'Quando', style: 'grid-template-columns:repeat(3,1fr)' }, Object.entries(modi).map(([m, t]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(m === s.quando), onclick: () => { s.quando = m; nomina(); f.ridisegna(); } }, t))),
      s.quando === 'giorni' ? h('div.due', { style: 'margin-top:12px' }, h('label.campo', h('span', 'Dal'), h('input', { type: 'date', max: oggi(), value: s.dal, onchange: (e) => { s.dal = e.target.value; if (!s.al || s.al < s.dal) s.al = s.dal; nomina(); f.ridisegna(); } })), h('label.campo', h('span', 'Al'), h('input', { type: 'date', max: oggi(), min: s.dal || undefined, value: s.al, onchange: (e) => { s.al = e.target.value; } })))
        : s.quando === 'anno' ? h('div.due', { style: 'margin-top:12px' }, h('label.campo', h('span', 'Anno'), h('select', { onchange: (e) => { s.anno = e.target.value; nomina(); } }, Array.from({ length: 80 }, (_, i) => h('option', { value: String(y - i), selected: String(y - i) === s.anno }, String(y - i))))), h('label.campo', h('span', 'Mese, se lo sai'), h('select', { onchange: (e) => { s.mese = e.target.value; } }, h('option', { value: '' }, 'Non ricordo'), Array.from({ length: 12 }, (_, i) => h('option', { value: String(i + 1).padStart(2, '0'), selected: s.mese === String(i + 1).padStart(2, '0') }, new Date(2024, i, 5).toLocaleDateString(LOC, { month: 'long' })))))) : null);
  }
  async function salva() {
    // solo l'anno: sotto c'è il primo giorno di quel periodo, ma il viaggio sa che è una data a memoria (circa)
    let dal = '', al = '', per = ''; if (v0) { dal = d0.dal; al = d0.al; per = dal; } else if (s.quando === 'giorni') { dal = s.dal; al = s.al || s.dal; per = dal; if (!dataOk(dal)) { avviso('Scegli il giorno, oppure «Solo l\'anno»'); return; } } else if (s.quando === 'anno') { per = `${s.anno}-${s.mese || '01'}-01`; if (per > oggi()) per = oggi(); }
    const q = chi ? chi.leggi() : { ids: v0.con, ops: [] }, vid = id || uid('v'), base = v0 || { id: vid, nome: nome.value.trim() || s.paesi.map((x) => info(x).n).join(', '), nota: '', con: q.ids }, gia = v0 ? new Set(paesiDelViaggio(v0)) : new Set(), nomi = v0 ? new Set(postiDelViaggio(id).map((p) => p.nome)) : new Set();
    const circa = !v0 && s.quando === 'anno' ? (s.mese ? 'm' : 'a') : ''; if (circa) dal = al = per;
    const ops = [...q.ops, { t: 'viaggio', v: { ...base, dal, al, ...(circa ? { circa } : {}), paesi: [...new Set([...(v0 ? v0.paesi : []), ...s.paesi])] } }];
    s.paesi.forEach((x) => { if (!visto(x)) ops.push({ t: 'gratta', k: x, data: per }); else if (!gia.has(x) && x !== dati.casa) { ops.push({ t: 'volte', k: x, n: volteDi(x) + 1 }); if (per) { const z = dati.paesi[x], prima = z.data && z.data < per ? z.data : per, ultima = [z.data, z.ultima, per].filter(Boolean).sort().pop(); ops.push({ t: 'visita', k: x, data: prima, ultima }); } } if (dati.desideri.includes(x)) ops.push({ t: 'desiderio', k: x, si: false }); });
    s.regioni.forEach((r) => { const z = infoRegione(r); if (z && !vistaR(r)) ops.push({ t: 'gratta-r', r, p: z.ck, n: z.nome, data: per }); });
    s.citta.forEach((z) => { if (!nomi.has(z.n)) ops.push({ t: 'posto', p: { id: uid(), nome: z.n, lat: z.lat, lon: z.lon, paese: z.k, regione: z.r, data: circa ? '' : per, viaggio: vid, nota: '' } }); });
    const an = cambiaAnnullabile({ t: 'insieme', ops, che: 'gratta' }); if (v0) { chiudiFoglio(f); avviso('Aggiunto al viaggio', { azione: 'Annulla', fai: an, ms: 9000 }); return; }
    chiudiTutti(); avviso(tx`${base.nome} è sulla tua mappa`, { azione: 'Annulla', fai: an, ms: 9000 }); const [x] = s.paesi; if (x) { await vaiPaese(x); lampoPaese(x); } setTimeout(() => apriViaggio(vid, { scheda: 'luoghi' }), 1500);
  }
  return f;
}
