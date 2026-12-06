/* Gratta & Viaggia — mappa del mondo da grattare, con i dati in un repository GitHub privato. */
(() => {
  'use strict';

  // ---------- Costanti e utilità ----------
  const $ = (id) => document.getElementById(id);
  const PAESI = window.GV_PAESI;
  const WORLD = window.GV_WORLD;
  const CONTINENTI = { EU: 'Europa', AS: 'Asia', AF: 'Africa', NA: 'Nord America', SA: 'Sud America', OC: 'Oceania', AN: 'Antartide' };
  // Metalli per numero di visite: più ci torni, più si avvicina al platino (5+ = paese «masterato»)
  const METALLI = [
    { nome: 'Titanio', st: ['#6f7f96', '#b9c6d6', '#3c4757'] },
    { nome: 'Acciaio', st: ['#8c97a5', '#d3dae3', '#5a6370'] },
    { nome: 'Argento', st: ['#b3bbc5', '#f0f3f7', '#848c97'] },
    { nome: 'Oro bianco', st: ['#d7cebb', '#faf5ea', '#a59b86'] },
    { nome: 'Platino', st: ['#c9d1db', '#fdfeff', '#97a2b0'] },
  ];
  const VOLTE = METALLI.map((x) => x.st);
  const OFFSET_METALLO = [0, 0.42, 1];
  // Il tempo senza visite ossida come l'argenteria lasciata in vetrina: perde lucentezza e diventa un dorato sporco.
  // Una tappa per ogni anno: [base, riflesso, ombra] e quanto pesa sul metallo.
  const OSSIDO = [
    { st: ['#c2b493', '#e2d6b6', '#8b7f62'], peso: 0.5 },
    { st: ['#ae9a70', '#d2bd8c', '#76643f'], peso: 0.72 },
    { st: ['#9b8458', '#c1a671', '#66512f'], peso: 0.86 },
    { st: ['#887048', '#ab915f', '#55432a'], peso: 0.94 },
    { st: ['#765f3c', '#988058', '#463621'], peso: 1 },
  ];
  const OPACITA_PATINA = [0, 0.25, 0.4, 0.55, 0.7, 0.85];
  const mescola = (a, b, t) => {
    const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
    const A = p(a), B = p(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
  };
  function tinteDi(a) {
    const base = METALLI[a.liv].st;
    if (!a.oss) return base;
    const o = OSSIDO[Math.min(5, a.oss) - 1];
    return base.map((c, i) => mescola(c, o.st[i], o.peso));
  }
  const ETICHETTE_VOLTE = ['1', '2', '3', '4', '5+'];
  const ORO = [[0, '#7d5f28'], [0.1, '#d9b56a'], [0.2, '#f6e4b0'], [0.3, '#b88f40'], [0.42, '#e8cc85'], [0.55, '#8a6a2e'], [0.68, '#f0d89a'], [0.82, '#c39a4a'], [1, '#7d5f28']];
  const ARGENTO = [[0, '#6b727c'], [0.15, '#c9ced6'], [0.3, '#f2f4f7'], [0.45, '#9aa1ab'], [0.6, '#e4e8ec'], [0.78, '#868d97'], [1, '#d5d9df']];
  const ARGENTO_MAPPA = [[0, '#9ea5af'], [0.38, '#e8ebef'], [0.62, '#cfd4da'], [1, '#8e959f']];
  const RAME = [[0, '#7a4a2a'], [0.15, '#c98a5a'], [0.3, '#f0c9a0'], [0.45, '#a86a3e'], [0.6, '#e0b086'], [0.78, '#8c5532'], [1, '#c98a5a']];
  const SERIF = '"Iowan Old Style", "Palatino Linotype", Palatino, Georgia, serif';
  const SANS = '"Bandiere GEV", -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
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
  // Ultima visita e ossidazione: ogni anno senza visite il metallo si opacizza verso un dorato sporco; dopo 5 anni è ossidato (il platino no)
  // Sfondo scelto nelle impostazioni (vale per questo dispositivo)
  const SFONDI = { nero: { nome: 'Nero', meta: '#060607' }, blu: { nome: 'Blu notte', meta: '#0b1a2e' }, grafite: { nome: 'Grafite', meta: '#16181b' } };
  function applicaSfondo(nome) {
    if (!SFONDI[nome]) nome = 'nero';
    document.documentElement.dataset.sfondo = nome;
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.content = SFONDI[nome].meta;
    try { localStorage.setItem('gev.sfondo', nome); } catch (e) { /* niente */ }
    return nome;
  }
  let sfondo = 'nero';
  try { sfondo = localStorage.getItem('gev.sfondo') || 'nero'; } catch (e) { /* niente */ }
  sfondo = applicaSfondo(sfondo);
  const tinteSfondo = () => {
    const cs = getComputedStyle(document.documentElement);
    const v = (n) => cs.getPropertyValue(n).trim();
    return { s1: v('--notte-3'), s2: v('--notte'), o1: v('--oceano-1'), o2: v('--oceano-2'), pannello: (a) => `rgba(${v('--pannello')},${a})` };
  };
  const anniDa = (d) => (d ? (Date.now() - new Date(d + 'T12:00:00').getTime()) / (365.25 * 864e5) : 0);
  const ossidoDa = (d) => (d ? Math.max(0, Math.min(5, Math.floor(anniDa(d)))) : 0);
  const piuRecente = (...l) => l.filter(Boolean).sort().pop() || '';
  const oggiIso = () => new Date(Date.now() - new Date().getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const ultimaPaese = (k) => (k && k === dati.casa ? oggiIso() : piuRecente(
    dati.paesi[k] && dati.paesi[k].data, dati.paesi[k] && dati.paesi[k].ultima,
    ...Object.values(dati.regioni).filter((x) => x.p === k).flatMap((x) => [x.data, x.ultima]),
    ...dati.posti.filter((p) => p.paese === k).map((p) => p.data)));
  const ultimaRegione = (r) => piuRecente(
    dati.regioni[r] && dati.regioni[r].data, dati.regioni[r] && dati.regioni[r].ultima,
    ...dati.posti.filter((p) => regioneDiPosto(p) === r).map((p) => p.data));
  const PLATINO = 4;
  const aspettoPaese = (k) => { const liv = livelloDi(k); return { liv, oss: liv === PLATINO ? 0 : ossidoDa(ultimaPaese(k)) }; };
  const aspettoRegione = (r) => { const liv = livelloR(r); return { liv, oss: liv === PLATINO ? 0 : ossidoDa(ultimaRegione(r)) }; };
  const idMetallo = (a) => `m-${a.liv}-${a.oss || 0}`;
  const riempiSvg = (a) => `url(#${idMetallo(a)})`;
  const comeAspetto = (a) => (typeof a === 'number' ? { liv: a, oss: 0 } : a);
  const coloreDi = (k) => tinteDi(aspettoPaese(k))[1];
  function descriviAspetto(a) {
    const m = METALLI[a.liv].nome + (a.liv === METALLI.length - 1 ? ' · masterato 👑' : '');
    if (!a.oss) return m;
    return m + (a.oss >= 5 ? ' · ossidato: oltre 5 anni senza visite' : ` · si sta ossidando: ${a.oss} ${a.oss === 1 ? 'anno' : 'anni'} senza visite`);
  }
  // Sfumatura su canvas lungo la diagonale del paese (o di un rettangolo)
  function sfumaturaCanvas(x, b, a) {
    const [[x0, y0], [x1, y1]] = b;
    const g = x.createLinearGradient(x0, y0, x1, y1);
    tinteDi(comeAspetto(a)).forEach((c, i) => g.addColorStop(OFFSET_METALLO[i], c));
    return g;
  }
  const sfumaturaCss = (a) => { const t = tinteDi(comeAspetto(a)); return `linear-gradient(135deg, ${t[0]} 0%, ${t[1]} 42%, ${t[2]} 100%)`; };
  const volteTesto = (n) => (n === 1 ? 'una volta' : n + ' volte');
  const paeseDi = (lon, lat) => { const f = features.find((g) => GV.geoContains(g, [lon, lat])); return f ? f.key : ''; };

  // ---------- Regioni (un file per continente, caricato quando serve) ----------
  const REG = { perPaese: new Map(), perChiave: new Map(), caricati: new Map(), topo: new Map() };
  function caricaContinente(c) {
    if (!REG.caricati.has(c)) {
      const pr = fetch(`regioni-${c}.json`).then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status)))).then((t) => {
        const ogg = t.objects[c] || t.objects[Object.keys(t.objects)[0]];
        REG.topo.set(c, { t, ogg });
        GV.feature(t, ogg).features.forEach((f) => {
          const ck = String(f.properties.ck);
          f.key = String(f.properties.rk); f.ck = ck; f.nome = String(f.properties.rn || f.key); f.nome = f.nome.charAt(0).toUpperCase() + f.nome.slice(1);
          if (!REG.perPaese.has(ck)) REG.perPaese.set(ck, []);
          REG.perPaese.get(ck).push(f);
          REG.perChiave.set(f.key, f);
        });
        REG.perPaese.forEach((l) => l.sort((a, b) => a.nome.localeCompare(b.nome, 'it')));
        return true;
      }).catch(() => { REG.caricati.delete(c); return false; });
      REG.caricati.set(c, pr);
    }
    return REG.caricati.get(c);
  }
  const regioniDi = (k) => { const l = REG.perPaese.get(k); return l && l.length > 1 ? l : null; };
  const caricaRegioni = (k) => caricaContinente(info(k).c).then(() => regioniDi(k));
  const infoRegione = (r) => REG.perChiave.get(r);
  const nomeRegione = (r) => { const f = REG.perChiave.get(r); return f ? f.nome : (dati.regioni[r] && dati.regioni[r].n) || r; };
  const volteR = (r) => Math.max(1, (dati.regioni[r] && dati.regioni[r].volte) || 1);

  // ---------- Dettagli della mappa: fiumi, laghi, monti, strade, fusi orari, mari ----------
  // Come le mappe online: pochi dettagli quando guardi il mondo, sempre di più avvicinandoti.
  // La «densità» è in pixel per grado: dipende dallo zoom e dalla grandezza dello schermo.
  const DET = { pronto: null, m: null, cont: new Map(), dati: {} };
  const OCEANI = [['Oceano Atlantico', -40, 31], ['Oceano Atlantico', -17, -24], ['Oceano Pacifico', -148, 16], ['Oceano Pacifico', -122, -30], ['Oceano Indiano', 80, -22], ['Mar Glaciale Artico', 150, 80]];
  const CORREZIONI_NOMI = { 'Appennino ligure': 'Appennini', 'Cordillera Blanca': 'Cordigliera Centrale', 'Monte Libano': 'Monti del Libano' };
  const PARALLELI_NOTEVOLI = [0, 23.44, -23.44, 66.56, -66.56];
  // divide le linee in «celle» di 15°: il browser disegna solo quelle sullo schermo
  function lineeACelle(geom) {
    const linee = geom.type === 'LineString' ? [geom.coordinates] : geom.coordinates;
    const m = new Map();
    for (const c of linee) {
      let sx = 0, sy = 0;
      for (const [x, y] of c) { sx += x; sy += y; }
      const k = Math.floor((sx / c.length + 180) / 15) + ':' + Math.floor((sy / c.length + 90) / 15);
      if (!m.has(k)) m.set(k, []);
      m.get(k).push(c);
    }
    return [...m.values()].map((coordinates) => ({ type: 'MultiLineString', coordinates }));
  }
  const conCella = (feats) => feats.map((f) => {
    const [[x0, y0], [x1, y1]] = GV.geoBounds(f);
    const cx = x1 < x0 ? x0 : (x0 + x1) / 2;
    f.cella = Math.floor((cx + 180) / 12) + ':' + Math.floor(((y0 + y1) / 2 + 90) / 12);
    return f;
  });
  function caricaDettagli() {
    if (!DET.pronto) {
      DET.pronto = fetch('dettagli.json').then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status)))).then((t) => {
        const fe = (n) => (t.objects[n] ? GV.feature(t, t.objects[n]).features.filter((f) => f.geometry) : []);
        const fusi = fe('fusi_linee');
        DET.m = {
          fiumi: conCella(fe('fiumi')), laghi: conCella(fe('laghi')), monti: fe('monti'),
          vette: fe('vette').filter((f) => f.properties.n),
          fusi: { type: 'MultiLineString', coordinates: fusi.flatMap((f) => (f.geometry.type === 'LineString' ? [f.geometry.coordinates] : f.geometry.coordinates)) },
          mari: fe('mari_p').filter((f) => f.properties.n && !f.properties.o),
          catene: fe('monti_p').filter((f) => f.properties.n && f.properties.r <= 5).map((f) => { f.properties.n = CORREZIONI_NOMI[f.properties.n] || f.properties.n; return f; }),
          continenti: t.continenti || {},
          citta: t.citta || [], fiumiEt: t.fiumi_et || [], paesiP: t.paesi_p || {},
        };
        return DET.m;
      }).catch(() => { DET.pronto = null; return null; });
    }
    return DET.pronto;
  }
  function caricaDettagliCont(c) {
    if (!DET.cont.has(c)) {
      const pr = fetch(`dettagli-${c}.json`).then((r) => (r.ok ? r.json() : Promise.reject(new Error('HTTP ' + r.status)))).then((t) => {
        const fe = (n) => (t.objects[n] ? conCella(GV.feature(t, t.objects[n]).features.filter((f) => f.geometry)) : []);
        DET.dati[c] = { strade: fe('strade'), fiumi: fe('fiumi'), laghi: fe('laghi'), fiumiEt: t.fiumi_et || [] };
        return c;
      }).catch(() => { DET.cont.delete(c); return null; });
      DET.cont.set(c, pr);
    }
    return DET.cont.get(c);
  }
  // continenti i cui dettagli toccano il riquadro [lon0, lat0, lon1, lat1]
  function continentiIn(b) {
    if (!DET.m || !b) return [];
    return Object.entries(DET.m.continenti)
      .filter(([, [[x0, y0], [x1, y1]]]) => !(x1 < b[0] || x0 > b[2] || y1 < b[1] || y0 > b[3]))
      .map(([c]) => c);
  }
  // riquadro geografico visibile, campionando i punti dello schermo
  function riquadroGeo(proj, x0, y0, x1, y1) {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (let i = 0; i <= 6; i++) for (let j = 0; j <= 6; j++) {
      const g = proj.invert([x0 + (x1 - x0) * i / 6, y0 + (y1 - y0) * j / 6]);
      if (!g || !isFinite(g[0]) || !isFinite(g[1]) || Math.abs(g[0]) > 180.01 || Math.abs(g[1]) > 90.01) continue;
      a = Math.min(a, g[0]); b = Math.min(b, g[1]); c = Math.max(c, g[0]); d = Math.max(d, g[1]);
    }
    return a <= c ? [a - 2, b - 2, c + 2, d + 2] : null;
  }
  // Quanti dettagli mostrare: valori massimi di «scalerank» (-1 = niente)
  const LIV = {
    reticolo: (p) => (p < 3 ? 30 : p < 12 ? 10 : p < 40 ? 5 : 2),
    fiumi50: (p) => (p >= 24 ? -1 : p < 2 ? 1 : p < 4 ? 3 : p < 8 ? 4 : p < 14 ? 5 : 6),
    fiumi10: (p) => (p < 24 ? -1 : p < 50 ? 7 : p < 100 ? 8 : 12),
    laghi50: (p) => (p >= 24 ? -1 : p < 3 ? 1 : p < 8 ? 3 : 4),
    laghi10: (p) => (p < 24 ? -1 : p < 60 ? 6 : 8),
    monti: (p) => (p < 1.6 || p >= 140 ? -1 : p < 4 ? 2 : p < 8 ? 3 : p < 16 ? 4 : 5),
    vette: (p) => (p < 10 ? -1 : p < 25 ? 3 : 5),
    strade1: (p) => (p < 22 ? -1 : p < 40 ? 3 : p < 70 ? 5 : p < 120 ? 7 : 12),
    strade2: (p) => (p < 45 ? -1 : p < 90 ? 6 : 12),
  };
  const finestraMare = (r) => [[6, 60], [10, 90], [16, 160], [26, 300], [42, 600]][Math.min(5, Math.max(1, r)) - 1];
  const finestraCatena = (r) => [[7, 40], [12, 60], [20, 90], [30, 160], [45, 220]][Math.min(5, Math.max(1, r)) - 1];
  const finestraVetta = (r) => (r <= 2 ? [20, 1e9] : r <= 3 ? [30, 1e9] : [50, 1e9]);
  const CITTA_P = [7, 10, 13, 18, 26, 38, 55, 80];
  const finestraCitta = (lv, cap) => [cap === 2 ? Math.min(CITTA_P[lv], lv <= 2 ? 6 : 9) : cap === 1 ? CITTA_P[lv] * 0.8 : CITTA_P[lv], 1e9];
  const finestraFiume = (r) => [r <= 2 ? 10 : r <= 4 ? 16 : r <= 6 ? 26 : r <= 8 ? 45 : 70, 1e9];
  const testoFuso = (z) => (z === 0 ? 'UTC' : (z > 0 ? '+' : '−') + Math.abs(z));
  // Stile delle scritte: grandezza, spaziatura, importanza (prima le più importanti)
  const STILE_ET = {
    oceano: { fs: 11, sp: 0.24, peso: 0, serif: 1, it: 1 },
    paese: { fs: 10, sp: 0.16, peso: 1, b: 1 },
    mare: { fs: 10.5, sp: 0.04, peso: 1.5, serif: 1, it: 1 },
    capitale: { fs: 10, sp: 0, peso: 2, b: 1 },
    catena: { fs: 8, sp: 0.3, peso: 2.5, b: 1 },
    citta: { fs: 9.5, sp: 0, peso: 3 },
    regione: { fs: 8.5, sp: 0.14, peso: 3.5 },
    fiume: { fs: 9, sp: 0.03, peso: 4, serif: 1, it: 1 },
    vetta: { fs: 8.5, sp: 0, peso: 6 },
    fuso: { fs: 8, sp: 0.12, peso: 9 },
  };
  const fontEt = (t, fs, serif, sans) => { const s = STILE_ET[t]; return `${s.it ? 'italic ' : ''}${s.b ? '600 ' : ''}${fs}px ${s.serif ? serif : sans}`; };
  let misuratore = null;
  const memoLarghezze = new Map();
  function larghezzaEt(n, t) {
    const ch = t + '|' + n;
    if (memoLarghezze.has(ch)) return memoLarghezze.get(ch);
    const w = misuraEt(n, t);
    memoLarghezze.set(ch, w);
    return w;
  }
  function misuraEt(n, t) {
    if (!misuratore) misuratore = document.createElement('canvas').getContext('2d');
    const s = STILE_ET[t];
    misuratore.font = fontEt(t, s.fs, SERIF, SANS);
    return misuratore.measureText(n).width + s.sp * s.fs * Math.max(0, [...n].length - 1);
  }
  // Tutte le scritte possibili, già proiettate; ognuna compare solo in una «finestra» di densità
  const memoGeo = new WeakMap();
  const memoLimiti = new Map();
  const memoLimitiFeat = new WeakMap();
  const limitiFeat = (f) => { if (!memoLimitiFeat.has(f)) memoLimitiFeat.set(f, GV.geoBounds(f)); return memoLimitiFeat.get(f); };
  const limitiGeo = (ch, f) => { if (!memoLimiti.has(ch)) memoLimiti.set(ch, GV.geoBounds(f)); return memoLimiti.get(ch); };
  // vista: riquadro geografico [lon0, lat0, lon1, lat1] (facoltativo) per saltare ciò che è lontano
  const dentroVista = (b, v) => {
    if (!v) return true;
    const [[x0, y0], [x1, y1]] = b;
    if (y1 < v[1] || y0 > v[3]) return false;
    return x0 > x1 || !(x1 < v[0] || x0 > v[2]);
  };
  function scritteDettagli(proj, opz, pMax = Infinity, vistaGeo = null) {
    const m = DET.m;
    const l = [];
    const pth = GV.geoPath(proj);
    if (!memoGeo.has(proj)) memoGeo.set(proj, new Map());
    const geo = memoGeo.get(proj);
    // riquadro di un oggetto proiettato, calcolato una volta sola per proiezione
    const riquadro = (ch, f) => { if (!geo.has(ch)) { const b = pth.bounds(f); geo.set(ch, { b, c: ch[0] === 'r' ? pth.centroid(f) : null }); } return geo.get(ch); };
    const serve = (fin) => fin[0] <= pMax;
    const add = (e) => {
      const xy = e.xy || proj(e.ll);
      if (!xy || !isFinite(xy[0]) || !isFinite(xy[1])) return;
      e.xy = xy;
      e.fs = STILE_ET[e.t].fs;
      e.w = larghezzaEt(e.n, e.t);
      if (e.peso == null) e.peso = STILE_ET[e.t].peso;
      l.push(e);
    };
    if (opz.oceani !== false) OCEANI.forEach(([n, lon, lat], i) => add({ id: 'o' + i, t: 'oceano', n: n.toUpperCase(), ll: [lon, lat], f: [0, 9] }));
    if (opz.mari !== false) m.mari.forEach((f, i) => serve(finestraMare(f.properties.r)) && add({ id: 'm' + i, t: 'mare', n: f.properties.n, ll: f.geometry.coordinates, f: finestraMare(f.properties.r), peso: 1.5 + f.properties.r * 0.3 }));
    if (opz.catene !== false) m.catene.forEach((f, i) => add({ id: 'k' + i, t: 'catena', n: f.properties.n.toUpperCase(), ll: f.geometry.coordinates, f: finestraCatena(f.properties.r), peso: 2.5 + f.properties.r * 0.3 }));
    m.vette.forEach((f, i) => serve(finestraVetta(f.properties.r)) && add({ id: 'v' + i, t: 'vetta', n: f.properties.n, ll: f.geometry.coordinates, f: finestraVetta(f.properties.r), peso: 6 + f.properties.r * 0.2, sopra: 1 }));
    if (opz.fusi !== false) for (let z = -11; z <= 11; z++) add({ id: 'z' + z, t: 'fuso', n: testoFuso(z), ll: [z * 15, -58], f: [0, 7] });
    if (opz.paesi !== false && pMax >= 4.5) {
      perChiave.forEach((_, k) => {
        if (opz.tranne === k) return;
        const corpo = corpoPaese(k);
        if (!corpo || !dentroVista(limitiGeo('p' + k, corpo), vistaGeo)) return;
        const [[x0, y0], [x1, y1]] = riquadro('p' + k, corpo).b;
        if (!isFinite(x0)) return;
        add({ id: 'p' + k, t: 'paese', n: info(k).n.toUpperCase(), ll: m.paesiP[k] || GV.geoCentroid(corpo), f: [4.5, 1e9], bw: x1 - x0, bh: y1 - y0 });
      });
    }
    let nelPaese = () => true;
    if (opz.soloPaese) {
      const fs = perChiave.get(opz.soloPaese) || [];
      const bb = fs.map((f) => GV.geoBounds(f));
      nelPaese = (ll) => fs.some((f, i) => { const [[a, b], [c, d]] = bb[i]; return ll[1] >= b && ll[1] <= d && (a <= c ? ll[0] >= a && ll[0] <= c : ll[0] >= a || ll[0] <= c) && GV.geoContains(f, ll); });
    }
    if (opz.citta !== false) m.citta.forEach(([lon, lat, n, lv, cap], i) => serve(finestraCitta(lv, cap)) && nelPaese([lon, lat]) && add({ id: 'c' + i, t: cap === 2 ? 'capitale' : 'citta', n, ll: [lon, lat], f: finestraCitta(lv, cap), punto: cap === 2 ? 2 : 1, peso: (cap === 2 ? 2 : 3) + lv * 0.25 - (cap === 1 ? 0.3 : 0) }));
    if (opz.fiumi !== false) {
      const lista = m.fiumiEt.concat(...Object.values(DET.dati).map((d) => d.fiumiEt || []));
      lista.forEach(([lon, lat, dx, dy, n, r]) => {
        if (!serve(finestraFiume(r))) return;
        const a = proj([lon, lat]), b = proj([lon + dx, lat + dy]);
        if (!a || !b) return;
        let ang = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;
        if (ang > 90) ang -= 180;
        if (ang < -90) ang += 180;
        add({ id: 'f' + n + lon, t: 'fiume', n, xy: a, f: finestraFiume(r), ang, peso: 4 + r * 0.15 });
      });
    }
    if (opz.regioni !== false && pMax >= 12) {
      REG.perChiave.forEach((f, key) => {
        if ((REG.perPaese.get(f.ck) || []).length < 2 || !dentroVista(limitiGeo('r' + key, f), vistaGeo)) return;
        const g = riquadro('r' + key, f);
        const [[x0, y0], [x1, y1]] = g.b;
        if (!isFinite(x0)) return;
        add({ id: 'r' + key, t: 'regione', n: f.nome.toUpperCase(), xy: g.c, f: [12, 1e9], bw: x1 - x0, bh: y1 - y0 });
      });
    }
    return l;
  }
  // il nome del fiume sta poco sopra la linea
  const scostamentoFiume = (e) => { const a = (e.ang * Math.PI) / 180; return [Math.sin(a) * e.fs * 0.75, -Math.cos(a) * e.fs * 0.75]; };
  // spazio occupato da una scritta, in pixel sullo schermo (s = pixel per unità della proiezione)
  function rettangoloEt(e, s) {
    const X = e.xy[0] * s, Y = e.xy[1] * s, w = e.w, h = e.fs, m = 2;
    if (e.punto) return e.sinistra ? [X - 5 - w - m, Y - h * 0.6 - m, X + 3 + m, Y + h * 0.6 + m] : [X - 3 - m, Y - h * 0.6 - m, X + 5 + w + m, Y + h * 0.6 + m];
    if (e.sopra) return [X - w / 2 - m, Y - h * 1.5 - m, X + w / 2 + m, Y + h * 0.5 + m];
    if (e.ang != null) {
      const a = (e.ang * Math.PI) / 180, c = Math.abs(Math.cos(a)), sn = Math.abs(Math.sin(a));
      const hw = (w / 2) * c + h * 0.6 * sn, hh = (w / 2) * sn + h * 0.6 * c;
      const [ox, oy] = scostamentoFiume(e);
      return [X + ox - hw - m, Y + oy - hh - m, X + ox + hw + m, Y + oy + hh + m];
    }
    return [X - w / 2 - m, Y - h * 0.55 - m, X + w / 2 + m, Y + h * 0.55 + m];
  }
  // Sceglie cosa scrivere: le più importanti per prime, niente sovrapposizioni,
  // e al massimo una scritta ogni ~11.000 pixel quadrati, così resta leggibile
  function scegliScritte(tutte, p, s, vista, o = {}) {
    const max = Math.max(6, Math.round(((vista[2] - vista[0]) * s * (vista[3] - vista[1]) * s) / 12500));
    const occupati = (o.ostacoli || []).slice();
    const scelte = [];
    const cand = tutte.filter((e) => p >= e.f[0] && p < e.f[1]
      && e.xy[0] >= vista[0] && e.xy[0] <= vista[2] && e.xy[1] >= vista[1] && e.xy[1] <= vista[3]
      && (!e.bw || (e.bw * s >= e.w * 1.15 && e.bh * s >= e.fs * 1.5)));
    cand.sort((a, b) => a.peso - b.peso || (b.bw || 0) * (b.bh || 0) - (a.bw || 0) * (a.bh || 0));
    // quanta parte della scritta sta sulla terra (0…1)
    const quotaTerra = (r) => [0.1, 0.3, 0.5, 0.7, 0.9].filter((t) => suTerra(o.proj.invert([(r[0] + (r[2] - r[0]) * t) / s, (r[1] + r[3]) / 2 / s]))).length / 5;
    for (const e of cand) {
      if (scelte.length >= max) break;
      let r = rettangoloEt(e, s);
      // il nome di una città sul mare: prova a sinistra, se no scrivilo chiaro
      if (e.punto && o.proj) {
        e.sinistra = false; e.chiaro = false;
        const qd = quotaTerra(r);
        if (qd < 0.99) {
          e.sinistra = true;
          const r2 = rettangoloEt(e, s);
          const qs = quotaTerra(r2);
          if (qs > qd) r = r2; else e.sinistra = false;
          if (Math.max(qs, qd) < 0.99) e.chiaro = true;
        }
      }
      if (r[0] < vista[0] * s || r[2] > vista[2] * s || r[1] < vista[1] * s || r[3] > vista[3] * s) continue;
      if (occupati.some((q) => !(r[2] < q[0] || r[0] > q[2] || r[3] < q[1] || r[1] > q[3]))) continue;
      if (o.proj && (e.t === 'mare' || e.t === 'oceano') && mareSopraTerra(o.proj, [r[0] / s, r[1] / s, r[2] / s, r[3] / s])) continue;
      occupati.push(r);
      scelte.push(e);
    }
    return scelte;
  }
  // una scritta di mare non deve finire sopra la terra (oro su oro non si leggerebbe)
  // maschera delle terre emerse disegnata una volta (2048 px di larghezza): risposta immediata
  let maschera = null;
  function suTerra(ll) {
    if (!ll || !isFinite(ll[0]) || !isFinite(ll[1])) return false;
    if (!maschera) {
      const L = 2048, A = 1068;
      const pj = GV.geoNaturalEarth1().fitExtent([[0, 0], [L, A]], { type: 'Sphere' });
      const c = document.createElement('canvas'); c.width = L; c.height = A;
      const x = c.getContext('2d', { willReadFrequently: true });
      x.beginPath(); features.forEach((f) => GV.geoPath(pj, x)(f)); x.fillStyle = '#000'; x.fill();
      const d = x.getImageData(0, 0, L, A).data;
      const a = new Uint8Array(L * A);
      for (let i = 0; i < a.length; i++) a[i] = d[i * 4 + 3] > 127 ? 1 : 0;
      maschera = { pj, a, L, A };
    }
    const xy = maschera.pj(ll);
    if (!xy) return false;
    const px = Math.round(xy[0]), py = Math.round(xy[1]);
    return px >= 0 && py >= 0 && px < maschera.L && py < maschera.A && maschera.a[py * maschera.L + px] === 1;
  }
  const mareSopraTerra = (proj, r) => [0, 0.2, 0.4, 0.6, 0.8, 1].some((t) => suTerra(proj.invert([r[0] + (r[2] - r[0]) * t, (r[1] + r[3]) / 2])));
  // contorni proiettati di un poligono (gestisce l'antimeridiano)
  function anelli(proj, f) {
    const rs = [];
    let cur = null;
    GV.geoPath(proj, { moveTo(x, y) { cur = [[x, y]]; rs.push(cur); }, lineTo(x, y) { if (cur) cur.push([x, y]); }, closePath() {}, arc() {} })(f);
    return rs;
  }
  function dentroAnelli(rs, x, y) {
    let c = false;
    for (const r of rs) {
      for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        const xi = r[i][0], yi = r[i][1], xj = r[j][0], yj = r[j][1];
        if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
      }
    }
    return c;
  }
  const casualeGriglia = (i, j) => { let h = (i * 374761393 + j * 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
  const poligoniMonti = (proj) => DET.m.monti.map((f) => {
    const rs = anelli(proj, f).filter((r) => r.length > 2);
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    rs.forEach((r) => r.forEach(([x, y]) => { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }));
    return { r: f.properties.r, rs, b: [x0, y0, x1, y1] };
  }).filter((q) => q.rs.length);
  // piccoli «∧» a distanza costante sullo schermo, solo dentro le catene montuose
  function simboliMonti(poli, maxR, vista, passo, dim) {
    const out = [];
    const visti = new Set();
    const py = passo * 0.8;
    for (const q of poli) {
      if (q.r > maxR) continue;
      const x0 = Math.max(q.b[0], vista[0]), x1 = Math.min(q.b[2], vista[2]), y0 = Math.max(q.b[1], vista[1]), y1 = Math.min(q.b[3], vista[3]);
      if (x0 > x1 || y0 > y1) continue;
      for (let j = Math.floor(y0 / py) - 1; j <= Math.ceil(y1 / py) + 1; j++) {
        const off = j & 1 ? passo / 2 : 0;
        for (let i = Math.floor((x0 - off) / passo) - 1; i <= Math.ceil((x1 - off) / passo) + 1; i++) {
          const ch = i + ':' + j;
          if (visti.has(ch)) continue;
          const h = casualeGriglia(i, j);
          if (h < 0.16) continue;
          const x = i * passo + off + (casualeGriglia(j, i) - 0.5) * passo * 0.5;
          const y = j * py + (h - 0.5) * py * 0.45;
          if (x < x0 || x > x1 || y < y0 || y > y1 || !dentroAnelli(q.rs, x, y)) continue;
          visti.add(ch);
          out.push([x, y, dim * (0.75 + h * 0.55)]);
        }
      }
    }
    return out;
  }
  const numero = (v) => Math.round(v * 1000) / 1000;
  const cerchio = ([x, y], r) => `M${numero(x - r)},${numero(y)}a${numero(r)},${numero(r)} 0 1,0 ${numero(2 * r)},0a${numero(r)},${numero(r)} 0 1,0 ${numero(-2 * r)},0`;
  function pathMonti(simboli) {
    let linea = '', ombra = '';
    for (const [x, y, a] of simboli) {
      const h = a * 0.9;
      linea += `M${numero(x - a)},${numero(y + h / 2)}L${numero(x)},${numero(y - h / 2)}L${numero(x + a)},${numero(y + h / 2)}`;
      ombra += `M${numero(x)},${numero(y - h / 2)}L${numero(x + a)},${numero(y + h / 2)}L${numero(x + a * 0.1)},${numero(y + h / 2)}Z`;
    }
    return { linea, ombra };
  }
  // Insieme di livelli SVG con i dettagli, per la mappa del mondo e per quella del paese
  function creaDettagliSvg(sotto, sopra, opz = {}) {
    const S = { path: null, proj: null, k: 1, poli: null, firma: '', elementi: [], tutte: [], scelte: [], spilli: [], cont: new Set(), confini: new Set(), nReg: -1, vista: null };
    const gRet = sotto.append('g').attr('class', 'dettagli');
    const pNotevoli = sotto.append('path').attr('class', 'paralleli-notevoli dettagli');
    const gFusi = opz.fusi === false ? null : sotto.append('g').attr('class', 'dettagli');
    const gLaghi = sopra.append('g').attr('class', 'dettagli');
    const gConfini = sopra.append('g').attr('class', 'dettagli');
    const pOmbra = sopra.append('path').attr('class', 'monte-ombra dettagli');
    const pLinea = sopra.append('path').attr('class', 'monte-linea dettagli');
    const gFiumi = sopra.append('g').attr('class', 'dettagli');
    const gStrade = sopra.append('g').attr('class', 'dettagli');
    const pVette = sopra.append('path').attr('class', 'vetta dettagli');
    const pPunti = sopra.append('path').attr('class', 'punto-citta dettagli');
    const pPuntiLuce = sopra.append('path').attr('class', 'punto-capitale dettagli');
    const gEt = sopra.append('g').attr('class', 'dettagli');
    const densita = () => (S.proj ? (S.proj.scale() * S.k * Math.PI) / 180 : 0);
    function gruppi(feats, chiave) {
      const m = new Map();
      for (const f of feats) { const c = chiave(f) + '|' + f.cella; if (!m.has(c)) m.set(c, []); m.get(c).push(f); }
      return m;
    }
    function aggiungiLinee(g, feats, tipo, src, cls) {
      // nella mappa di un paese servono solo i dintorni
      if (opz.limiti) feats = feats.filter((f) => dentroVista(limitiFeat(f), opz.limiti));
      gruppi(feats, cls).forEach((lista, c) => {
        const [classe] = c.split('|');
        const el = g.append('path').attr('class', classe).attr('d', S.path({ type: 'FeatureCollection', features: lista })).node();
        S.elementi.push({ el, tipo, src, r: Math.min(...lista.map((f) => f.properties.r)), t: lista[0].properties.t });
      });
    }
    function costruisciCont(c) {
      const d = DET.dati[c];
      if (!d || !S.path || S.cont.has(c)) return;
      S.cont.add(c);
      aggiungiLinee(gLaghi, d.laghi, 'laghi', '10', () => 'lago');
      aggiungiLinee(gFiumi, d.fiumi, 'fiumi', '10', (f) => 'fiume r' + Math.min(9, f.properties.r));
      aggiungiLinee(gStrade, d.strade.filter((f) => f.properties.t === 1), 'strade', '1', (f) => 'strada-casing r' + Math.min(9, f.properties.r));
      aggiungiLinee(gStrade, d.strade, 'strade', 'x', (f) => (f.properties.t === 1 ? 'strada r' : 'strada2 r') + Math.min(9, f.properties.r));
    }
    // confini delle regioni (solo dentro lo stesso paese), quando ci si avvicina
    function costruisciConfini() {
      if (opz.confini === false || !S.path) return;
      REG.topo.forEach(({ t, ogg }, c) => {
        if (S.confini.has(c)) return;
        S.confini.add(c);
        const el = gConfini.append('path').attr('class', 'confine-regione')
          .attr('d', S.path(GV.mesh(t, ogg, (a, b) => a !== b && String(a.properties.ck) === String(b.properties.ck)))).node();
        S.elementi.push({ el, tipo: 'confini' });
      });
    }
    function ricalcolaScritte() {
      if (!S.proj || !DET.m) return;
      S.nReg = REG.perChiave.size;
      S.tutte = scritteDettagli(S.proj, opz, Infinity, opz.limiti || null);
    }
    // posizione e grandezza delle scritte scelte (a ogni passo dello zoom)
    function posizionaScritte() {
      const k = S.k;
      gEt.selectAll('text').each(function (e) {
        const fs = e.fs / k;
        this.setAttribute('font-size', fs);
        this.setAttribute('stroke-width', 1.8 / k);
        if (e.ang != null) {
          const [ox, oy] = scostamentoFiume(e);
          this.setAttribute('transform', `translate(${e.xy[0] + ox / k},${e.xy[1] + oy / k}) rotate(${numero(e.ang)})`);
          this.setAttribute('x', 0); this.setAttribute('y', fs * 0.35);
        } else if (e.punto) {
          this.setAttribute('x', e.xy[0] + (e.sinistra ? -5 : 5) / k); this.setAttribute('y', e.xy[1] + fs * 0.36);
          this.style.textAnchor = e.sinistra ? 'end' : 'start';
          this.classList.toggle('chiaro', !!e.chiaro);
        }
        else if (e.sopra) { this.setAttribute('x', e.xy[0]); this.setAttribute('y', e.xy[1] - fs * 0.8); }
        else { this.setAttribute('x', e.xy[0]); this.setAttribute('y', e.xy[1] + fs * 0.36); }
      });
      let d = '', dl = '';
      const vicinoASpillo = (e) => S.spilli.some((q) => Math.abs(q[0] - e.xy[0]) * k < 6 && Math.abs(q[1] - e.xy[1]) * k < 6);
      S.scelte.forEach((e) => { if (!e.punto || vicinoASpillo(e)) return; d += cerchio(e.xy, (e.punto === 2 ? 2.7 : 1.9) / k); if (e.punto === 2) dl += cerchio(e.xy, 1.05 / k); });
      pPunti.attr('d', d || null); pPuntiLuce.attr('d', dl || null);
    }
    function disegnaScritte() {
      gEt.selectAll('text').data(S.scelte, (e) => e.id)
        .join((en) => en.append('text').attr('class', (e) => 'et-' + e.t).text((e) => e.n));
      posizionaScritte();
    }
    function imposta(path, proj) {
      S.path = path; S.proj = proj;
      if (!DET.m) return;
      gRet.selectAll('path').remove(); if (gFusi) gFusi.selectAll('path').remove(); gLaghi.selectAll('path').remove(); gFiumi.selectAll('path').remove(); gStrade.selectAll('path').remove(); gConfini.selectAll('path').remove(); gEt.selectAll('text').remove();
      S.elementi = []; S.cont = new Set(); S.confini = new Set(); S.firma = ''; S.scelte = [];
      S.pRet = gRet.append('path').attr('class', 'reticolo');
      S.firmaRet = '';
      pNotevoli.attr('d', path({ type: 'MultiLineString', coordinates: PARALLELI_NOTEVOLI.map((lat) => Array.from({ length: 181 }, (_, i) => [-180 + i * 2, lat])) }));
      if (gFusi) lineeACelle(DET.m.fusi).forEach((g) => { const el = gFusi.append('path').attr('class', 'fusi').attr('d', path(g)).node(); S.elementi.push({ el, tipo: 'fusi' }); });
      aggiungiLinee(gLaghi, DET.m.laghi, 'laghi', '50', () => 'lago');
      aggiungiLinee(gFiumi, DET.m.fiumi, 'fiumi', '50', (f) => 'fiume r' + Math.min(9, f.properties.r));
      Object.keys(DET.dati).forEach(costruisciCont);
      costruisciConfini();
      S.poli = poligoniMonti(proj);
      ricalcolaScritte();
      S.firma = '';
      zoom(S.k);
    }
    // a ogni passo dello zoom: grandezza delle scritte e livelli da mostrare
    function zoom(k) {
      S.k = k;
      if (!S.proj || !DET.m) return;
      const p = densita();
      const lv = Object.fromEntries(Object.entries(LIV).map(([n, f]) => [n, f(p)]));
      const firma = JSON.stringify(lv);
      if (firma !== S.firma) {
        S.firma = firma;
        for (const e of S.elementi) {
          let vis;
          if (e.tipo === 'fusi') vis = p < 10;
          else if (e.tipo === 'fiumi') vis = e.r <= (e.src === '50' ? lv.fiumi50 : lv.fiumi10);
          else if (e.tipo === 'laghi') vis = e.r <= (e.src === '50' ? lv.laghi50 : lv.laghi10);
          else if (e.tipo === 'confini') vis = p >= 14;
          else vis = e.t === 2 ? e.r <= lv.strade2 : e.r <= lv.strade1;
          e.el.style.display = vis ? '' : 'none';
        }
      }
      posizionaScritte();
    }
    // a zoom finito: simboli dei monti per la zona visibile, strade e fiumi del continente, scritte che non si accavallano
    function fine(vista) {
      if (!S.proj || !DET.m) return;
      S.vista = vista;
      const p = densita();
      const kq = Math.pow(2, Math.round(Math.log2(S.k) * 2) / 2);
      const mr = LIV.monti(p);
      const [x0, y0, x1, y1] = vista;
      const sim = mr < 0 ? [] : simboliMonti(S.poli, mr, [x0 - 10 / S.k, y0 - 10 / S.k, x1 + 10 / S.k, y1 + 10 / S.k], 11 / kq, 3.1 / kq);
      const { linea, ombra } = pathMonti(sim);
      pLinea.attr('d', linea || null); pOmbra.attr('d', ombra || null);
      // reticolo solo per la zona visibile
      const geo = riquadroGeo(S.proj, x0, y0, x1, y1);
      if (S.pRet) {
        const passo = LIV.reticolo(p);
        const est = geo ? [[Math.max(-180, Math.floor(geo[0] / passo) * passo - passo), Math.max(-90, Math.floor(geo[1] / passo) * passo - passo)], [Math.min(180, Math.ceil(geo[2] / passo) * passo + passo), Math.min(90, Math.ceil(geo[3] / passo) * passo + passo)]] : [[-180, -90], [180, 90]];
        const firma = passo + ':' + est.flat().join(',');
        if (firma !== S.firmaRet) {
          S.firmaRet = firma;
          const lat0 = Math.max(est[0][1], -80 - 1e-6), lat1 = Math.min(est[1][1], 80 + 1e-6);
          S.pRet.attr('d', S.path(GV.geoGraticule().step([passo, passo]).extentMajor(est).extentMinor([[est[0][0], lat0], [est[1][0], lat1]])()));
        }
      }
      const vr = LIV.vette(p);
      let tri = '';
      if (vr >= 0) {
        const a = 2.6 / kq;
        DET.m.vette.forEach((f) => {
          if (f.properties.r > vr) return;
          const xy = S.proj(f.geometry.coordinates);
          if (!xy || xy[0] < x0 || xy[0] > x1 || xy[1] < y0 || xy[1] > y1) return;
          tri += `M${numero(xy[0] - a)},${numero(xy[1] + a * 0.7)}L${numero(xy[0])},${numero(xy[1] - a)}L${numero(xy[0] + a)},${numero(xy[1] + a * 0.7)}Z`;
        });
      }
      pVette.attr('d', tri || null);
      if (LIV.fiumi10(p) >= 0 || LIV.strade1(p) >= 0) {
        continentiIn(riquadroGeo(S.proj, x0, y0, x1, y1)).forEach((c) => {
          if (!DET.dati[c]) caricaDettagliCont(c).then((ok) => { if (ok && S.path) { costruisciCont(c); ricalcolaScritte(); S.firma = ''; fine(S.vista); } });
        });
      }
      // regioni: confini e nomi quando ci si avvicina
      if (opz.regioni !== false && p >= 12) {
        continentiIn(riquadroGeo(S.proj, x0, y0, x1, y1)).forEach((c) => {
          if (!REG.caricati.has(c)) caricaContinente(c).then((ok) => { if (ok && S.path) fine(S.vista); });
        });
      }
      if (REG.perChiave.size !== S.nReg) { costruisciConfini(); ricalcolaScritte(); S.firma = ''; }
      // scritte: le più importanti per prime, le altre solo se c'è spazio
      S.spilli = opz.spilli ? opz.spilli() : [];
      S.scelte = scegliScritte(S.tutte, p, S.k, vista, { ostacoli: opz.ostacoli ? opz.ostacoli() : [], proj: S.proj });
      disegnaScritte();
      zoom(S.k);
    }
    return { imposta, zoom, fine, S };
  }

  // Gli stessi dettagli disegnati su una tela (poster in PNG, PDF e SVG)
  function disegnaDettagliTela(x, proj, u, T, area) {
    if (!DET.m) return { etichette() {} };
    const p = ((proj.scale() * Math.PI) / 180) * (6 / u);
    const pth = GV.geoPath(proj, x);
    const lv = Object.fromEntries(Object.entries(LIV).map(([n, f]) => [n, f(p)]));
    const cont = Object.keys(DET.dati);
    const tutti = (strato) => cont.flatMap((c) => DET.dati[c][strato]);
    const linee = (feats, larg, col, alfa) => {
      if (!feats.length) return;
      x.beginPath(); feats.forEach((f) => pth(f));
      x.globalAlpha = alfa; x.lineWidth = larg; x.strokeStyle = col; x.lineJoin = 'round'; x.stroke(); x.globalAlpha = 1;
    };
    // laghi
    const laghi = lv.laghi50 >= 0 ? DET.m.laghi.filter((f) => f.properties.r <= lv.laghi50) : tutti('laghi').filter((f) => f.properties.r <= lv.laghi10);
    if (laghi.length) { x.beginPath(); laghi.forEach((f) => pth(f)); x.fillStyle = T.o1; x.fill(); x.lineWidth = u * 0.03; x.strokeStyle = T.bordi; x.stroke(); }
    // monti
    const mr = lv.monti;
    if (mr >= 0) {
      const sim = simboliMonti(poligoniMonti(proj), mr, [area.x0, area.y0, area.x1, area.y1], u * 1.45, u * 0.42);
      x.beginPath();
      sim.forEach(([sx, sy, a]) => { const h = a * 0.9; x.moveTo(sx, sy - h / 2); x.lineTo(sx + a, sy + h / 2); x.lineTo(sx + a * 0.1, sy + h / 2); x.closePath(); });
      x.fillStyle = 'rgba(40,25,5,0.24)'; x.fill();
      x.beginPath();
      sim.forEach(([sx, sy, a]) => { const h = a * 0.9; x.moveTo(sx - a, sy + h / 2); x.lineTo(sx, sy - h / 2); x.lineTo(sx + a, sy + h / 2); });
      x.lineWidth = u * 0.07; x.strokeStyle = 'rgba(58,36,8,0.55)'; x.lineJoin = 'round'; x.stroke();
    }
    // fiumi
    const fiumi = lv.fiumi50 >= 0 ? DET.m.fiumi.filter((f) => f.properties.r <= lv.fiumi50) : tutti('fiumi').filter((f) => f.properties.r <= lv.fiumi10);
    [[0, 2, 0.16], [3, 4, 0.12], [5, 6, 0.09], [7, 99, 0.07]].forEach(([a, b, l]) => linee(fiumi.filter((f) => f.properties.r >= a && f.properties.r <= b), u * l, T.fiume || T.o2, 0.9));
    // strade
    if (lv.strade1 >= 0) {
      const s1 = tutti('strade').filter((f) => f.properties.t === 1 && f.properties.r <= lv.strade1);
      const s2 = tutti('strade').filter((f) => f.properties.t === 2 && f.properties.r <= lv.strade2);
      linee(s2, u * 0.06, 'rgba(255,247,225,0.45)', 1);
      linee(s1, u * 0.2, 'rgba(40,26,6,0.32)', 1);
      linee(s1, u * 0.09, 'rgba(255,247,225,0.75)', 1);
    }
    // vette
    if (lv.vette >= 0) {
      const a = u * 0.38;
      x.beginPath();
      DET.m.vette.forEach((f) => {
        if (f.properties.r > lv.vette) return;
        const xy = proj(f.geometry.coordinates);
        if (!xy) return;
        x.moveTo(xy[0] - a, xy[1] + a * 0.7); x.lineTo(xy[0], xy[1] - a); x.lineTo(xy[0] + a, xy[1] + a * 0.7); x.closePath();
      });
      x.fillStyle = 'rgba(48,30,6,0.7)'; x.fill();
    }
    // confini delle regioni, se si è vicini
    if (p >= 14) {
      x.beginPath(); REG.topo.forEach(({ t, ogg }) => pth(GV.mesh(t, ogg, (a, b) => a !== b && String(a.properties.ck) === String(b.properties.ck))));
      x.setLineDash([u * 0.12, u * 0.12]); x.lineWidth = u * 0.04; x.strokeStyle = 'rgba(45,28,6,0.4)'; x.stroke(); x.setLineDash([]);
    }
    // le scritte si disegnano alla fine, sopra a tutto
    return {
      etichette(SERIF_P, SANS_P, vett) {
        const scala = u / 8;
        const s = 1 / scala;
        const vista = [area.x0, area.y0, area.x1, area.y1];
        const scelte = scegliScritte(scritteDettagli(proj, {}, p, riquadroGeo(proj, area.x0, area.y0, area.x1, area.y1)), p, s, vista, { proj });
        const colore = { oceano: T.accento, mare: T.accento, fuso: T.muto, paese: 'rgba(45,28,6,0.58)', regione: 'rgba(45,28,6,0.62)', citta: 'rgba(30,18,4,0.9)', capitale: 'rgba(30,18,4,0.95)', catena: 'rgba(52,32,6,0.72)', vetta: 'rgba(52,32,6,0.82)', fiume: T.fiume || T.o2 };
        const alfa = { oceano: 0.75, mare: 0.78, fuso: 0.55, fiume: 0.92 };
        const suTerraEt = (t) => !/oceano|mare|fuso/.test(t);
        // città: prima i punti
        scelte.forEach((e) => {
          if (!e.punto) return;
          x.beginPath(); x.arc(e.xy[0], e.xy[1], (e.punto === 2 ? 2.7 : 1.9) * scala, 0, Math.PI * 2); x.fillStyle = 'rgba(30,18,4,0.85)'; x.fill();
          if (e.punto === 2) { x.beginPath(); x.arc(e.xy[0], e.xy[1], 1.05 * scala, 0, Math.PI * 2); x.fillStyle = 'rgba(255,246,222,0.95)'; x.fill(); }
        });
        scelte.forEach((e) => {
          const fs = e.fs * scala;
          const st = STILE_ET[e.t];
          x.font = fontEt(e.t, fs, SERIF_P, SANS_P);
          const sp = st.sp * fs;
          const lettere = [...e.n];
          const larg = lettere.map((c) => x.measureText(c).width);
          const tot = larg.reduce((a, b) => a + b, 0) + sp * (lettere.length - 1);
          let X = e.xy[0], Y = e.xy[1] + fs * 0.36, inizio = X - tot / 2;
          if (e.punto) inizio = e.sinistra ? X - 5 * scala - tot : X + 5 * scala;
          if (e.sopra) Y = e.xy[1] - fs * 0.8;
          x.save();
          if (e.ang != null) {
            const [ox, oy] = scostamentoFiume(e);
            x.translate(X + ox * scala, e.xy[1] + oy * scala); x.rotate((e.ang * Math.PI) / 180);
            inizio = -tot / 2; Y = fs * 0.36; X = 0;
          }
          x.textAlign = 'left';
          const scrivi = (fn) => { if (sp < 0.01) fn(e.n, inizio, Y); else { let cx = inizio; lettere.forEach((c, i) => { fn(c, cx, Y); cx += larg[i] + sp; }); } };
          if (!vett && suTerraEt(e.t)) { x.lineWidth = fs * (e.chiaro ? 0.3 : 0.2); x.lineJoin = 'round'; x.strokeStyle = e.chiaro ? 'rgba(10,8,4,0.6)' : 'rgba(255,246,222,0.3)'; scrivi((t, a, b) => x.strokeText(t, a, b)); }
          x.globalAlpha = alfa[e.t] || 1;
          x.fillStyle = e.chiaro ? 'rgba(246,228,176,0.85)' : colore[e.t];
          scrivi((t, a, b) => x.fillText(t, a, b));
          x.globalAlpha = 1;
          x.restore();
        });
      },
    };
  }
  // reticolo, paralleli notevoli e fusi orari: sotto le terre
  function disegnaReticoloTela(x, proj, u, T) {
    const pth = GV.geoPath(proj, x);
    const p = ((proj.scale() * Math.PI) / 180) * (6 / u);
    const passo = LIV.reticolo(p);
    x.beginPath(); pth(GV.geoGraticule().step([passo, passo]).extentMinor([[-180, -80 - 1e-6], [180, 80 + 1e-6]])());
    x.lineWidth = u * 0.05; x.strokeStyle = T.reticolo; x.stroke();
    x.beginPath(); pth({ type: 'MultiLineString', coordinates: PARALLELI_NOTEVOLI.map((lat) => Array.from({ length: 181 }, (_, i) => [-180 + i * 2, lat])) });
    x.setLineDash([u * 0.35, u * 0.35]); x.lineWidth = u * 0.06; x.strokeStyle = T.accento; x.globalAlpha = 0.22; x.stroke();
    if (DET.m) { x.beginPath(); pth(DET.m.fusi); x.setLineDash([u * 0.12, u * 0.3]); x.lineWidth = u * 0.05; x.globalAlpha = 0.3; x.stroke(); }
    x.setLineDash([]); x.globalAlpha = 1;
  }
  const livelloR = (r) => Math.min(volteR(r), VOLTE.length) - 1;
  function regioneDi(lon, lat, k) {
    const rs = regioniDi(k);
    if (!rs) return '';
    const f = rs.find((g) => GV.geoContains(g, [lon, lat]));
    if (f) return f.key;
    // sulla costa il punto può cadere appena fuori: prendo la regione con il bordo più vicino (entro ~60 km)
    let migliore = '';
    let d = Infinity;
    rs.forEach((g) => {
      const poli = g.geometry.type === 'Polygon' ? [g.geometry.coordinates] : g.geometry.coordinates;
      poli.forEach((pl) => pl[0].forEach((pt) => { const dd = GV.geoDistance(pt, [lon, lat]); if (dd < d) { d = dd; migliore = g.key; } }));
    });
    return d < 0.0095 ? migliore : '';
  }
  const cacheRegPosti = new Map();
  function regioneDiPosto(p) {
    if (p.regione) return p.regione;
    if (!p.paese || !regioniDi(p.paese)) return '';
    const c = p.id + '|' + p.lat + '|' + p.lon;
    if (!cacheRegPosti.has(c)) cacheRegPosti.set(c, regioneDi(p.lon, p.lat, p.paese));
    return cacheRegPosti.get(c);
  }

  // ---------- Dati ----------
  const vuoto = () => ({ versione: 1, nome: '', casa: '', paesi: {}, regioni: {}, posti: [], aggiornato: null });
  function normalizza(d) {
    const v = vuoto();
    if (!d || typeof d !== 'object') return v;
    v.nome = typeof d.nome === 'string' ? d.nome.slice(0, 30) : '';
    v.casa = typeof d.casa === 'string' && perChiave.has(d.casa) ? d.casa : '';
    if (d.paesi && typeof d.paesi === 'object') {
      for (const [k, p] of Object.entries(d.paesi)) {
        if (perChiave.has(k) && p) {
          v.paesi[k] = { data: String(p.data || ''), nota: String(p.nota || '').slice(0, 140) };
          if (+p.volte > 1) v.paesi[k].volte = Math.min(99, Math.floor(+p.volte));
          if (/^\d{4}-\d{2}-\d{2}$/.test(p.ultima || '')) v.paesi[k].ultima = p.ultima;
        }
      }
    }
    if (d.regioni && typeof d.regioni === 'object') {
      for (const [r, x] of Object.entries(d.regioni)) {
        if (!x || r.length > 60 || !perChiave.has(String(x.p))) continue;
        v.regioni[r] = { p: String(x.p), n: String(x.n || '').slice(0, 80), data: String(x.data || ''), nota: String(x.nota || '').slice(0, 140) };
        if (+x.volte > 1) v.regioni[r].volte = Math.min(99, Math.floor(+x.volte));
        if (/^\d{4}-\d{2}-\d{2}$/.test(x.ultima || '')) v.regioni[r].ultima = x.ultima;
      }
    }
    if (Array.isArray(d.posti)) {
      v.posti = d.posti.filter((p) => p && isFinite(+p.lat) && isFinite(+p.lon)).map((p) => ({
        id: String(p.id || uid()), nome: String(p.nome || 'Posto').slice(0, 80), lat: +p.lat, lon: +p.lon,
        paese: p.paese && perChiave.has(String(p.paese)) ? String(p.paese) : '',
        data: String(p.data || ''), viaggio: String(p.viaggio || '').slice(0, 60), nota: String(p.nota || '').slice(0, 500),
        regione: typeof p.regione === 'string' ? p.regione.slice(0, 60) : '',
      }));
    }
    v.aggiornato = typeof d.aggiornato === 'string' ? d.aggiornato : null;
    return v;
  }
  function applica(dati, op) {
    let d = clona(dati);
    switch (op.t) {
      case 'gratta': d.paesi[op.k] = { data: op.data || '', nota: op.nota || '' }; break;
      case 'ricopri': delete d.paesi[op.k]; for (const r of Object.keys(d.regioni)) if (d.regioni[r].p === op.k) delete d.regioni[r]; break;
      case 'gratta-r':
        d.regioni[op.r] = { p: op.p, n: op.n || '', data: op.data || '', nota: op.nota || '' };
        if (!d.paesi[op.p]) d.paesi[op.p] = { data: op.data || '', nota: '' };
        break;
      case 'ricopri-r': delete d.regioni[op.r]; break;
      case 'ultima': if (d.paesi[op.k]) { if (op.data) d.paesi[op.k].ultima = op.data; else delete d.paesi[op.k].ultima; } break;
      case 'ultima-r': if (d.regioni[op.r]) { if (op.data) d.regioni[op.r].ultima = op.data; else delete d.regioni[op.r].ultima; } break;
      case 'volte-r': if (d.regioni[op.r]) { const n = Math.max(1, Math.min(99, Math.floor(+op.n) || 1)); if (n > 1) d.regioni[op.r].volte = n; else delete d.regioni[op.r].volte; } break;
      case 'volte': if (d.paesi[op.k]) { const n = Math.max(1, Math.min(99, Math.floor(+op.n) || 1)); if (n > 1) d.paesi[op.k].volte = n; else delete d.paesi[op.k].volte; } break;
      case 'posto': { const i = d.posti.findIndex((p) => p.id === op.p.id); if (i >= 0) d.posti[i] = op.p; else d.posti.push(op.p); break; }
      case 'togli': d.posti = d.posti.filter((p) => p.id !== op.id); break;
      case 'nome': d.nome = op.nome; break;
      case 'casa':
        d.casa = op.k && perChiave.has(op.k) ? op.k : '';
        if (d.casa && !d.paesi[d.casa]) d.paesi[d.casa] = { data: '', nota: '' }; // dove vivi è grattato
        break;
      case 'tutto': d = normalizza(op.dati); break;
      case 'unisci': {
        const o = normalizza(op.dati);
        for (const [k, v] of Object.entries(o.paesi)) {
          if (!d.paesi[k]) d.paesi[k] = v;
          else {
            if ((v.volte || 1) > (d.paesi[k].volte || 1)) d.paesi[k].volte = v.volte;
            if (v.data && (!d.paesi[k].data || v.data < d.paesi[k].data)) d.paesi[k].data = v.data; // la prima volta vince
            if (v.ultima && (!d.paesi[k].ultima || v.ultima > d.paesi[k].ultima)) d.paesi[k].ultima = v.ultima; // l'ultima volta pure
          }
        }
        for (const [r, x] of Object.entries(o.regioni)) {
          if (!d.regioni[r]) d.regioni[r] = x;
          else {
            if ((x.volte || 1) > (d.regioni[r].volte || 1)) d.regioni[r].volte = x.volte;
            if (x.data && (!d.regioni[r].data || x.data < d.regioni[r].data)) d.regioni[r].data = x.data;
            if (x.ultima && (!d.regioni[r].ultima || x.ultima > d.regioni[r].ultima)) d.regioni[r].ultima = x.ultima;
          }
        }
        for (const p of o.posti) if (!d.posti.some((q) => q.id === p.id)) d.posti.push(p);
        if (!d.nome && o.nome) d.nome = o.nome;
        if (!d.casa && o.casa) d.casa = o.casa;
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
    if (op.t === 'gratta-r') return 'Grattata: ' + (op.n || op.r) + ' (' + info(op.p).n + ')';
    if (op.t === 'ricopri-r') return 'Ricoperta una regione';
    if (op.t === 'volte' || op.t === 'volte-r') return 'Aggiorna le volte';
    if (op.t === 'ultima' || op.t === 'ultima-r') return 'Aggiorna l\'ultima visita';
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
      if (!toccatoDaUtente && !SM.k && !CORNICE) vistaCasa(600);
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
  const scena = GV.select('#mappa-scena');
  // Zoom fluido sul telefono: mentre trascini o allarghi le dita si sposta l'immagine già disegnata
  // (lo fa la scheda grafica, senza ridisegnare la mappa). La mappa vera si ridisegna ogni tanto e quando ti fermi.
  function zoomFluido(el, disegna, ogniMs = 280) {
    let fatta = GV.zoomIdentity, ultima = GV.zoomIdentity, attesa = null, quando = 0, gesto = false, riposo = null;
    const applica = (t) => {
      if (attesa) { cancelAnimationFrame(attesa); attesa = null; }
      el.style.transform = ''; fatta = t; quando = performance.now(); disegna(t);
    };
    return {
      inizio() { gesto = true; quando = performance.now(); },
      passo(t) {
        ultima = t;
        if (!gesto) { applica(t); return; }
        const s = t.k / fatta.k;
        el.style.transform = `translate(${t.x - fatta.x * s}px,${t.y - fatta.y * s}px) scale(${s})`;
        if (!attesa && performance.now() - quando > ogniMs) attesa = requestAnimationFrame(() => { attesa = null; applica(ultima); });
        // se le dita restano ferme, ridisegno comunque
        clearTimeout(riposo);
        riposo = setTimeout(() => { if (el.style.transform) applica(ultima); }, 400);
      },
      fine() { gesto = false; clearTimeout(riposo); applica(ultima); },
    };
  }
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
  function tilePatina() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const x = c.getContext('2d');
    const rnd = (() => { let a = 99; return () => { a = (a * 16807) % 2147483647; return a / 2147483647; }; })();
    for (let i = 0; i < 70; i++) {
      const px = rnd() * 128, py = rnd() * 128, r = 4 + rnd() * 16;
      for (const [ox, oy] of [[0, 0], [128, 0], [-128, 0], [0, 128], [0, -128]]) {
        const g = x.createRadialGradient(px + ox, py + oy, 0, px + ox, py + oy, r);
        g.addColorStop(0, `rgba(52,36,14,${(0.12 + rnd() * 0.25).toFixed(2)})`);
        g.addColorStop(1, 'rgba(52,36,14,0)');
        x.fillStyle = g; x.fillRect(px + ox - r, py + oy - r, r * 2, r * 2);
      }
    }
    for (let i = 0; i < 380; i++) {
      x.fillStyle = rnd() < 0.8 ? `rgba(38,26,10,${(0.2 + rnd() * 0.4).toFixed(2)})` : `rgba(240,225,190,${(0.15 + rnd() * 0.2).toFixed(2)})`;
      const d = 0.5 + rnd() * 1.4;
      x.fillRect(rnd() * 128, rnd() * 128, d, d);
    }
    return c.toDataURL();
  }
  function gradienteMetallo(x, x0, y0, x1, y1, tema) {
    const g = x.createLinearGradient(x0, y0, x1, y1);
    (tema === 'argento' ? ARGENTO : tema === 'argento-mappa' ? ARGENTO_MAPPA : tema === 'carta' ? RAME : ORO).forEach(([o, col]) => g.addColorStop(o, col));
    return g;
  }

  const defs = svg.append('defs');
  const gradOceano = defs.append('radialGradient').attr('id', 'oceano').attr('cx', '50%').attr('cy', '40%').attr('r', '70%');
  gradOceano.append('stop').attr('offset', '0%').attr('style', 'stop-color: var(--oceano-1)');
  gradOceano.append('stop').attr('offset', '100%').attr('style', 'stop-color: var(--oceano-2)');
  const gradFoil = defs.append('linearGradient').attr('id', 'foil').attr('gradientUnits', 'userSpaceOnUse').attr('spreadMethod', 'reflect')
    .attr('x1', 0).attr('y1', 0).attr('x2', 420).attr('y2', 300);
  ORO.forEach(([o, c]) => gradFoil.append('stop').attr('offset', o).attr('stop-color', c));
  METALLI.forEach((_, liv) => {
    for (let oss = 0; oss <= 5; oss++) {
      const g = defs.append('linearGradient').attr('id', idMetallo({ liv, oss })).attr('x1', 0).attr('y1', 0).attr('x2', 1).attr('y2', 1);
      tinteDi({ liv, oss }).forEach((c, j) => g.append('stop').attr('offset', OFFSET_METALLO[j]).attr('stop-color', c));
      if (liv === METALLI.length - 1 && !oss) {
        // il platino luccica
        g.attr('spreadMethod', 'reflect');
        g.append('animateTransform').attr('attributeName', 'gradientTransform').attr('type', 'translate')
          .attr('values', '-0.4 -0.4; 0.4 0.4; -0.4 -0.4').attr('dur', '7s').attr('repeatCount', 'indefinite');
      }
    }
  });
  const gradOroR = defs.append('linearGradient').attr('id', 'oro-r').attr('x1', 0).attr('y1', 0).attr('x2', 1).attr('y2', 1);
  ORO.forEach(([o, c]) => gradOroR.append('stop').attr('offset', o).attr('stop-color', c));
  const gradArgento = defs.append('linearGradient').attr('id', 'argento').attr('x1', 0).attr('y1', 0).attr('x2', 1).attr('y2', 1);
  ARGENTO_MAPPA.forEach(([o, c]) => gradArgento.append('stop').attr('offset', o).attr('stop-color', c));
  const pattern = defs.append('pattern').attr('id', 'scaglie').attr('patternUnits', 'userSpaceOnUse').attr('width', 96).attr('height', 96);
  pattern.append('image').attr('width', 96).attr('height', 96).attr('href', tileScaglie().toDataURL());
  const urlPatina = tilePatina();
  const patina = defs.append('pattern').attr('id', 'patina').attr('patternUnits', 'userSpaceOnUse').attr('width', 128).attr('height', 128);
  patina.append('image').attr('width', 128).attr('height', 128).attr('href', urlPatina);
  const patinaSm = defs.append('pattern').attr('id', 'patina-sm').attr('patternUnits', 'userSpaceOnUse').attr('width', 128).attr('height', 128);
  patinaSm.append('image').attr('width', 128).attr('height', 128).attr('href', urlPatina);

  const gZoom = svg.append('g');
  const pOceano = gZoom.append('path').datum({ type: 'Sphere' }).attr('class', 'oceano');
  const gSottoDet = gZoom.append('g');
  const gPaesi = gZoom.append('g');
  const gRegioni = gZoom.append('g');
  const gPatina = gZoom.append('g');
  const gLucido = gZoom.append('g');
  const gLucidoR = gZoom.append('g');
  const gSopraDet = gZoom.append('g');
  const dettMappa = creaDettagliSvg(gSottoDet, gSopraDet, { spilli: () => dati.posti.map((q) => proiezione([q.lon, q.lat])).filter(Boolean) });
  // confini tra gli stati: linea scura con un tratto-punto chiaro dentro, così non si confondono con i fiumi
  const MESH_STATI = GV.mesh(WORLD, WORLD.objects.countries, (a, b) => a !== b);
  const CELLE_STATI = lineeACelle(MESH_STATI);
  const gConfOmbra = gZoom.append('g').attr('class', 'dettagli');
  const gConfLuce = gZoom.append('g').attr('class', 'dettagli');
  const pConfOmbra = gConfOmbra.selectAll('path').data(CELLE_STATI).join('path').attr('class', 'confine-stato');
  const pConfLuce = gConfLuce.selectAll('path').data(CELLE_STATI).join('path').attr('class', 'confine-stato-luce');
  let confLontano = null;
  const pBordo = gZoom.append('path').datum({ type: 'Sphere' }).attr('class', 'bordo-mondo');
  const gSpilli = gZoom.append('g');

  const percorsiPaesi = gPaesi.selectAll('path').data(features).join('path')
    .attr('class', 'paese foil')
    .on('click', (ev, f) => { nascondiHint(); toccaPaese(f.key); });
  percorsiPaesi.append('title').text((f) => info(f.key).n);

  let kZoom = 1;
  let toccatoDaUtente = false;
  let inCasa = false;
  const fluido = zoomFluido(svg.node(), (t) => {
    gZoom.attr('transform', t);
    if (t.k !== kZoom) { kZoom = t.k; aggiornaSpilli(); pattern.attr('patternTransform', `scale(${(1 / kZoom).toFixed(4)})`); gradFoil.attr('gradientTransform', `scale(${(1 / kZoom).toFixed(4)})`); patina.attr('patternTransform', `scale(${(1 / kZoom).toFixed(4)})`); dettMappa.zoom(kZoom); const lont = kZoom < 2; if (lont !== confLontano) { confLontano = lont; gConfOmbra.classed('lontano', lont); gConfLuce.classed('lontano', lont); } }
  });
  const comportamentoZoom = GV.zoom().scaleExtent([1, 200])
    .on('start', () => fluido.inizio())
    .on('zoom', (ev) => { if (ev.sourceEvent) { toccatoDaUtente = true; inCasa = false; } fluido.passo(ev.transform); })
    .on('end', () => { fluido.fine(); fineDettagli(); });
  function fineDettagli() {
    if (!W) return;
    const t = GV.zoomTransform(scena.node());
    dettMappa.fine([-t.x / t.k, -t.y / t.k, (W - t.x) / t.k, (H - t.y) / t.k]);
  }
  caricaDettagli().then((m) => { if (m && W) { dettMappa.imposta(percorso, proiezione); fineDettagli(); } });
  scena.call(comportamentoZoom).on('dblclick.zoom', null);

  let limitiMondo = [[0, 0], [1, 1]];
  function ridimensiona() {
    const r = $('mappa-scena').getBoundingClientRect();
    W = Math.max(200, r.width); H = Math.max(200, r.height);
    proiezione.fitExtent([[10, 10], [W - 10, H - 10]], { type: 'Sphere' });
    gradFoil.attr('x1', 0).attr('y1', 0).attr('x2', 420).attr('y2', 300);
    pOceano.attr('d', percorso); pBordo.attr('d', percorso);
    pConfOmbra.attr('d', percorso); pConfLuce.attr('d', percorso);
    dettMappa.imposta(percorso, proiezione);
    percorsiPaesi.attr('d', percorso);
    gLucido.selectAll('path').attr('d', percorso);
    gPatina.selectAll('path').attr('d', percorso);
    gRegioni.selectAll('path').attr('d', percorso);
    gLucidoR.selectAll('path').attr('d', percorso);
    limitiMondo = percorso.bounds({ type: 'Sphere' });
    comportamentoZoom.translateExtent(limitiMondo).extent([[0, 0], [W, H]]);
    aggiornaSpilli(true);
    fineDettagli();
  }

  const vincola = (t) => comportamentoZoom.constrain()(t, [[0, 0], [W, H]], limitiMondo);
  function zoomSuLimiti(b, maxK = 8, durata = 800) {
    const [[x0, y0], [x1, y1]] = b;
    const k = Math.max(1, Math.min(maxK, 0.82 / Math.max((x1 - x0) / W, (y1 - y0) / H)));
    const t = vincola(GV.zoomIdentity.translate(W / 2, H / 2).scale(k).translate(-(x0 + x1) / 2, -(y0 + y1) / 2));
    if (durata) scena.transition().duration(durata).call(comportamentoZoom.transform, t);
    else scena.call(comportamentoZoom.transform, t);
  }
  const zoomSuPaese = (k, maxK = 6) => { const f = principale(k); if (f) zoomSuLimiti(percorso.bounds(f), maxK); };
  const zoomSuRegione = (r, maxK = 16) => { const f = infoRegione(r); if (f) zoomSuLimiti(percorso.bounds(f), maxK); };
  const zoomSuPunto = (p, k = 7) => { const xy = proiezione([p.lon, p.lat]); if (xy) zoomSuLimiti([[xy[0] - 1, xy[1] - 1], [xy[0] + 1, xy[1] + 1]], k); };
  const zoomMondo = (durata = 800) => scena.transition().duration(durata).call(comportamentoZoom.transform, GV.zoomIdentity);
  // Vista «casa»: al centro il baricentro dei posti visitati, con lo zoom che li comprende tutti
  function vistaCasa(durata = 0) {
    let pts = dati.posti.map((p) => proiezione([p.lon, p.lat])).filter(Boolean);
    if (!pts.length) pts = Object.keys(dati.paesi).map((k) => principale(k)).filter(Boolean).map((f) => percorso.centroid(f));
    if (!pts.length || !W) return false;
    const cx = pts.reduce((a, p) => a + p[0], 0) / pts.length;
    const cy = pts.reduce((a, p) => a + p[1], 0) / pts.length;
    const dx = Math.max(0.5, ...pts.map((p) => Math.abs(p[0] - cx)));
    const dy = Math.max(0.5, ...pts.map((p) => Math.abs(p[1] - cy)));
    const k = Math.max(1, Math.min(14, (W / 2 - Math.min(64, W * 0.12)) / dx, (H / 2 - Math.min(84, H * 0.14)) / dy));
    const t = vincola(GV.zoomIdentity.translate(W / 2, H / 2).scale(k).translate(-cx, -cy));
    if (durata) scena.transition().duration(durata).call(comportamentoZoom.transform, t);
    else scena.call(comportamentoZoom.transform, t);
    inCasa = true;
    return true;
  }
  function vistaIniziale() {
    if (W >= 760 || CORNICE) return;
    const [[x0, y0], [x1, y1]] = percorso.bounds({ type: 'MultiPoint', coordinates: [[-14, 35], [38, 35], [-14, 63], [38, 63]] });
    const altezzaMondo = limitiMondo[1][1] - limitiMondo[0][1];
    const k = Math.min(8, Math.max(H / altezzaMondo, 0.82 / Math.max((x1 - x0) / W, (y1 - y0) / H)));
    scena.call(comportamentoZoom.transform, vincola(GV.zoomIdentity.translate(W / 2, H / 2).scale(k).translate(-(x0 + x1) / 2, -(y0 + y1) / 2)));
  }

  function aggiornaSpilli(forza) {
    const k = kZoom || 1;
    gSpilli.selectAll('g.sp').each(function (p) {
      const g = GV.select(this);
      if (forza) { const xy = proiezione([p.lon, p.lat]); g.attr('transform', xy ? `translate(${xy[0]},${xy[1]})` : 'translate(-9999,-9999)'); }
      g.select('.spillo-alone').attr('r', 5.5 / k);
      g.select('.spillo').attr('r', 2.4 / k);
    });
  }

  function disegna() {
    percorsiPaesi
      .attr('class', (f) => 'paese ' + (dati.paesi[f.key] ? 'visto' : 'foil'))
      .attr('fill', (f) => (dati.paesi[f.key] ? riempiSvg(aspettoPaese(f.key)) : null));
    // regioni dei paesi grattati: d'argento finché non le gratti
    const regs = [];
    Object.keys(dati.paesi).forEach((k) => {
      const c = info(k).c;
      if (!REG.caricati.has(c)) caricaContinente(c).then((ok) => { if (ok) disegna(); });
    });
    gRegioni.selectAll('path')
      .data(regs, (f) => f.key)
      .join((entra) => {
        const pth = entra.append('path').attr('d', percorso);
        pth.append('title').text((f) => `${f.nome} · ${info(f.ck).n}`);
        return pth;
      })
      .attr('class', (f) => 'regione ' + (dati.regioni[f.key] ? 'vista' : 'foil-r'))
      .attr('fill', (f) => (dati.regioni[f.key] ? riempiSvg(aspettoRegione(f.key)) : 'url(#oro-r)'))
      .on('click', (ev, f) => { ev.stopPropagation(); nascondiHint(); apriRegione(f.key); });
    gLucidoR.selectAll('path')
      .data(regs.filter((f) => !dati.regioni[f.key]), (f) => f.key)
      .join((entra) => entra.append('path').attr('class', 'lucido').attr('d', percorso));
    gPatina.selectAll('path')
      .data(features.filter((f) => dati.paesi[f.key] && aspettoPaese(f.key).oss), (f) => f.idx)
      .join((e) => e.append('path').attr('class', 'patina').attr('fill', 'url(#patina)').attr('d', percorso))
      .attr('opacity', (f) => OPACITA_PATINA[aspettoPaese(f.key).oss]);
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
    if (SM.k) disegnaSottomappa(false);
    if (aperto === 'f-diario') disegnaDiario();
    if (aperto === 'f-altro') riempiAltro();
    if (aperto === 'f-cerca-paese') disegnaListaPaesi();
    aggiornaHint();
  }
  function evidenziaR(r) {
    const sel = smRegioni.selectAll('path').filter((f) => f.key === r);
    sel.classed('appena', false).each(function () { void this.getBoundingClientRect(); }).classed('appena', true);
    setTimeout(() => sel.classed('appena', false), 1700);
  }
  function evidenzia(k) {
    percorsiPaesi.filter((f) => f.key === k).classed('appena', false).each(function () { void this.getBoundingClientRect(); }).classed('appena', true);
    setTimeout(() => percorsiPaesi.classed('appena', false), 1700);
  }

  // ---------- Mappa del paese: le sue regioni ----------
  const SM = { k: null, kz: 1, proj: null, path: null, w: 0, h: 0 };
  const smSvg = GV.select('#mappa-paese');
  const smScena = GV.select('#sm-scena');
  const smG = smSvg.append('g');
  const smVicini = smG.append('g');
  const smRegioni = smG.append('g');
  const smPatina = smG.append('g');
  const smLucido = smG.append('g');
  const smBordo = smG.append('path').attr('class', 'bordo-paese');
  const smEtichette = smG.append('g');
  const smSpilli = smG.append('g');
  // nella mappa del paese: niente oceani, fusi e confini (ci sono già le regioni), e le scritte evitano i nomi delle regioni
  const opzSm = {
    oceani: false, fusi: false, catene: false, regioni: false, confini: false, tranne: null, soloPaese: null,
    spilli: () => dati.posti.map((q) => SM.proj && SM.proj([q.lon, q.lat])).filter(Boolean),
    ostacoli: () => {
      const k = SM.kz || 1;
      const out = [];
      smEtichette.selectAll('text').each(function (f) {
        if (this.getAttribute('display') === 'none' || !f || !f._lab) return;
        const w = f.nome.length * 6.4;
        out.push([f._lab.cx * k - w / 2 - 2, f._lab.cy * k - 10, f._lab.cx * k + w / 2 + 2, f._lab.cy * k + 6]);
      });
      return out;
    },
  };
  const dettSm = creaDettagliSvg(smG.insert('g', () => smVicini.node()), smG.insert('g', () => smBordo.node()), opzSm);
  const smConfOmbra = smG.insert('path', () => smBordo.node()).attr('class', 'confine-stato dettagli');
  const smConfLuce = smG.insert('path', () => smBordo.node()).attr('class', 'confine-stato-luce dettagli');
  function fineSm() {
    if (!SM.k || !SM.w) return;
    const t = GV.zoomTransform(smScena.node());
    dettSm.fine([-t.x / t.k, -t.y / t.k, (SM.w - t.x) / t.k, (SM.h - t.y) / t.k]);
  }
  const smFluido = zoomFluido(smSvg.node(), (t) => {
    smG.attr('transform', t);
    if (t.k !== SM.kz) {
      SM.kz = t.k;
      patinaSm.attr('patternTransform', `scale(${(1 / SM.kz).toFixed(4)})`);
      smScala();
      dettSm.zoom(SM.kz);
    }
  });
  const smZoom = GV.zoom().scaleExtent([1, 80])
    .on('start', () => smFluido.inizio())
    .on('zoom', (ev) => smFluido.passo(ev.transform))
    .on('end', () => { smFluido.fine(); fineSm(); });
  smScena.call(smZoom).on('dblclick.zoom', null);
  // la parte principale del paese (senza territori lontani, come la Guyana per la Francia)
  const memoCorpo = new Map();
  function corpoPaese(k, stretto) {
    const chiave = k + (stretto ? '|s' : '');
    if (!memoCorpo.has(chiave)) memoCorpo.set(chiave, calcolaCorpo(k, stretto));
    return memoCorpo.get(chiave);
  }
  function calcolaCorpo(k, stretto) {
    const parti = (perChiave.get(k) || []).flatMap((f) => (f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates]));
    if (!parti.length) return null;
    const poli = parti.map((c) => { const g = { type: 'Polygon', coordinates: c }; return { c, a: GV.geoArea(g), m: GV.geoCentroid(g) }; });
    const grande = poli.reduce((a, b) => (b.a > a.a ? b : a));
    const vicini = poli.filter((q) => { const d = GV.geoDistance(q.m, grande.m); return d < 0.3 && (!stretto || q === grande || d < 0.17 || q.a >= grande.a * 0.02); });
    return { type: 'Feature', geometry: { type: 'MultiPolygon', coordinates: vicini.map((q) => q.c) } };
  }
  async function apriSottomappa(k) {
    const rs = await caricaRegioni(k);
    if (!rs) { apriPaese(k); return false; }
    const nuova = SM.k !== k;
    SM.k = k;
    $('sottomappa').hidden = false;
    document.body.classList.add('in-paese');
    if (nuova) disegnaSottomappa(true);
    return true;
  }
  function chiudiSottomappa() {
    if (!SM.k) return;
    $('sottomappa').hidden = true;
    document.body.classList.remove('in-paese');
    SM.k = null;
  }
  function disegnaSottomappa(nuova) {
    const k = SM.k;
    if (!k) return;
    const rs = regioniDi(k) || [];
    const box = $('sm-scena').getBoundingClientRect();
    const w = Math.max(200, box.width);
    const h = Math.max(200, box.height);
    if (nuova || !SM.proj || w !== SM.w || h !== SM.h) {
      SM.w = w; SM.h = h;
      const corpo = corpoPaese(k);
      const c = GV.geoCentroid(corpo);
      SM.proj = GV.geoAzimuthalEqualArea().rotate([-c[0], -c[1]]).clipAngle(80).fitExtent([[18, 18], [w - 18, h - 54]], corpo);
      SM.path = GV.geoPath(SM.proj);
      smZoom.extent([[0, 0], [w, h]]).translateExtent([[-w, -h], [2 * w, 2 * h]]);
      smScena.call(smZoom.transform, GV.zoomIdentity);
      smVicini.selectAll('path').remove(); smRegioni.selectAll('path').remove(); smLucido.selectAll('path').remove(); smPatina.selectAll('path').remove(); smEtichette.selectAll('text').remove();
      const [[la0, lb0], [la1, lb1]] = GV.geoBounds(corpo);
      opzSm.limiti = la0 <= la1 ? [la0 - 12, lb0 - 10, la1 + 12, lb1 + 10] : null;
      caricaDettagli().then((m) => { if (m && SM.k === k) { opzSm.tranne = k; opzSm.soloPaese = k; dettSm.imposta(SM.path, SM.proj); dettSm.zoom(SM.kz); fineSm(); } });
    }
    const pth = SM.path;
    smVicini.selectAll('path')
      .data(features.filter((f) => f.key !== k), (f) => f.idx)
      .join((e) => e.append('path').attr('d', pth))
      .attr('class', 'vicino')
      .attr('fill', (f) => (dati.paesi[f.key] ? riempiSvg(aspettoPaese(f.key)) : 'rgba(217,181,106,0.22)'))
      .attr('fill-opacity', (f) => (dati.paesi[f.key] ? 0.45 : 1))
      .on('click', (ev, f) => { ev.stopPropagation(); chiudiSottomappa(); toccaPaese(f.key); });
    smRegioni.selectAll('path')
      .data(rs, (f) => f.key)
      .join((e) => { const q = e.append('path').attr('d', pth); q.append('title').text((f) => f.nome); return q; })
      .attr('class', (f) => 'regione ' + (dati.regioni[f.key] ? 'vista' : 'foil-r'))
      .attr('fill', (f) => (dati.regioni[f.key] ? riempiSvg(aspettoRegione(f.key)) : 'url(#oro-r)'))
      .on('click', (ev, f) => { ev.stopPropagation(); apriRegione(f.key); });
    smPatina.selectAll('path')
      .data(rs.filter((f) => dati.regioni[f.key] && aspettoRegione(f.key).oss), (f) => f.key)
      .join((e) => e.append('path').attr('class', 'patina').attr('fill', 'url(#patina-sm)').attr('d', pth))
      .attr('opacity', (f) => OPACITA_PATINA[aspettoRegione(f.key).oss]);
    smLucido.selectAll('path')
      .data(rs.filter((f) => !dati.regioni[f.key]), (f) => f.key)
      .join((e) => e.append('path').attr('class', 'lucido').attr('d', pth));
    smBordo.datum({ type: 'FeatureCollection', features: perChiave.get(k) || [] }).attr('d', pth);
    if (nuova || !smConfOmbra.attr('d')) { const dm = pth(MESH_STATI); smConfOmbra.attr('d', dm); smConfLuce.attr('d', dm); }
    smEtichette.selectAll('text')
      .data(rs, (f) => f.key)
      .join((e) => e.append('text').attr('class', 'etichetta').each(function (f) {
        const [cx, cy] = pth.centroid(f);
        const [[a, b], [c2, d]] = pth.bounds(f);
        f._lab = { cx, cy, larg: c2 - a, alt: d - b };
      }).attr('x', (f) => f._lab.cx).attr('y', (f) => f._lab.cy).text((f) => f.nome));
    smSpilli.selectAll('g.sp')
      .data(dati.posti.filter((q) => q.paese === k).map((q) => ({ q, xy: SM.proj([q.lon, q.lat]) })).filter((d) => d.xy), (d) => d.q.id)
      .join((e) => { const g = e.append('g').attr('class', 'sp'); g.append('circle').attr('class', 'spillo-alone'); g.append('circle').attr('class', 'spillo'); g.append('title'); return g; })
      .attr('transform', (d) => `translate(${d.xy[0]},${d.xy[1]})`)
      .on('click', (ev, d) => { ev.stopPropagation(); mostraDidascalia(d.q); })
      .select('title').text((d) => d.q.nome);
    const fatte = rs.filter((f) => dati.regioni[f.key]).length;
    const m = info(k);
    $('sm-titolo').textContent = `${m.f} ${m.n}`;
    $('sm-sotto').textContent = `${fatte} su ${rs.length} regioni grattate · ${k === dati.casa ? 'ci vivi' : volteTesto(volteDi(k))}`;
    const conta = VOLTE.map(() => 0);
    conta.ossidati = 0;
    rs.forEach((f) => { if (dati.regioni[f.key]) { conta[livelloR(f.key)]++; if (aspettoRegione(f.key).oss >= 5) conta.ossidati++; } });
    riempiLegenda($('sm-legenda'), conta);
    smScala();
  }
  function smScala() {
    const k = SM.kz || 1;
    smSpilli.selectAll('.spillo-alone').attr('r', 5.5 / k);
    smSpilli.selectAll('.spillo').attr('r', 2.4 / k);
    smEtichette.selectAll('text')
      .attr('font-size', 11 / k).attr('stroke-width', 3 / k)
      .attr('display', (f) => (f._lab && f._lab.larg * k > f.nome.length * 6.2 && f._lab.alt * k > 12 ? null : 'none'));
  }
  function smZoomSuLimiti(b, maxK = 12, durata = 800) {
    const [[x0, y0], [x1, y1]] = b;
    const k = Math.max(1, Math.min(maxK, 0.8 / Math.max((x1 - x0) / SM.w, (y1 - y0) / SM.h)));
    const t = GV.zoomIdentity.translate(SM.w / 2, SM.h / 2).scale(k).translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
    if (durata) smScena.transition().duration(durata).call(smZoom.transform, t);
    else smScena.call(smZoom.transform, t);
  }
  const smZoomSuRegione = (r) => { const f = infoRegione(r); if (f && SM.path) smZoomSuLimiti(SM.path.bounds(f), 10); };
  const smZoomSuPunto = (p) => { const xy = SM.proj && SM.proj([p.lon, p.lat]); if (xy) smZoomSuLimiti([[xy[0] - 1, xy[1] - 1], [xy[0] + 1, xy[1] + 1]], 6); };
  $('sm-indietro').addEventListener('click', () => { const k = SM.k; chiudiSottomappa(); if (k) zoomSuPaese(k, 4); });
  $('sm-info').addEventListener('click', () => { if (SM.k) apriPaese(SM.k); });
  $('sm-piu').addEventListener('click', () => smScena.transition().duration(300).call(smZoom.scaleBy, 1.7));
  $('sm-meno').addEventListener('click', () => smScena.transition().duration(300).call(smZoom.scaleBy, 1 / 1.7));
  $('sm-reset').addEventListener('click', () => smScena.transition().duration(500).call(smZoom.transform, GV.zoomIdentity));

  // ---------- Legenda delle visite ----------
  function aggiornaLegenda() {
    const lg = $('legenda');
    const chiavi = Object.keys(dati.paesi);
    lg.hidden = !chiavi.length;
    if (!chiavi.length) return;
    const conta = VOLTE.map(() => 0);
    conta.ossidati = 0;
    chiavi.forEach((k) => { conta[livelloDi(k)]++; if (aspettoPaese(k).oss >= 5) conta.ossidati++; });
    riempiLegenda(lg, conta);
  }
  function riempiLegenda(lg, conta) {
    lg.replaceChildren(el('span', 'legenda-tit', 'Volte'), ...VOLTE.map((_, i) => {
      const v = el('span', 'legenda-voce' + (conta[i] ? '' : ' spenta'));
      const c = el('i'); c.style.background = sfumaturaCss(i);
      v.append(c, document.createTextNode(ETICHETTE_VOLTE[i]));
      v.title = `${METALLI[i].nome}: ${conta[i]}`;
      return v;
    }), (() => {
      const v = el('span', 'legenda-voce ossido' + (conta.ossidati ? '' : ' spenta'));
      const c = el('i'); c.style.background = `linear-gradient(135deg, ${tinteDi({ liv: 0, oss: 2 })[1]}, ${tinteDi({ liv: 0, oss: 5 })[1]})`;
      v.append(c, document.createTextNode('5 anni'));
      v.title = 'Ossidati: oltre 5 anni senza visite';
      return v;
    })());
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
      regioni: Object.keys(dati.regioni).length,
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
  const testoStatistiche = (s) => `${s.paesi} ${s.paesi === 1 ? 'paese' : 'paesi'}${s.regioni ? ` · ${s.regioni} ${s.regioni === 1 ? 'regione' : 'regioni'}` : ''} · ${s.continenti} ${s.continenti === 1 ? 'continente' : 'continenti'} · ${percTesto(s.perc)} del mondo · ${s.posti} ${s.posti === 1 ? 'posto' : 'posti'}`;
  const titoloPredefinito = () => (dati.nome ? 'Il mondo di ' + dati.nome : 'Il mio mondo grattato');

  // ---------- Suggerimento ----------
  let hintNascosto = false;
  function aggiornaHint() {
    const h = $('hint');
    if (hintNascosto) { h.style.opacity = '0'; return; }
    h.textContent = !Object.keys(dati.paesi).length ? 'Inizia da casa: tocca l\'Italia e grattala ✦' : 'Tocca un paese grattato per le sue regioni';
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
    const era = aperto;
    $(aperto).hidden = true;
    if (aperto === 'f-gratta') gratta = null;
    aperto = null;
    $('velo').hidden = true;
    if (era === 'f-social') {
      const v = $('so-anteprima');
      try { v.pause(); } catch (e) { /* niente */ }
      if (dopoSocial) { const f = dopoSocial; dopoSocial = null; setTimeout(f, 300); }
    }
  }
  $('velo').addEventListener('click', chiudi);
  document.querySelectorAll('[data-chiudi]').forEach((b) => b.addEventListener('click', chiudi));
  document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (aperto) chiudi(); else if (SM.k) chiudiSottomappa(); });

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

  async function toccaPaese(k) {
    if (!dati.paesi[k]) { apriGratta(k); return; }
    const rs = await caricaRegioni(k);
    if (rs) apriSottomappa(k); else apriPaese(k);
  }
  let paeseAperto = null;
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
      const a = aspettoPaese(k);
      $('p-volte').textContent = volteTesto(n);
      $('p-campione').style.background = sfumaturaCss(a);
      $('p-meno').disabled = n <= 1;
      $('p-metallo').textContent = descriviAspetto(a) + (k === dati.casa ? ' · ci vivi, quindi non si ossida' : '');
      $('p-ultima').value = ultimaPaese(k);
      $('p-ultima').disabled = k === dati.casa;
    };
    $('p-ultima').onchange = () => { cambia({ t: 'ultima', k, data: $('p-ultima').value }); mostraVolte(); };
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
      if (window.confirm(`Vuoi ricoprire ${m.n} d'oro? Anche le sue regioni tornano coperte; i posti restano nel diario.`)) { cambia({ t: 'ricopri', k }); chiudi(); toast(`${m.n} ricoperto`); }
    };
    $('p-regioni').hidden = true;
    caricaRegioni(k).then((rs) => {
      if (!rs || aperto !== 'f-paese' || paeseAperto !== k) return;
      const fatte = rs.filter((f) => dati.regioni[f.key]).length;
      $('p-reg-conto').textContent = `Regioni grattate: ${fatte} su ${rs.length}`;
      $('p-reg-barra').style.width = (fatte / rs.length) * 100 + '%';
      const lista = $('p-reg-lista');
      lista.replaceChildren();
      rs.forEach((f) => {
        const b = el('button', 'chip' + (dati.regioni[f.key] ? ' fatta' : ''), f.nome);
        if (dati.regioni[f.key]) b.style.background = sfumaturaCss(aspettoRegione(f.key));
        b.addEventListener('click', () => { chiudi(); apriSottomappa(k).then(() => { smZoomSuRegione(f.key); setTimeout(() => apriRegione(f.key), 650); }); });
        lista.append(b);
      });
      $('p-regioni').hidden = false;
    });
    paeseAperto = k;
    apri('f-paese');
  }

  function apriRegione(r) {
    const f = infoRegione(r);
    if (!f) return;
    if (!dati.regioni[r]) { apriGrattaRegione(r); return; }
    const k = f.ck;
    const m = info(k);
    const x = dati.regioni[r];
    $('r-paese').textContent = `${m.f} ${m.n}`;
    $('r-nome').textContent = f.nome;
    $('r-quando').textContent = (x.data ? 'Grattata il ' + dataLunga(x.data) : 'Grattata') + (x.nota ? ' · ' + x.nota : '');
    const mostra = () => {
      const n = volteR(r);
      const a = aspettoRegione(r);
      $('r-volte').textContent = volteTesto(n);
      $('r-campione').style.background = sfumaturaCss(a);
      $('r-meno').disabled = n <= 1;
      $('r-metallo').textContent = descriviAspetto(a);
      $('r-ultima').value = ultimaRegione(r);
    };
    $('r-ultima').onchange = () => { cambia({ t: 'ultima-r', r, data: $('r-ultima').value }); mostra(); };
    mostra();
    $('r-meno').onclick = () => { cambia({ t: 'volte-r', r, n: volteR(r) - 1 }); mostra(); };
    $('r-piu').onclick = () => { cambia({ t: 'volte-r', r, n: volteR(r) + 1 }); mostra(); evidenziaR(r); };
    const ul = $('r-posti');
    ul.replaceChildren();
    const posti = dati.posti.filter((p) => p.paese === k && regioneDiPosto(p) === r).sort(perData);
    if (!posti.length) ul.append(el('li', 'vuoto', 'Nessun posto qui: aggiungine uno.'));
    posti.forEach((p) => ul.append(rigaPosto(p, true)));
    $('r-aggiungi').onclick = () => { chiudi(); apriPosto({ paese: k, regione: r }); };
    $('r-scheda-paese').textContent = 'Tutto su ' + m.n;
    $('r-scheda-paese').onclick = () => apriPaese(k);
    $('r-ricopri').onclick = () => {
      if (window.confirm(`Vuoi ricoprire ${f.nome} d'argento? I posti restano nel diario.`)) { cambia({ t: 'ricopri-r', r }); chiudi(); toast(`${f.nome} ricoperta`); }
    };
    regioneAperta = r;
    apri('f-regione');
  }
  let regioneAperta = null;

  function preparaFoglioGratta(nome, bandiera, occhiello) {
    $('g-nome').textContent = nome;
    $('g-bandiera').textContent = bandiera;
    $('g-occhiello').textContent = occhiello;
    $('g-form').hidden = true;
    $('g-azioni').hidden = false;
    $('g-barra').style.width = '0';
    $('g-data').value = dataSuggerita || oggi();
    $('g-nota').value = '';
    dataSuggerita = null;
    apri('f-gratta');
  }
  function apriGratta(k, seguito = null) {
    const m = info(k);
    const f = principale(k);
    if (!f) return;
    preparaFoglioGratta(m.n, m.f, 'Gratta per scoprire · ' + (CONTINENTI[m.c] || ''));
    requestAnimationFrame(() => preparaCarta({ tipo: 'paese', k, f, seguito }));
  }
  function apriGrattaRegione(r, seguito = null) {
    const f = infoRegione(r);
    if (!f) return;
    const m = info(f.ck);
    preparaFoglioGratta(f.nome, m.f, 'Gratta l\'argento · ' + m.n);
    requestAnimationFrame(() => preparaCarta({ tipo: 'regione', k: f.ck, r, f, seguito }));
  }

  function preparaCarta({ tipo, k, r = null, f, seguito = null }) {
    const regione = tipo === 'regione';
    const metallo = 'oro';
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
    if (regione) {
      // le altre regioni del paese, attenuate
      (regioniDi(k) || []).forEach((g) => {
        if (g.key === r) return;
        bc.beginPath(); bp(g);
        bc.globalAlpha = 0.35;
        bc.fillStyle = dati.regioni[g.key] ? sfumaturaCanvas(bc, bp.bounds(g), aspettoRegione(g.key)) : gradienteMetallo(bc, 0, 0, w, h);
        bc.fill(); bc.globalAlpha = 1;
        bc.lineWidth = 0.6; bc.strokeStyle = 'rgba(255,255,255,0.25)'; bc.stroke();
      });
    }
    bc.save();
    bc.beginPath(); bp(f);
    bc.fillStyle = sfumaturaCanvas(bc, bp.bounds(f), regione ? aspettoRegione(r) : aspettoPaese(k)); bc.shadowColor = 'rgba(0,0,0,0.5)'; bc.shadowBlur = 20; bc.fill();
    bc.restore();
    const lucentezza = bc.createLinearGradient(0, 0, w, h);
    lucentezza.addColorStop(0, 'rgba(255,255,255,0.28)'); lucentezza.addColorStop(0.5, 'rgba(255,255,255,0)'); lucentezza.addColorStop(1, 'rgba(0,0,0,0.18)');
    bc.beginPath(); bp(f); bc.fillStyle = lucentezza; bc.fill();
    bc.lineWidth = 1.4; bc.strokeStyle = 'rgba(255,255,255,0.9)'; bc.stroke();
    // i posti del paese, se ci sono già
    dati.posti.filter((p) => p.paese === k && (!regione || regioneDiPosto(p) === r)).forEach((p) => {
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
    fc.strokeStyle = gradienteMetallo(fc, 0, 0, w, h * 0.8, metallo); fc.stroke(); // bordo spesso: anche le isole piccole si possono grattare
    fc.fillStyle = gradienteMetallo(fc, 0, 0, w, h * 0.8, metallo); fc.fill();
    fc.globalAlpha = 0.75; fc.fillStyle = fc.createPattern(tileScaglie(), 'repeat'); fc.fill(); fc.globalAlpha = 1;
    fc.lineWidth = 1; fc.strokeStyle = 'rgba(90,64,20,0.8)'; fc.stroke();

    gratta = { tipo, k, r, seguito, metallo, w, h, fc, fx: tele[2].getContext('2d'), totale: contaOpachi(tele[1]), ultimo: null, fatto: false, particelle: [], controllo: 0 };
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
        const chiaro = gratta.metallo === 'argento' ? '#f2f4f7' : '#f6e4b0';
        const scuro = gratta.metallo === 'argento' ? '#9aa1ab' : '#c39a4a';
        gratta.particelle.push({ x: b.x, y: b.y, vx: (Math.random() - 0.5) * 3, vy: -Math.random() * 2, vita: 1, s: 1.5 + Math.random() * 2.5, col: Math.random() < 0.5 ? chiaro : scuro });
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
    const colori = gratta.metallo === 'argento' ? ['#f2f4f7', '#c9ced6', '#ffffff', VOLTE[0][1]] : ['#f6e4b0', '#d9b56a', '#ffffff', coloreDi(gratta.k)];
    for (let i = 0; i < 140; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = 2 + Math.random() * 6;
      gratta.particelle.push({ x: w / 2, y: h / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 3, vita: 1.2, s: 2 + Math.random() * 4, col: colori[i % 4] });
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
    $('g-occhiello').textContent = (gratta.tipo === 'regione' ? 'Scoperta! · ' + info(gratta.k).n : 'Scoperto! · ' + (CONTINENTI[info(gratta.k).c] || ''));
    $('g-azioni').hidden = true;
    $('g-form').hidden = false;
  }
  $('g-tutto').addEventListener('click', rivela);
  let videoDopoGrattata = false;
  $('g-social').addEventListener('click', () => { videoDopoGrattata = true; $('g-form').requestSubmit(); });
  $('g-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!gratta) return;
    const { tipo, k, r, seguito } = gratta;
    const data = $('g-data').value;
    const nota = $('g-nota').value.trim();
    const video = videoDopoGrattata;
    videoDopoGrattata = false;
    // cosa succede dopo: subito, oppure quando chiudi il video
    const poi = (fn, ms) => { if (video) dopoSocial = fn; else setTimeout(fn, ms); };
    if (tipo === 'regione') {
      cambia({ t: 'gratta-r', r, p: k, n: nomeRegione(r), data, nota });
      chiudi();
      evidenziaR(r);
      toast(`${info(k).f} ${nomeRegione(r)} è sulla tua mappa!`);
      if (video) setTimeout(() => apriSocial({ tipo: 'regione', k, r, posto: seguito && seguito.posto }), 350);
      if (seguito && seguito.posto) poi(() => mostraDidascalia(seguito.posto), 700);
      else poi(() => chiediPosto(k, r, data), 1100);
      return;
    }
    cambia({ t: 'gratta', k, data, nota });
    chiudi();
    evidenzia(k);
    toast(`${info(k).f} ${info(k).n} è sulla tua mappa!`);
    if (video) setTimeout(() => apriSocial({ tipo: 'paese', k, posto: seguito && seguito.posto }), 350);
    const rs = await caricaRegioni(k);
    if (rs) {
      if (!video) toast(`${info(k).f} ${info(k).n}: ora gratta le sue regioni`, 3200);
      setTimeout(() => apriSottomappa(k), 700);
    }
    if (seguito && seguito.posto) poi(() => dopoPosto(seguito.posto), rs ? 1500 : 400);
    else poi(() => chiediPosto(k, '', data), rs ? 1600 : 1200);
  });
  // Dopo una grattata: che posto hai visitato? (si può saltare)
  let domanda = null;
  let dataPosto = null;
  function chiediPosto(k, r = '', data = null) {
    dataPosto = data;
    apriPosto({ paese: k, regione: r, domanda: r ? nomeRegione(r) : info(k).n });
  }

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
      li.addEventListener('click', () => { chiudi(); if (dati.paesi[k]) toccaPaese(k); else { zoomSuPaese(k); setTimeout(() => apriGratta(k), 350); } });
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

  let riquadroRegione = null;
  function apriPosto({ paese = '', posto = null, regione = '', domanda: chiedi = '' } = {}) {
    modifica = posto;
    domanda = chiedi ? { k: paese, r: regione } : null;
    if (!chiedi) dataPosto = null;
    filtroPaese = paese && info(paese).a ? info(paese).a.toLowerCase() : '';
    const fr = regione && infoRegione(regione);
    riquadroRegione = fr ? GV.geoBounds(fr) : null;
    scelta = posto ? { lat: posto.lat, lon: posto.lon, nome: posto.nome, paese: posto.paese, desc: info(posto.paese).n } : null;
    $('t-posto').textContent = posto ? 'Modifica il posto' : chiedi ? `Che posto hai visitato in ${chiedi}?` : regione ? 'Un posto in ' + nomeRegione(regione) : paese ? 'Un posto in ' + info(paese).n : 'Aggiungi un posto';
    $('ps-salta').hidden = !chiedi;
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
    $('ps-data').value = p ? p.data || oggi() : dataPosto || oggi();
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
    if (riquadroRegione) { const [[a, b], [c, d]] = riquadroRegione; if (c > a) par.set('viewbox', [a, d, c, b].map((v) => v.toFixed(3)).join(',')); }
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
  $('ps-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!scelta) return;
    const eraModifica = !!modifica;
    const p = {
      id: modifica ? modifica.id : uid(),
      nome: $('ps-nome').value.trim() || scelta.nome,
      lat: +scelta.lat, lon: +scelta.lon,
      paese: scelta.paese || '',
      data: $('ps-data').value,
      viaggio: $('ps-viaggio').value.trim(),
      nota: $('ps-nota').value.trim(),
      regione: '',
    };
    if (p.paese) { $('ps-salva').disabled = true; await caricaRegioni(p.paese); $('ps-salva').disabled = false; p.regione = regioneDi(p.lon, p.lat, p.paese); }
    scriviLS(LS.viaggio, p.viaggio);
    // un viaggio nuovo in un posto già grattato conta come una volta in più
    let nuovaVolta = 0;
    if (!eraModifica && p.paese && dati.paesi[p.paese] && p.viaggio) {
      const viaggiQui = new Set(dati.posti.filter((q) => q.paese === p.paese && q.viaggio).map((q) => semplifica(q.viaggio)));
      if (viaggiQui.size && !viaggiQui.has(semplifica(p.viaggio))) nuovaVolta = volteDi(p.paese) + 1;
    }
    let nuovaVoltaR = 0;
    if (!eraModifica && p.regione && dati.regioni[p.regione] && p.viaggio) {
      const viaggiQui = new Set(dati.posti.filter((q) => q.paese === p.paese && regioneDiPosto(q) === p.regione && q.viaggio).map((q) => semplifica(q.viaggio)));
      if (viaggiQui.size && !viaggiQui.has(semplifica(p.viaggio))) nuovaVoltaR = volteR(p.regione) + 1;
    }
    cambia({ t: 'posto', p });
    if (nuovaVolta) cambia({ t: 'volte', k: p.paese, n: nuovaVolta });
    if (nuovaVoltaR) cambia({ t: 'volte-r', r: p.regione, n: nuovaVoltaR });
    chiudi();
    if (p.paese && !dati.paesi[p.paese]) {
      toast(`Nuovo paese: ${info(p.paese).n}! Grattalo`);
      dataSuggerita = p.data;
      zoomSuPaese(p.paese);
      setTimeout(() => apriGratta(p.paese, { posto: p }), 700);
      return;
    }
    dopoPosto(p, { eraModifica, nuovaVolta, nuovaVoltaR });
  });
  // Dopo aver salvato un posto: se la sua regione è ancora d'argento, la fai grattare
  function dopoPosto(p, { eraModifica = false, nuovaVolta = 0, nuovaVoltaR = 0 } = {}) {
    const r = regioneDiPosto(p);
    if (r && !dati.regioni[r] && infoRegione(r)) {
      toast(`📍 ${p.nome} è in ${nomeRegione(r)}: grattala!`, 3000);
      dataSuggerita = p.data;
      apriSottomappa(p.paese).then(() => smZoomSuRegione(r));
      setTimeout(() => apriGrattaRegione(r, { posto: p }), 1100);
      return;
    }
    if (nuovaVoltaR) { toast(`${info(p.paese).f} ${nomeRegione(r)}: ${nuovaVoltaR}ª volta ✦`, 4000); evidenziaR(r); }
    else if (nuovaVolta) { toast(`${info(p.paese).f} ${info(p.paese).n}: ${nuovaVolta}ª volta ✦`, 4000); evidenzia(p.paese); }
    else toast(eraModifica ? 'Posto aggiornato' : 'Posto salvato');
    if (r) apriSottomappa(p.paese).then(() => smZoomSuPunto(p));
    else { chiudiSottomappa(); zoomSuPunto(p); }
    setTimeout(() => mostraDidascalia(p), 800);
  }
  $('ps-salta').addEventListener('click', () => {
    const d = domanda;
    chiudi();
    if (d && !d.r && regioniDi(d.k)) { apriSottomappa(d.k); toast('Quando vuoi, tocca una regione d\'argento e grattala', 3500); }
  });
  $('btn-posto').addEventListener('click', () => apriPosto());

  function rigaPosto(p, conAzioni) {
    const li = el('li', 'cliccabile');
    li.append(el('span', 'bandiera', info(p.paese).f || '📍'));
    const t = el('div', 'testo');
    t.append(el('b', null, p.nome), el('small', null, [dataLunga(p.data), p.nota].filter(Boolean).join(' · ')));
    li.append(t);
    t.addEventListener('click', () => {
      chiudi();
      if (p.paese && regioniDi(p.paese)) apriSottomappa(p.paese).then(() => smZoomSuPunto(p));
      else { chiudiSottomappa(); zoomSuPunto(p); }
      setTimeout(() => mostraDidascalia(p), 800);
    });
    if (conAzioni) {
      const a = el('div', 'azioni');
      const m = el('button', null, 'Modifica');
      m.addEventListener('click', (e) => { e.stopPropagation(); apriPosto({ posto: p }); });
      const x = el('button', null, 'Togli');
      x.addEventListener('click', (e) => { e.stopPropagation(); if (window.confirm(`Togliere «${p.nome}» dal diario?`)) { cambia({ t: 'togli', id: p.id }); if (aperto === 'f-paese') apriPaese(p.paese); else if (aperto === 'f-regione') apriRegione(regioneAperta); } });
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
      const rs = regioniDi(k);
      const reg = rs ? `${rs.filter((f) => dati.regioni[f.key]).length}/${rs.length} regioni` : '';
      t.append(el('b', null, m.n), el('small', null, [CONTINENTI[m.c], dataLunga(dati.paesi[k].data), reg, dati.paesi[k].nota].filter(Boolean).join(' · ')));
      li.append(t);
      li.addEventListener('click', () => { chiudi(); toccaPaese(k); });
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
  const FORMATI = { frameo: [2560, 1600], frameov: [1600, 2560], a4: [3508, 2480], a3: [4134, 2923], a4v: [2480, 3508], frame: [1920, 1080], frame4k: [3840, 2160], framev: [1080, 1920], quadro: [2160, 2160],
    a2: [3508, 2480], a1: [3973, 2806], a1v: [2806, 3973], a0: [4681, 3311], q5070: [4134, 2953], q70100: [3937, 2756], q70100v: [2756, 3937] };
  // misure vere in millimetri, per i file vettoriali
  const MM = { a4: [297, 210], a4v: [210, 297], a3: [420, 297], a2: [594, 420], a1: [841, 594], a1v: [594, 841], a0: [1189, 841], q5070: [700, 500], q70100: [1000, 700], q70100v: [700, 1000] };
  const mmDi = (f) => MM[f] || FORMATI[f].map((v) => Math.round((v * 25.4) / 96));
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

  // opz.ctx: un contesto «vettoriale» (canvas2svg) al posto della tela; opz.inquadratura: 'mondo' o 'casa'
  function disegnaPoster(w, h, tema, titolo, opz = {}) {
    const vett = !!opz.ctx;
    let c = null;
    let x = opz.ctx;
    if (!x) { c = document.createElement('canvas'); c.width = w; c.height = h; x = c.getContext('2d'); }
    // nei file vettoriali: caratteri che ogni tipografia ha, e niente emoji
    const SERIF_P = vett ? '"Times New Roman", Times, serif' : SERIF;
    const SANS_P = vett ? 'Helvetica, Arial, sans-serif' : SANS;
    const pulito = (t) => (vett ? t.replace(/\p{Regional_Indicator}{2}\s*/gu, '').replace(/\p{Extended_Pictographic}\uFE0F?\s*/gu, '').trim() : t);
    const T = tema === 'nero'
      ? { s1: '#18181b', s2: '#040405', o1: '#1b1d21', o2: '#08090b', testo: '#f3efe6', muto: '#a3a7ae', accento: '#d9b56a', bordi: 'rgba(0,0,0,0.7)', reticolo: 'rgba(255,255,255,0.05)', visto: 'rgba(255,255,255,0.8)', spillo: '#050506' }
      : tema === 'carta'
      ? { s1: '#f6eedd', s2: '#e6d7ba', o1: '#e9dcc1', o2: '#d6c3a0', testo: '#2b2418', muto: '#7a6a50', accento: '#9c5b2e', bordi: 'rgba(80,60,30,0.45)', reticolo: 'rgba(80,60,30,0.10)', visto: 'rgba(255,255,255,0.95)', spillo: '#2b2418' }
      : { s1: '#143456', s2: '#07111f', o1: '#12345a', o2: '#091a2e', testo: '#f3efe6', muto: '#a9b8cc', accento: '#d9b56a', bordi: 'rgba(4,10,20,0.65)', reticolo: 'rgba(255,255,255,0.06)', visto: 'rgba(255,255,255,0.8)', spillo: '#0b1a2e' };
    T.fiume = tema === 'carta' ? '#f3e7cb' : tema === 'nero' ? '#2d4f72' : '#133a64';
    const u = Math.min(w, h) / 100;
    const verticale = h > w * 1.05;
    const quadrato = !verticale && h > w * 0.9;
    const m = u * 5;
    const s = statistiche();

    const sfondo = x.createRadialGradient(w / 2, h * 0.3, 0, w / 2, h * 0.45, Math.max(w, h) * 0.85);
    sfondo.addColorStop(0, T.s1); sfondo.addColorStop(1, T.s2);
    x.fillStyle = sfondo; x.fillRect(0, 0, w, h);
    if (tema === 'carta' && !vett) { x.fillStyle = x.createPattern(grana(), 'repeat'); x.fillRect(0, 0, w, h); }

    // Intestazione
    x.textBaseline = 'alphabetic';
    x.fillStyle = T.accento;
    x.font = `600 ${u * 1.5}px ${SANS_P}`;
    x.fillText('GRATTA & VIAGGIA', m, m + u * 1.5);
    x.fillStyle = T.testo;
    x.font = `${u * (verticale ? 5.6 : 6)}px ${SERIF_P}`;
    x.fillText(pulito(titolo), m, m + u * 8.2);
    x.fillStyle = T.muto;
    x.font = `${u * 2}px ${SANS_P}`;
    x.fillText(testoStatistiche(s), m, m + u * 11.4);

    // Area della mappa e dell'elenco: di lato nei formati orizzontali, sotto negli altri
    const laterale = !verticale && !quadrato;
    const top = m + u * 14;
    const colonnaW = laterale ? w * 0.22 : 0;
    const elencoH = laterale ? 0 : verticale ? h * 0.3 : h * 0.22;
    const bottom = laterale ? h - m - u * 3 : h - m - elencoH - u * 2;
    const proj = GV.geoNaturalEarth1().fitExtent([[m, top], [w - m - colonnaW, bottom]], { type: 'Sphere' });
    const area = { x0: m, y0: top, x1: w - m - colonnaW, y1: bottom };
    const casa = opz.inquadratura === 'casa' && centraSuiViaggi(proj, area, u);
    const p = GV.geoPath(proj, x);
    const L = laterale
      ? { x: w - m - colonnaW + u * 3, y: top + u * 2, w: colonnaW - u * 3, h: bottom - top - u * 7 }
      : { x: m, y: h - m - elencoH + u * 1.5, w: w - 2 * m, h: elencoH - u * 1.5 };

    const cx = (m + w - m - colonnaW) / 2;
    const oc = x.createRadialGradient(cx, (top + bottom) / 2, 0, cx, (top + bottom) / 2, w * 0.55);
    oc.addColorStop(0, T.o1); oc.addColorStop(1, T.o2);
    if (casa) {
      // come la home: solo la zona dei viaggi, dentro una cornice
      x.save();
      x.beginPath(); x.rect(area.x0, area.y0, area.x1 - area.x0, area.y1 - area.y0); x.clip();
      x.fillStyle = oc; x.fillRect(area.x0, area.y0, area.x1 - area.x0, area.y1 - area.y0);
    }
    x.beginPath(); p({ type: 'Sphere' }); x.fillStyle = oc; x.fill();
    disegnaReticoloTela(x, proj, u, T);

    const [[bx0, by0], [bx1, by1]] = p.bounds({ type: 'Sphere' });
    // nell'inquadratura «dove sono stato» si disegna solo ciò che entra nel riquadro
    const vg = casa ? riquadroGeo(proj, area.x0, area.y0, area.x1, area.y1) : null;
    const visibile = (f) => !vg || dentroVista(limitiGeo('f' + f.idx, f), vg);
    x.beginPath();
    features.filter((f) => !dati.paesi[f.key] && visibile(f)).forEach((f) => p(f));
    x.fillStyle = gradienteMetallo(x, bx0, by0, bx1, by1 * 0.9, tema); x.fill();
    if (!vett) {
      x.save();
      const pat = x.createPattern(tileScaglie(), 'repeat');
      if (pat.setTransform) pat.setTransform(new DOMMatrix().scale(u / 8));
      x.globalAlpha = 0.6; x.fillStyle = pat; x.fill();
      x.restore();
    }

    features.filter((f) => dati.paesi[f.key]).forEach((f) => {
      x.beginPath(); p(f);
      const b = p.bounds(f);
      x.fillStyle = sfumaturaCanvas(x, b, aspettoPaese(f.key));
      x.fill();
    });
    const det = disegnaDettagliTela(x, proj, u, T, area);
    // confini tra gli stati: scuri, con un tratto-punto chiaro dentro (diversi dai fiumi)
    x.beginPath(); CELLE_STATI.forEach((g, i) => { if (!vg || dentroVista(limitiGeo('m' + i, g), vg)) p(g); });
    x.lineJoin = 'round';
    x.lineWidth = u * 0.11; x.strokeStyle = tema === 'carta' ? 'rgba(40,24,8,0.78)' : 'rgba(20,12,2,0.74)'; x.stroke();
    x.setLineDash([u * 0.5, u * 0.16, u * 0.12, u * 0.16]);
    x.lineWidth = u * 0.03; x.strokeStyle = 'rgba(255,238,200,0.45)'; x.stroke();
    x.setLineDash([]);
    x.beginPath(); features.filter((f) => dati.paesi[f.key]).forEach((f) => p(f));
    x.lineWidth = u * 0.08; x.strokeStyle = T.visto; x.stroke();
    if (!casa) { x.beginPath(); p({ type: 'Sphere' }); x.lineWidth = u * 0.12; x.strokeStyle = T.accento; x.globalAlpha = 0.6; x.stroke(); x.globalAlpha = 1; }

    dati.posti.forEach((q) => {
      const xy = proj([q.lon, q.lat]);
      if (!xy) return;
      x.beginPath(); x.arc(xy[0], xy[1], u * 0.55, 0, Math.PI * 2); x.fillStyle = 'rgba(255,240,200,0.3)'; x.fill();
      x.beginPath(); x.arc(xy[0], xy[1], u * 0.24, 0, Math.PI * 2); x.fillStyle = '#fff'; x.fill();
      x.lineWidth = u * 0.08; x.strokeStyle = T.spillo; x.stroke();
    });
    det.etichette(SERIF_P, SANS_P, vett);
    if (casa) {
      x.restore();
      x.beginPath(); x.rect(area.x0, area.y0, area.x1 - area.x0, area.y1 - area.y0);
      x.lineWidth = u * 0.12; x.strokeStyle = T.accento; x.globalAlpha = 0.6; x.stroke(); x.globalAlpha = 1;
    }

    // Elenco dei paesi grattati
    // prima il paese dove vivi, poi dal viaggio più recente
    const casaK = dati.casa && dati.paesi[dati.casa] ? dati.casa : '';
    const chiavi = Object.keys(dati.paesi).sort((a, b) => (b === casaK) - (a === casaK) || ultimaPaese(b).localeCompare(ultimaPaese(a)) || info(a).n.localeCompare(info(b).n, 'it'));
    x.fillStyle = T.accento;
    x.font = `600 ${u * 1.4}px ${SANS_P}`;
    x.fillText(chiavi.length ? 'PAESI GRATTATI' : 'PRONTO DA GRATTARE', L.x, L.y);
    let fs = u * (laterale ? 2.1 : 1.9);
    let colonne;
    let righe;
    const larghezzaColonna = () => (laterale ? L.w : fs * 15);
    for (;;) {
      colonne = laterale ? 1 : Math.max(1, Math.floor(L.w / larghezzaColonna()));
      righe = Math.max(1, Math.floor((L.h - u * 2.5) / (fs * 1.55)));
      if (colonne * righe >= chiavi.length || fs < u * 1.1) break;
      fs *= 0.92;
    }
    x.font = `${fs}px ${SANS_P}`;
    const capienza = colonne * righe;
    const posizione = (i) => [L.x + Math.floor(i / righe) * larghezzaColonna(), L.y + u * 2.8 + (i % righe) * fs * 1.55];
    chiavi.slice(0, chiavi.length > capienza ? capienza - 1 : capienza).forEach((k, i) => {
      const [tx, ty] = posizione(i);
      let lw = bandieraTela(x, info(k).f, tx, ty, fs, vett);
      x.font = `${fs}px ${SANS_P}`;
      x.fillStyle = T.testo;
      x.fillText(info(k).n, tx + lw, ty);
      lw += x.measureText(info(k).n).width + fs * 0.32;
      if (livelloDi(k) === PLATINO) { corona(x, tx + lw + fs * 0.42, ty - fs * 0.38, fs * 0.84); lw += fs * 1.12; }
      if (k === casaK) {
        x.fillStyle = T.accento; x.font = `600 ${fs * 0.7}px ${SANS_P}`;
        x.fillText('CASA', tx + lw, ty); lw += x.measureText('CASA').width + fs * 0.32;
        x.font = `${fs}px ${SANS_P}`;
      } else {
        const ul = ultimaPaese(k);
        if (ul) { const t = meseAnno(ul); x.fillStyle = T.muto; x.fillText(t, tx + lw, ty); lw += x.measureText(t + ' ').width; }
      }
      const rs = regioniDi(k);
      if (rs) { x.fillStyle = T.muto; x.fillText(`· ${rs.filter((f) => dati.regioni[f.key]).length}/${rs.length}`, tx + lw, ty); }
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
      x.font = `600 ${u * 1.2}px ${SANS_P}`;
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
        x.fillStyle = T.testo; x.font = `${u * 1.3}px ${SANS_P}`;
        x.fillText(ETICHETTE_VOLTE[i], lx + q * 1.3 + u * 0.5, ly);
        lx += passo;
      });
    }

    x.textAlign = 'right';
    x.fillStyle = T.muto;
    x.font = `${u * 1.2}px ${SANS_P}`;
    x.fillText('Aggiornato al ' + new Date().toLocaleDateString('it-IT', { day: 'numeric', month: 'long', year: 'numeric' }), w - m, h - m * 0.55);
    x.textAlign = 'left';
    return c || x;
  }
  const meseAnno = (d) => new Date(d + 'T12:00:00').toLocaleDateString('it-IT', { month: 'short', year: 'numeric' });
  // Bandiera: nei PNG è testo, nei file vettoriali un'immagine (le tipografie non hanno le emoji)
  const immaginiBandiere = new Map();
  function bandieraTela(x, f, tx, ty, fs, vett) {
    if (!f || f === '🏳️') return 0;
    if (!vett) {
      x.font = `${fs}px ${SANS}`;
      x.fillStyle = '#fff';
      x.fillText(f, tx, ty);
      return x.measureText(f).width + fs * 0.35;
    }
    let c = immaginiBandiere.get(f);
    if (!c) {
      const H = 128;
      c = document.createElement('canvas');
      const g0 = c.getContext('2d');
      g0.font = `${H}px ${SANS}`;
      c.width = Math.ceil(g0.measureText(f).width) || H;
      c.height = Math.ceil(H * 1.22);
      const g = c.getContext('2d');
      g.font = `${H}px ${SANS}`;
      g.fillText(f, 0, H * 0.96);
      immaginiBandiere.set(f, c);
    }
    const sc = fs / 128;
    x.drawImage(c, tx, ty - fs * 0.96, c.width * sc, c.height * sc);
    return c.width * sc + fs * 0.35;
  }
  // Coroncina d'oro per i paesi masterati (disegnata, così resta vettoriale)
  function corona(x, cx, cy, s) {
    const w = s, h = s * 0.74, x0 = cx - w / 2, y0 = cy - h / 2;
    const g = x.createLinearGradient(x0, y0, x0 + w, y0 + h);
    ORO.forEach(([o, c]) => g.addColorStop(o, c));
    x.fillStyle = g;
    x.beginPath();
    x.moveTo(x0, y0 + h * 0.28); x.lineTo(x0 + w * 0.27, y0 + h * 0.6); x.lineTo(x0 + w * 0.5, y0 + h * 0.1);
    x.lineTo(x0 + w * 0.73, y0 + h * 0.6); x.lineTo(x0 + w, y0 + h * 0.28); x.lineTo(x0 + w * 0.88, y0 + h * 0.8); x.lineTo(x0 + w * 0.12, y0 + h * 0.8); x.closePath();
    x.fill();
    x.beginPath(); x.rect(x0 + w * 0.12, y0 + h * 0.86, w * 0.76, h * 0.14); x.fill();
    [[0, 0.28], [0.5, 0.1], [1, 0.28]].forEach(([a, b]) => { x.beginPath(); x.arc(x0 + w * a, y0 + h * b, s * 0.075, 0, Math.PI * 2); x.fill(); });
  }
  // Centra la proiezione sul baricentro dei posti, con lo zoom che li comprende tutti (come la home)
  // «Dove sono stato»: entrano tutti i paesi grattati, solo con la parte principale
  // (la Francia senza Guyana e isole lontane, gli Stati Uniti senza Alaska e Hawaii…)
  function centraSuiViaggi(proj, a, u) {
    const corpi = Object.keys(dati.paesi).map((k) => corpoPaese(k, true)).filter(Boolean);
    if (!corpi.length) return false;
    const [[x0, y0], [x1, y1]] = GV.geoPath(proj).bounds({ type: 'FeatureCollection', features: corpi });
    const pad = u * 4;
    const k = Math.max(1, Math.min(60, (a.x1 - a.x0 - 2 * pad) / Math.max(1e-6, x1 - x0), (a.y1 - a.y0 - 2 * pad) / Math.max(1e-6, y1 - y0)));
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    const [tx, ty] = proj.translate();
    const acx = (a.x0 + a.x1) / 2, acy = (a.y0 + a.y1) / 2;
    proj.scale(proj.scale() * k).translate([acx - k * (cx - tx), acy - k * (cy - ty)]);
    return k > 1.01;
  }


  function aggiornaAnteprima() {
    const [fw, fh] = FORMATI[$('po-formato').value] || FORMATI.a4;
    const scala = 900 / Math.max(fw, fh);
    const c = disegnaPoster(Math.round(fw * scala), Math.round(fh * scala), $('po-tema').value, $('po-titolo').value || titoloPredefinito(), { inquadratura: $('po-inquadratura').value });
    $('po-anteprima').src = c.toDataURL('image/jpeg', 0.85);
  }
  function posterPieno(formato) {
    const [fw, fh] = FORMATI[formato] || FORMATI.a4;
    return disegnaPoster(fw, fh, $('po-tema').value, $('po-titolo').value || titoloPredefinito(), { inquadratura: $('po-inquadratura').value });
  }
  // Una «tela» che al posto dei pixel scrive SVG: basta per i comandi usati dal poster
  class TelaSvg {
    constructor(w, h) {
      this.w = w; this.h = h;
      this.parti = []; this.defs = []; this.n = 0; this.d = ''; this.pila = [];
      Object.assign(this, { fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, globalAlpha: 1, font: '10px sans-serif', textAlign: 'left', textBaseline: 'alphabetic', lineJoin: 'miter', clipId: null, trattini: null, tx: 0, ty: 0, rot: 0 });
      this.misura = document.createElement('canvas').getContext('2d');
    }
    static f(v) { return Math.round(v * 100) / 100; }
    static esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
    static colore(c) {
      const m = /^rgba?\(([^)]+)\)$/.exec(String(c).trim());
      if (!m) return { c: String(c), a: 1 };
      const v = m[1].split(',').map((t) => parseFloat(t));
      return { c: `rgb(${v[0]},${v[1]},${v[2]})`, a: v.length > 3 ? v[3] : 1 };
    }
    save() { this.pila.push({ fillStyle: this.fillStyle, strokeStyle: this.strokeStyle, lineWidth: this.lineWidth, globalAlpha: this.globalAlpha, font: this.font, textAlign: this.textAlign, textBaseline: this.textBaseline, lineJoin: this.lineJoin, clipId: this.clipId, trattini: this.trattini, tx: this.tx, ty: this.ty, rot: this.rot }); }
    translate(x, y) { this.tx += x; this.ty += y; }
    rotate(a) { this.rot += (a * 180) / Math.PI; }
    setLineDash(a) { this.trattini = a && a.length ? a.map(TelaSvg.f).join(' ') : null; }
    restore() { const s = this.pila.pop(); if (s) Object.assign(this, s); }
    beginPath() { this.d = ''; }
    moveTo(x, y) { this.d += `M${TelaSvg.f(x)},${TelaSvg.f(y)}`; }
    lineTo(x, y) { this.d += `L${TelaSvg.f(x)},${TelaSvg.f(y)}`; }
    closePath() { this.d += 'Z'; }
    rect(x, y, w, h) { this.d += `M${TelaSvg.f(x)},${TelaSvg.f(y)}h${TelaSvg.f(w)}v${TelaSvg.f(h)}h${TelaSvg.f(-w)}Z`; }
    arc(x, y, r, a0, a1) {
      const f = TelaSvg.f;
      const sx = x + r * Math.cos(a0), sy = y + r * Math.sin(a0);
      this.d += (this.d ? 'L' : 'M') + `${f(sx)},${f(sy)}`;
      if (Math.abs(a1 - a0) >= Math.PI * 2 - 1e-6) {
        const ox = x - r * Math.cos(a0), oy = y - r * Math.sin(a0);
        this.d += `A${f(r)},${f(r)} 0 1 1 ${f(ox)},${f(oy)}A${f(r)},${f(r)} 0 1 1 ${f(sx)},${f(sy)}`;
      } else {
        const ex = x + r * Math.cos(a1), ey = y + r * Math.sin(a1);
        this.d += `A${f(r)},${f(r)} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${f(ex)},${f(ey)}`;
      }
    }
    createLinearGradient(x0, y0, x1, y1) { return { tipo: 'lin', g: [x0, y0, x1, y1], stop: [], addColorStop(o, c) { this.stop.push([o, c]); } }; }
    createRadialGradient(x0, y0, r0, x1, y1, r1) { return { tipo: 'rad', g: [x0, y0, x1, y1, r1], stop: [], addColorStop(o, c) { this.stop.push([o, c]); } }; }
    createPattern() { return null; }
    vernice(v) {
      if (!v || typeof v === 'string') { const c = TelaSvg.colore(v || 'none'); return { attr: c.c, a: c.a }; }
      if (!v.id) {
        v.id = 'g' + ++this.n;
        const f = TelaSvg.f;
        const stop = v.stop.map(([o, c]) => { const k = TelaSvg.colore(c); return `<stop offset="${f(o)}" stop-color="${k.c}"${k.a < 1 ? ` stop-opacity="${k.a}"` : ''}/>`; }).join('');
        this.defs.push(v.tipo === 'lin'
          ? `<linearGradient id="${v.id}" gradientUnits="userSpaceOnUse" x1="${f(v.g[0])}" y1="${f(v.g[1])}" x2="${f(v.g[2])}" y2="${f(v.g[3])}">${stop}</linearGradient>`
          : `<radialGradient id="${v.id}" gradientUnits="userSpaceOnUse" cx="${f(v.g[2])}" cy="${f(v.g[3])}" r="${f(v.g[4])}" fx="${f(v.g[0])}" fy="${f(v.g[1])}">${stop}</radialGradient>`);
      }
      return { attr: `url(#${v.id})`, a: 1 };
    }
    comuni() { return (this.globalAlpha < 1 ? ` opacity="${TelaSvg.f(this.globalAlpha)}"` : '') + (this.clipId ? ` clip-path="url(#${this.clipId})"` : ''); }
    fill() {
      if (!this.d) return;
      const v = this.vernice(this.fillStyle);
      this.parti.push(`<path d="${this.d}" fill="${v.attr}"${v.a < 1 ? ` fill-opacity="${v.a}"` : ''}${this.comuni()}/>`);
    }
    stroke() {
      if (!this.d) return;
      const v = this.vernice(this.strokeStyle);
      this.parti.push(`<path d="${this.d}" fill="none" stroke="${v.attr}"${v.a < 1 ? ` stroke-opacity="${v.a}"` : ''} stroke-width="${TelaSvg.f(this.lineWidth)}" stroke-linejoin="round" stroke-linecap="round"${this.trattini ? ` stroke-dasharray="${this.trattini}"` : ''}${this.comuni()}/>`);
    }
    fillRect(x, y, w, h) { const d = this.d; this.d = ''; this.rect(x, y, w, h); this.fill(); this.d = d; }
    clip() {
      const id = 'c' + ++this.n;
      this.defs.push(`<clipPath id="${id}"><path d="${this.d}"/></clipPath>`);
      this.clipId = id;
    }
    measureText(t) { this.misura.font = this.font; return this.misura.measureText(t); }
    fillText(t, x, y) {
      const m = /^\s*(italic\s+)?(?:(\d{3}|bold)\s+)?([\d.]+)px\s+(.+)$/.exec(this.font) || [];
      const v = this.vernice(this.fillStyle);
      const anc = this.textAlign === 'center' ? 'middle' : this.textAlign === 'right' || this.textAlign === 'end' ? 'end' : 'start';
      const fam = TelaSvg.esc(m[4] || 'sans-serif');
      const trasf = this.tx || this.ty || this.rot ? ` transform="translate(${TelaSvg.f(this.tx)},${TelaSvg.f(this.ty)}) rotate(${TelaSvg.f(this.rot)})"` : '';
      this.parti.push(`<text x="${TelaSvg.f(x)}" y="${TelaSvg.f(y)}"${trasf} font-family="${fam}" font-size="${TelaSvg.f(parseFloat(m[3] || 10))}"${m[2] && (m[2] === 'bold' || +m[2] >= 600) ? ' font-weight="bold"' : ''}${m[1] ? ' font-style="italic"' : ''} text-anchor="${anc}" fill="${v.attr}"${v.a < 1 ? ` fill-opacity="${v.a}"` : ''}${this.comuni()}>${TelaSvg.esc(t)}</text>`);
    }
    setTransform() {}
    drawImage(img, dx, dy, dw, dh) {
      const f = TelaSvg.f;
      const url = img.toDataURL ? img.toDataURL('image/png') : img.src;
      this.parti.push(`<image x="${f(dx)}" y="${f(dy)}" width="${f(dw)}" height="${f(dh)}" preserveAspectRatio="none" href="${url}" xlink:href="${url}"${this.comuni()}/>`);
    }
    toString(wmm, hmm) {
      return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${wmm}mm" height="${hmm}mm" viewBox="0 0 ${this.w} ${this.h}"><defs>${this.defs.join('')}</defs>${this.parti.join('')}</svg>`;
    }
  }
  // Stampe grandi: SVG vettoriale e PDF (le librerie per il PDF si caricano solo quando servono)
  let stampaPronta = null;
  function caricaStampa() {
    if (!stampaPronta) {
      stampaPronta = new Promise((ok, ko) => {
        const sc = document.createElement('script');
        sc.src = 'stampa.js';
        sc.onload = () => ok(window.GVS);
        sc.onerror = () => { stampaPronta = null; ko(new Error('Non riesco a caricare il modulo di stampa')); };
        document.head.append(sc);
      });
    }
    return stampaPronta;
  }
  function posterVettoriale(formato) {
    const [wmm, hmm] = mmDi(formato);
    const w = Math.round(wmm * 4), h = Math.round(hmm * 4); // 4 unità per millimetro
    const ctx = new TelaSvg(w, h);
    disegnaPoster(w, h, $('po-tema').value, $('po-titolo').value || titoloPredefinito(), { ctx, inquadratura: $('po-inquadratura').value });
    return { testo: ctx.toString(wmm, hmm), wmm, hmm };
  }
  const nomeStampa = (f, est) => `gratta-e-viaggia-${f}-${$('po-inquadratura').value}-${oggi()}.${est}`;
  async function scaricaVettoriale(tipo) {
    const formato = $('po-formato').value;
    toast(tipo === 'pdf' ? 'Preparo il PDF per la stampa…' : 'Preparo il file vettoriale…', 6000);
    try {
      const { testo, wmm, hmm } = posterVettoriale(formato);
      if (tipo === 'svg') {
        scarica(new File(['<?xml version="1.0" encoding="UTF-8"?>\n' + testo], nomeStampa(formato, 'svg'), { type: 'image/svg+xml' }));
        return;
      }
      const S = await caricaStampa();
      const el = new DOMParser().parseFromString(testo, 'image/svg+xml').documentElement;
      const doc = new S.jsPDF({ orientation: wmm > hmm ? 'landscape' : 'portrait', unit: 'mm', format: [wmm, hmm], compress: true });
      const scatola = document.createElement('div');
      scatola.style.cssText = 'position:fixed;left:-100000px;top:0;width:1px;height:1px;overflow:hidden';
      scatola.append(el);
      document.body.append(scatola);
      try { await doc.svg(el, { x: 0, y: 0, width: wmm, height: hmm }); } finally { scatola.remove(); }
      doc.setProperties({ title: $('po-titolo').value || titoloPredefinito(), creator: 'Gratta & Viaggia' });
      scarica(new File([doc.output('blob')], nomeStampa(formato, 'pdf'), { type: 'application/pdf' }));
    } catch (e) {
      toast('Non sono riuscito a preparare il file: ' + (e && e.message ? e.message : e), 5000);
    }
  }
  $('po-svg').addEventListener('click', () => scaricaVettoriale('svg'));
  $('po-pdf').addEventListener('click', () => scaricaVettoriale('pdf'));
  // Ricorda l'ultimo formato scelto
  try { const f = localStorage.getItem('gev.formato'); if (f && FORMATI[f]) $('po-formato').value = f; } catch (e) {}
  const nomeFile = (formato) => `gratta-e-viaggia-${formato}-${oggi()}.png`;
  const chiavePoster = () => [$('po-formato').value, $('po-inquadratura').value, $('po-tema').value, $('po-titolo').value || titoloPredefinito(), dati.aggiornato || ''].join('|');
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
  const regioniPronte = () => Promise.all(Object.keys(dati.paesi).map(caricaRegioni));
  // dettagli per il poster: il mondo e, se serve, i continenti dei viaggi
  const fontBandiere = () => (document.fonts && document.fonts.load ? document.fonts.load('32px "Bandiere GEV"', '🇮🇹').catch(() => null) : Promise.resolve());
  const dettagliPoster = () => Promise.all([caricaDettagli(), fontBandiere()]).then(() => {
    const corpi = Object.keys(dati.paesi).map((k) => corpoPaese(k, true)).filter(Boolean);
    if (!corpi.length) return null;
    const [[a, b], [c, d]] = GV.geoBounds({ type: 'FeatureCollection', features: corpi });
    return Promise.all(continentiIn(a <= c ? [a, b, c, d] : [-180, b, 180, d]).map(caricaDettagliCont));
  });
  $('btn-poster').addEventListener('click', () => { $('po-titolo').value = titoloPredefinito(); apri('f-poster'); Promise.all([regioniPronte(), dettagliPoster()]).then(() => setTimeout(aggiornaTutto, 30)); });
  ['po-tema', 'po-formato', 'po-inquadratura'].forEach((id) => $(id).addEventListener('change', aggiornaTutto));
  try { const q = localStorage.getItem('gev.inquadratura'); if (q) $('po-inquadratura').value = q; } catch (e) { /* niente */ }
  $('po-inquadratura').addEventListener('change', () => { try { localStorage.setItem('gev.inquadratura', $('po-inquadratura').value); } catch (e) { /* niente */ } });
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

  // ---------- Video per la cornice ----------
  // Lo stesso giro della modalità cornice, disegnato fotogramma per fotogramma e salvato come MP4 (H.264).
  function preparaGiro(w, h, durata) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    const u = Math.min(w, h) / 100;
    const m = u * 3;
    const proj = GV.geoNaturalEarth1().fitExtent([[m, m * 2.2], [w - m, h - m * 2.2]], { type: 'Sphere' });
    const pg = GV.geoPath(proj);
    const P2 = (g) => new Path2D(pg(g) || '');
    const [[sx0, sy0], [sx1, sy1]] = pg.bounds({ type: 'Sphere' });
    const sfera = P2({ type: 'Sphere' });
    const reticolo = P2(GV.geoGraticule10());
    const oro = new Path2D();
    features.filter((f) => !dati.paesi[f.key]).forEach((f) => oro.addPath(P2(f)));
    const bordi = P2(MESH_STATI);
    const visti = features.filter((f) => dati.paesi[f.key]).map((f) => {
      const b = pg.bounds(f);
      return { p: P2(f), fill: sfumaturaCanvas(x, b, aspettoPaese(f.key)) };
    });
    const reg = [];
    Object.keys(dati.paesi).forEach((k) => (regioniDi(k) || []).forEach((f) => {
      const b = pg.bounds(f);
      reg.push({ p: P2(f), fill: dati.regioni[f.key] ? sfumaturaCanvas(x, b, aspettoRegione(f.key)) : gradienteMetallo(x, b[0][0], b[0][1], b[1][0], b[1][1]) });
    }));
    const bordiReg = new Path2D();
    reg.forEach((r) => bordiReg.addPath(r.p));
    const oceano = x.createRadialGradient((sx0 + sx1) / 2, (sy0 + sy1) / 2, 0, (sx0 + sx1) / 2, (sy0 + sy1) / 2, (sx1 - sx0) * 0.55);
    const TS = tinteSfondo();
    oceano.addColorStop(0, TS.o1); oceano.addColorStop(1, TS.o2);
    const metallo = gradienteMetallo(x, sx0, sy0, sx1, sy1 * 0.9);
    const scaglie = x.createPattern(tileScaglie(), 'repeat');
    const sfondo = x.createRadialGradient(w / 2, h * 0.3, 0, w / 2, h * 0.45, Math.max(w, h) * 0.85);
    sfondo.addColorStop(0, TS.s1); sfondo.addColorStop(1, TS.s2);
    const spilli = dati.posti.map((q) => ({ q, xy: proj([q.lon, q.lat]) })).filter((s) => s.xy);

    // Le tappe: prima i posti, poi le regioni e i paesi senza posti; in ordine di data
    const tappe = [];
    const vista = (b, maxK = 14) => {
      const [[a0, b0], [a1, b1]] = b;
      const larg = Math.max((a1 - a0) / 0.62, ((b1 - b0) / 0.62) * (w / h), w / maxK);
      return [(a0 + a1) / 2, (b0 + b1) / 2, Math.min(w, larg)];
    };
    [...dati.posti].sort((a, b) => String(b.data).localeCompare(String(a.data))).forEach((q) => {
      const xy = proj([q.lon, q.lat]);
      if (!xy) return;
      const r = regioneDiPosto(q);
      const fr = r && infoRegione(r);
      const b = fr ? pg.bounds(fr) : [[xy[0] - 1, xy[1] - 1], [xy[0] + 1, xy[1] + 1]];
      tappe.push({ data: q.data, vista: vista(b, fr ? 22 : 9), tit: `${info(q.paese).f || '📍'} ${q.nome}`, sotto: [fr ? fr.nome : info(q.paese).n, dataLunga(q.data), q.viaggio].filter(Boolean).join(' · '), spillo: q.id });
    });
    const conPosti = new Set(dati.posti.map((q) => regioneDiPosto(q)).filter(Boolean));
    Object.entries(dati.regioni).forEach(([r, v]) => {
      const f = infoRegione(r);
      if (!f || conPosti.has(r)) return;
      tappe.push({ data: v.data, vista: vista(pg.bounds(f), 22), tit: `${info(v.p).f} ${f.nome}`, sotto: [info(v.p).n, dataLunga(v.data)].filter(Boolean).join(' · ') });
    });
    const paesiConPosti = new Set(dati.posti.map((q) => q.paese));
    Object.entries(dati.paesi).forEach(([k, v]) => {
      if (paesiConPosti.has(k) || Object.values(dati.regioni).some((y) => y.p === k)) return;
      const f = principale(k);
      if (!f) return;
      tappe.push({ data: v.data, vista: vista(pg.bounds(f), 6), tit: `${info(k).f} ${info(k).n}`, sotto: dataLunga(v.data) });
    });
    const VOLO = 1.4, SOSTA = 2.0, INIZIO = 1.8, FINE = 1.6;
    const n = Math.max(0, Math.min(tappe.length, Math.floor((durata - INIZIO - FINE) / (VOLO + SOSTA))));
    const scelte = tappe.slice(0, n).sort((a, b) => String(a.data).localeCompare(String(b.data)));
    const mondo = [w / 2, (sy0 + sy1) / 2, w];
    // copione: segmenti di volo e di sosta
    const copione = [];
    let t = 0;
    let da = mondo;
    copione.push({ t0: 0, t1: INIZIO, da: mondo, a: mondo });
    t = INIZIO;
    scelte.forEach((s) => {
      copione.push({ t0: t, t1: t + VOLO, da, a: s.vista, volo: GV.interpolateZoom(da, s.vista) });
      copione.push({ t0: t + VOLO, t1: t + VOLO + SOSTA, da: s.vista, a: s.vista, tappa: s });
      t += VOLO + SOSTA; da = s.vista;
    });
    if (scelte.length) { copione.push({ t0: t, t1: t + VOLO, da, a: mondo, volo: GV.interpolateZoom(da, mondo) }); t += VOLO; }
    copione.push({ t0: t, t1: Math.max(durata, t + 0.5), da: mondo, a: mondo });
    const morbido = (v) => (v < 0.5 ? 4 * v * v * v : 1 - Math.pow(-2 * v + 2, 3) / 2);

    const stat = testoStatistiche(statistiche());
    const titolo = titoloPredefinito();
    function rettangolo(x0, y0, lw, lh, r) { x.beginPath(); if (x.roundRect) x.roundRect(x0, y0, lw, lh, r); else x.rect(x0, y0, lw, lh); }

    function disegnaFotogramma(tempo) {
      const seg = copione.find((sg) => tempo < sg.t1) || copione[copione.length - 1];
      const v = Math.min(1, Math.max(0, (tempo - seg.t0) / Math.max(0.001, seg.t1 - seg.t0)));
      const [cx, cy, lv] = seg.volo ? seg.volo(morbido(v)) : seg.a;
      const k = w / lv;
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.fillStyle = sfondo; x.fillRect(0, 0, w, h);
      x.setTransform(k, 0, 0, k, w / 2 - cx * k, h / 2 - cy * k);
      x.fillStyle = oceano; x.fill(sfera);
      x.lineWidth = 0.5 / k; x.strokeStyle = 'rgba(255,255,255,0.06)'; x.stroke(reticolo);
      x.fillStyle = metallo; x.fill(oro);
      if (scaglie.setTransform) scaglie.setTransform(new DOMMatrix().scale(u / 8 / k));
      x.globalAlpha = 0.55; x.fillStyle = scaglie; x.fill(oro); x.globalAlpha = 1;
      visti.forEach((q) => { x.fillStyle = q.fill; x.fill(q.p); });
      const aReg = Math.max(0, Math.min(1, (k - 2.2) / 2.5));
      if (aReg > 0) {
        x.globalAlpha = aReg;
        reg.forEach((q) => { x.fillStyle = q.fill; x.fill(q.p); });
        x.lineWidth = 0.7 / k; x.strokeStyle = 'rgba(255,255,255,0.7)'; x.stroke(bordiReg);
        x.globalAlpha = 1;
      }
      x.lineWidth = 0.6 / k; x.strokeStyle = 'rgba(4,10,20,0.65)'; x.stroke(bordi);
      x.lineWidth = 1.2 / k; x.strokeStyle = 'rgba(217,181,106,0.5)'; x.stroke(sfera);
      // spilli a grandezza fissa
      x.setTransform(1, 0, 0, 1, 0, 0);
      const tappa = seg.tappa;
      spilli.forEach((s) => {
        const px = (s.xy[0] - cx) * k + w / 2;
        const py = (s.xy[1] - cy) * k + h / 2;
        if (px < -20 || py < -20 || px > w + 20 || py > h + 20) return;
        const attivo = tappa && tappa.spillo === s.q.id;
        const pulsa = attivo ? 1 + 0.25 * Math.sin(tempo * 6) : 1;
        x.beginPath(); x.arc(px, py, u * 0.9 * pulsa, 0, Math.PI * 2); x.fillStyle = 'rgba(255,240,200,0.35)'; x.fill();
        x.beginPath(); x.arc(px, py, u * 0.38, 0, Math.PI * 2); x.fillStyle = '#fff'; x.fill();
        x.lineWidth = u * 0.14; x.strokeStyle = TS.s2; x.stroke();
      });
      // didascalia della tappa
      if (tappa) {
        const a = Math.min(1, v * 4, (1 - v) * 4);
        x.globalAlpha = Math.max(0, a);
        x.font = `${u * 4.2}px ${SERIF}`;
        const l1 = x.measureText(tappa.tit).width;
        x.font = `${u * 2.2}px ${SANS}`;
        const l2 = x.measureText(tappa.sotto).width;
        const bw = Math.max(l1, l2) + u * 5;
        const bx = (w - bw) / 2, by = m;
        rettangolo(bx, by, bw, u * 11, u * 1.6);
        x.fillStyle = TS.pannello(0.9); x.fill();
        x.lineWidth = u * 0.15; x.strokeStyle = 'rgba(217,181,106,0.45)'; x.stroke();
        x.textAlign = 'center';
        x.fillStyle = '#f3efe6'; x.font = `${u * 4.2}px ${SERIF}`; x.fillText(tappa.tit, w / 2, by + u * 5.4);
        x.fillStyle = '#a9b8cc'; x.font = `${u * 2.2}px ${SANS}`; x.fillText(tappa.sotto, w / 2, by + u * 8.9);
        x.textAlign = 'left';
        x.globalAlpha = 1;
      }
      // piede: titolo e numeri
      x.font = `${u * 3.2}px ${SERIF}`;
      const lt = x.measureText(titolo).width;
      x.font = `${u * 1.8}px ${SANS}`;
      const ls = x.measureText(stat).width;
      const pw = Math.max(lt, ls) + u * 4;
      rettangolo(m, h - m - u * 9, pw, u * 9, u * 1.4);
      x.fillStyle = TS.pannello(0.85); x.fill();
      x.lineWidth = u * 0.12; x.strokeStyle = 'rgba(217,181,106,0.35)'; x.stroke();
      x.fillStyle = '#f6e4b0'; x.font = `${u * 3.2}px ${SERIF}`; x.fillText(titolo, m + u * 2, h - m - u * 4.6);
      x.fillStyle = '#a9b8cc'; x.font = `${u * 1.8}px ${SANS}`; x.fillText(stat, m + u * 2, h - m - u * 1.8);
    }
    return { canvas: c, disegna: disegnaFotogramma, tappe: scelte.length };
  }

  async function configurazioneH264(w, h, fps) {
    if (!window.VideoEncoder) return null;
    for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.640032', 'avc1.42002a']) {
      const cfgV = { codec, width: w, height: h, bitrate: Math.round(w * h * fps * 0.14), framerate: fps, avc: { format: 'avc' } };
      try { const r = await VideoEncoder.isConfigSupported(cfgV); if (r.supported) return r.config; } catch (e) { /* provo il prossimo */ }
    }
    return null;
  }
  const pausa = (ms) => new Promise((ok) => setTimeout(ok, ms));
  async function creaVideo(w, h, durata, avanzamento) {
    await regioniPronte();
    const giro = preparaGiro(w, h, durata);
    return codificaVideo(giro, durata, avanzamento, `gratta-e-viaggia-video-${oggi()}`);
  }
  // Disegna i fotogrammi di «scena» (canvas + disegna(t)) e li salva come MP4 (H.264)
  async function codificaVideo(giro, durata, avanzamento, nome, annulla = () => false) {
    const fps = 30;
    const w = giro.canvas.width;
    const h = giro.canvas.height;
    const conf = await configurazioneH264(w, h, fps);
    if (conf) {
      const muxer = new GV.Muxer({ target: new GV.ArrayBufferTarget(), video: { codec: 'avc', width: w, height: h, frameRate: fps }, fastStart: 'in-memory' });
      let errore = null;
      const enc = new VideoEncoder({ output: (ch, meta) => muxer.addVideoChunk(ch, meta), error: (e) => { errore = e; } });
      enc.configure(conf);
      const tot = Math.round(durata * fps);
      for (let i = 0; i < tot; i++) {
        if (errore) throw errore;
        if (annulla()) { try { enc.close(); } catch (e) { /* già chiuso */ } throw new Error('annullato'); }
        giro.disegna(i / fps);
        const fr = new VideoFrame(giro.canvas, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) });
        enc.encode(fr, { keyFrame: i % (fps * 2) === 0 });
        fr.close();
        while (enc.encodeQueueSize > 6) await pausa(4);
        if (i % 8 === 0) { avanzamento(i / tot); await pausa(0); }
      }
      await enc.flush();
      if (errore) throw errore;
      muxer.finalize();
      avanzamento(1);
      return new File([muxer.target.buffer], `${nome}.mp4`, { type: 'video/mp4' });
    }
    // Ripiego: registrazione in tempo reale (dura quanto il video)
    if (!window.MediaRecorder || !giro.canvas.captureStream) throw new Error('Questo browser non sa creare video');
    const tipo = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
    const flusso = giro.canvas.captureStream(fps);
    const rec = new MediaRecorder(flusso, { mimeType: tipo, videoBitsPerSecond: Math.round(w * h * 30 * 0.14) });
    const pezzi = [];
    rec.ondataavailable = (e) => { if (e.data.size) pezzi.push(e.data); };
    const fine = new Promise((ok) => { rec.onstop = ok; });
    rec.start(500);
    const t0 = performance.now();
    await new Promise((ok) => {
      const passo = () => {
        const t = (performance.now() - t0) / 1000;
        giro.disegna(Math.min(t, durata));
        avanzamento(Math.min(1, t / durata));
        if (t < durata) requestAnimationFrame(passo); else ok();
      };
      requestAnimationFrame(passo);
    });
    rec.stop();
    await fine;
    const mp4 = tipo.startsWith('video/mp4');
    return new File(pezzi, `${nome}.${mp4 ? 'mp4' : 'webm'}`, { type: mp4 ? 'video/mp4' : 'video/webm' });
  }
  // ---------- Video con lo sfondo trasparente (WebM con canale alfa) ----------
  // Il colore e la trasparenza si codificano come due video gemelli: il secondo (in scala di grigi)
  // va nel WebM come «BlockAdditional», lo stesso modo in cui lo fa Chrome. Lo leggono Chrome, Kdenlive, Shotcut, OBS…
  let webmPronto = null;
  function caricaWebm() {
    if (!webmPronto) {
      webmPronto = new Promise((ok, ko) => {
        const sc = document.createElement('script');
        sc.src = 'webm.js';
        sc.onload = () => ok(window.GVW);
        sc.onerror = () => { webmPronto = null; ko(new Error('Non riesco a caricare il modulo video')); };
        document.head.append(sc);
      });
    }
    return webmPronto;
  }
  async function codificaVideoAlfa(giro, durata, avanzamento, nome, annulla = () => false) {
    if (!window.VideoEncoder || !window.VideoFrame) throw new Error('questo browser non sa creare video trasparenti: prova con Chrome');
    const W2 = await caricaWebm();
    const fps = 30;
    const w = giro.canvas.width, h = giro.canvas.height;
    let codec = null;
    for (const c of ['vp09.00.10.08', 'vp8']) {
      try { if ((await VideoEncoder.isConfigSupported({ codec: c, width: w, height: h, bitrate: 8e6, framerate: fps })).supported) { codec = c; break; } } catch (e) { /* provo il prossimo */ }
    }
    if (!codec) throw new Error('questo browser non sa creare video WebM');
    const tela = () => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
    const cCol = tela(), cAlf = tela(), cMask = tela();
    const xCol = cCol.getContext('2d'), xAlf = cAlf.getContext('2d'), xMask = cMask.getContext('2d');
    const col = [], alf = [];
    let errore = null;
    const eCol = new VideoEncoder({ output: (ch, meta) => col.push({ ch, meta }), error: (e) => { errore = e; } });
    const eAlf = new VideoEncoder({ output: (ch) => alf.push(ch), error: (e) => { errore = e; } });
    eCol.configure({ codec, width: w, height: h, bitrate: 8e6, framerate: fps });
    eAlf.configure({ codec, width: w, height: h, bitrate: 3e6, framerate: fps });
    const chiudi = () => { try { eCol.close(); } catch (e) { /* già chiuso */ } try { eAlf.close(); } catch (e) { /* già chiuso */ } };
    const tot = Math.round(durata * fps);
    for (let i = 0; i < tot; i++) {
      if (errore) { chiudi(); throw errore; }
      if (annulla()) { chiudi(); throw new Error('annullato'); }
      giro.disegna(i / fps);
      const src = giro.canvas;
      // colore: ridisegno il fotogramma su sé stesso, così i bordi sfumati tengono il loro colore pieno
      xCol.globalCompositeOperation = 'copy'; xCol.drawImage(src, 0, 0);
      xCol.globalCompositeOperation = 'source-over';
      for (let k = 0; k < 4; k++) xCol.drawImage(cCol, 0, 0);
      xCol.globalCompositeOperation = 'destination-over'; xCol.fillStyle = '#000'; xCol.fillRect(0, 0, w, h);
      xCol.globalCompositeOperation = 'source-over';
      // trasparenza: bianco dove c'è il disegno, nero dove non c'è
      xMask.globalCompositeOperation = 'source-over'; xMask.fillStyle = '#fff'; xMask.fillRect(0, 0, w, h);
      xMask.globalCompositeOperation = 'destination-in'; xMask.drawImage(src, 0, 0);
      xMask.globalCompositeOperation = 'source-over';
      xAlf.fillStyle = '#000'; xAlf.fillRect(0, 0, w, h); xAlf.drawImage(cMask, 0, 0);
      const ts = Math.round((i * 1e6) / fps), dur = Math.round(1e6 / fps), chiave = i % (fps * 2) === 0;
      const f1 = new VideoFrame(cCol, { timestamp: ts, duration: dur });
      const f2 = new VideoFrame(cAlf, { timestamp: ts, duration: dur });
      eCol.encode(f1, { keyFrame: chiave }); eAlf.encode(f2, { keyFrame: chiave });
      f1.close(); f2.close();
      while (eCol.encodeQueueSize > 4 || eAlf.encodeQueueSize > 4) await pausa(4);
      if (i % 8 === 0) { avanzamento((i / tot) * 0.97); await pausa(0); }
    }
    await eCol.flush(); await eAlf.flush();
    if (errore) throw errore;
    chiudi();
    const muxer = new W2.Muxer({ target: new W2.ArrayBufferTarget(), video: { codec: codec === 'vp8' ? 'V_VP8' : 'V_VP9', width: w, height: h, frameRate: fps, alpha: true } });
    const alfaPer = new Map(alf.map((a) => [a.timestamp, a]));
    for (const { ch, meta } of col) {
      const a = alfaPer.get(ch.timestamp);
      const dati = new Uint8Array(ch.byteLength); ch.copyTo(dati);
      const m = Object.assign({}, meta || {});
      if (a) { const ab = new Uint8Array(a.byteLength); a.copyTo(ab); m.alphaSideData = ab; }
      muxer.addVideoChunkRaw(dati, ch.type, ch.timestamp, m);
    }
    muxer.finalize();
    avanzamento(1);
    return new File([muxer.target.buffer], `${nome}.webm`, { type: 'video/webm' });
  }
  // ---------- Video social della grattata (storie, reel, post) ----------
  const imgMarchio = new Image();
  imgMarchio.src = 'marchio.svg';
  function casuale(seme) { let a = seme >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function datiSocial(b) {
    const k = b.k;
    const regione = b.tipo === 'regione';
    const f = regione ? infoRegione(b.r) : corpoPaese(k);
    const m = info(k);
    const a = regione ? aspettoRegione(b.r) : aspettoPaese(k);
    const n = regione ? volteR(b.r) : volteDi(k);
    const x = regione ? dati.regioni[b.r] || {} : dati.paesi[k] || {};
    const posti = dati.posti.filter((p) => p.paese === k && (!regione || regioneDiPosto(p) === b.r)).sort((p, q) => String(q.data).localeCompare(String(p.data)));
    const data = (b.posto && b.posto.data) || (regione ? ultimaRegione(b.r) : ultimaPaese(k)) || x.data || '';
    const st = statistiche();
    let numeri;
    if (regione) {
      const rs = regioniDi(k) || [];
      numeri = `${rs.filter((g) => dati.regioni[g.key]).length} regioni su ${rs.length} · ${m.n}`;
    } else numeri = `Paese n° ${st.paesi} · ${percTesto(st.perc)} del mondo`;
    return {
      f, k, a, regione,
      nome: regione ? nomeRegione(b.r) : m.n,
      bandiera: m.f,
      sopra: regione ? m.n : CONTINENTI[m.c] || '',
      data: data ? dataLunga(data) : '',
      posti: (b.posto ? [b.posto] : []).concat(posti.filter((p) => !b.posto || p.id !== b.posto.id)).slice(0, 3),
      volte: n === 1 ? 'Prima volta' : `${n}ª volta`,
      metallo: METALLI[a.liv].nome + (a.liv === METALLI.length - 1 ? ' · masterato 👑' : '') + (a.oss >= 5 ? ' · ossidato' : a.oss ? ' · si ossida' : ''),
      numeri,
    };
  }
  function preparaSocial(w, h, bersaglio, opz = {}) {
    const D = datiSocial(bersaglio);
    const modo = opz.sfondo || 'tema';
    const foto = modo === 'foto' ? opz.foto : null;
    const ombra = modo === 'foto' || modo === 'trasparente';
    const verde = modo === 'verde';
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    const U = Math.min(w / 100, h / 178);
    const TS = tinteSfondo();
    const S = Math.round(Math.min(w * 0.86, h * 0.44));
    const cx = w / 2;
    const cy = h * 0.485;
    const ox = cx - S / 2, oy = cy - S / 2;
    // proiezione sulla forma da grattare
    const centro = GV.geoCentroid(D.f);
    const pr = GV.geoAzimuthalEqualArea().rotate([-centro[0], -centro[1]]).clipAngle(60).fitExtent([[S * 0.06, S * 0.06], [S * 0.94, S * 0.94]], D.f);
    const pg = GV.geoPath(pr);
    const P2 = (g) => new Path2D(pg(g) || '');
    const forma = P2(D.f);
    const [[bx0, by0], [bx1, by1]] = pg.bounds(D.f);
    const vicini = new Path2D();
    features.forEach((g) => { if (g.key !== D.k || D.regione) vicini.addPath(P2(g)); });
    const altreReg = new Path2D();
    if (D.regione) (regioniDi(D.k) || []).forEach((g) => { if (g.key !== bersaglio.r) altreReg.addPath(P2(g)); });
    const tinte = tinteDi(D.a);
    const riempi = sfumaturaCanvas(x, [[bx0, by0], [bx1, by1]], D.a);
    // la lamina d'oro (si gratta via fotogramma dopo fotogramma)
    const lam = document.createElement('canvas');
    lam.width = S; lam.height = S;
    const lx = lam.getContext('2d');
    lx.lineJoin = 'round';
    lx.lineWidth = Math.max(6, S * 0.012);
    lx.strokeStyle = gradienteMetallo(lx, 0, 0, S, S * 0.8); lx.stroke(forma);
    lx.fillStyle = gradienteMetallo(lx, 0, 0, S, S * 0.8); lx.fill(forma);
    lx.globalAlpha = 0.75; lx.fillStyle = lx.createPattern(tileScaglie(), 'repeat'); lx.fill(forma); lx.globalAlpha = 1;
    lx.lineWidth = 1.5; lx.strokeStyle = 'rgba(90,64,20,0.8)'; lx.stroke(forma);
    lx.globalCompositeOperation = 'destination-out';
    lx.lineCap = 'round';
    // il percorso della moneta: zig-zag sulla forma
    const righe = 6;
    const punti = [];
    for (let i = 0; i <= righe; i++) {
      const yy = by0 + ((by1 - by0) * (i + 0.2)) / (righe + 0.4);
      const a = i % 2 ? bx1 : bx0, b = i % 2 ? bx0 : bx1;
      punti.push([a, yy], [b, yy + (by1 - by0) * 0.06]);
    }
    const lun = [0];
    for (let i = 1; i < punti.length; i++) lun.push(lun[i - 1] + Math.hypot(punti[i][0] - punti[i - 1][0], punti[i][1] - punti[i - 1][1]));
    const tot = lun[lun.length - 1];
    const lungo = (dist) => {
      let i = 1;
      while (i < lun.length - 1 && lun[i] < dist) i++;
      const t = (dist - lun[i - 1]) / Math.max(1, lun[i] - lun[i - 1]);
      return [punti[i - 1][0] + (punti[i][0] - punti[i - 1][0]) * t, punti[i - 1][1] + (punti[i][1] - punti[i - 1][1]) * t];
    };
    const spilli = D.posti.map((p) => ({ p, xy: pr([p.lon, p.lat]) })).filter((q) => q.xy && q.xy[0] > 0 && q.xy[0] < S && q.xy[1] > 0 && q.xy[1] < S);
    const rnd = casuale(7);
    const scaglie = [];
    let prima = null;
    let tPrec = 0;
    let scoppio = false;
    const T1 = 0.7, T2 = 3.6, T3 = 4.3;
    const facile = (v) => 1 - Math.pow(1 - Math.max(0, Math.min(1, v)), 3);
    const molla = (v) => { v = Math.max(0, Math.min(1, v)); return 1 + 2.2 * Math.pow(v - 1, 3) + 1.2 * Math.pow(v - 1, 2); };
    const sfondo = x.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.75);
    sfondo.addColorStop(0, TS.s1); sfondo.addColorStop(1, TS.s2);
    function testo(t, y, font, colore, alfa = 1, max = w * 0.9) {
      x.save();
      x.globalAlpha *= alfa;
      x.font = font;
      let fs = parseFloat(font);
      while (x.measureText(t).width > max && fs > 10) { fs *= 0.92; x.font = font.replace(/[\d.]+px/, fs + 'px'); }
      if (ombra) { x.shadowColor = 'rgba(0,0,0,0.75)'; x.shadowBlur = U * 1.4; x.shadowOffsetY = U * 0.2; }
      x.fillStyle = colore; x.textAlign = 'center'; x.fillText(t, cx, y);
      x.restore();
    }
    // la foto riempie il fotogramma e si avvicina piano piano
    function fondoFoto(t) {
      const z = 1 + 0.07 * Math.min(1, t / 8.5);
      const sc = Math.max(w / foto.width, h / foto.height) * z;
      const fw = foto.width * sc, fh = foto.height * sc;
      x.drawImage(foto, (w - fw) / 2, (h - fh) / 2, fw, fh);
      const v = x.createLinearGradient(0, 0, 0, h);
      v.addColorStop(0, 'rgba(0,0,0,0.6)'); v.addColorStop(0.28, 'rgba(0,0,0,0.15)');
      v.addColorStop(0.62, 'rgba(0,0,0,0.2)'); v.addColorStop(1, 'rgba(0,0,0,0.78)');
      x.fillStyle = v; x.fillRect(0, 0, w, h);
    }
    function disegna(t) {
      const dt = Math.max(0, t - tPrec);
      tPrec = t;
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.globalAlpha = 1;
      if (modo === 'trasparente') x.clearRect(0, 0, w, h);
      else if (verde) { x.fillStyle = '#00b140'; x.fillRect(0, 0, w, h); }
      else if (foto) fondoFoto(t);
      else { x.fillStyle = sfondo; x.fillRect(0, 0, w, h); }
      const ingresso = facile(t / T1);
      // testata
      x.globalAlpha = Math.min(1, t / 0.5);
      if (imgMarchio.complete && imgMarchio.naturalWidth) {
        const lm = U * 7.5;
        x.drawImage(imgMarchio, cx - lm / 2, h * 0.085 - U * 3 - lm, lm, lm);
      }
      testo('G R A T T A   &   V I A G G I A', h * 0.085, `600 ${U * 2.3}px ${SANS}`, '#d9b56a');
      testo(`${D.bandiera} ${D.nome}`, h * 0.158, `${U * 8.6}px ${SERIF}`, '#f6efe0');
      testo(D.sopra, h * 0.158 + U * 5.2, `${U * 3}px ${SANS}`, ombra ? '#e4e6ea' : '#a3a7ae');
      x.globalAlpha = 1;
      // la forma
      x.save();
      const sc = 0.92 + 0.08 * ingresso;
      x.translate(cx, cy); x.scale(sc, sc); x.translate(-S / 2, -S / 2);
      x.globalAlpha = ingresso;
      if (modo === 'tema') {
        x.fillStyle = 'rgba(255,255,255,0.045)'; x.fill(vicini);
        x.lineWidth = 1; x.strokeStyle = 'rgba(255,255,255,0.1)'; x.stroke(vicini);
        if (D.regione) { x.fillStyle = 'rgba(217,181,106,0.12)'; x.fill(altreReg); x.stroke(altreReg); }
      }
      const dopo = facile((t - T3) / 0.8);
      x.save();
      if (ombra) { x.shadowColor = 'rgba(0,0,0,0.65)'; x.shadowBlur = S * 0.035; x.shadowOffsetY = S * 0.01; x.fillStyle = riempi; x.fill(forma); }
      if (!verde) { x.shadowColor = tinte[1]; x.shadowBlur = S * (0.02 + 0.05 * dopo * (0.75 + 0.25 * Math.sin(t * 3))); }
      x.fillStyle = riempi; x.fill(forma);
      x.restore();
      x.lineWidth = Math.max(1.5, S * 0.003); x.strokeStyle = 'rgba(255,255,255,0.75)'; x.stroke(forma);
      // riflesso che attraversa il metallo
      if (t > T3) {
        const pos = ((t - T3 - 0.4) % 3.2) / 3.2;
        x.save(); x.clip(forma);
        const gx = bx0 + (bx1 - bx0 + S * 0.6) * pos - S * 0.3;
        const lg = x.createLinearGradient(gx - S * 0.15, by0, gx + S * 0.15, by1);
        lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,255,255,0.38)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
        x.fillStyle = lg; x.fillRect(0, 0, S, S);
        x.restore();
      }
      // grattata: la moneta toglie l'oro
      if (t >= T1 && t <= T2 + 0.05) {
        const v = Math.min(1, (t - T1) / (T2 - T1));
        const ora = lungo(tot * v);
        lx.lineWidth = S * 0.14;
        lx.beginPath();
        lx.moveTo(...(prima || ora)); lx.lineTo(...ora); lx.stroke();
        prima = ora;
        for (let i = 0; i < 7; i++) scaglie.push({ x: ora[0], y: ora[1], vx: (rnd() - 0.5) * S * 0.9, vy: -rnd() * S * 0.7, vita: 0.7 + rnd() * 0.7, s: S * (0.004 + rnd() * 0.008), col: rnd() < 0.5 ? '#f6e4b0' : '#c39a4a' });
      }
      const alfaLamina = t < T2 ? 1 : 1 - facile((t - T2) / (T3 - T2));
      if (alfaLamina > 0.01) { x.globalAlpha = ingresso * alfaLamina; x.drawImage(lam, 0, 0); x.globalAlpha = 1; }
      if (t >= T2 && !scoppio) {
        scoppio = true;
        const mx = (bx0 + bx1) / 2, my = (by0 + by1) / 2;
        for (let i = 0; i < 170; i++) {
          const ang = rnd() * Math.PI * 2, vel = S * (0.4 + rnd() * 1.3);
          scaglie.push({ x: mx, y: my, vx: Math.cos(ang) * vel, vy: Math.sin(ang) * vel - S * 0.2, vita: 1 + rnd() * 0.8, s: S * (0.005 + rnd() * 0.012), col: ['#f6e4b0', '#d9b56a', '#ffffff', tinte[1]][i % 4] });
        }
      }
      // lampo dello scoppio
      if (t > T2 && t < T2 + 0.6) {
        const v = (t - T2) / 0.6;
        x.beginPath(); x.arc((bx0 + bx1) / 2, (by0 + by1) / 2, S * (0.1 + v * 0.7), 0, Math.PI * 2);
        x.lineWidth = S * 0.02 * (1 - v); x.strokeStyle = `rgba(246,228,176,${0.8 * (1 - v)})`; x.stroke();
      }
      // segnaposto (nome solo dove c'è spazio)
      const etichettati = [];
      spilli.forEach((q, i) => {
        const v = (t - T3 - 0.3 - i * 0.18) / 0.45;
        if (v <= 0) return;
        const k = molla(v);
        x.beginPath(); x.arc(q.xy[0], q.xy[1], S * 0.022 * k, 0, Math.PI * 2); x.fillStyle = 'rgba(255,240,200,0.35)'; x.fill();
        x.beginPath(); x.arc(q.xy[0], q.xy[1], S * 0.009 * k, 0, Math.PI * 2); x.fillStyle = '#fff'; x.fill();
        x.lineWidth = S * 0.003; x.strokeStyle = TS.s2; x.stroke();
        if (etichettati.some((e) => Math.hypot(e[0] - q.xy[0], e[1] - q.xy[1]) < U * 14)) return;
        etichettati.push(q.xy);
        x.save();
        x.globalAlpha = Math.min(1, v);
        x.font = `600 ${U * 2.5}px ${SANS}`; x.textAlign = 'left'; x.lineJoin = 'round';
        x.lineWidth = U * 0.7; x.strokeStyle = 'rgba(0,0,0,0.75)'; x.strokeText(q.p.nome, q.xy[0] + S * 0.025, q.xy[1] + U * 0.8);
        x.fillStyle = '#fff'; x.fillText(q.p.nome, q.xy[0] + S * 0.025, q.xy[1] + U * 0.8);
        x.restore();
      });
      x.restore();
      // la moneta
      if (t >= T1 - 0.2 && t <= T2 + 0.15) {
        const v = Math.min(1, Math.max(0, (t - T1) / (T2 - T1)));
        const [mx, my] = lungo(tot * v);
        const px = ox + mx, py = oy + my;
        const R = S * 0.06;
        x.save();
        x.globalAlpha = Math.min(1, (t - T1 + 0.2) / 0.2, (T2 + 0.15 - t) / 0.15);
        x.shadowColor = 'rgba(0,0,0,0.6)'; x.shadowBlur = R * 0.6; x.shadowOffsetY = R * 0.2;
        const mg = x.createRadialGradient(px - R * 0.35, py - R * 0.35, R * 0.1, px, py, R);
        mg.addColorStop(0, '#fff6d8'); mg.addColorStop(0.45, '#e7c77e'); mg.addColorStop(1, '#8a6a2e');
        x.beginPath(); x.arc(px, py, R, 0, Math.PI * 2); x.fillStyle = mg; x.fill();
        x.shadowColor = 'transparent';
        x.lineWidth = R * 0.12; x.strokeStyle = '#b8913f'; x.stroke();
        x.fillStyle = 'rgba(90,64,20,0.85)'; x.font = `${R * 0.9}px ${SERIF}`; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillText('✦', px, py + R * 0.04);
        x.restore();
      }
      // scaglie d'oro
      scaglie.forEach((p) => { p.vy += S * 1.6 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vita -= dt; });
      for (let i = scaglie.length - 1; i >= 0; i--) if (scaglie[i].vita <= 0) scaglie.splice(i, 1);
      scaglie.forEach((p) => { x.globalAlpha = Math.max(0, Math.min(1, p.vita)); x.fillStyle = p.col; x.fillRect(ox + p.x, oy + p.y, p.s, p.s); });
      x.globalAlpha = 1;
      // le righe finali
      const riga = (i) => Math.max(0, Math.min(1, (t - T3 - 0.1 - i * 0.28) / 0.5));
      const yb = h * 0.775;
      if (D.data) testo(D.data, yb, `${U * 6}px ${SERIF}`, '#f6e4b0', riga(0));
      if (D.posti.length) testo('📍 ' + D.posti.map((p) => p.nome).join(' · '), yb + U * 6.2, `${U * 3.3}px ${SANS}`, '#eef0f3', riga(1));
      // il distintivo del metallo
      if (riga(2) > 0) {
        x.save();
        x.globalAlpha = riga(2);
        const etichetta = `${D.volte} · ${D.metallo}`;
        x.font = `600 ${U * 2.9}px ${SANS}`;
        const lw = x.measureText(etichetta).width + U * 9;
        const bxp = cx - lw / 2, byp = yb + U * 10, bh = U * 6;
        x.beginPath(); if (x.roundRect) x.roundRect(bxp, byp, lw, bh, bh / 2); else x.rect(bxp, byp, lw, bh);
        x.fillStyle = TS.pannello(0.85); x.fill();
        x.lineWidth = U * 0.25; x.strokeStyle = 'rgba(217,181,106,0.55)'; x.stroke();
        x.beginPath(); x.arc(bxp + U * 3.4, byp + bh / 2, U * 1.6, 0, Math.PI * 2);
        x.fillStyle = sfumaturaCanvas(x, [[bxp + U * 1.8, byp + bh / 2 - U * 1.6], [bxp + U * 5, byp + bh / 2 + U * 1.6]], D.a); x.fill();
        x.fillStyle = '#f3efe6'; x.textAlign = 'left'; x.textBaseline = 'middle';
        x.fillText(etichetta, bxp + U * 6, byp + bh / 2 + U * 0.15);
        x.restore();
      }
      testo(D.numeri, yb + U * 21, `${U * 2.5}px ${SANS}`, ombra ? '#e4e6ea' : '#a3a7ae', riga(3));
    }
    return { canvas: c, disegna };
  }

  let bersaglioSocial = null;
  let socialPronto = null;
  let dopoSocial = null;
  let generazioneSocial = 0;
  function apriSocial(b) {
    if (!bersaglioSocial || bersaglioSocial.k !== b.k || bersaglioSocial.r !== b.r) { fotoSocial = null; $('so-scegli').textContent = 'Scegli la foto…'; }
    bersaglioSocial = b;
    const m = info(b.k);
    $('so-occhiello').textContent = `${m.f} ${b.tipo === 'regione' ? nomeRegione(b.r) : m.n}`;
    apri('f-social');
    generaSocial();
  }
  let fotoSocial = null;
  async function generaSocial() {
    const mio = ++generazioneSocial;
    const [w, h] = $('so-formato').value.split('x').map(Number);
    const modo = $('so-sfondo').value;
    $('so-condividi').hidden = true; $('so-scarica').hidden = true; $('so-anteprima').hidden = true; $('so-img').hidden = true; $('so-copia').hidden = true;
    $('so-scegli').hidden = modo !== 'foto';
    $('so-barra').style.width = '0';
    if (modo === 'foto' && !fotoSocial) { $('so-stato').textContent = 'Scegli una foto del posto: il video ci va sopra.'; return; }
    const alfa = modo === 'video-trasparente';
    $('so-nota-alfa').hidden = !alfa;
    $('so-anteprima').classList.toggle('adesivo', alfa);
    $('so-stato').textContent = modo === 'trasparente' ? 'Preparo l\'adesivo…' : 'Preparo il video…';
    try {
      await caricaRegioni(bersaglioSocial.k);
      const scena = preparaSocial(w, h, bersaglioSocial, { sfondo: alfa ? 'trasparente' : modo, foto: fotoSocial });
      const nomeBase = `gratta-e-viaggia-${String(bersaglioSocial.tipo === 'regione' ? nomeRegione(bersaglioSocial.r) : info(bersaglioSocial.k).n).toLowerCase().replace(/[^a-z0-9]+/gi, '-')}-${oggi()}`;
      if (modo === 'trasparente') {
        // l'ultimo fotogramma, senza sfondo: un adesivo da mettere sopra una foto
        for (let t = 0; t <= 7.4; t += 1 / 30) scena.disegna(t);
        const blob = await new Promise((ok) => scena.canvas.toBlob(ok, 'image/png'));
        if (mio !== generazioneSocial) return;
        socialPronto = new File([blob], nomeBase + '.png', { type: 'image/png' });
        const im = $('so-img');
        if (im.src) URL.revokeObjectURL(im.src);
        im.src = URL.createObjectURL(socialPronto);
        im.hidden = false;
        $('so-barra').style.width = '100%';
        $('so-stato').textContent = 'Pronto: incollalo sopra una foto nella storia, come un adesivo.';
        $('so-scarica').hidden = false;
        $('so-scarica').textContent = 'Scarica l\'adesivo';
        $('so-copia').hidden = !(navigator.clipboard && window.ClipboardItem);
        $('so-condividi').hidden = !(navigator.canShare && navigator.canShare({ files: [socialPronto] }));
        return;
      }
      $('so-scarica').textContent = 'Scarica il video';
      const nome = nomeBase;
      socialPronto = await (alfa ? codificaVideoAlfa : codificaVideo)(scena, 8.5, (p) => {
        if (mio !== generazioneSocial) return;
        $('so-barra').style.width = Math.round(p * 100) + '%';
        $('so-stato').textContent = `Creo il video… ${Math.round(p * 100)}%`;
      }, nome, () => mio !== generazioneSocial || aperto !== 'f-social');
      if (mio !== generazioneSocial) return;
      const v = $('so-anteprima');
      if (v.src) URL.revokeObjectURL(v.src);
      v.src = URL.createObjectURL(socialPronto);
      v.hidden = false;
      $('so-stato').textContent = alfa ? 'Pronto: video WebM con lo sfondo trasparente, da mettere sopra una tua foto o un tuo video.' : 'Pronto: condividilo nelle storie, nei reel o dove vuoi.';
      $('so-scarica').hidden = false;
      $('so-condividi').hidden = !(navigator.canShare && navigator.canShare({ files: [socialPronto] }));
    } catch (e) {
      if (mio === generazioneSocial && !(e && e.message === 'annullato')) $('so-stato').textContent = 'Non sono riuscito a creare il video: ' + (e && e.message ? e.message : e);
    }
  }
  $('so-formato').addEventListener('change', () => { if (bersaglioSocial && aperto === 'f-social') generaSocial(); });
  $('so-sfondo').addEventListener('change', () => {
    if (!bersaglioSocial || aperto !== 'f-social') return;
    if ($('so-sfondo').value === 'foto' && !fotoSocial) { $('so-foto').click(); }
    generaSocial();
  });
  $('so-scegli').addEventListener('click', () => $('so-foto').click());
  $('so-foto').addEventListener('change', async (e) => {
    const f = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      fotoSocial = await createImageBitmap(f);
      $('so-scegli').textContent = 'Cambia foto';
      generaSocial();
    } catch (err) { toast('Non riesco ad aprire questa foto'); }
  });
  $('so-copia').addEventListener('click', async () => {
    if (!socialPronto) return;
    try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': socialPronto })]); toast('Adesivo copiato: incollalo nella storia'); } catch (e) { toast('Non riesco a copiarlo: usa Condividi o Scarica'); }
  });
  $('so-scarica').addEventListener('click', () => { if (socialPronto) scarica(socialPronto); });
  $('so-condividi').addEventListener('click', async () => {
    if (!socialPronto) return;
    try { await navigator.share({ files: [socialPronto] }); } catch (e) { if (!(e && e.name === 'AbortError')) scarica(socialPronto); }
  });
  $('p-social').addEventListener('click', () => { if (paeseAperto) apriSocial({ tipo: 'paese', k: paeseAperto }); });
  $('r-social').addEventListener('click', () => { const f = infoRegione(regioneAperta); if (f) apriSocial({ tipo: 'regione', k: f.ck, r: regioneAperta }); });

  let videoPronto = null;
  $('vi-crea').addEventListener('click', async () => {
    const [w, h] = $('vi-formato').value.split('x').map(Number);
    const durata = +$('vi-durata').value;
    $('vi-crea').disabled = true;
    $('vi-invia').hidden = true; $('vi-scarica').hidden = true; $('vi-anteprima').hidden = true;
    $('vi-stato').textContent = 'Preparo il video…';
    try {
      const t0 = performance.now();
      videoPronto = await creaVideo(w, h, durata, (p) => { $('vi-barra').style.width = Math.round(p * 100) + '%'; $('vi-stato').textContent = `Creo il video… ${Math.round(p * 100)}%`; });
      const mb = (videoPronto.size / 1048576).toLocaleString('it-IT', { maximumFractionDigits: 1 });
      $('vi-stato').textContent = `Pronto: ${durata} secondi, ${mb} MB${videoPronto.type === 'video/webm' ? ' (WebM: per Frameo meglio crearlo da Chrome o Safari aggiornati)' : ''}. Creato in ${Math.round((performance.now() - t0) / 1000)} s.`;
      const v = $('vi-anteprima');
      if (v.src) URL.revokeObjectURL(v.src);
      v.src = URL.createObjectURL(videoPronto);
      v.hidden = false;
      $('vi-scarica').hidden = false;
      $('vi-invia').hidden = !(navigator.canShare && navigator.canShare({ files: [videoPronto] }));
    } catch (e) {
      $('vi-stato').textContent = 'Non sono riuscito a creare il video: ' + (e && e.message ? e.message : e);
    }
    $('vi-crea').disabled = false;
  });
  $('vi-scarica').addEventListener('click', () => { if (videoPronto) scarica(videoPronto); });
  $('vi-invia').addEventListener('click', () => { if (videoPronto) condividi(videoPronto); });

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
    $('a-sfondo').value = sfondo;
    if ($('a-casa').options.length < 2) {
      const chiavi = [...new Set(features.map((f) => f.key))].sort((a, b) => info(a).n.localeCompare(info(b).n, 'it'));
      $('a-casa').append(...chiavi.map((k) => { const o = document.createElement('option'); o.value = k; o.textContent = `${info(k).f} ${info(k).n}`; return o; }));
    }
    $('a-casa').value = dati.casa || '';
    $('a-sincronizza').hidden = !cfg || cfg.modo !== 'github';
  }
  $('btn-impostazioni').addEventListener('click', () => { riempiAltro(); apri('f-altro'); });
  $('a-sfondo').addEventListener('change', () => { sfondo = applicaSfondo($('a-sfondo').value); });
  $('a-casa').addEventListener('change', () => { if ($('a-casa').value !== (dati.casa || '')) cambia({ t: 'casa', k: $('a-casa').value }); });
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
  $('zoom-piu').addEventListener('click', () => scena.transition().duration(300).call(comportamentoZoom.scaleBy, 1.7));
  $('zoom-meno').addEventListener('click', () => scena.transition().duration(300).call(comportamentoZoom.scaleBy, 1 / 1.7));
  // ⤢: i tuoi viaggi; se sei già lì, tutto il mondo
  $('zoom-reset').addEventListener('click', () => { if (inCasa || !vistaCasa(700)) { zoomMondo(); inCasa = false; } });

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
        ...Object.keys(dati.regioni).filter((r) => infoRegione(r)).map((r) => ({ tipo: 'regione', r })),
      ];
      if (!elementi.length) return;
      const e = elementi[i++ % elementi.length];
      if (e.tipo === 'posto') { zoomSuPunto(e.p, 5); mostraDidascalia(e.p, 0); }
      else if (e.tipo === 'regione') {
        zoomSuRegione(e.r, 10);
        const x = dati.regioni[e.r] || {};
        const d = $('didascalia');
        d.replaceChildren(el('b', null, `${info(x.p).f} ${nomeRegione(e.r)}`), el('span', null, [info(x.p).n, dataLunga(x.data)].filter(Boolean).join(' · ')));
        d.hidden = false;
      } else {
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
  window.addEventListener('resize', () => { ridimensiona(); if (SM.k) disegnaSottomappa(false); });
  window.addEventListener('online', () => { if (cfg && cfg.modo === 'github') sincronizza(); });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && cfg && cfg.modo === 'github' && Date.now() - ultimaSync > 60000) sincronizza();
  });
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});

  ridimensiona();
  disegna();
  if (CORNICE || !vistaCasa()) vistaIniziale();
  setTimeout(nascondiHint, 9000);
  if (!cfg) { statoSync('off'); apri('f-benvenuto'); }
  else if (cfg.modo === 'github') sincronizza();
  else statoSync('locale');
  if (CORNICE) avviaCornice();

  // Per i test automatici
  window.__gev = { stato: () => ({ cfg: cfg && { modo: cfg.modo }, dati, coda: coda.length }), disegnaPoster, rivela: () => rivela(), apriGratta, apriPaese, apriRegione, apriGrattaRegione, caricaRegioni, regioneDi, apriSottomappa, toccaPaese, importa: (d) => cambia({ t: 'unisci', dati: d }), creaVideo, preparaGiro, video: () => videoPronto, posterVettoriale, disegnaPoster, apriSocial, caricaDettagli, caricaDettagliCont, dettagliPoster, dettMappa, dettSm, vistaCasa, zoomA: (lon, lat, k) => { const xy = proiezione([lon, lat]); scena.call(comportamentoZoom.transform, vincola(GV.zoomIdentity.translate(W / 2, H / 2).scale(k).translate(-xy[0], -xy[1]))); }, social: () => socialPronto, preparaSocial };
})();
