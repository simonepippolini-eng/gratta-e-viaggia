/* Gratta & Viaggia — mappa del mondo da grattare, con i dati in un repository GitHub privato. */
(() => {
  'use strict';

  // ---------- Costanti e utilità ----------
  const $ = (id) => document.getElementById(id);
  const PAESI = window.GV_PAESI;
  const WORLD = window.GV_WORLD;
  const CONTINENTI = { EU: 'Europa', AS: 'Asia', AF: 'Africa', NA: 'Nord America', SA: 'Sud America', OC: 'Oceania', AN: 'Antartide' };
  // Colori per numero di visite: ogni livello è una sfumatura (chiaro → scuro); da 5 in su, olografico.
  const VOLTE = [
    ['#ff8f7e', '#e5383b', '#9d0208'],
    ['#9be8b0', '#2fb36d', '#11643d'],
    ['#9fd8ff', '#3a86ff', '#1b3fa6'],
    ['#dcc0ff', '#9d4edd', '#4c1489'],
    ['#ff7eb3', '#ffd166', '#7cf29c', '#6ecbff', '#b388ff'],
  ];
  const ETICHETTE_VOLTE = ['1', '2', '3', '4', '5+'];
  const ORO = [[0, '#7d5f28'], [0.1, '#d9b56a'], [0.2, '#f6e4b0'], [0.3, '#b88f40'], [0.42, '#e8cc85'], [0.55, '#8a6a2e'], [0.68, '#f0d89a'], [0.82, '#c39a4a'], [1, '#7d5f28']];
  const RAME = [[0, '#7a4a2a'], [0.15, '#c98a5a'], [0.3, '#f0c9a0'], [0.45, '#a86a3e'], [0.6, '#e0b086'], [0.78, '#8c5532'], [1, '#c98a5a']];
  const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';
  const SANS = '-apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
  const API = 'https://api.github.com';
  const FILE = 'viaggi.json';
  const LS = { cfg: 'gev.cfg', dati: 'gev.dati', sha: 'gev.sha', coda: 'gev.coda', viaggio: 'gev.viaggio' };
  const CORNICE = location.hash === '#cornice';
  const SOGLIA = 0.6; // quota di oro da grattare per scoprire il paese

  const clona = (o) => JSON.parse(JSON.stringify(o));
  const uid = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const leggiLS = (k, def) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } };
  const scriviLS = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* spazio pieno */ } };
  const semplifica = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const oggi = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const daData = (s) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(s + 'T12:00:00') : null);
  const dataLunga = (s) => { const d = daData(s); return d ? d.toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }) : ''; };
  const dataBreve = (s) => { const d = daData(s); return d ? d.toLocaleDateString('it-IT', { month: 'short', year: 'numeric' }) : ''; };
  const percTesto = (p) => (p < 10 ? p.toLocaleString('it-IT', { maximumFractionDigits: 1, minimumFractionDigits: p > 0 ? 1 : 0 }) : Math.round(p).toLocaleString('it-IT')) + '%';
  const bandieraDa = (cc) => (cc && cc.length === 2 ? String.fromCodePoint(...cc.toUpperCase().split('').map((c) => 0x1F1E6 + c.charCodeAt(0) - 65)) : '📍');
  const el = (tag, cls, testo) => { const e = document.createElement(tag); if (cls) e.className = cls; if (testo != null) e.textContent = testo; return e; };

  // ---------- Geodati ----------
  const features = GV.feature(WORLD, WORLD.objects.countries).features;
  const perChiave = new Map();
  features.forEach((f, i) => {
    f.key = f.id ? String(f.id) : 'n:' + f.properties.name;
    f.idx = i;
    f.area = GV.geoArea(f);
    if (!perChiave.has(f.key)) perChiave.set(f.key, []);
    perChiave.get(f.key).push(f);
  });
  const perAlpha2 = new Map(Object.entries(PAESI).filter(([, v]) => v.a).map(([k, v]) => [v.a.toLowerCase(), k]));
  const areaTotale = features.reduce((s, f) => s + f.area, 0);
  const areaPaese = (k) => (perChiave.get(k) || []).reduce((s, f) => s + f.area, 0);
  const principale = (k) => (perChiave.get(k) || []).reduce((a, b) => (!a || b.area > a.area ? b : a), null);
  const info = (k) => PAESI[k] || { n: String(k).replace(/^n:/, ''), a: '', c: 'EU', f: '🏳️' };
  const volteDi = (k) => Math.max(1, (dati.paesi[k] && dati.paesi[k].volte) || 1);
  const livelloDi = (k) => Math.min(volteDi(k), VOLTE.length) - 1;
  const coloreDi = (k) => VOLTE[livelloDi(k)][1];
  // Sfumatura su canvas lungo la diagonale del paese (o di un rettangolo)
  function sfumaturaCanvas(x, b, liv) {
    const [[x0, y0], [x1, y1]] = b;
    const g = x.createLinearGradient(x0, y0, x1, y1);
    const st = VOLTE[liv];
    st.forEach((c, i) => g.addColorStop(i / (st.length - 1), c));
    return g;
  }
  const sfumaturaCss = (liv) => `linear-gradient(135deg, ${VOLTE[liv].join(', ')})`;
  const volteTesto = (n) => (n === 1 ? 'una volta' : n + ' volte');
  const paeseDi = (lon, lat) => { const f = features.find((g) => GV.geoContains(g, [lon, lat])); return f ? f.key : ''; };

  // ---------- Dati ----------
  const vuoto = () => ({ versione: 1, nome: '', paesi: {}, posti: [], aggiornato: null });
  function normalizza(d) {
    const v = vuoto();
    if (!d || typeof d !== 'object') return v;
    v.nome = typeof d.nome === 'string' ? d.nome.slice(0, 30) : '';
    if (d.paesi && typeof d.paesi === 'object') {
      for (const [k, p] of Object.entries(d.paesi)) {
        if (perChiave.has(k) && p) {
          v.paesi[k] = { data: String(p.data || ''), nota: String(p.nota || '').slice(0, 140) };
          if (+p.volte > 1) v.paesi[k].volte = Math.min(99, Math.floor(+p.volte));
        }
      }
    }
    if (Array.isArray(d.posti)) {
      v.posti = d.posti.filter((p) => p && isFinite(+p.lat) && isFinite(+p.lon)).map((p) => ({
        id: String(p.id || uid()), nome: String(p.nome || 'Posto').slice(0, 80), lat: +p.lat, lon: +p.lon,
        paese: p.paese && perChiave.has(String(p.paese)) ? String(p.paese) : '',
        data: String(p.data || ''), viaggio: String(p.viaggio || '').slice(0, 60), nota: String(p.nota || '').slice(0, 500),
      }));
    }
    v.aggiornato = typeof d.aggiornato === 'string' ? d.aggiornato : null;
    return v;
  }
  function applica(dati, op) {
    let d = clona(dati);
    switch (op.t) {
      case 'gratta': d.paesi[op.k] = { data: op.data || '', nota: op.nota || '' }; break;
      case 'ricopri': delete d.paesi[op.k]; break;
      case 'volte': if (d.paesi[op.k]) { const n = Math.max(1, Math.min(99, Math.floor(+op.n) || 1)); if (n > 1) d.paesi[op.k].volte = n; else delete d.paesi[op.k].volte; } break;
      case 'posto': { const i = d.posti.findIndex((p) => p.id === op.p.id); if (i >= 0) d.posti[i] = op.p; else d.posti.push(op.p); break; }
      case 'togli': d.posti = d.posti.filter((p) => p.id !== op.id); break;
      case 'nome': d.nome = op.nome; break;
      case 'tutto': d = normalizza(op.dati); break;
      case 'unisci': {
        const o = normalizza(op.dati);
        for (const [k, v] of Object.entries(o.paesi)) {
          if (!d.paesi[k]) d.paesi[k] = v;
          else if ((v.volte || 1) > (d.paesi[k].volte || 1)) d.paesi[k].volte = v.volte;
        }
        for (const p of o.posti) if (!d.posti.some((q) => q.id === p.id)) d.posti.push(p);
        if (!d.nome && o.nome) d.nome = o.nome;
        break;
      }
      default: return d;
    }
    d.aggiornato = new Date().toISOString();
    return d;
  }

  let cfg = leggiLS(LS.cfg, null);
  let base = normalizza(leggiLS(LS.dati, null));
  let sha = leggiLS(LS.sha, null);
  let coda = leggiLS(LS.coda, []);
  const vista = () => coda.reduce(applica, base);
  let dati = vista();
  const persisti = () => { scriviLS(LS.dati, base); scriviLS(LS.sha, sha); scriviLS(LS.coda, coda); };

  function cambia(op) {
    coda.push(op);
    scriviLS(LS.coda, coda);
    dati = vista();
    disegna();
    pianificaSalvataggio();
  }

  // ---------- GitHub ----------
  const b64 = (s) => { const b = new TextEncoder().encode(s); let bin = ''; for (let i = 0; i < b.length; i += 0x8000) bin += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(bin); };
  const unb64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(String(s).replace(/\s/g, '')), (c) => c.charCodeAt(0)));
  const intestazioni = (token, json) => Object.assign({ Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + token, 'X-GitHub-Api-Version': '2022-11-28' }, json ? { 'Content-Type': 'application/json' } : {});
  const percorsoRepo = (c) => `/repos/${encodeURIComponent(c.owner)}/${encodeURIComponent(c.repo)}`;
  const gh = (percorso, opt = {}) => fetch(API + percorso, Object.assign({}, opt, { cache: 'no-store', referrerPolicy: 'no-referrer', headers: intestazioni(cfg.token, !!opt.body) }));

  async function scaricaRemoto() {
    const r = await gh(percorsoRepo(cfg) + '/contents/' + FILE);
    if (r.status === 404) { base = vuoto(); sha = null; persisti(); return; }
    if (!r.ok) { const e = new Error('HTTP ' + r.status); e.status = r.status; throw e; }
    const j = await r.json();
    base = normalizza(JSON.parse(unb64(j.content || '') || '{}'));
    sha = j.sha;
    persisti();
  }

  function messaggioCommit() {
    const op = coda[coda.length - 1] || {};
    if (op.t === 'gratta') return 'Grattato: ' + info(op.k).n;
    if (op.t === 'ricopri') return 'Ricoperto: ' + info(op.k).n;
    if (op.t === 'posto') return 'Posto: ' + op.p.nome;
    if (op.t === 'togli') return 'Tolto un posto';
    return 'Aggiorna i viaggi';
  }

  let timerSalva = 0;
  let salvataggio = null;
  const pianificaSalvataggio = (ms = 700) => { clearTimeout(timerSalva); timerSalva = setTimeout(salva, ms); };

  async function salva() {
    if (salvataggio) { pianificaSalvataggio(900); return; }
    if (!coda.length) return;
    if (!cfg || cfg.modo !== 'github') { base = vista(); coda = []; persisti(); statoSync('locale'); return; }
    salvataggio = (async () => {
      statoSync('attesa', 'Salvo nel repository…');
      for (let tentativo = 0; tentativo < 3; tentativo++) {
        try {
          const n = coda.length;
          const nuovo = vista();
          const corpo = { message: messaggioCommit(), content: b64(JSON.stringify(nuovo, null, 1)) };
          if (sha) corpo.sha = sha;
          const r = await gh(percorsoRepo(cfg) + '/contents/' + FILE, { method: 'PUT', body: JSON.stringify(corpo) });
          if (r.ok) {
            const j = await r.json();
            sha = j.content.sha; base = nuovo; coda = coda.slice(n); persisti();
            statoSync('ok');
            if (coda.length) pianificaSalvataggio(300);
            return;
          }
          if (r.status === 409 || r.status === 422) { await scaricaRemoto(); continue; } // il file è cambiato altrove: riprendo e riapplico
          if (r.status === 401) { statoSync('off', 'Chiave scaduta o non valida'); return; }
          if (r.status === 403 || r.status === 404) { statoSync('off', 'La chiave non può scrivere nel repository'); return; }
          throw new Error('HTTP ' + r.status);
        } catch (e) {
          statoSync('off', 'Offline: ' + coda.length + ' modifiche in attesa');
          return;
        }
      }
    })();
    try { await salvataggio; } finally { salvataggio = null; }
  }

  let ultimaSync = 0;
  async function sincronizza() {
    if (!cfg || cfg.modo !== 'github') { statoSync(cfg ? 'locale' : 'off', cfg ? null : 'Non collegato'); return; }
    ultimaSync = Date.now();
    statoSync('attesa', 'Sincronizzo…');
    try {
      await scaricaRemoto();
      dati = vista();
      disegna();
      if (coda.length) await salva(); else statoSync('ok');
    } catch (e) {
      if (e.status === 401) statoSync('off', 'Chiave scaduta o non valida');
      else if (e.status === 404 || e.status === 403) statoSync('off', 'Repository non raggiungibile con questa chiave');
      else statoSync('off', 'Offline: uso i dati salvati sul dispositivo');
    }
  }

  async function collega(owner, repo, token) {
    let r;
    try {
      r = await fetch(API + percorsoRepo({ owner, repo }), { cache: 'no-store', referrerPolicy: 'no-referrer', headers: intestazioni(token) });
    } catch (e) { throw 'Non riesco a raggiungere GitHub: controlla la connessione.'; }
    if (r.status === 401) throw 'La chiave non è valida o è scaduta.';
    if (r.status === 404 || r.status === 403) throw 'Non trovo il repository: controlla il nome e che la chiave abbia accesso proprio a quel repository.';
    if (!r.ok) throw 'GitHub risponde con un errore (' + r.status + '). Riprova tra poco.';
    const j = await r.json();
    if (!j.private) throw 'Questo repository è pubblico: per tenere privati i tuoi viaggi usa un repository privato.';
    const locali = vista();
    const avevaDati = Object.keys(locali.paesi).length > 0 || locali.posti.length > 0;
    const vecchio = cfg;
    cfg = { modo: 'github', owner, repo, token };
    try {
      base = vuoto(); sha = null; coda = [];
      await scaricaRemoto();
    } catch (e) {
      cfg = vecchio;
      throw e.status === 403 || e.status === 404 ? 'La chiave non può leggere il repository: nei permessi metti Contents → Read and write.' : 'Non riesco a leggere i dati dal repository.';
    }
    scriviLS(LS.cfg, cfg);
    if (avevaDati) coda = [{ t: 'unisci', dati: locali }];
    persisti();
    dati = vista();
    disegna();
    if (coda.length) await salva(); else statoSync('ok');
  }

  // ---------- Stato in alto ----------
  function statoSync(stato, testo) {
    const e = $('sync-stato');
    const testi = { ok: 'Salvato nel tuo GitHub privato', locale: 'Solo su questo dispositivo', attesa: 'Un attimo…', off: 'Non collegato' };
    e.textContent = testo || testi[stato] || '';
    e.className = 'brand-sub ' + (stato === 'ok' ? 'ok' : stato === 'off' ? 'off' : 'attesa');
    if (aperto === 'f-altro') riempiAltro();
  }

  // ---------- Mappa ----------
  let W = 0;
  let H = 0;
  const svg = GV.select('#mappa');
  const proiezione = GV.geoNaturalEarth1();
  const percorso = GV.geoPath(proiezione);
  let tileCache = null;

  function tileScaglie() {
    if (tileCache) return tileCache;
    const c = document.createElement('canvas');
    c.width = c.height = 96;
    const x = c.getContext('2d');
    for (let i = 0; i < 900; i++) {
      x.fillStyle = Math.random() < 0.5 ? `rgba(255,248,220,${(Math.random() * 0.55).toFixed(2)})` : `rgba(90,62,18,${(Math.random() * 0.45).toFixed(2)})`;
      const s = Math.random() * 1.6 + 0.4;
      x.fillRect(Math.random() * 96, Math.random() * 96, s, s);
    }
    x.globalAlpha = 0.14;
    for (let i = 0; i < 40; i++) {
      x.strokeStyle = Math.random() < 0.5 ? '#fff6d8' : '#6b4c18';
      x.lineWidth = Math.random() * 0.8 + 0.2;
      const y = Math.random() * 96;
      x.beginPath(); x.moveTo(0, y); x.lineTo(96, y + (Math.random() - 0.5) * 6); x.stroke();
    }
    tileCache = c;
    return c;
  }
  function gradienteMetallo(x, x0, y0, x1, y1, tema) {
    const g = x.createLinearGradient(x0, y0, x1, y1);
    (tema === 'carta' ? RAME : ORO).forEach(([o, col]) => g.addColorStop(o, col));
    return g;
  }

  const defs = svg.append('defs');
  const gradOceano = defs.append('radialGradient').attr('id', 'oceano').attr('cx', '50%').attr('cy', '40%').attr('r', '70%');
  gradOceano.append('stop').attr('offset', '0%').attr('stop-color', '#143a5e');
  gradOceano.append('stop').attr('offset', '100%').attr('stop-color', '#0a1a2e');
  const gradFoil = defs.append('linearGradient').attr('id', 'foil').attr('gradientUnits', 'userSpaceOnUse');
  ORO.forEach(([o, c]) => gradFoil.append('stop').attr('offset', o).attr('stop-color', c));
  VOLTE.forEach((st, i) => {
    const g = defs.append('linearGradient').attr('id', 'volte-' + (i + 1)).attr('x1', 0).attr('y1', 0).attr('x2', 1).attr('y2', i === VOLTE.length - 1 ? 0.6 : 1);
    st.forEach((c, j) => g.append('stop').attr('offset', j / (st.length - 1)).attr('stop-color', c));
  });
  const pattern = defs.append('pattern').attr('id', 'scaglie').attr('patternUnits', 'userSpaceOnUse').attr('width', 96).attr('height', 96);
  pattern.append('image').attr('width', 96).attr('height', 96).attr('href', tileScaglie().toDataURL());

  const gZoom = svg.append('g');
  const pOceano = gZoom.append('path').datum({ type: 'Sphere' }).attr('class', 'oceano');
  const pReticolo = gZoom.append('path').datum(GV.geoGraticule10()).attr('class', 'reticolo');
  const gPaesi = gZoom.append('g');
  const gLucido = gZoom.append('g');
  const pBordo = gZoom.append('path').datum({ type: 'Sphere' }).attr('class', 'bordo-mondo');
  const gSpilli = gZoom.append('g');

  const percorsiPaesi = gPaesi.selectAll('path').data(features).join('path')
    .attr('class', 'paese foil')
    .on('click', (ev, f) => { nascondiHint(); apriPaese(f.key); });
  percorsiPaesi.append('title').text((f) => info(f.key).n);

  let kZoom = 1;
  const comportamentoZoom = GV.zoom().scaleExtent([1, 60]).on('zoom', (ev) => {
    gZoom.attr('transform', ev.transform);
    if (ev.transform.k !== kZoom) { kZoom = ev.transform.k; aggiornaSpilli(); pattern.attr('patternTransform', `scale(${(1 / kZoom).toFixed(4)})`); }
  });
  svg.call(comportamentoZoom).on('dblclick.zoom', null);

  let limitiMondo = [[0, 0], [1, 1]];
  function ridimensiona() {
    const r = $('mappa').getBoundingClientRect();
    W = Math.max(200, r.width); H = Math.max(200, r.height);
    proiezione.fitExtent([[10, 10], [W - 10, H - 10]], { type: 'Sphere' });
    gradFoil.attr('x1', 0).attr('y1', 0).attr('x2', W).attr('y2', H * 0.7);
    pOceano.attr('d', percorso); pReticolo.attr('d', percorso); pBordo.attr('d', percorso);
    percorsiPaesi.attr('d', percorso);
    gLucido.selectAll('path').attr('d', percorso);
    limitiMondo = percorso.bounds({ type: 'Sphere' });
    comportamentoZoom.translateExtent(limitiMondo).extent([[0, 0], [W, H]]);
    aggiornaSpilli(true);
  }

  const vincola = (t) => comportamentoZoom.constrain()(t, [[0, 0], [W, H]], limitiMondo);
  function zoomSuLimiti(b, maxK = 8, durata = 800) {
    const [[x0, y0], [x1, y1]] = b;
    const k = Math.max(1, Math.min(maxK, 0.82 / Math.max((x1 - x0) / W, (y1 - y0) / H)));
    const t = vincola(GV.zoomIdentity.translate(W / 2, H / 2).scale(k).translate(-(x0 + x1) / 2, -(y0 + y1) / 2));
    if (durata) svg.transition().duration(durata).call(comportamentoZoom.transform, t);
    else svg.call(comportamentoZoom.transform, t);
  }
  const zoomSuPaese = (k, maxK = 6) => { const f = principale(k); if (f) zoomSuLimiti(percorso.bounds(f), maxK); };
  const zoomSuPunto = (p, k = 7) => { const xy = proiezione([p.lon, p.lat]); if (xy) zoomSuLimiti([[xy[0] - 1, xy[1] - 1], [xy[0] + 1, xy[1] + 1]], k); };
  const zoomMondo = (durata = 800) => svg.transition().duration(durata).call(comportamentoZoom.transform, GV.zoomIdentity);
  function vistaIniziale() {
    if (W >= 760 || CORNICE) return;
    const [[x0, y0], [x1, y1]] = percorso.bounds({ type: 'MultiPoint', coordinates: [[-14, 35], [38, 35], [-14, 63], [38, 63]] });
    const altezzaMondo = limitiMondo[1][1] - limitiMondo[0][1];
    const k = Math.min(8, Math.max(H / altezzaMondo, 0.82 / Math.max((x1 - x0) / W, (y1 - y0) / H)));
    svg.call(comportamentoZoom.transform, vincola(GV.zoomIdentity.translate(W / 2, H / 2).scale(k).translate(-(x0 + x1) / 2, -(y0 + y1) / 2)));
  }

  function aggiornaSpilli(forza) {
    const k = kZoom || 1;
    gSpilli.selectAll('g.sp').each(function (p) {
      const g = GV.select(this);
      if (forza) { const xy = proiezione([p.lon, p.lat]); g.attr('transform', xy ? `translate(${xy[0]},${xy[1]})` : 'translate(-9999,-9999)'); }
      g.select('.spillo-alone').attr('r', 10 / k + 1);
      g.select('.spillo').attr('r', 4.2 / k + 0.4);
    });
  }

  function disegna() {
    percorsiPaesi
      .attr('class', (f) => 'paese ' + (dati.paesi[f.key] ? 'visto' : 'foil'))
      .attr('fill', (f) => (dati.paesi[f.key] ? `url(#volte-${livelloDi(f.key) + 1})` : null));
    gLucido.selectAll('path')
      .data(features.filter((f) => !dati.paesi[f.key]), (f) => f.idx)
      .join('path').attr('class', 'lucido').attr('d', percorso);
    gSpilli.selectAll('g.sp')
      .data(dati.posti, (p) => p.id)
      .join((entra) => {
        const g = entra.append('g').attr('class', 'sp');
        g.append('circle').attr('class', 'spillo-alone');
        g.append('circle').attr('class', 'spillo');
        g.append('title');
        return g;
      })
      .on('click', (ev, p) => { ev.stopPropagation(); mostraDidascalia(p); })
      .select('title').text((p) => p.nome);
    aggiornaSpilli(true);
    aggiornaStatistiche();
    aggiornaLegenda();
    if (aperto === 'f-diario') disegnaDiario();
    if (aperto === 'f-altro') riempiAltro();
    if (aperto === 'f-cerca-paese') disegnaListaPaesi();
    aggiornaHint();
  }
  function evidenzia(k) {
    percorsiPaesi.filter((f) => f.key === k).classed('appena', false).each(function () { void this.getBoundingClientRect(); }).classed('appena', true);
    setTimeout(() => percorsiPaesi.classed('appena', false), 1700);
  }

  // ---------- Legenda delle visite ----------
  function aggiornaLegenda() {
    const lg = $('legenda');
    const chiavi = Object.keys(dati.paesi);
    lg.hidden = !chiavi.length;
    if (!chiavi.length) return;
    const conta = VOLTE.map(() => 0);
    chiavi.forEach((k) => conta[livelloDi(k)]++);
    lg.replaceChildren(el('span', 'legenda-tit', 'Volte'), ...VOLTE.map((_, i) => {
      const v = el('span', 'legenda-voce' + (conta[i] ? '' : ' spenta'));
      const c = el('i'); c.style.background = sfumaturaCss(i);
      v.append(c, document.createTextNode(ETICHETTE_VOLTE[i]));
      v.title = conta[i] + (conta[i] === 1 ? ' paese' : ' paesi');
      return v;
    }));
  }

  // ---------- Statistiche ----------
  function statistiche() {
    const chiavi = Object.keys(dati.paesi);
    const area = chiavi.reduce((s, k) => s + areaPaese(k), 0);
    return {
      paesi: chiavi.length,
      perc: (area / areaTotale) * 100,
      continenti: new Set(chiavi.map((k) => info(k).c)).size,
      posti: dati.posti.length,
    };
  }
  function aggiornaStatistiche() {
    const s = statistiche();
    $('st-paesi').textContent = s.paesi;
    $('st-mondo').textContent = percTesto(s.perc);
    $('st-continenti').textContent = s.continenti + '/7';
    $('st-posti').textContent = s.posti;
    if (piedeCornice) piedeCornice.replaceChildren(document.createTextNode(titoloPredefinito()), el('small', null, testoStatistiche(s)));
  }
  const testoStatistiche = (s) => `${s.paesi} ${s.paesi === 1 ? 'paese' : 'paesi'} · ${s.continenti} ${s.continenti === 1 ? 'continente' : 'continenti'} · ${percTesto(s.perc)} del mondo · ${s.posti} ${s.posti === 1 ? 'posto' : 'posti'}`;
  const titoloPredefinito = () => (dati.nome ? 'Il mondo di ' + dati.nome : 'Il mio mondo grattato');

  // ---------- Suggerimento ----------
  let hintNascosto = false;
  function aggiornaHint() {
    const h = $('hint');
    if (hintNascosto) { h.style.opacity = '0'; return; }
    h.textContent = Object.keys(dati.paesi).length ? 'Tocca un paese dorato per grattarlo' : 'Inizia da casa: tocca l\'Italia e grattala ✦';
  }
  function nascondiHint() { hintNascosto = true; $('hint').style.opacity = '0'; }

  // ---------- Fogli ----------
  let aperto = null;
  function apri(id) {
    if (aperto && aperto !== id) $(aperto).hidden = true;
    aperto = id;
    $(id).hidden = false;
    $('velo').hidden = false;
  }
  function chiudi() {
    if (!aperto) return;
    if (aperto === 'f-benvenuto' && !cfg) return;
    $(aperto).hidden = true;
    if (aperto === 'f-gratta') gratta = null;
    aperto = null;
    $('velo').hidden = true;
  }
  $('velo').addEventListener('click', chiudi);
  document.querySelectorAll('[data-chiudi]').forEach((b) => b.addEventListener('click', chiudi));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') chiudi(); });

  let timerToast = 0;
  function toast(t, ms = 2600) {
    const e = $('toast');
    e.textContent = t; e.hidden = false;
    clearTimeout(timerToast);
    timerToast = setTimeout(() => { e.hidden = true; }, ms);
  }

  // ---------- Carta da grattare ----------
  let gratta = null;
  let dataSuggerita = null;
  const foilEl = $('g-foil');

  function apriPaese(k) {
    if (!dati.paesi[k]) { apriGratta(k); return; }
    const m = info(k);
    const p = dati.paesi[k];
    $('p-bandiera').textContent = m.f;
    $('p-nome').textContent = m.n;
    $('p-continente').textContent = CONTINENTI[m.c] || '';
    $('p-quando').textContent = (p.data ? 'Grattato il ' + dataLunga(p.data) : 'Grattato') + (p.nota ? ' · ' + p.nota : '');
    const mostraVolte = () => {
      const n = volteDi(k);
      $('p-volte').textContent = volteTesto(n);
      $('p-campione').style.background = sfumaturaCss(livelloDi(k));
      $('p-meno').disabled = n <= 1;
    };
    mostraVolte();
    $('p-meno').onclick = () => { cambia({ t: 'volte', k, n: volteDi(k) - 1 }); mostraVolte(); };
    $('p-piu').onclick = () => { cambia({ t: 'volte', k, n: volteDi(k) + 1 }); mostraVolte(); evidenzia(k); };
    const ul = $('p-posti');
    ul.replaceChildren();
    const posti = dati.posti.filter((x) => x.paese === k).sort(perData);
    if (!posti.length) ul.append(el('li', 'vuoto', 'Nessun posto ancora: aggiungine uno.'));
    posti.forEach((x) => ul.append(rigaPosto(x, true)));
    $('p-aggiungi').onclick = () => { chiudi(); apriPosto({ paese: k }); };
    $('p-ricopri').onclick = () => {
      if (window.confirm(`Vuoi ricoprire ${m.n} d'oro? I posti restano nel diario.`)) { cambia({ t: 'ricopri', k }); chiudi(); toast(`${m.n} ricoperto`); }
    };
    apri('f-paese');
  }

  function apriGratta(k) {
    const m = info(k);
    const f = principale(k);
    if (!f) return;
    $('g-nome').textContent = m.n;
    $('g-bandiera').textContent = m.f;
    $('g-occhiello').textContent = 'Gratta per scoprire · ' + (CONTINENTI[m.c] || '');
    $('g-form').hidden = true;
    $('g-azioni').hidden = false;
    $('g-barra').style.width = '0';
    $('g-data').value = dataSuggerita || oggi();
    $('g-nota').value = '';
    dataSuggerita = null;
    apri('f-gratta');
    requestAnimationFrame(() => preparaCarta(k, f, m));
  }

  function preparaCarta(k, f, m) {
    const box = $('g-carta').getBoundingClientRect();
    const w = box.width;
    const h = box.height;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const tele = ['g-base', 'g-foil', 'g-fx'].map($);
    tele.forEach((c) => { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); c.getContext('2d').setTransform(dpr, 0, 0, dpr, 0, 0); });
    foilEl.style.transition = 'none';
    foilEl.style.opacity = '1';
    void foilEl.offsetWidth;
    foilEl.style.transition = '';

    const c = GV.geoCentroid(f);
    const pr = GV.geoAzimuthalEqualArea().rotate([-c[0], -c[1]]).clipAngle(90).fitExtent([[w * 0.1, h * 0.12], [w * 0.9, h * 0.88]], f);

    const bc = tele[0].getContext('2d');
    const bp = GV.geoPath(pr, bc);
    bc.clearRect(0, 0, w, h);
    bc.beginPath();
    features.forEach((g) => { if (g.key !== k) bp(g); });
    bc.fillStyle = 'rgba(255,255,255,0.05)'; bc.fill();
    bc.lineWidth = 0.7; bc.strokeStyle = 'rgba(255,255,255,0.14)'; bc.stroke();
    bc.save();
    bc.beginPath(); bp(f);
    bc.fillStyle = sfumaturaCanvas(bc, bp.bounds(f), livelloDi(k)); bc.shadowColor = 'rgba(0,0,0,0.5)'; bc.shadowBlur = 20; bc.fill();
    bc.restore();
    const lucentezza = bc.createLinearGradient(0, 0, w, h);
    lucentezza.addColorStop(0, 'rgba(255,255,255,0.28)'); lucentezza.addColorStop(0.5, 'rgba(255,255,255,0)'); lucentezza.addColorStop(1, 'rgba(0,0,0,0.18)');
    bc.beginPath(); bp(f); bc.fillStyle = lucentezza; bc.fill();
    bc.lineWidth = 1.4; bc.strokeStyle = 'rgba(255,255,255,0.9)'; bc.stroke();
    // i posti del paese, se ci sono già
    dati.posti.filter((p) => p.paese === k).forEach((p) => {
      const xy = pr([p.lon, p.lat]);
      if (!xy) return;
      bc.beginPath(); bc.arc(xy[0], xy[1], 4, 0, Math.PI * 2); bc.fillStyle = '#fff'; bc.fill();
      bc.lineWidth = 1.5; bc.strokeStyle = '#0b1a2e'; bc.stroke();
    });

    const fc = tele[1].getContext('2d');
    const fp = GV.geoPath(pr, fc);
    fc.clearRect(0, 0, w, h);
    fc.globalCompositeOperation = 'source-over';
    fc.beginPath(); fp(f);
    fc.lineWidth = Math.max(4, w * 0.008); fc.lineJoin = 'round';
    fc.strokeStyle = gradienteMetallo(fc, 0, 0, w, h * 0.8); fc.stroke(); // bordo spesso: anche le isole piccole si possono grattare
    fc.fillStyle = gradienteMetallo(fc, 0, 0, w, h * 0.8); fc.fill();
    fc.globalAlpha = 0.75; fc.fillStyle = fc.createPattern(tileScaglie(), 'repeat'); fc.fill(); fc.globalAlpha = 1;
    fc.lineWidth = 1; fc.strokeStyle = 'rgba(90,64,20,0.8)'; fc.stroke();

    gratta = { k, w, h, fc, fx: tele[2].getContext('2d'), totale: contaOpachi(tele[1]), ultimo: null, fatto: false, particelle: [], controllo: 0 };
  }

  function contaOpachi(c) {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0;
    for (let i = 3; i < d.length; i += 4 * 5) if (d[i] > 40) n++;
    return n;
  }
  const puntoLocale = (e) => { const r = foilEl.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

  foilEl.addEventListener('pointerdown', (e) => {
    if (!gratta || gratta.fatto) return;
    e.preventDefault();
    foilEl.setPointerCapture(e.pointerId);
    gratta.ultimo = puntoLocale(e);
    grattaTra(gratta.ultimo, gratta.ultimo);
  });
  foilEl.addEventListener('pointermove', (e) => {
    if (!gratta || gratta.fatto || !gratta.ultimo) return;
    const eventi = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    for (const ev of eventi) { const p = puntoLocale(ev); grattaTra(gratta.ultimo, p); gratta.ultimo = p; }
    controllaProgresso();
  });
  ['pointerup', 'pointercancel'].forEach((t) => foilEl.addEventListener(t, () => { if (gratta) { gratta.ultimo = null; controllaProgresso(true); } }));

  function grattaTra(a, b) {
    const c = gratta.fc;
    c.save();
    c.globalCompositeOperation = 'destination-out';
    c.lineCap = 'round'; c.lineJoin = 'round';
    c.lineWidth = Math.max(24, gratta.w * 0.08);
    c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x + 0.01, b.y); c.stroke();
    c.restore();
    if (gratta.particelle.length < 260) {
      for (let i = 0; i < 2; i++) {
        gratta.particelle.push({ x: b.x, y: b.y, vx: (Math.random() - 0.5) * 3, vy: -Math.random() * 2, vita: 1, s: 1.5 + Math.random() * 2.5, col: Math.random() < 0.5 ? '#f6e4b0' : '#c39a4a' });
      }
    }
    animaParticelle();
    if (navigator.vibrate && Math.random() < 0.12) navigator.vibrate(3);
  }
  function controllaProgresso(subito) {
    const ora = performance.now();
    if (!gratta || gratta.fatto || (!subito && ora - gratta.controllo < 150)) return;
    gratta.controllo = ora;
    const tolto = 1 - contaOpachi(foilEl) / Math.max(1, gratta.totale);
    $('g-barra').style.width = Math.min(100, (tolto / SOGLIA) * 100) + '%';
    if (tolto >= SOGLIA) rivela();
  }

  let raf = 0;
  function animaParticelle() {
    if (raf) return;
    const passo = () => {
      const g = gratta;
      if (!g) { raf = 0; return; }
      const c = g.fx;
      c.clearRect(0, 0, g.w, g.h);
      g.particelle = g.particelle.filter((p) => p.vita > 0);
      for (const p of g.particelle) {
        p.x += p.vx; p.y += p.vy; p.vy += 0.16; p.vita -= 0.025;
        c.globalAlpha = Math.max(0, p.vita);
        c.fillStyle = p.col;
        c.fillRect(p.x, p.y, p.s, p.s * 0.6);
      }
      c.globalAlpha = 1;
      raf = g.particelle.length ? requestAnimationFrame(passo) : 0;
    };
    raf = requestAnimationFrame(passo);
  }
  function esplosione() {
    if (!gratta) return;
    const { w, h } = gratta;
    for (let i = 0; i < 140; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 2 + Math.random() * 6;
      gratta.particelle.push({ x: w / 2, y: h / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 3, vita: 1.2, s: 2 + Math.random() * 4, col: ['#f6e4b0', '#d9b56a', '#ffffff', coloreDi(gratta.k)][i % 4] });
    }
    animaParticelle();
  }
  function rivela() {
    if (!gratta || gratta.fatto) return;
    gratta.fatto = true;
    $('g-barra').style.width = '100%';
    foilEl.style.opacity = '0';
    esplosione();
    if (navigator.vibrate) navigator.vibrate([12, 40, 24]);
    $('g-occhiello').textContent = 'Scoperto! · ' + (CONTINENTI[info(gratta.k).c] || '');
    $('g-azioni').hidden = true;
    $('g-form').hidden = false;
  }
  $('g-tutto').addEventListener('click', rivela);
  $('g-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!gratta) return;
    const k = gratta.k;
    cambia({ t: 'gratta', k, data: $('g-data').value, nota: $('g-nota').value.trim() });
    chiudi();
    evidenzia(k);
    toast(`${info(k).f} ${info(k).n} è sulla tua mappa!`);
  });

  // ---------- Elenco paesi ----------
  const chiaviOrdinate = [...perChiave.keys()].sort((a, b) => info(a).n.localeCompare(info(b).n, 'it'));
  function disegnaListaPaesi() {
    const q = semplifica($('cp-q').value);
    const ul = $('cp-lista');
    ul.replaceChildren();
    chiaviOrdinate.filter((k) => !q || semplifica(info(k).n).includes(q)).slice(0, 250).forEach((k) => {
      const m = info(k);
      const li = el('li', 'cliccabile');
      li.append(el('span', 'bandiera', m.f));
      const t = el('div', 'testo'); t.append(el('b', null, m.n), el('small', null, CONTINENTI[m.c] || '')); li.append(t);
      const p = dati.paesi[k];
      li.append(el('span', 'stato', p ? '✓ ' + (dataBreve(p.data) || 'grattato') : 'da grattare'));
      li.addEventListener('click', () => { chiudi(); zoomSuPaese(k); setTimeout(() => apriPaese(k), 350); });
      ul.append(li);
    });
  }
  $('cp-q').addEventListener('input', disegnaListaPaesi);
  $('btn-gratta').addEventListener('click', () => { $('cp-q').value = ''; disegnaListaPaesi(); apri('f-cerca-paese'); });

  // ---------- Posti ----------
  let scelta = null;
  let modifica = null;
  let filtroPaese = '';
  let timerCerca = 0;
  let richiesta = 0;
  const perData = (a, b) => String(a.data).localeCompare(String(b.data));

  function apriPosto({ paese = '', posto = null } = {}) {
    modifica = posto;
    filtroPaese = paese && info(paese).a ? info(paese).a.toLowerCase() : '';
    scelta = posto ? { lat: posto.lat, lon: posto.lon, nome: posto.nome, paese: posto.paese, desc: info(posto.paese).n } : null;
    $('t-posto').textContent = posto ? 'Modifica il posto' : paese ? 'Un posto in ' + info(paese).n : 'Aggiungi un posto';
    $('ps-q').value = '';
    $('ps-risultati').replaceChildren();
    $('ps-form').hidden = true;
    const dl = $('ps-viaggi');
    dl.replaceChildren();
    [...new Set(dati.posti.map((p) => p.viaggio).filter(Boolean))].forEach((v) => { const o = el('option'); o.value = v; dl.append(o); });
    apri('f-posto');
    if (posto) mostraFormPosto(posto);
    else setTimeout(() => $('ps-q').focus(), 60);
  }
  function mostraFormPosto(p) {
    $('ps-form').hidden = false;
    $('ps-scelto').textContent = `${info(scelta.paese).f || '📍'} ${scelta.desc || ''}`;
    $('ps-nome').value = p ? p.nome : scelta.nome;
    $('ps-data').value = p ? p.data || oggi() : oggi();
    $('ps-viaggio').value = p ? p.viaggio : leggiLS(LS.viaggio, '');
    $('ps-nota').value = p ? p.nota : '';
  }
  function scegli(r) {
    const lat = +r.lat;
    const lon = +r.lon;
    let paese = paeseDi(lon, lat);
    if (!paese && r.cc) paese = perAlpha2.get(r.cc) || '';
    scelta = { lat, lon, nome: r.nome, desc: r.desc, paese };
    $('ps-risultati').replaceChildren();
    mostraFormPosto(null);
  }
  async function cerca(q) {
    const id = ++richiesta;
    const ul = $('ps-risultati');
    if (q.trim().length < 2) { ul.replaceChildren(); return; }
    ul.replaceChildren(el('li', 'vuoto', 'Cerco…'));
    const par = new URLSearchParams({ format: 'jsonv2', q, limit: '7', addressdetails: '1', 'accept-language': 'it' });
    if (filtroPaese) par.set('countrycodes', filtroPaese);
    try {
      const r = await fetch('https://nominatim.openstreetmap.org/search?' + par, { referrerPolicy: 'origin', headers: { Accept: 'application/json' } });
      if (id !== richiesta) return;
      const lista = r.ok ? await r.json() : [];
      ul.replaceChildren();
      if (!lista.length) { ul.append(el('li', 'vuoto', 'Nessun risultato. Prova con un altro nome.')); return; }
      lista.forEach((x) => {
        const cc = x.address && x.address.country_code;
        const nome = x.name || String(x.display_name).split(',')[0];
        const li = el('li', 'cliccabile');
        li.append(el('span', 'bandiera', bandieraDa(cc)));
        const t = el('div', 'testo'); t.append(el('b', null, nome), el('small', null, x.display_name)); li.append(t);
        li.addEventListener('click', () => scegli({ lat: x.lat, lon: x.lon, nome, desc: x.display_name, cc }));
        ul.append(li);
      });
    } catch (e) {
      if (id === richiesta) ul.replaceChildren(el('li', 'vuoto', 'Ricerca non disponibile: sei offline?'));
    }
  }
  $('ps-q').addEventListener('input', () => { clearTimeout(timerCerca); timerCerca = setTimeout(() => cerca($('ps-q').value), 450); });
  $('ps-q').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(timerCerca); cerca($('ps-q').value); } });
  $('ps-qui').addEventListener('click', () => {
    if (!navigator.geolocation) { toast('Il dispositivo non condivide la posizione'); return; }
    toast('Cerco dove sei…');
    navigator.geolocation.getCurrentPosition(async (pos) => {
      const { latitude: lat, longitude: lon } = pos.coords;
      let nome = 'Qui';
      let desc = '';
      let cc = '';
      try {
        const r = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&accept-language=it&lat=${lat}&lon=${lon}`, { referrerPolicy: 'origin' });
        const j = await r.json();
        const a = j.address || {};
        nome = a.city || a.town || a.village || a.suburb || j.name || nome;
        desc = j.display_name || '';
        cc = a.country_code || '';
      } catch (e) { /* senza rete tengo le coordinate */ }
      scegli({ lat, lon, nome, desc, cc });
    }, () => toast('Posizione non disponibile: controlla i permessi'), { enableHighAccuracy: true, timeout: 12000 });
  });
  $('ps-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (!scelta) return;
    const p = {
      id: modifica ? modifica.id : uid(),
      nome: $('ps-nome').value.trim() || scelta.nome,
      lat: +scelta.lat, lon: +scelta.lon,
      paese: scelta.paese || '',
      data: $('ps-data').value,
      viaggio: $('ps-viaggio').value.trim(),
      nota: $('ps-nota').value.trim(),
    };
    scriviLS(LS.viaggio, p.viaggio);
    let nuovaVolta = 0;
    if (!modifica && p.paese && dati.paesi[p.paese] && p.viaggio) {
      const viaggiQui = new Set(dati.posti.filter((q) => q.paese === p.paese && q.viaggio).map((q) => semplifica(q.viaggio)));
      if (viaggiQui.size && !viaggiQui.has(semplifica(p.viaggio))) nuovaVolta = volteDi(p.paese) + 1;
    }
    cambia({ t: 'posto', p });
    if (nuovaVolta) cambia({ t: 'volte', k: p.paese, n: nuovaVolta });
    chiudi();
    if (p.paese && !dati.paesi[p.paese]) {
      toast(`Nuovo paese: ${info(p.paese).n}! Grattalo`);
      dataSuggerita = p.data;
      zoomSuPaese(p.paese);
      setTimeout(() => apriGratta(p.paese), 700);
    } else {
      if (nuovaVolta) { toast(`${info(p.paese).f} ${info(p.paese).n}: ${nuovaVolta}ª volta ✦`, 4000); evidenzia(p.paese); }
      else toast(modifica ? 'Posto aggiornato' : 'Posto salvato');
      zoomSuPunto(p);
      setTimeout(() => mostraDidascalia(p), 800);
    }
  });
  $('btn-posto').addEventListener('click', () => apriPosto());

  function rigaPosto(p, conAzioni) {
    const li = el('li', 'cliccabile');
    li.append(el('span', 'bandiera', info(p.paese).f || '📍'));
    const t = el('div', 'testo');
    t.append(el('b', null, p.nome), el('small', null, [dataLunga(p.data), p.nota].filter(Boolean).join(' · ')));
    li.append(t);
    t.addEventListener('click', () => { chiudi(); zoomSuPunto(p); setTimeout(() => mostraDidascalia(p), 800); });
    if (conAzioni) {
      const a = el('div', 'azioni');
      const m = el('button', null, 'Modifica');
      m.addEventListener('click', (e) => { e.stopPropagation(); apriPosto({ posto: p }); });
      const x = el('button', null, 'Togli');
      x.addEventListener('click', (e) => { e.stopPropagation(); if (window.confirm(`Togliere «${p.nome}» dal diario?`)) { cambia({ t: 'togli', id: p.id }); if (aperto === 'f-paese') apriPaese(p.paese); } });
      a.append(m, x);
      li.append(a);
    }
    return li;
  }

  let timerDidascalia = 0;
  function mostraDidascalia(p, ms = 6000) {
    const d = $('didascalia');
    d.replaceChildren(el('b', null, `${info(p.paese).f || '📍'} ${p.nome}`), el('span', null, [dataLunga(p.data), p.viaggio, p.nota].filter(Boolean).join(' · ')));
    d.hidden = false;
    clearTimeout(timerDidascalia);
    if (ms) timerDidascalia = setTimeout(() => { d.hidden = true; }, ms);
  }

  // ---------- Diario ----------
  function disegnaDiario() {
    const box = $('d-viaggi');
    box.replaceChildren();
    if (!dati.posti.length) {
      box.append(el('div', 'vuoto', 'Ancora nessun posto. Tocca «Posto» e aggiungi il primo: per esempio Budapest.'));
    } else {
      const gruppi = new Map();
      dati.posti.forEach((p) => { const k = p.viaggio || 'Altri posti'; if (!gruppi.has(k)) gruppi.set(k, []); gruppi.get(k).push(p); });
      [...gruppi.entries()]
        .map(([nome, posti]) => ({ nome, posti: posti.sort(perData) }))
        .sort((a, b) => String(b.posti[b.posti.length - 1].data).localeCompare(String(a.posti[a.posti.length - 1].data)))
        .forEach((g) => {
          const s = el('section', 'viaggio');
          const date = g.posti.map((p) => p.data).filter(Boolean);
          const da = dataLunga(date[0]);
          const a = dataLunga(date[date.length - 1]);
          const bandiere = [...new Set(g.posti.map((p) => info(p.paese).f).filter(Boolean))].join(' ');
          s.append(el('h3', null, g.nome), el('p', null, [da === a ? da : `${da} → ${a}`, `${g.posti.length} ${g.posti.length === 1 ? 'posto' : 'posti'}`, bandiere].filter(Boolean).join(' · ')));
          const ul = el('ul', 'lista');
          g.posti.forEach((p) => ul.append(rigaPosto(p, true)));
          s.append(ul);
          box.append(s);
        });
    }
    const bp = $('d-paesi');
    bp.replaceChildren();
    const chiavi = Object.keys(dati.paesi).sort((a, b) => String(dati.paesi[b].data).localeCompare(String(dati.paesi[a].data)));
    if (!chiavi.length) bp.append(el('div', 'vuoto', 'Nessun paese grattato. Inizia dall\'Italia!'));
    const ul = el('ul', 'lista');
    chiavi.forEach((k) => {
      const m = info(k);
      const li = el('li', 'cliccabile');
      li.append(el('span', 'bandiera', m.f));
      const t = el('div', 'testo');
      t.append(el('b', null, m.n), el('small', null, [CONTINENTI[m.c], dataLunga(dati.paesi[k].data), dati.paesi[k].nota].filter(Boolean).join(' · ')));
      li.append(t);
      li.addEventListener('click', () => { chiudi(); zoomSuPaese(k); setTimeout(() => apriPaese(k), 500); });
      ul.append(li);
    });
    bp.append(ul);
  }
  document.querySelectorAll('.scheda').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.scheda').forEach((x) => x.classList.toggle('attiva', x === b));
    $('d-viaggi').hidden = b.dataset.scheda !== 'viaggi';
    $('d-paesi').hidden = b.dataset.scheda !== 'paesi';
  }));
  $('btn-diario').addEventListener('click', () => { disegnaDiario(); apri('f-diario'); });

  // ---------- Poster ----------
  const FORMATI = { frameo: [2560, 1600], frameov: [1600, 2560], a4: [3508, 2480], a3: [4134, 2923], a4v: [2480, 3508], frame: [1920, 1080], frame4k: [3840, 2160], framev: [1080, 1920], quadro: [2160, 2160] };
  let tileCarta = null;
  function grana() {
    if (tileCarta) return tileCarta;
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    for (let i = 0; i < 2200; i++) { x.fillStyle = `rgba(90,70,40,${(Math.random() * 0.08).toFixed(3)})`; x.fillRect(Math.random() * 128, Math.random() * 128, 1.2, 1.2); }
    tileCarta = c;
    return c;
  }

  function disegnaPoster(w, h, tema, titolo) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    const T = tema === 'carta'
      ? { s1: '#f6eedd', s2: '#e6d7ba', o1: '#e9dcc1', o2: '#d6c3a0', testo: '#2b2418', muto: '#7a6a50', accento: '#9c5b2e', bordi: 'rgba(80,60,30,0.45)', reticolo: 'rgba(80,60,30,0.10)', visto: 'rgba(255,255,255,0.95)', spillo: '#2b2418' }
      : { s1: '#143456', s2: '#07111f', o1: '#12345a', o2: '#091a2e', testo: '#f3efe6', muto: '#a9b8cc', accento: '#d9b56a', bordi: 'rgba(4,10,20,0.65)', reticolo: 'rgba(255,255,255,0.06)', visto: 'rgba(255,255,255,0.8)', spillo: '#0b1a2e' };
    const u = Math.min(w, h) / 100;
    const verticale = h > w * 1.05;
    const quadrato = !verticale && h > w * 0.9;
    const m = u * 5;
    const s = statistiche();

    const sfondo = x.createRadialGradient(w / 2, h * 0.3, 0, w / 2, h * 0.45, Math.max(w, h) * 0.85);
    sfondo.addColorStop(0, T.s1); sfondo.addColorStop(1, T.s2);
    x.fillStyle = sfondo; x.fillRect(0, 0, w, h);
    if (tema === 'carta') { x.fillStyle = x.createPattern(grana(), 'repeat'); x.fillRect(0, 0, w, h); }

    // Intestazione
    x.textBaseline = 'alphabetic';
    x.fillStyle = T.accento;
    x.font = `600 ${u * 1.5}px ${SANS}`;
    x.fillText('GRATTA & VIAGGIA', m, m + u * 1.5);
    x.fillStyle = T.testo;
    x.font = `${u * (verticale ? 5.6 : 6)}px ${SERIF}`;
    x.fillText(titolo, m, m + u * 8.2);
    x.fillStyle = T.muto;
    x.font = `${u * 2}px ${SANS}`;
    x.fillText(testoStatistiche(s), m, m + u * 11.4);

    // Area della mappa e dell'elenco: di lato nei formati orizzontali, sotto negli altri
    const laterale = !verticale && !quadrato;
    const top = m + u * 14;
    const colonnaW = laterale ? w * 0.22 : 0;
    const elencoH = laterale ? 0 : verticale ? h * 0.3 : h * 0.22;
    const bottom = laterale ? h - m - u * 3 : h - m - elencoH - u * 2;
    const proj = GV.geoNaturalEarth1().fitExtent([[m, top], [w - m - colonnaW, bottom]], { type: 'Sphere' });
    const p = GV.geoPath(proj, x);
    const L = laterale
      ? { x: w - m - colonnaW + u * 3, y: top + u * 2, w: colonnaW - u * 3, h: bottom - top - u * 7 }
      : { x: m, y: h - m - elencoH + u * 1.5, w: w - 2 * m, h: elencoH - u * 1.5 };

    const cx = (m + w - m - colonnaW) / 2;
    const oc = x.createRadialGradient(cx, (top + bottom) / 2, 0, cx, (top + bottom) / 2, w * 0.55);
    oc.addColorStop(0, T.o1); oc.addColorStop(1, T.o2);
    x.beginPath(); p({ type: 'Sphere' }); x.fillStyle = oc; x.fill();
    x.beginPath(); p(GV.geoGraticule10()); x.lineWidth = u * 0.05; x.strokeStyle = T.reticolo; x.stroke();

    const [[bx0, by0], [bx1, by1]] = p.bounds({ type: 'Sphere' });
    x.beginPath();
    features.filter((f) => !dati.paesi[f.key]).forEach((f) => p(f));
    x.fillStyle = gradienteMetallo(x, bx0, by0, bx1, by1 * 0.9, tema); x.fill();
    x.save();
    const pat = x.createPattern(tileScaglie(), 'repeat');
    if (pat.setTransform) pat.setTransform(new DOMMatrix().scale(u / 8));
    x.globalAlpha = 0.6; x.fillStyle = pat; x.fill();
    x.restore();

    features.filter((f) => dati.paesi[f.key]).forEach((f) => { x.beginPath(); p(f); x.fillStyle = sfumaturaCanvas(x, p.bounds(f), livelloDi(f.key)); x.fill(); });
    x.beginPath(); p(GV.mesh(WORLD, WORLD.objects.countries, (a, b) => a !== b));
    x.lineWidth = u * 0.05; x.strokeStyle = T.bordi; x.stroke();
    x.beginPath(); features.filter((f) => dati.paesi[f.key]).forEach((f) => p(f));
    x.lineWidth = u * 0.08; x.strokeStyle = T.visto; x.stroke();
    x.beginPath(); p({ type: 'Sphere' }); x.lineWidth = u * 0.12; x.strokeStyle = T.accento; x.globalAlpha = 0.6; x.stroke(); x.globalAlpha = 1;

    dati.posti.forEach((q) => {
      const xy = proj([q.lon, q.lat]);
      if (!xy) return;
      x.beginPath(); x.arc(xy[0], xy[1], u * 0.9, 0, Math.PI * 2); x.fillStyle = 'rgba(255,240,200,0.35)'; x.fill();
      x.beginPath(); x.arc(xy[0], xy[1], u * 0.42, 0, Math.PI * 2); x.fillStyle = '#fff'; x.fill();
      x.lineWidth = u * 0.12; x.strokeStyle = T.spillo; x.stroke();
    });

    // Elenco dei paesi grattati
    const chiavi = Object.keys(dati.paesi).sort((a, b) => String(dati.paesi[a].data).localeCompare(String(dati.paesi[b].data)) || info(a).n.localeCompare(info(b).n, 'it'));
    x.fillStyle = T.accento;
    x.font = `600 ${u * 1.4}px ${SANS}`;
    x.fillText(chiavi.length ? 'PAESI GRATTATI' : 'PRONTO DA GRATTARE', L.x, L.y);
    let fs = u * (laterale ? 2.1 : 1.9);
    let colonne;
    let righe;
    const larghezzaColonna = () => (laterale ? L.w : fs * 13);
    for (;;) {
      colonne = laterale ? 1 : Math.max(1, Math.floor(L.w / larghezzaColonna()));
      righe = Math.max(1, Math.floor((L.h - u * 2.5) / (fs * 1.55)));
      if (colonne * righe >= chiavi.length || fs < u * 1.1) break;
      fs *= 0.92;
    }
    x.font = `${fs}px ${SANS}`;
    const capienza = colonne * righe;
    const posizione = (i) => [L.x + Math.floor(i / righe) * larghezzaColonna(), L.y + u * 2.8 + (i % righe) * fs * 1.55];
    chiavi.slice(0, chiavi.length > capienza ? capienza - 1 : capienza).forEach((k, i) => {
      const [tx, ty] = posizione(i);
      const anno = (dati.paesi[k].data || '').slice(0, 4);
      x.fillStyle = T.testo;
      x.fillText(`${info(k).f} ${info(k).n}`, tx, ty);
      let lw = x.measureText(`${info(k).f} ${info(k).n} `).width;
      if (anno) { x.fillStyle = T.muto; x.fillText(anno, tx + lw, ty); lw += x.measureText(anno + ' ').width; }
      if (volteDi(k) > 1) { x.fillStyle = VOLTE[livelloDi(k)][1]; x.fillText('×' + volteDi(k), tx + lw, ty); }
    });
    if (chiavi.length > capienza) {
      const [tx, ty] = posizione(capienza - 1);
      x.fillStyle = T.muto;
      x.fillText(`e altri ${chiavi.length - capienza + 1}…`, tx, ty);
    }
    if (!chiavi.length) { x.fillStyle = T.muto; x.fillText('Gratta il primo paese', L.x, L.y + u * 2.8); }

    // Legenda delle visite
    if (chiavi.length) {
      const q = u * 1.3, passo = u * 4.2;
      x.font = `600 ${u * 1.2}px ${SANS}`;
      const tit = 'VOLTE';
      const larg = x.measureText(tit).width + u * 1.2 + passo * VOLTE.length;
      let lx = laterale ? L.x : L.x + L.w - larg;
      const ly = laterale ? h - m - u * 3.4 : L.y;
      x.fillStyle = T.accento; x.fillText(tit, lx, ly);
      lx += x.measureText(tit).width + u * 1.2;
      VOLTE.forEach((_, i) => {
        x.beginPath();
        if (x.roundRect) x.roundRect(lx, ly - q, q * 1.3, q * 1.3, q * 0.3); else x.rect(lx, ly - q, q * 1.3, q * 1.3);
        x.fillStyle = sfumaturaCanvas(x, [[lx, ly - q], [lx + q * 1.3, ly + q * 0.3]], i); x.fill();
        x.fillStyle = T.testo; x.font = `${u * 1.3}px ${SANS}`;
        x.fillText(ETICHETTE_VOLTE[i], lx + q * 1.3 + u * 0.5, ly);
        lx += passo;
      });
    }

    x.textAlign = 'right';
    x.fillStyle = T.muto;
    x.font = `${u * 1.2}px ${SANS}`;
    x.fillText('Aggiornato al ' + new Date().toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }), w - m, h - m * 0.55);
    x.textAlign = 'left';
    return c;
  }

  function aggiornaAnteprima() {
    const [fw, fh] = FORMATI[$('po-formato').value] || FORMATI.a4;
    const scala = 900 / Math.max(fw, fh);
    const c = disegnaPoster(Math.round(fw * scala), Math.round(fh * scala), $('po-tema').value, $('po-titolo').value || titoloPredefinito());
    $('po-anteprima').src = c.toDataURL('image/jpeg', 0.85);
  }
  function posterPieno(formato) {
    const [fw, fh] = FORMATI[formato] || FORMATI.a4;
    return disegnaPoster(fw, fh, $('po-tema').value, $('po-titolo').value || titoloPredefinito());
  }
  // Ricorda l'ultimo formato scelto
  try { const f = localStorage.getItem('gev.formato'); if (f && FORMATI[f]) $('po-formato').value = f; } catch (e) {}
  const nomeFile = (formato) => `gratta-e-viaggia-${formato}-${oggi()}.png`;
  const chiavePoster = () => [$('po-formato').value, $('po-tema').value, $('po-titolo').value || titoloPredefinito(), dati.aggiornato || ''].join('|');
  // Condivisione (telefono → app Frameo): il file va preparato prima del tocco,
  // perché il foglio di condivisione si apre solo subito dopo il gesto.
  const puoCondividere = (() => {
    try { return !!(navigator.canShare && navigator.canShare({ files: [new File(['x'], 'x.png', { type: 'image/png' })] })); } catch (e) { return false; }
  })();
  $('po-condividi').hidden = !puoCondividere;
  let pronto = null, timerPronto = 0;
  function preparaFile() {
    if (!puoCondividere) return;
    clearTimeout(timerPronto);
    timerPronto = setTimeout(() => {
      const chiave = chiavePoster(), formato = $('po-formato').value;
      posterPieno(formato).toBlob((b) => { if (b && chiave === chiavePoster()) pronto = { chiave, file: new File([b], nomeFile(formato), { type: 'image/png' }) }; }, 'image/png');
    }, 400);
  }
  function aggiornaTutto() { aggiornaAnteprima(); pronto = null; preparaFile(); }
  $('btn-poster').addEventListener('click', () => { $('po-titolo').value = titoloPredefinito(); apri('f-poster'); setTimeout(aggiornaTutto, 30); });
  ['po-tema', 'po-formato'].forEach((id) => $(id).addEventListener('change', aggiornaTutto));
  $('po-formato').addEventListener('change', () => { try { localStorage.setItem('gev.formato', $('po-formato').value); } catch (e) {} });
  $('po-titolo').addEventListener('input', () => { clearTimeout(timerCerca); timerCerca = setTimeout(aggiornaTutto, 300); });
  async function condividi(file) {
    try {
      await navigator.share({ files: [file], title: $('po-titolo').value || titoloPredefinito() });
    } catch (e) {
      if (e && e.name === 'AbortError') return;
      toast('Non riesco ad aprire la condivisione: scarico l\'immagine.');
      scarica(file);
    }
  }
  function scarica(blob) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = blob.name || nomeFile($('po-formato').value);
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }
  $('po-condividi').addEventListener('click', () => {
    if (pronto && pronto.chiave === chiavePoster()) { condividi(pronto.file); return; }
    toast('Preparo l\'immagine…');
    const formato = $('po-formato').value;
    setTimeout(() => posterPieno(formato).toBlob((b) => condividi(new File([b], nomeFile(formato), { type: 'image/png' })), 'image/png'), 30);
  });
  $('po-scarica').addEventListener('click', () => {
    const formato = $('po-formato').value;
    toast('Preparo l\'immagine…');
    setTimeout(() => {
      posterPieno(formato).toBlob((b) => scarica(new File([b], nomeFile(formato), { type: 'image/png' })), 'image/png');
    }, 30);
  });
  $('po-stampa').addEventListener('click', () => {
    const f = $('po-formato').value;
    const formato = f.startsWith('a') ? f : 'a4';
    const img = new Image();
    img.onload = () => { $('stampa').replaceChildren(img); setTimeout(() => window.print(), 100); };
    img.src = posterPieno(formato).toDataURL('image/png');
  });

  // ---------- Impostazioni ----------
  function riempiAltro() {
    const dl = $('a-info');
    dl.replaceChildren();
    const righe = [
      ['Dove salvo', !cfg ? 'Non collegato' : cfg.modo === 'github' ? 'Repository GitHub privato' : 'Solo su questo dispositivo'],
    ];
    if (cfg && cfg.modo === 'github') righe.push(['Repository', `${cfg.owner}/${cfg.repo} · ${FILE}`]);
    righe.push(['Stato', $('sync-stato').textContent], ['Modifiche in attesa', String(coda.length)], ['Ultima modifica', dati.aggiornato ? new Date(dati.aggiornato).toLocaleString('it-IT') : '—']);
    righe.forEach(([a, b]) => dl.append(el('dt', null, a), el('dd', null, b)));
    $('a-nome').value = dati.nome || '';
    $('a-sincronizza').hidden = !cfg || cfg.modo !== 'github';
  }
  $('btn-impostazioni').addEventListener('click', () => { riempiAltro(); apri('f-altro'); });
  $('a-nome').addEventListener('change', () => { const n = $('a-nome').value.trim().slice(0, 30); if (n !== dati.nome) cambia({ t: 'nome', nome: n }); });
  $('a-sincronizza').addEventListener('click', () => sincronizza());
  $('a-cornice').addEventListener('click', () => { location.hash = 'cornice'; location.reload(); });
  $('a-esporta').addEventListener('click', () => {
    const b = new Blob([JSON.stringify(dati, null, 1)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(b);
    a.download = `gratta-e-viaggia-backup-${oggi()}.json`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  });
  $('a-importa').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const d = normalizza(JSON.parse(await f.text()));
      if (window.confirm(`Il backup contiene ${Object.keys(d.paesi).length} paesi e ${d.posti.length} posti. Sostituisco i dati attuali?`)) { cambia({ t: 'tutto', dati: d }); toast('Backup ripristinato'); }
    } catch (err) { toast('Questo file non è un backup valido'); }
  });
  $('a-collega').addEventListener('click', () => {
    if (cfg && cfg.modo === 'github') { $('cfg-owner').value = cfg.owner; $('cfg-repo').value = cfg.repo; }
    $('cfg-token').value = '';
    $('err-collega').hidden = true;
    apri('f-benvenuto');
  });
  $('a-esci').addEventListener('click', () => {
    const avviso = coda.length ? ` Attenzione: ${coda.length} modifiche non sono ancora state salvate su GitHub e andranno perse.` : '';
    if (!window.confirm('Tolgo la chiave e i dati salvati da questo dispositivo? Nel repository GitHub restano al sicuro.' + avviso)) return;
    [LS.cfg, LS.dati, LS.sha, LS.coda].forEach((k) => scriviLS(k, null));
    cfg = null; base = vuoto(); sha = null; coda = []; dati = vista();
    disegna();
    statoSync('off');
    chiudi();
    apri('f-benvenuto');
  });

  // ---------- Benvenuto e collegamento ----------
  $('link-guida-token').addEventListener('click', (e) => { e.preventDefault(); $('guida-token').hidden = !$('guida-token').hidden; });
  $('form-collega').addEventListener('submit', async (e) => {
    e.preventDefault();
    const owner = $('cfg-owner').value.trim();
    const repo = $('cfg-repo').value.trim();
    const token = $('cfg-token').value.trim() || (cfg && cfg.token) || '';
    const err = $('err-collega');
    err.hidden = true;
    if (!owner || !repo) { err.textContent = 'Scrivi proprietario e nome del repository.'; err.hidden = false; return; }
    if (!token) { err.textContent = 'Incolla la chiave GitHub (token).'; err.hidden = false; return; }
    const b = $('btn-collega');
    b.disabled = true; b.textContent = 'Controllo la chiave…';
    try {
      await collega(owner, repo, token);
      $('cfg-token').value = '';
      chiudi();
      toast('Collegato: i tuoi viaggi stanno nel repository privato');
    } catch (m) {
      err.textContent = typeof m === 'string' ? m : 'Qualcosa non ha funzionato. Riprova.';
      err.hidden = false;
    } finally {
      b.disabled = false; b.textContent = 'Collega e apri la mappa';
    }
  });
  $('btn-demo').addEventListener('click', () => {
    cfg = { modo: 'locale' };
    scriviLS(LS.cfg, cfg);
    chiudi();
    statoSync('locale');
    if (coda.length) salva();
    toast('Modalità prova: i dati restano su questo dispositivo');
  });

  // ---------- Zoom ----------
  $('zoom-piu').addEventListener('click', () => svg.transition().duration(300).call(comportamentoZoom.scaleBy, 1.7));
  $('zoom-meno').addEventListener('click', () => svg.transition().duration(300).call(comportamentoZoom.scaleBy, 1 / 1.7));
  $('zoom-reset').addEventListener('click', () => zoomMondo());

  // ---------- Modalità cornice ----------
  let piedeCornice = null;
  async function avviaCornice() {
    document.body.classList.add('cornice');
    piedeCornice = el('div', 'cornice-piede');
    const esci = el('button', 'esci-cornice', '✕  Esci dalla cornice');
    const fuori = () => location.replace(location.pathname + location.search);
    esci.addEventListener('click', fuori);
    document.body.append(piedeCornice, esci);
    let timerEsci = 0;
    const mostraEsci = () => { esci.classList.add('visibile'); document.body.classList.add('mano'); clearTimeout(timerEsci); timerEsci = setTimeout(() => { esci.classList.remove('visibile'); document.body.classList.remove('mano'); }, 5000); };
    document.addEventListener('pointerdown', mostraEsci);
    document.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse') mostraEsci(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') fuori(); });
    aggiornaStatistiche();
    try { if (navigator.wakeLock) await navigator.wakeLock.request('screen'); } catch (e) { /* non supportato */ }
    let i = 0;
    const giro = () => {
      const elementi = [
        ...[...dati.posti].sort((a, b) => String(b.data).localeCompare(String(a.data))).map((p) => ({ tipo: 'posto', p })),
        ...Object.keys(dati.paesi).map((k) => ({ tipo: 'paese', k })),
      ];
      if (!elementi.length) return;
      const e = elementi[i++ % elementi.length];
      if (e.tipo === 'posto') { zoomSuPunto(e.p, 5); mostraDidascalia(e.p, 0); }
      else {
        zoomSuPaese(e.k, 4);
        const d = $('didascalia');
        d.replaceChildren(el('b', null, `${info(e.k).f} ${info(e.k).n}`), el('span', null, dataLunga(dati.paesi[e.k].data)));
        d.hidden = false;
      }
      setTimeout(() => { $('didascalia').hidden = true; zoomMondo(2500); }, 9000);
    };
    setInterval(giro, 20000);
    setTimeout(giro, 4000);
    setInterval(() => { if (cfg && cfg.modo === 'github') sincronizza(); }, 30 * 60 * 1000);
    setInterval(() => location.reload(), 12 * 60 * 60 * 1000);
  }

  // ---------- Avvio ----------
  window.addEventListener('resize', () => { ridimensiona(); });
  window.addEventListener('online', () => { if (cfg && cfg.modo === 'github') sincronizza(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && cfg && cfg.modo === 'github' && Date.now() - ultimaSync > 60000) sincronizza();
  });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

  ridimensiona();
  disegna();
  vistaIniziale();
  setTimeout(nascondiHint, 9000);
  if (!cfg) { statoSync('off'); apri('f-benvenuto'); }
  else if (cfg.modo === 'github') sincronizza();
  else statoSync('locale');
  if (CORNICE) avviaCornice();

  // Per i test automatici
  window.__gev = { stato: () => ({ cfg: cfg && { modo: cfg.modo }, dati, coda: coda.length }), disegnaPoster, rivela: () => rivela(), apriGratta, apriPaese };
})();
