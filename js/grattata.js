// La grattata a tutto schermo: lamina, trucioli, suono, vibrazione. Poi «quando» e «in quale viaggio».
import { dico, tx } from './lingua.js';
import { h, metti, bottone, apriFoglio, chiudiFoglio, avviso } from './fogli.js';
import { icona } from './icone.js';
import { info, corpoPaese, mondo, infoRegione, CONTINENTI, formePaese, siToccano, regioniDi } from './geo.js';
import { azimutale, Tracciati } from './motore.js';
import { sfumatura, tesseraOro, tesseraSpazzolata, tesseraPatina, PATINA, tinte, METALLI, aspetto, livello } from './metalli.js';
import { dati, volteDi, volteR, visto, vistaR, cambia, cambiaAnnullabile, aspettoRegione } from './dati.js';
import { leggiLS, scriviLS, oggi, movimentoRidotto, limita } from './base.js';
import { sceltaViaggio } from './viaggi.js';

export const preferenze = { suono: leggiLS('gev.suono', true), vibra: leggiLS('gev.vibra', true) };
export const mettiPreferenza = (k, v) => { preferenze[k] = v; scriviLS('gev.' + k, v); };
export const vibra = (p) => { if (preferenze.vibra && navigator.vibrate) navigator.vibrate(p); };

// ---------- Suono: fruscio della moneta, senza file audio ----------
let audio = null;
function fruscio() {
  if (!preferenze.suono) return null;
  try {
    if (!audio) {
      const A = window.AudioContext || window.webkitAudioContext; if (!A) return null;
      const c = new A(), b = c.createBuffer(1, c.sampleRate, c.sampleRate), d = b.getChannelData(0);
      let u = 0; for (let i = 0; i < d.length; i++) { u = u * 0.35 + (Math.random() * 2 - 1) * 0.65; d[i] = u * (0.6 + 0.4 * Math.random()); }
      const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
      s.buffer = b; s.loop = true; f.type = 'bandpass'; f.frequency.value = 3400; f.Q.value = 0.7; g.gain.value = 0;
      s.connect(f); f.connect(g); g.connect(c.destination); s.start();
      audio = { c, g, f };
    }
    clearTimeout(audio.riposo); if (audio.c.state === 'suspended') audio.c.resume();
    return audio;
  } catch (e) { return null; }
}
const volume = (v) => { if (audio) { const t = audio.c.currentTime; audio.g.gain.cancelScheduledValues(t); audio.g.gain.setTargetAtTime(v, t, 0.03); } };
const riposaAudio = () => { if (audio) { clearTimeout(audio.riposo); audio.riposo = setTimeout(() => audio.c.suspend().catch(() => {}), 1800); } };
function rintocco() {
  const a = fruscio(); if (!a) return;
  const t = a.c.currentTime;
  [1318.5, 1975.5, 2637].forEach((f, i) => { const o = a.c.createOscillator(), g = a.c.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t + i * 0.07); g.gain.linearRampToValueAtTime(0.09, t + i * 0.07 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.07 + 1.1); o.connect(g); g.connect(a.c.destination); o.start(t + i * 0.07); o.stop(t + i * 0.07 + 1.2); });
}

// Sagoma di un paese o di una regione, pronta da disegnare in un rettangolo
export function sagoma({ k, r }) {
  let topo, anelli, centro;
  if (r) { const f = infoRegione(r); if (!f) return null; topo = f.topo; const g = f.poli.slice().sort((a, b) => (b.r[2] - b.r[0]) - (a.r[2] - a.r[0]))[0].r; centro = [(g[0] + g[2]) / 2, (g[1] + g[3]) / 2]; anelli = f.poli.filter((p) => siToccano(p.r, [centro[0] - 25, centro[1] - 18, centro[0] + 25, centro[1] + 18])).flatMap((p) => p.anelli); }
  else { const c = corpoPaese(k, true); if (!c) return null; topo = mondo; centro = c.centro; anelli = c.poli.flatMap((p) => p.anelli); }
  const proj = azimutale(centro), tr = new Tracciati(topo.archi, proj), o = { anelli };
  o.r = tr.riquadro(anelli.flat());
  return { proj, tr, o, centro, s: tr.sentiero(o, 2), bordo: tr.contorno(o, 2), topo };
}
export function adatta(sg, w, h, aria = 0.86) {
  const [x0, y0, x1, y1] = sg.o.r, k = aria * Math.min(w / Math.max(1e-6, x1 - x0), h / Math.max(1e-6, y1 - y0));
  return { k, x: w / 2 - ((x0 + x1) / 2) * k, y: h / 2 - ((y0 + y1) / 2) * k };
}
// Disegna la sagoma nel suo metallo (schede, copertine, video)
export function disegnaMetallo(x, sg, t, a, dpr = 1) {
  x.save(); x.setTransform(dpr * t.k, 0, 0, dpr * t.k, dpr * t.x, dpr * t.y);
  const px = 1 / t.k, tn = tinte(a);
  x.save(); x.shadowColor = tn[1] + '66'; x.shadowBlur = 26 * dpr; x.fillStyle = tn[0]; x.fill(sg.s); x.restore();
  x.fillStyle = sfumatura(x, sg.o.r, a); x.fill(sg.s);
  const m = (tess, s) => { const p = x.createPattern(tess, 'repeat'); p.setTransform(new DOMMatrix().scale(s * px)); return p; };
  x.fillStyle = m(tesseraSpazzolata(), 1); x.fill(sg.s);
  if (a.oss) { x.globalAlpha = PATINA[a.oss]; x.fillStyle = m(tesseraPatina(), 0.8); x.fill(sg.s); x.globalAlpha = 1; }
  x.lineJoin = 'round'; x.lineWidth = 1.6 * px; x.strokeStyle = 'rgba(255,255,255,.8)'; x.stroke(sg.bordo);
  x.restore();
}
export function telaSagoma(chi, a, classe = 'sagoma') {
  const c = h('canvas.' + classe, { 'aria-hidden': 'true' });
  requestAnimationFrame(() => {
    const r = c.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), sg = r.width ? sagoma(chi) : null;
    if (!sg) { c.hidden = !r.width ? false : true; return; }
    c.width = r.width * dpr; c.height = r.height * dpr;
    disegnaMetallo(c.getContext('2d'), sg, adatta(sg, r.width, r.height, 0.84), a, dpr);
  });
  return c;
}

const SOGLIA = 0.58;
// chi: { k } oppure { k, r }. dopo(dati) si chiama dopo il salvataggio. opz: { data, viaggio, dopo, video }
export function apriGrattata(chi, opz = {}) {
  const { k, r } = chi, m = info(k), f = r ? infoRegione(r) : null, nome = r ? f.nome : m.n;
  if (r && !f) return null;
  let g = null, rivelato = false;
  const foglio = apriFoglio({
    nome: 'grattata', etichetta: dico('Gratta ') + nome, tutto: true, libero: true, classe: 'grattata', vivo: false,
    alChiudere: () => { volume(0); riposaAudio(); if (g) g.fine = true; if (oss) oss.disconnect(); if (!rivelato && opz.saltata) opz.saltata(); },
    corpo: (c, fg) => {
      const tela = h('div.tela-gratta'), lt = ['base', 'lamina', 'trucioli'].map((n) => h('canvas.' + n)), barra = h('i', { style: 'width:0' });
      const azioni = h('div.azioni');
      tela.append(...lt);
      metti(c, [h('div.alto', bottone('.testuale', 'indietro', 'Non ora', () => chiudiFoglio(fg)), !r && !visto(k) ? h('button.etichetta', { type: 'button', 'aria-pressed': String(dati.desideri.includes(k)), onclick: (e) => { const si = !dati.desideri.includes(k); cambia({ t: 'desiderio', k, si }); e.currentTarget.setAttribute('aria-pressed', String(si)); avviso(si ? tx`${m.n} è tra i paesi dove vuoi andare` : 'Tolto dai desideri'); } }, icona('stella', 18), 'Voglio andarci') : null),
        h('h2', m.f && !r ? m.f + ' ' : '', nome), h('p.sotto-nome', r ? m.n : CONTINENTI[m.c] || ''), tela, azioni]);
      metti(azioni, [h('div.barretta', barra), h('div.righe-bottoni', bottone('.secondario', null, 'Gratta tutto', () => rivela()))]);
      const rivela = () => {
        if (rivelato || !g) return;
        rivelato = true; g.fatto = true; volume(0); rintocco(); vibra([14, 50, 30]);
        lt[1].style.opacity = '0'; g.scoppia();
        const d = c.querySelector('.alto .etichetta'); if (d) d.remove();
        mostraModulo(azioni, fg);
      };
      const prepara = () => { if (fg.chiuso || rivelato) return; const q = tela.getBoundingClientRect(); if (q.width && (!g || Math.abs(q.width - g.w) > 2 || Math.abs(q.height - g.h) > 40)) { if (g) g.fine = true; g = preparaTela(tela, lt, chi, barra, rivela); } };
      oss = new ResizeObserver(prepara); oss.observe(tela);
      requestAnimationFrame(prepara);
      fg.prova = { rivela, stato: () => g };
    },
  });
  var oss; // eslint-disable-line no-var
  function mostraModulo(azioni, fg) {
    const a = r ? aspetto(volteR(r), opz.data || oggi()) : aspetto(volteDi(k), opz.data || oggi());
    const data = h('input', { type: 'date', value: opz.data === undefined ? oggi() : opz.data, max: oggi(), 'aria-label': 'Quando ci sei stato' });
    const sv = sceltaViaggio({ scelto: opz.viaggio || '', suggerito: `${m.n}`, data: () => data.value });
    const salva = async (video) => {
      const v = sv.leggi();
      if (v.errore) { avviso(v.errore); return; }
      const ops = [...v.ops, r ? { t: 'gratta-r', r, p: k, n: nome, data: data.value } : { t: 'gratta', k, data: data.value }];
      if (v.id && !r) ops.push({ t: 'viaggio-paese', id: v.id, k });
      if (!r && dati.desideri.includes(k)) ops.push({ t: 'desiderio', k, si: false });
      const annulla = cambiaAnnullabile({ t: 'insieme', ops, che: 'gratta', k, r });
      chiudiFoglio(fg);
      avviso(tx`${nome} è sulla tua mappa`, { azione: 'Annulla', fai: annulla });
      if (opz.dopo) opz.dopo({ k, r, data: data.value, viaggio: v.id, video });
    };
    const fatto = h('button.primario', { type: 'button', onclick: () => salva(false) }, 'Salva');
    azioni.replaceChildren(h('div.salta-su', h('p.sotto-nome', { role: 'status' }, r ? 'Scoperta!' : tx`Scoperto! ${METALLI[a.liv].nome}: ${volteDi(k) > 1 ? volteDi(k) + dico(' visite') : 'la prima visita'}.`),
      h('div.due', h('label.campo', h('span', 'Quando'), data), h('div.campo', h('span', 'Viaggio'), sv.el)), sv.sotto,
      h('div.righe-bottoni', fatto, bottone('.secondario', 'video', 'Salva e crea il video', () => salva(true)))));
    fatto.focus({ preventScroll: true });
  }
  return foglio;
}

function preparaTela(tela, [cb, cl, ct], chi, barra, rivela) {
  const q = tela.getBoundingClientRect(), w = q.width, hh = q.height, dpr = Math.min(2, devicePixelRatio || 1), sg = sagoma(chi), t = adatta(sg, w, hh, 0.88);
  [cb, cl].forEach((c) => { c.width = Math.round(w * dpr); c.height = Math.round(hh * dpr); });
  ct.width = Math.round(w); ct.height = Math.round(hh);
  const a = chi.r ? aspetto(volteR(chi.r), oggi()) : { liv: livello(volteDi(chi.k)), oss: 0 };
  const xb = cb.getContext('2d'), px = 1 / t.k;
  // intorno: i vicini, appena accennati
  xb.setTransform(dpr * t.k, 0, 0, dpr * t.k, dpr * t.x, dpr * t.y);
  const vista = [-t.x / t.k, -t.y / t.k, (w - t.x) / t.k, (hh - t.y) / t.k];
  const ang = [[0, 0], [w, 0], [0, hh], [w, hh]].map(([X, Y]) => sg.proj.inv((X - t.x) / t.k, (Y - t.y) / t.k)).filter((z) => isFinite(z[0]));
  const zona = ang.length ? [Math.min(...ang.map((z) => z[0])) - 2, Math.min(...ang.map((z) => z[1])) - 2, Math.max(...ang.map((z) => z[0])) + 2, Math.max(...ang.map((z) => z[1])) + 2] : null;
  const trM = new Tracciati(mondo.archi, sg.proj);
  xb.lineWidth = px; xb.strokeStyle = 'rgba(226,189,108,.16)'; xb.fillStyle = 'rgba(226,189,108,.055)';
  if (zona && zona[2] - zona[0] < 200) formePaese.forEach((fs, c) => { if (c === chi.k && !chi.r) return; fs.forEach((f) => f.poli.forEach((p) => { if (!siToccano(p.r, zona)) return; const o = { anelli: p.anelli }; if (!siToccano(trM.riquadro(p.anelli[0]), vista)) return; const s = trM.sentiero(o, 1); xb.fill(s); xb.stroke(s); })); });
  if (chi.r) (regioniDi(chi.k) || []).forEach((f) => { if (f.key === chi.r || !siToccano(f.r, zona || f.r)) return; const o = { anelli: f.poli.flatMap((p) => p.anelli) }, s = sg.tr.sentiero(o, 1); xb.fillStyle = vistaR(f.key) ? tinte(aspettoRegione(f.key))[0] + '55' : 'rgba(226,189,108,.12)'; xb.fill(s); xb.stroke(s); });
  disegnaMetallo(xb, sg, t, a, dpr);
  // la lamina
  const xl = cl.getContext('2d');
  xl.setTransform(dpr * t.k, 0, 0, dpr * t.k, dpr * t.x, dpr * t.y);
  const pat = xl.createPattern(tesseraOro(), 'repeat'); pat.setTransform(new DOMMatrix().scale(0.62 * px));
  xl.lineJoin = 'round'; xl.lineWidth = Math.max(5, w * 0.01) * px; xl.strokeStyle = pat; xl.stroke(sg.bordo); xl.fillStyle = pat; xl.fill(sg.s); // bordo spesso: anche le isole piccole si grattano
  xl.lineWidth = px; xl.strokeStyle = 'rgba(90,64,20,.7)'; xl.stroke(sg.bordo);
  xl.setTransform(dpr, 0, 0, dpr, 0, 0);
  cl.style.transition = 'none'; cl.style.opacity = '1'; void cl.offsetWidth; cl.style.transition = '';
  // Quanto è stato grattato si conta su una griglia piccola, senza rileggere i pixel della tela
  const N = 84, gw = N, gh = Math.max(12, Math.round((N * hh) / w)), pic = document.createElement('canvas'); pic.width = gw; pic.height = gh;
  const xp = pic.getContext('2d', { willReadFrequently: true }), sc = gw / w;
  xp.setTransform(sc * t.k, 0, 0, sc * t.k, sc * t.x, sc * t.y); xp.lineWidth = Math.max(5, w * 0.01) * px; xp.fill(sg.s); xp.stroke(sg.bordo);
  const im = xp.getImageData(0, 0, gw, gh).data, celle = new Uint8Array(gw * gh); let tot = 0, tolte = 0;
  for (let i = 0; i < celle.length; i++) if (im[i * 4 + 3] > 90) { celle[i] = 1; tot++; }
  const R = Math.max(17, Math.min(w, hh) * 0.055), rg = R * sc;
  const g = { w, h: hh, fatto: false, fine: false, quota: 0 };
  function segna(X, Y) {
    const cx = X * sc, cy = Y * sc;
    for (let y = Math.max(0, Math.floor(cy - rg)); y <= Math.min(gh - 1, cy + rg); y++) for (let x = Math.max(0, Math.floor(cx - rg)); x <= Math.min(gw - 1, cx + rg); x++) { const i = y * gw + x; if (celle[i] && (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= rg * rg) { celle[i] = 0; tolte++; } }
  }
  const tr = []; let raf = 0, tVib = 0;
  const xt = ct.getContext('2d');
  const anima = () => {
    raf = 0; if (g.fine) return;
    xt.clearRect(0, 0, w, hh);
    for (let i = tr.length - 1; i >= 0; i--) { const p = tr[i]; p.x += p.vx; p.y += p.vy; p.vy += 0.34; p.vx *= 0.985; p.a += p.va; p.v -= p.d; if (p.v <= 0 || p.y > hh + 20) tr.splice(i, 1); }
    tr.forEach((p) => { xt.globalAlpha = Math.min(1, p.v * 2); xt.fillStyle = p.c; const s = Math.sin(p.a), l = p.s; xt.fillRect(p.x - l / 2, p.y - (l * Math.abs(s)) / 2, l, Math.max(0.8, l * Math.abs(s))); });
    xt.globalAlpha = 1;
    if (tr.length) raf = requestAnimationFrame(anima);
  };
  const COL = ['#f8e6b6', '#e2bd6c', '#c39a4a', '#8f6b2a'];
  const truciolo = (x, y, f, col, d = 0.022) => { if (tr.length > 220) return; const an = Math.random() * 6.3; tr.push({ x, y, vx: Math.cos(an) * f, vy: Math.sin(an) * f - f * 0.6, a: Math.random() * 6, va: (Math.random() - 0.5) * 0.5, s: 2 + Math.random() * 4.5, c: col[(Math.random() * col.length) | 0], v: 1, d }); if (!raf) raf = requestAnimationFrame(anima); };
  g.scoppia = () => { if (movimentoRidotto()) return; const col = ['#ffffff', '#f8e6b6', ...tinte(a)]; for (let i = 0; i < 130; i++) truciolo(w / 2 + (Math.random() - 0.5) * w * 0.3, hh / 2, 3 + Math.random() * 9, col, 0.012); };
  let ult = null;
  const gratta = (p0, p1) => {
    xl.globalCompositeOperation = 'destination-out'; xl.lineCap = 'round'; xl.lineWidth = R * 2; xl.strokeStyle = '#000'; xl.fillStyle = '#000';
    xl.beginPath(); xl.moveTo(p0[0], p0[1]); xl.lineTo(p1[0] + 0.01, p1[1]); xl.stroke();
    const d = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), n = Math.max(1, Math.ceil(d / (R * 0.5)));
    for (let i = 1; i <= n; i++) {
      const X = p0[0] + ((p1[0] - p0[0]) * i) / n, Y = p0[1] + ((p1[1] - p0[1]) * i) / n; segna(X, Y);
      // orlo strappato, come la lamina vera
      for (let j = 0; j < 3; j++) { const an = Math.random() * 6.3, l = 2 + Math.random() * 5; xl.fillRect(X + Math.cos(an) * R * 1.02 - l / 2, Y + Math.sin(an) * R * 1.02 - l / 2, l, l); }
    }
    if (d > 1) { truciolo(p1[0], p1[1], 2.2, COL); if (Math.random() < 0.6) truciolo(p1[0], p1[1], 3, COL); }
    g.quota = tolte / Math.max(1, tot); barra.style.width = Math.min(100, (g.quota / SOGLIA) * 100) + '%';
    const ora = performance.now(); if (d > 1 && ora - tVib > 45) { tVib = ora; vibra(6); }
    if (audio) { audio.f.frequency.value = 2600 + limita(d, 0, 40) * 55; volume(limita(d / 90, 0.02, 0.16)); clearTimeout(g.zitto); g.zitto = setTimeout(() => volume(0), 90); }
    if (g.quota >= SOGLIA) rivela();
  };
  let ret = null;
  const punto = (e) => [e.clientX - ret.left, e.clientY - ret.top];
  tela.onpointerdown = (e) => { if (g.fatto) return; e.preventDefault(); ret = tela.getBoundingClientRect(); try { tela.setPointerCapture(e.pointerId); } catch (er) { /* già finito */ } fruscio(); ult = punto(e); gratta(ult, ult); };
  tela.onpointermove = (e) => { if (g.fatto || !ult) return; const l = e.getCoalescedEvents ? e.getCoalescedEvents() : []; (l.length ? l : [e]).forEach((ev) => { if (g.fatto) return; const p = punto(ev); if (Math.hypot(p[0] - ult[0], p[1] - ult[1]) < 1.5) return; gratta(ult, p); ult = p; }); };
  tela.onpointerup = tela.onpointercancel = () => { ult = null; volume(0); };
  return g;
}
