/* Budapest · app del viaggio di Simone (6–7 dicembre 2026).
   Il programma sta nel repository privato dei dati, in budapest.json; spunte, note e spese in budapest-mie.json.
   La chiave GitHub è quella che Gratta & Viaggia ha già salvato su questo telefono (stesso sito). */
(() => {
  'use strict';
  const API = 'https://api.github.com';
  const FILE = 'budapest.json';
  const FILE_MIE = 'budapest-mie.json';
  const LS = { dati: 'bud.dati', mie: 'bud.mie', sporco: 'bud.sporco', vista: 'bud.vista' };
  const GIORNI = { dom: { etichetta: 'Dom 6', data: '2026-12-06', meteo: 'dom' }, lun: { etichetta: 'Lun 7', data: '2026-12-07', meteo: 'lun' } };
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const leggi = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  const scrivi = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* memoria piena o bloccata */ } };

  const cfg = leggi('gev.cfg', null);
  const collegato = !!(cfg && cfg.modo === 'github' && cfg.token && cfg.owner && cfg.repo);
  let dati = leggi(LS.dati, null);
  let mie = leggi(LS.mie, { spunte: {}, spese: [], cancellate: [] });
  let shaMie = null;
  let vista = sessionStorage.getItem(LS.vista) || (oggiISO() === GIORNI.lun.data ? 'lun' : 'dom');

  function oggiISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  const minuti = (hhmm) => { const m = /^(\d{1,2}):(\d{2})/.exec(hhmm || ''); return m ? +m[1] * 60 + +m[2] : null; };
  const adessoMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };
  const fmt = (n) => Math.round(n).toLocaleString('it-IT');
  const cambio = () => (dati && dati.cambio && dati.cambio.huf_per_euro) || 363;
  const inEuro = (v, valuta) => (valuta === 'HUF' ? v / cambio() : v);

  // ---------- GitHub ----------
  const intest = (json) => Object.assign({ Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + cfg.token, 'X-GitHub-Api-Version': '2022-11-28' }, json ? { 'Content-Type': 'application/json' } : {});
  const url = (f) => `${API}/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/contents/${f}`;
  const daBase64 = (b) => new TextDecoder().decode(Uint8Array.from(atob(b.replace(/\n/g, '')), (c) => c.charCodeAt(0)));
  const aBase64 = (s) => { const b = new TextEncoder().encode(s); let t = ''; for (let i = 0; i < b.length; i += 0x8000) t += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(t); };

  async function leggiFile(f) {
    const r = await fetch(url(f), { cache: 'no-store', referrerPolicy: 'no-referrer', headers: intest(false) });
    if (r.status === 404) return { sha: null, dati: null };
    if (!r.ok) throw new Error('GitHub ' + r.status);
    const j = await r.json();
    return { sha: j.sha, dati: JSON.parse(daBase64(j.content)) };
  }

  function unisci(a, b) {
    // a: locale, b: remoto. Per le spunte vince la più recente; le spese si sommano, tolte quelle cancellate.
    const out = { spunte: Object.assign({}, b.spunte || {}), spese: [], cancellate: [...new Set([...(a.cancellate || []), ...(b.cancellate || [])])] };
    for (const [k, v] of Object.entries(a.spunte || {})) if (!out.spunte[k] || (v.t || 0) >= (out.spunte[k].t || 0)) out.spunte[k] = v;
    const via = new Set(out.cancellate);
    const perId = new Map();
    for (const s of [...(b.spese || []), ...(a.spese || [])]) if (!via.has(s.id)) perId.set(s.id, s);
    out.spese = [...perId.values()].sort((x, y) => (x.quando || '').localeCompare(y.quando || ''));
    return out;
  }

  let attesaSalva = null;
  let salvando = false;
  function salvaMie() {
    scrivi(LS.mie, mie);
    scrivi(LS.sporco, true);
    clearTimeout(attesaSalva);
    attesaSalva = setTimeout(sincronizza, 1500);
  }
  async function sincronizza() {
    if (!collegato || salvando || !navigator.onLine || !leggi(LS.sporco, false)) return;
    salvando = true;
    try {
      const rem = await leggiFile(FILE_MIE);
      mie = unisci(mie, rem.dati || {});
      scrivi(LS.mie, mie);
      const corpo = { message: 'Budapest: spunte e spese', content: aBase64(JSON.stringify(mie, null, 1)) };
      if (rem.sha) corpo.sha = rem.sha;
      const r = await fetch(url(FILE_MIE), { method: 'PUT', referrerPolicy: 'no-referrer', headers: intest(true), body: JSON.stringify(corpo) });
      if (!r.ok) throw new Error('GitHub ' + r.status);
      shaMie = (await r.json()).content.sha;
      scrivi(LS.sporco, false);
      stato();
    } catch (e) {
      stato('Non salvato su GitHub: riprovo appena c\'è rete.');
    } finally {
      salvando = false;
    }
  }

  async function carica() {
    if (!collegato) { stato(dati ? 'Copia salvata sul telefono' : ''); return; }
    $('aggiorna').classList.add('gira');
    try {
      const [p, m] = await Promise.all([leggiFile(FILE), leggiFile(FILE_MIE)]);
      if (p.dati) { dati = p.dati; scrivi(LS.dati, dati); }
      shaMie = m.sha;
      if (m.dati) { mie = unisci(mie, m.dati); scrivi(LS.mie, mie); }
      if (!m.dati && dati && dati.spunte_iniziali && !Object.keys(mie.spunte).length) {
        for (const [k, v] of Object.entries(dati.spunte_iniziali)) mie.spunte[k] = Object.assign({ t: 1 }, v);
        salvaMie();
      }
      stato();
      sincronizza();
    } catch (e) {
      stato(dati ? 'Senza rete: uso la copia salvata sul telefono' : 'Non riesco a leggere il programma da GitHub (' + e.message + ')');
    } finally {
      $('aggiorna').classList.remove('gira');
      disegna();
    }
  }

  function stato(msg) {
    if (msg) { $('stato').textContent = msg; return; }
    if (!dati) { $('stato').textContent = ''; return; }
    const quando = new Date(dati.aggiornato || Date.now());
    $('stato').textContent = `Programma del ${quando.toLocaleDateString('it-IT', { day: 'numeric', month: 'long' })}, ${quando.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}` + (leggi(LS.sporco, false) ? ' · da salvare' : '');
  }

  // ---------- disegno ----------
  const mappa = (luogo) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(luogo)}`;
  const strada = (luogo) => `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(luogo)}&travelmode=transit`;

  function prezzo(t) {
    if (!t.valuta || (!t.min && !t.max)) return '';
    const uno = t.min === t.max;
    const txt = t.valuta === 'HUF'
      ? `${uno ? fmt(t.min) : fmt(t.min) + '–' + fmt(t.max)} Ft (≈ ${uno ? fmt(inEuro(t.min, 'HUF')) : fmt(inEuro(t.min, 'HUF')) + '–' + fmt(inEuro(t.max, 'HUF'))} €)`
      : `${uno ? t.min.toLocaleString('it-IT') : t.min.toLocaleString('it-IT') + '–' + t.max.toLocaleString('it-IT')} €`;
    return `<span class="prezzo${t.pagato === 'si' ? ' pagato' : ''}">${t.pagato === 'si' ? 'Pagato · ' : ''}${esc(txt)}</span>`;
  }

  function cartaTappa(t, ora) {
    const s = mie.spunte[t.id] || {};
    return `<article class="tappa${s.fatto ? ' fatta' : ''}${ora ? ' ora' : ''}${t.opzionale === 'si' ? ' opz' : ''}" id="t-${esc(t.id)}">
      <div class="orario">${esc(t.ora || '—')}${t.opzionale === 'si' ? '<small>se vuoi</small>' : ''}</div>
      <div>
        <h3>${esc(t.titolo)}</h3>
        ${t.dettaglio ? `<p class="det">${esc(t.dettaglio)}</p>` : ''}
        ${t.come ? `<p class="come">${esc(t.come)}</p>` : ''}
        ${t.foto ? `<p class="foto">${esc(t.foto)}</p>` : ''}
        <div class="azioni">
          ${t.luogo ? `<a class="btn" href="${mappa(t.luogo)}" target="_blank" rel="noopener">Mappa</a><a class="btn" href="${strada(t.luogo)}" target="_blank" rel="noopener">Portami</a>` : ''}
          ${t.prenota ? `<a class="btn oro" href="${esc(t.prenota)}" target="_blank" rel="noopener">${esc(t.prenota_testo || 'Apri')}</a>` : ''}
          ${prezzo(t)}
        </div>
        <textarea class="nota" data-id="${esc(t.id)}" rows="1" placeholder="Nota…">${esc(s.nota || '')}</textarea>
      </div>
      <button class="spunta" data-id="${esc(t.id)}" aria-label="Fatto">${s.fatto ? '✓' : ''}</button>
    </article>`;
  }

  function tappeDi(etichetta) {
    return (dati.tappe || []).filter((t) => t.giorno === etichetta).sort((a, b) => (minuti(a.ora) ?? 9999) - (minuti(b.ora) ?? 9999));
  }

  function tappaCorrente() {
    const oggi = oggiISO();
    const g = Object.values(GIORNI).find((x) => x.data === oggi);
    if (!g) return null;
    const lista = tappeDi(g.etichetta).filter((t) => minuti(t.ora) != null);
    const ora = adessoMin();
    let i = -1;
    lista.forEach((t, k) => { if (minuti(t.ora) <= ora) i = k; });
    return { giorno: g, adesso: lista[i] || null, dopo: lista[i + 1] || null };
  }

  function disegnaAdesso() {
    const box = $('adesso');
    if (!dati) { box.hidden = true; return; }
    const c = tappaCorrente();
    let html = '';
    if (!c) {
      if (oggiISO() < GIORNI.dom.data) {
        const p = tappeDi(GIORNI.dom.etichetta)[0];
        if (p) html = `<small>Si parte domenica</small><h2>${esc(p.ora)} · ${esc(p.titolo)}</h2>`;
      }
    } else {
      const t = c.adesso || c.dopo;
      const etichetta = c.adesso ? 'Adesso' : 'Si comincia';
      if (t) {
        html = `<small>${etichetta}</small><h2>${esc(t.ora)} · ${esc(t.titolo)}</h2>`;
        if (c.adesso && c.dopo) html += `<p>Poi alle ${esc(c.dopo.ora)}: ${esc(c.dopo.titolo)}</p>`;
        const dest = (c.adesso && c.dopo) ? c.dopo : t;
        if (dest.luogo) html += `<div class="riga"><a class="btn oro" href="${strada(dest.luogo)}" target="_blank" rel="noopener">Portami a: ${esc(dest.titolo.split(/[,:(]/)[0])}</a><a class="btn" href="#t-${esc(t.id)}" data-salta="${esc(t.id)}">Vedi la tappa</a></div>`;
      }
    }
    box.innerHTML = html;
    box.hidden = !html;
  }

  function vistaGiorno(chiave) {
    const g = GIORNI[chiave];
    const m = (dati.meteo || []).find((x) => x.id === g.meteo);
    const c = tappaCorrente();
    const idOra = c && c.giorno === g && c.adesso ? c.adesso.id : null;
    let html = '';
    if (m) html += `<div class="meteo"><b>${esc(m.min)}° / ${esc(m.max)}°</b><span>${esc(m.cielo)} · neve ${esc(m.neve_pct)}% · vento ${esc(m.raffiche_kmh)} km/h<br>Alba ${esc(m.alba)} · tramonto ${esc(m.tramonto)}</span></div>`;
    html += tappeDi(g.etichetta).map((t) => cartaTappa(t, t.id === idOra)).join('');
    return html;
  }

  function vistaExtra() {
    const lista = (dati.tappe || []).filter((t) => t.giorno === 'Extra');
    return '<h2 class="sez">Se hai tempo o cambi idea</h2>' + lista.map((t) => cartaTappa(t, false)).join('');
  }

  function vistaSpese() {
    const tot = mie.spese.reduce((a, s) => a + inEuro(+s.importo || 0, s.valuta), 0);
    const tappePagate = (dati.tappe || []).filter((t) => t.pagato === 'si').reduce((a, t) => a + inEuro(+t.min || 0, t.valuta), 0);
    let html = `<form class="modulo" id="f-spesa">
        <input class="tutta" name="desc" placeholder="Cosa (es. gulyás, birra, metro)" autocomplete="off" required>
        <input name="importo" inputmode="decimal" placeholder="Importo" required>
        <select name="valuta"><option value="HUF">Ft</option><option value="EUR">€</option></select>
        <button class="btn oro tutta" type="submit">Aggiungi spesa</button>
      </form>
      <div class="totale"><span>Speso qui<br><small style="color:var(--tenue)">già pagati prima: ${fmt(tappePagate)} €</small></span><span style="text-align:right"><b>${fmt(tot)} €</b><br><small style="color:var(--tenue)">${fmt(tot * cambio())} Ft</small></span></div>`;
    html += [...mie.spese].reverse().map((s) => `<div class="spesa"><div><b>${esc(s.desc)}</b><small>${new Date(s.quando).toLocaleString('it-IT', { weekday: 'short', hour: '2-digit', minute: '2-digit' })}</small></div><span>${s.valuta === 'HUF' ? fmt(s.importo) + ' Ft' : (+s.importo).toLocaleString('it-IT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €'}</span><button class="x" data-via="${esc(s.id)}" aria-label="Elimina">×</button></div>`).join('');
    if (!mie.spese.length) html += '<p class="vuoto">Nessuna spesa ancora. Con la carta, scegli sempre di pagare in fiorini.</p>';
    return html;
  }

  function voce(id, titolo, sotto, link, linkTesto) {
    const s = mie.spunte[id] || {};
    return `<div class="voce${s.fatto ? ' fatta' : ''}"><b>${esc(titolo)}</b>${sotto ? `<p>${esc(sotto)}</p>` : ''}${link ? `<div class="azioni"><a class="btn" href="${esc(link)}" target="_blank" rel="noopener">${esc(linkTesto || 'Apri')}</a></div>` : ''}<button class="spunta" data-id="${esc(id)}" aria-label="Fatto">${s.fatto ? '✓' : ''}</button></div>`;
  }

  function vistaInfo() {
    let html = `<h2 class="sez">Cambio</h2>
      <div class="conv"><input id="c-huf" inputmode="decimal" placeholder="Fiorini"><span>⇄</span><input id="c-eur" inputmode="decimal" placeholder="Euro"></div>
      <p class="piede" style="text-align:left;margin-top:6px">${esc((dati.cambio && dati.cambio.nota) || '')} (1 € ≈ ${cambio()} Ft)</p>`;
    html += '<h2 class="sez">Carte</h2>' + (dati.carte || []).map((c) => `<div class="carta${c.consigliata === 'si' ? ' si' : ''}"><b>${esc(c.carta)}</b><p>${esc(c.verdetto)}</p><p>Pagamenti: +${esc(c.pagamenti_pct)}% · Prelievi: ${esc(c.prelievi)}</p></div>`).join('');
    html += '<h2 class="sez">Da sistemare</h2>' + (dati.prima || []).map((p) => voce(p.id, p.cosa, p.dettaglio, p.link, p.link_testo)).join('');
    const gruppi = new Map();
    for (const z of dati.zaino || []) { if (!gruppi.has(z.gruppo)) gruppi.set(z.gruppo, []); gruppi.get(z.gruppo).push(z); }
    html += '<h2 class="sez">Zaino</h2>';
    for (const [g, l] of gruppi) html += `<p class="piede" style="text-align:left;margin:10px 4px 6px">${esc(g)}</p>` + l.map((z) => voce(z.id, z.cosa, z.perche)).join('');
    html += `<p class="piede">Programma: ${esc(cfg && cfg.repo ? cfg.owner + '/' + cfg.repo + ' · ' + FILE : 'copia sul telefono')}</p>`;
    return html;
  }

  function disegna() {
    document.querySelectorAll('.schede button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.vista === vista)));
    const main = $('vista');
    if (!dati) {
      main.innerHTML = '';
      if (!collegato) main.appendChild($('t-collega').content.cloneNode(true));
      $('adesso').hidden = true;
      return;
    }
    disegnaAdesso();
    main.innerHTML = vista === 'dom' || vista === 'lun' ? vistaGiorno(vista) : vista === 'extra' ? vistaExtra() : vista === 'spese' ? vistaSpese() : vistaInfo();
    document.querySelectorAll('.nota').forEach(adatta);
  }

  function adatta(t) { t.style.height = 'auto'; t.style.height = Math.max(36, t.scrollHeight + 2) + 'px'; }

  // ---------- eventi ----------
  document.querySelector('.schede').addEventListener('click', (ev) => {
    const b = ev.target.closest('button[data-vista]');
    if (!b) return;
    vista = b.dataset.vista;
    sessionStorage.setItem(LS.vista, vista);
    disegna();
    window.scrollTo({ top: 0 });
  });

  document.body.addEventListener('click', (ev) => {
    const sp = ev.target.closest('.spunta');
    if (sp) {
      const id = sp.dataset.id;
      const s = Object.assign({}, mie.spunte[id] || {});
      s.fatto = !s.fatto; s.t = Date.now();
      mie.spunte[id] = s;
      salvaMie();
      disegna();
      return;
    }
    const x = ev.target.closest('[data-via]');
    if (x) {
      mie.spese = mie.spese.filter((s) => s.id !== x.dataset.via);
      mie.cancellate = [...(mie.cancellate || []), x.dataset.via];
      salvaMie();
      disegna();
      return;
    }
    const salta = ev.target.closest('[data-salta]');
    if (salta) {
      ev.preventDefault();
      const c = tappaCorrente();
      if (c && vista !== (c.giorno === GIORNI.lun ? 'lun' : 'dom')) { vista = c.giorno === GIORNI.lun ? 'lun' : 'dom'; disegna(); }
      const el = document.getElementById('t-' + salta.dataset.salta);
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });

  const attesaNote = {};
  document.body.addEventListener('input', (ev) => {
    const t = ev.target;
    if (t.classList.contains('nota')) {
      adatta(t);
      clearTimeout(attesaNote[t.dataset.id]);
      attesaNote[t.dataset.id] = setTimeout(() => {
        const s = Object.assign({}, mie.spunte[t.dataset.id] || {});
        s.nota = t.value; s.t = Date.now();
        mie.spunte[t.dataset.id] = s;
        salvaMie();
      }, 700);
    }
    if (t.id === 'c-huf') $('c-eur').value = t.value ? (parseFloat(t.value.replace(',', '.')) / cambio()).toLocaleString('it-IT', { maximumFractionDigits: 2 }) : '';
    if (t.id === 'c-eur') $('c-huf').value = t.value ? fmt(parseFloat(t.value.replace(',', '.')) * cambio()) : '';
  });

  document.body.addEventListener('submit', (ev) => {
    if (ev.target.id !== 'f-spesa') return;
    ev.preventDefault();
    const f = new FormData(ev.target);
    const importo = parseFloat(String(f.get('importo')).replace(/\./g, '').replace(',', '.'));
    if (!isFinite(importo)) return;
    mie.spese.push({ id: 's' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), desc: String(f.get('desc')).trim(), importo, valuta: f.get('valuta'), quando: new Date().toISOString() });
    salvaMie();
    disegna();
  });

  $('aggiorna').addEventListener('click', carica);
  window.addEventListener('online', sincronizza);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { disegna(); sincronizza(); } });
  setInterval(() => { if (!document.hidden) disegnaAdesso(); }, 60000);

  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});

  disegna();
  stato(dati ? undefined : 'Carico il programma…');
  carica();
})();
