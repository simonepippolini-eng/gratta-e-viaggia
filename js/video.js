// Video: la grattata da condividere e il giro della mappa per la cornice.
import { LOC, dico, tx } from './lingua.js';
import { oggi, dataLunga, scarica, pausa, percTesto, plurale, nomeFilePulito, limita } from './base.js';
import { h, metti, bottone, apriFoglio, avviso } from './fogli.js';
import { info, CONTINENTI, caricaRegioni, regioniDi, infoRegione } from './geo.js';
import { dati, statistiche, aspettoPaese, aspettoRegione, volteDi, volteR, ultimaPaese, ultimaRegione, postiDi, regioneDiPosto, compagniIn, vistaR, titoloMappa } from './dati.js';
import { tinte, sfumatura, METALLI, PLATINO, tesseraOro, caso } from './metalli.js';
import { sagoma, adatta, disegnaMetallo } from './grattata.js';
import { nomeRegione } from './nomi.js';
import { ScenaMondo } from './scene.js';
import { finta, disegnaScena, TIT, SANS, caratteriPronti, scriviIn } from './tela.js';
import { preparaDettagli, script } from './poster.js';
import { elenco } from './base.js';

// ---------- Codifica ----------
async function h264(w, hh, fps, qualita) {
  if (!window.VideoEncoder) return null;
  for (const codec of ['avc1.640028', 'avc1.4d0028', 'avc1.640032', 'avc1.42002a']) { try { const r = await VideoEncoder.isConfigSupported({ codec, width: w, height: hh, bitrate: Math.round(w * hh * fps * qualita), framerate: fps, avc: { format: 'avc' } }); if (r.supported) return r.config; } catch (e) { /* provo il prossimo */ } }
  return null;
}
const ANNULLATO = 'annullato';

// musica: { traccia, AUDIO, AUDIO_META, flusso } da musica.js, se il video ha l'audio
export async function codifica(scena, durata, passo, nome, annulla = () => false, { musica = null, qualita = 0.13 } = {}) {
  const fps = 30, w = scena.canvas.width, hh = scena.canvas.height, conf = await h264(w, hh, fps, qualita);
  if (conf) {
    const M = await script('lib/mp4.js', 'GV4'), mux = new M.Muxer({ target: new M.ArrayBufferTarget(), video: { codec: 'avc', width: w, height: hh, frameRate: fps }, ...(musica ? { audio: musica.AUDIO } : {}), fastStart: 'in-memory' }), note = musica ? await musica.traccia(durata) : [];
    let suonate = 0; const suona = (t) => { while (suonate < note.length && note[suonate].t <= t) { const q = note[suonate++]; mux.addAudioChunkRaw(q.dati, 'key', q.t, q.d, musica.AUDIO_META); } };
    let errore = null; const enc = new VideoEncoder({ output: (c, m) => mux.addVideoChunk(c, m), error: (e) => { errore = e; } }), tot = Math.round(durata * fps); enc.configure(conf);
    try {
      for (let i = 0; i < tot; i++) {
        if (errore) throw errore; if (annulla()) throw new Error(ANNULLATO);
        if (scena.attendi) await scena.attendi(i / fps); scena.disegna(i / fps); suona((i * 1e6) / fps);
        const f = new VideoFrame(scena.canvas, { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) }); enc.encode(f, { keyFrame: i % 60 === 0 }); f.close();
        while (enc.encodeQueueSize > 6) await pausa(4);
        if (i % 4 === 0) { passo(i / tot); await pausa(0); }
      }
      await enc.flush(); if (errore) throw errore; suona(Infinity);
    } finally { if (enc.state !== 'closed') enc.close(); }
    mux.finalize(); passo(1);
    return new File([mux.target.buffer], nome + '.mp4', { type: 'video/mp4' });
  }
  // browser senza codificatore: registra in tempo reale
  if (!window.MediaRecorder || !scena.canvas.captureStream) throw new Error('questo browser non sa creare video');
  const tipo = (musica ? ['video/mp4', 'video/webm'] : ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']).find((t) => MediaRecorder.isTypeSupported(t)); if (!tipo) throw new Error('questo browser non sa creare video');
  scena.disegna(0);
  const fl = scena.canvas.captureStream(fps), voce = musica ? await musica.flusso(durata) : null; if (voce) fl.addTrack(voce.traccia);
  const rec = new MediaRecorder(fl, { mimeType: tipo, videoBitsPerSecond: Math.round(w * hh * 4) }), pezzi = []; rec.ondataavailable = (e) => { if (e.data.size) pezzi.push(e.data); };
  const fine = new Promise((ok) => { rec.onstop = ok; }); rec.start(500); if (voce) voce.parti(); const t0 = performance.now(); let via = false;
  await new Promise((ok) => { const f = () => { const t = (performance.now() - t0) / 1000; if (annulla()) { via = true; ok(); return; } scena.disegna(Math.min(t, durata)); passo(Math.min(1, t / durata)); if (t < durata) requestAnimationFrame(f); else ok(); }; requestAnimationFrame(f); });
  rec.stop(); await fine; if (voce) voce.ferma(); fl.getTracks().forEach((t) => t.stop()); if (via) throw new Error(ANNULLATO);
  const mp4 = tipo.startsWith('video/mp4'); return new File(pezzi, `${nome}.${mp4 ? 'mp4' : 'webm'}`, { type: mp4 ? 'video/mp4' : 'video/webm' });
}
// WebM con sfondo trasparente: colore e trasparenza sono due video gemelli dentro lo stesso file
async function codificaAlfa(scena, durata, passo, nome, annulla) {
  if (!window.VideoEncoder) throw new Error('questo browser non sa creare video trasparenti: prova con Chrome');
  const W = await script('lib/webm.js', 'GVW'), fps = 30, w = scena.canvas.width, hh = scena.canvas.height; let codec = null;
  for (const c of ['vp09.00.10.08', 'vp8']) { try { if ((await VideoEncoder.isConfigSupported({ codec: c, width: w, height: hh, bitrate: 8e6, framerate: fps })).supported) { codec = c; break; } } catch (e) { /* provo il prossimo */ } }
  if (!codec) throw new Error('questo browser non sa creare video WebM');
  const t = () => { const c = document.createElement('canvas'); c.width = w; c.height = hh; return c; }, cC = t(), cA = t(), cM = t(), xC = cC.getContext('2d'), xA = cA.getContext('2d'), xM = cM.getContext('2d'), col = [], alf = [];
  let errore = null; const eC = new VideoEncoder({ output: (ch, meta) => col.push({ ch, meta }), error: (e) => { errore = e; } }), eA = new VideoEncoder({ output: (ch) => alf.push(ch), error: (e) => { errore = e; } });
  eC.configure({ codec, width: w, height: hh, bitrate: 8e6, framerate: fps }); eA.configure({ codec, width: w, height: hh, bitrate: 3e6, framerate: fps });
  const tot = Math.round(durata * fps);
  try {
    for (let i = 0; i < tot; i++) {
      if (errore) throw errore; if (annulla()) throw new Error(ANNULLATO);
      scena.disegna(i / fps); const s = scena.canvas;
      xC.globalCompositeOperation = 'copy'; xC.drawImage(s, 0, 0); xC.globalCompositeOperation = 'source-over'; for (let k = 0; k < 4; k++) xC.drawImage(cC, 0, 0); // i bordi sfumati tengono il loro colore pieno
      xC.globalCompositeOperation = 'destination-over'; xC.fillStyle = '#000'; xC.fillRect(0, 0, w, hh);
      xM.globalCompositeOperation = 'source-over'; xM.fillStyle = '#fff'; xM.fillRect(0, 0, w, hh); xM.globalCompositeOperation = 'destination-in'; xM.drawImage(s, 0, 0);
      xA.fillStyle = '#000'; xA.fillRect(0, 0, w, hh); xA.drawImage(cM, 0, 0);
      const o = { timestamp: Math.round((i * 1e6) / fps), duration: Math.round(1e6 / fps) }, f1 = new VideoFrame(cC, o), f2 = new VideoFrame(cA, o), kf = { keyFrame: i % 60 === 0 }; eC.encode(f1, kf); eA.encode(f2, kf); f1.close(); f2.close();
      while (eC.encodeQueueSize > 4 || eA.encodeQueueSize > 4) await pausa(4);
      if (i % 4 === 0) { passo((i / tot) * 0.97); await pausa(0); }
    }
    await eC.flush(); await eA.flush(); if (errore) throw errore;
  } finally { [eC, eA].forEach((e) => { if (e.state !== 'closed') e.close(); }); }
  const mux = new W.Muxer({ target: new W.ArrayBufferTarget(), video: { codec: codec === 'vp8' ? 'V_VP8' : 'V_VP9', width: w, height: hh, frameRate: fps, alpha: true } }), per = new Map(alf.map((a) => [a.timestamp, a]));
  for (const { ch, meta } of col) { const a = per.get(ch.timestamp), d = new Uint8Array(ch.byteLength); ch.copyTo(d); const m = { ...(meta || {}) }; if (a) { m.alphaSideData = new Uint8Array(a.byteLength); a.copyTo(m.alphaSideData); } mux.addVideoChunkRaw(d, ch.type, ch.timestamp, m); }
  mux.finalize(); passo(1); return new File([mux.target.buffer], nome + '.webm', { type: 'video/webm' });
}

// ---------- La grattata ----------
const marchio = new Image(); marchio.src = 'marchio.svg';
const facile = (v) => 1 - (1 - limita(v, 0, 1)) ** 3;
export function scenaGrattata(w, hh, { k, r }, { sfondo = 'tema', foto = null } = {}) {
  const m = info(k), a = r ? aspettoRegione(r) : aspettoPaese(k), n = r ? volteR(r) : volteDi(k), st = statistiche(), data = r ? ultimaRegione(r) : k === dati.casa ? dati.paesi[k].data : ultimaPaese(k);
  const posti = postiDi(k).filter((p) => !r || regioneDiPosto(p) === r).sort((p, q) => String(q.data).localeCompare(String(p.data))).slice(0, 3), con = r ? [] : compagniIn(k).slice(0, 3).map((q) => q.nome), rs = regioniDi(k) || [];
  const nome = r ? nomeRegione(r) : m.n, sopra = r ? m.n : CONTINENTI[m.c] || '', num = r ? tx`${rs.filter((g) => vistaR(g.key)).length} regioni su ${rs.length}` : tx`${plurale(st.paesi, 'paese', 'paesi')}, ${percTesto(st.perc)} del mondo`;
  const c = document.createElement('canvas'); c.width = w; c.height = hh; const x = c.getContext('2d'), U = Math.min(w / 100, hh / 178), S = Math.round(Math.min(w * 0.88, hh * 0.44)), ox = (w - S) / 2, oy = hh * 0.475 - S / 2;
  const sg = sagoma({ k, r }), t0 = adatta(sg, S, S, 0.86), libero = sfondo === 'foto' || sfondo === 'trasparente';
  const met = document.createElement('canvas'); met.width = met.height = S; disegnaMetallo(met.getContext('2d'), sg, t0, a, 1);
  const lam = document.createElement('canvas'); lam.width = lam.height = S; const lx = lam.getContext('2d'), px = 1 / t0.k;
  lx.setTransform(t0.k, 0, 0, t0.k, t0.x, t0.y); const pat = lx.createPattern(tesseraOro(), 'repeat'); pat.setTransform(new DOMMatrix().scale(0.9 * px)); lx.fillStyle = pat; lx.fill(sg.s); lx.lineJoin = 'round'; lx.lineWidth = Math.max(5, S * 0.011) * px; lx.strokeStyle = pat; lx.stroke(sg.bordo); lx.setTransform(1, 0, 0, 1, 0, 0); lx.globalCompositeOperation = 'destination-out'; lx.lineCap = 'round';
  const bx = [sg.o.r[0] * t0.k + t0.x, sg.o.r[1] * t0.k + t0.y, sg.o.r[2] * t0.k + t0.x, sg.o.r[3] * t0.k + t0.y], pt = []; for (let i = 0; i <= 6; i++) { const y = bx[1] + ((bx[3] - bx[1]) * (i + 0.2)) / 6.4; pt.push([i % 2 ? bx[2] : bx[0], y], [i % 2 ? bx[0] : bx[2], y + (bx[3] - bx[1]) * 0.06]); }
  const lun = [0]; for (let i = 1; i < pt.length; i++) lun.push(lun[i - 1] + Math.hypot(pt[i][0] - pt[i - 1][0], pt[i][1] - pt[i - 1][1]));
  const lungo = (d) => { let i = 1; while (i < lun.length - 1 && lun[i] < d) i++; const t = (d - lun[i - 1]) / Math.max(1, lun[i] - lun[i - 1]); return [pt[i - 1][0] + (pt[i][0] - pt[i - 1][0]) * t, pt[i - 1][1] + (pt[i][1] - pt[i - 1][1]) * t]; };
  const spilli = posti.map((p) => { const q = sg.proj.p(p.lon, p.lat); return { p, x: q[0] * t0.k + t0.x, y: q[1] * t0.k + t0.y }; }).filter((q) => q.x > 0 && q.x < S && q.y > 0 && q.y < S), rnd = caso(7), tr = []; let prima = null, tp = 0, scoppio = false; const T1 = 0.6, T2 = 3.3, T3 = 4, tn = tinte(a);
  const testo = (t, y, peso, s, fam, col, al = 1) => { t = dico(t); x.save(); x.globalAlpha *= al; if (libero) { x.shadowColor = 'rgba(0,0,0,.75)'; x.shadowBlur = U * 1.6; x.shadowOffsetY = U * 0.2; } x.fillStyle = col; scriviIn(x, t, w / 2, y, w * 0.9, peso, s, fam, 'center'); x.restore(); };
  const gf = x.createRadialGradient(w / 2, hh * 0.47, 0, w / 2, hh * 0.47, Math.max(w, hh) * 0.72); gf.addColorStop(0, '#24262c'); gf.addColorStop(1, '#050506');
  function disegna(t) {
    const dt = Math.max(0, t - tp); tp = t; x.setTransform(1, 0, 0, 1, 0, 0); x.globalAlpha = 1;
    if (sfondo === 'trasparente') x.clearRect(0, 0, w, hh); else if (foto) { const z = 1 + 0.07 * Math.min(1, t / 8), s = Math.max(w / foto.width, hh / foto.height) * z; x.drawImage(foto, (w - foto.width * s) / 2, (hh - foto.height * s) / 2, foto.width * s, foto.height * s); const v = x.createLinearGradient(0, 0, 0, hh); [[0, 0.62], [0.28, 0.15], [0.62, 0.2], [1, 0.8]].forEach(([o, q]) => v.addColorStop(o, `rgba(0,0,0,${q})`)); x.fillStyle = v; x.fillRect(0, 0, w, hh); } else { x.fillStyle = gf; x.fillRect(0, 0, w, hh); }
    const ing = facile(t / T1); x.globalAlpha = Math.min(1, t / 0.45);
    if (marchio.complete && marchio.naturalWidth) { const l = U * 9; x.drawImage(marchio, w / 2 - l / 2, hh * 0.045, l, l); }
    testo(`${m.f ? m.f + ' ' : ''}${nome}`, hh * 0.045 + U * 19, 600, U * 8.4, TIT, '#f6efe0'); testo(sopra, hh * 0.045 + U * 24.5, 400, U * 3.3, SANS, libero ? '#eceae4' : '#aeaba4'); x.globalAlpha = 1;
    x.save(); const sc = 0.93 + 0.07 * ing + 0.012 * Math.sin(Math.max(0, t - T3) * 1.6); x.translate(w / 2, oy + S / 2); x.scale(sc, sc); x.translate(-S / 2, -S / 2); x.globalAlpha = ing; x.drawImage(met, 0, 0); x.globalAlpha = 1;
    if (t > T3) { const v = ((t - T3 - 0.3) % 3) / 3; if (v > 0) { x.save(); const X = -S * 0.4 + S * 1.8 * v, g = x.createLinearGradient(X - S * 0.16, 0, X + S * 0.16, S); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.transform(t0.k, 0, 0, t0.k, t0.x, t0.y); x.clip(sg.s); x.transform(1 / t0.k, 0, 0, 1 / t0.k, -t0.x / t0.k, -t0.y / t0.k); x.fillStyle = g; x.fillRect(0, 0, S, S); x.restore(); } }
    if (t >= T1 && t <= T2 + 0.05) { const p = lungo(lun[lun.length - 1] * limita((t - T1) / (T2 - T1), 0, 1)); lx.lineWidth = S * 0.145; lx.beginPath(); lx.moveTo(...(prima || p)); lx.lineTo(p[0] + 0.01, p[1]); lx.stroke(); for (let i = 0; i < 5; i++) { const an = rnd() * 6.3; lx.fillRect(p[0] + Math.cos(an) * S * 0.074, p[1] + Math.sin(an) * S * 0.074, S * 0.012 * rnd(), S * 0.012 * rnd()); } prima = p; for (let i = 0; i < 7; i++) tr.push({ x: p[0], y: p[1], vx: (rnd() - 0.5) * S * 0.9, vy: -rnd() * S * 0.7, v: 0.7 + rnd() * 0.7, s: S * (0.005 + rnd() * 0.009), a: rnd() * 6, c: ['#f8e6b6', '#e2bd6c', '#c39a4a'][(rnd() * 3) | 0] }); }
    const al = t < T2 ? 1 : 1 - facile((t - T2) / (T3 - T2)); if (al > 0.01) { x.globalAlpha = ing * al; x.drawImage(lam, 0, 0); x.globalAlpha = 1; }
    if (t >= T2 && !scoppio) { scoppio = true; for (let i = 0; i < 170; i++) { const an = rnd() * 6.3, v = S * (0.4 + rnd() * 1.3); tr.push({ x: (bx[0] + bx[2]) / 2, y: (bx[1] + bx[3]) / 2, vx: Math.cos(an) * v, vy: Math.sin(an) * v - S * 0.2, v: 1 + rnd() * 0.8, s: S * (0.006 + rnd() * 0.013), a: rnd() * 6, c: ['#f8e6b6', '#e2bd6c', '#ffffff', tn[1]][i % 4] }); } }
    const et = []; spilli.forEach((q, i) => { const v = (t - T3 - 0.2 - i * 0.18) / 0.4; if (v <= 0) return; const z = facile(v); x.beginPath(); x.arc(q.x, q.y, S * 0.017 * z, 0, 7); x.fillStyle = '#0b0c0f'; x.fill(); x.beginPath(); x.arc(q.x, q.y, S * 0.011 * z, 0, 7); x.fillStyle = '#ffd76f'; x.fill(); if (et.some((e) => Math.hypot(e[0] - q.x, e[1] - q.y) < U * 10)) return; et.push([q.x, q.y]); x.save(); x.globalAlpha = limita(v, 0, 1); x.font = `600 ${U * 2.8}px ${SANS}`; const lw = x.measureText(q.p.nome).width, sx = q.x + S * 0.03 + lw > S; x.textAlign = sx ? 'right' : 'left'; x.lineJoin = 'round'; x.lineWidth = U * 0.8; x.strokeStyle = 'rgba(8,9,12,.8)'; const X = q.x + (sx ? -1 : 1) * S * 0.028; x.strokeText(q.p.nome, X, q.y + U); x.fillStyle = '#fff'; x.fillText(q.p.nome, X, q.y + U); x.restore(); });
    if (t >= T1 - 0.2 && t <= T2 + 0.15) { const [X, Y] = lungo(lun[lun.length - 1] * limita((t - T1) / (T2 - T1), 0, 1)), R = S * 0.064; x.save(); x.globalAlpha = Math.max(0, Math.min(1, (t - T1 + 0.2) / 0.2, (T2 + 0.15 - t) / 0.15)); x.shadowColor = 'rgba(0,0,0,.6)'; x.shadowBlur = R * 0.6; x.shadowOffsetY = R * 0.2; const g = x.createRadialGradient(X - R * 0.35, Y - R * 0.35, R * 0.1, X, Y, R); g.addColorStop(0, '#fffbe9'); g.addColorStop(0.4, '#f5dd9c'); g.addColorStop(0.75, '#d3a753'); g.addColorStop(1, '#8f6b2a'); x.beginPath(); x.arc(X, Y, R, 0, 7); x.fillStyle = g; x.fill(); x.shadowColor = 'transparent'; x.lineWidth = R * 0.1; x.strokeStyle = 'rgba(120,86,28,.6)'; x.beginPath(); x.arc(X, Y, R * 0.78, 0, 7); x.stroke(); x.restore(); }
    tr.forEach((p) => { p.vy += S * 1.6 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.v -= dt; p.a += dt * 9; }); for (let i = tr.length - 1; i >= 0; i--) if (tr[i].v <= 0) tr.splice(i, 1);
    tr.forEach((p) => { x.globalAlpha = limita(p.v, 0, 1); x.fillStyle = p.c; const s = Math.abs(Math.sin(p.a)); x.fillRect(p.x, p.y, p.s, Math.max(1, p.s * s)); }); x.restore(); x.globalAlpha = 1;
    const riga = (i) => limita((t - T3 - 0.1 - i * 0.25) / 0.45, 0, 1), yb = oy + S + U * 9;
    if (data) testo(dataLunga(data), yb, 500, U * 5.4, TIT, '#f8e6b6', riga(0));
    const sotto = [posti.length ? elenco(posti.map((p) => p.nome)) : '', con.length ? dico('Con ') + elenco(con) : ''].filter(Boolean); sotto.forEach((s, i) => testo(s, yb + U * (6.4 + i * 5), 500, U * 3.5, SANS, '#f3f1ec', riga(1 + i)));
    const y2 = yb + U * (6.4 + Math.max(1, sotto.length) * 5) + U; if (riga(2) > 0) { x.save(); x.globalAlpha = riga(2); const e = `${dico(METALLI[a.liv].nome)}${a.liv === PLATINO ? dico(', paese masterato') : ''}: ${n === 1 ? dico('prima visita') : n + dico(' visite')}`; x.font = `600 ${U * 3.1}px ${SANS}`; const l = x.measureText(e).width + U * 10, X = (w - l) / 2; x.beginPath(); if (x.roundRect) x.roundRect(X, y2, l, U * 7, U * 3.5); else x.rect(X, y2, l, U * 7); x.fillStyle = 'rgba(19,20,23,.92)'; x.fill(); x.beginPath(); x.arc(X + U * 4, y2 + U * 3.5, U * 1.8, 0, 7); x.fillStyle = sfumatura(x, [X + U * 2, y2 + U * 1.5, X + U * 6, y2 + U * 5.5], a); x.fill(); x.fillStyle = '#f3f1ec'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(e, X + U * 7, y2 + U * 3.7); x.restore(); }
    testo(num, y2 + U * 12.5, 400, U * 2.9, SANS, libero ? '#eceae4' : '#aeaba4', riga(3)); x.textBaseline = 'alphabetic'; x.textAlign = 'left';
  }
  return { canvas: c, disegna, durata: 8 };
}
const puoMandare = (f) => { try { return !!(f && navigator.canShare && navigator.canShare({ files: [f] })); } catch (e) { return false; } };
async function mandaFile(f) { try { await navigator.share({ files: [f] }); } catch (e) { if (!(e && e.name === 'AbortError')) scarica(f); } }
export async function apriVideoGrattata({ k, r }) {
  await Promise.all([caricaRegioni(k), caratteriPronti(), marchio.decode().catch(() => null)]); if (r && !infoRegione(r)) return;
  const nome = r ? nomeRegione(r) : info(k).n; let form = '1080x1920', sfondo = 'tema', foto = null, turno = 0, file = null;
  apriFoglio({ nome: 'video', titolo: 'Video da condividere', sotto: nome, vivo: false, alChiudere: () => { turno++; }, corpo: (c, f) => {
    const box = h('div.anteprima'), barra = h('i', { style: 'width:0' }), st = h('p.piccolo-testo', { role: 'status', style: 'margin-top:8px' }), az = h('div.righe-bottoni'), cf = h('input', { type: 'file', accept: 'image/*', hidden: true, onchange: async (e) => { const q = e.target.files[0]; e.target.value = ''; if (!q) return; try { foto = await createImageBitmap(q, { imageOrientation: 'from-image' }); genera(); } catch (er) { avviso('Questa foto non si apre su questo browser'); } } });
    const genera = async () => {
      const mio = ++turno, via = () => mio !== turno || f.chiuso, [w, hh] = form.split('x').map(Number); file = null; az.replaceChildren(); barra.style.width = '0'; box.classList.toggle('scacchi', sfondo.startsWith('trasparente'));
      if (sfondo === 'foto' && !foto) { box.replaceChildren(bottone('.secondario', 'foto', 'Scegli la foto', () => cf.click())); st.textContent = dico('La grattata va sopra la foto che scegli.'); return; }
      const fermo = sfondo === 'trasparente-png', base = `gratta-e-viaggia-${nomeFilePulito(nome)}-${oggi()}`;
      box.replaceChildren(h('p.piccolo-testo', { style: 'padding:40px 20px;text-align:center' }, fermo ? 'Preparo l\'adesivo…' : 'Creo il video…')); st.textContent = '';
      try {
        const s = scenaGrattata(w, hh, { k, r }, { sfondo: sfondo.startsWith('trasparente') ? 'trasparente' : sfondo, foto: sfondo === 'foto' ? foto : null });
        if (fermo) { s.disegna(0); s.disegna(20); s.disegna(7); file = new File([await new Promise((ok) => s.canvas.toBlob(ok, 'image/png'))], base + '.png', { type: 'image/png' }); }
        else file = await (sfondo === 'trasparente' ? codificaAlfa : codifica)(s, s.durata, (p) => { if (!via()) { barra.style.width = p * 100 + '%'; st.textContent = `${Math.round(p * 100)}%`; } }, base, via);
        if (via()) return;
        const u = URL.createObjectURL(file); box.replaceChildren(fermo ? h('img', { src: u, alt: 'Adesivo pronto' }) : h('video', { src: u, autoplay: true, loop: true, muted: true, playsInline: true, controls: true })); barra.style.width = '100%';
        st.textContent = dico(fermo ? 'Incollalo sopra una foto nelle storie.' : sfondo === 'trasparente' ? 'Video WebM con lo sfondo trasparente, da montare sopra un tuo video. Instagram e iPhone non leggono la trasparenza.' : 'Pronto per storie, reel e chat.');
        metti(az, [puoMandare(file) ? bottone('.primario', 'condividi', 'Condividi', () => mandaFile(file)) : null, bottone(puoMandare(file) ? '.secondario' : '.primario', 'scarica', fermo ? 'Scarica l\'adesivo' : 'Scarica il video', () => scarica(file)), fermo && navigator.clipboard && window.ClipboardItem ? bottone('.secondario', 'copia', 'Copia', async () => { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': file })]); avviso('Adesivo copiato'); } catch (e) { avviso('Non riesco a copiarlo: usa Condividi o Scarica'); } }) : null]);
      } catch (e) { if (!via() && e.message !== ANNULLATO) { box.replaceChildren(h('p.piccolo-testo', { style: 'padding:40px 20px;text-align:center' }, dico('Il video non è riuscito: ') + (e.message || e))); st.textContent = ''; } }
    };
    const sel = (v, voci, fai) => { const s = h('select', { onchange: (e) => { fai(e.target.value); genera(); } }, voci.map(([a, b]) => h('option', { value: a }, b))); s.value = v; return s; };
    metti(c, [cf, box, h('div.barretta', { style: 'margin-top:12px' }, barra), st, az, h('div.due', h('label.campo', h('span', 'Formato'), sel(form, [['1080x1920', 'Storia o reel'], ['1080x1350', 'Post'], ['1080x1080', 'Quadrato']], (v) => { form = v; })), h('label.campo', h('span', 'Sfondo'), sel(sfondo, [['tema', 'Scuro'], ['foto', 'Una tua foto'], ['trasparente', 'Trasparente, video'], ['trasparente-png', 'Trasparente, adesivo']], (v) => { sfondo = v; })))]);
    genera();
  } });
}

// ---------- Il giro della mappa ----------
export async function scenaGiro(w, hh, durata) {
  await preparaDettagli();
  const c = document.createElement('canvas'); c.width = w; c.height = hh; const x = c.getContext('2d'), scala = Math.min(w, hh) / 560, area = { x: 0, y: 0, w, h: hh }, W = w / scala, H = hh / scala, s = new ScenaMondo(), u = Math.min(w, hh) / 100; s.spazioScritte = 9000;
  const inq = (r, maxK, aria) => { const k = Math.min(maxK, aria * Math.min(W / Math.max(1e-6, r[2] - r[0]), H / Math.max(1e-6, r[3] - r[1]))); return [(r[0] + r[2]) / 2, (r[1] + r[3]) / 2, k]; };
  const tappe = dati.posti.filter((p) => !(p.data > oggi())).sort((a, b) => String(b.data).localeCompare(String(a.data))).map((p) => { const q = s.proj.p(p.lon, p.lat); return { d: p.data, v: [q[0], q[1], 7], t: `${info(p.paese).f} ${p.nome}`, s: [info(p.paese).n, dataLunga(p.data)].filter(Boolean).join(', ') }; });
  const con = new Set(dati.posti.map((p) => p.paese)); Object.keys(dati.paesi).filter((k) => !con.has(k)).forEach((k) => tappe.push({ d: ultimaPaese(k), v: inq(s.riquadro(k), 5, 0.5), t: `${info(k).f} ${info(k).n}`, s: dataLunga(dati.paesi[k].data) }));
  tappe.sort((a, b) => String(b.d).localeCompare(String(a.d)));
  const VOLO = 1.5, SOSTA = 2, INI = 1.6, FINE = 1.5, n = limita(Math.floor((durata - INI - FINE - VOLO) / (VOLO + SOSTA)), 0, tappe.length), sc = tappe.slice(0, n).reverse(), mondo = inq(s.limiti, 9, 0.98), cop = [{ a: 0, b: INI, da: mondo, al: mondo }]; let t = INI, da = mondo;
  sc.forEach((q) => { cop.push({ a: t, b: t + VOLO, da, al: q.v }, { a: t + VOLO, b: t + VOLO + SOSTA, da: q.v, al: q.v, q }); t += VOLO + SOSTA; da = q.v; }); if (sc.length) { cop.push({ a: t, b: t + VOLO, da, al: mondo }); t += VOLO; } cop.push({ a: t, b: Math.max(durata, t + 0.5), da: mondo, al: mondo });
  let segno = null; const st = statistiche(), piede = [plurale(st.paesi, 'paese', 'paesi'), tx`${percTesto(st.perc)} del mondo`, plurale(st.posti, 'posto', 'posti')].join(', ');
  const cart = (tt, ss, X, Y, al, destra) => { x.save(); x.globalAlpha = al; x.font = `500 ${u * 3.6}px ${TIT}`; const l = Math.min(w * 0.8, Math.max(x.measureText(tt).width, (x.font = `400 ${u * 2.5}px ${SANS}`, x.measureText(ss).width))) + u * 6, X0 = destra ? X - l : X; x.beginPath(); if (x.roundRect) x.roundRect(X0, Y, l, u * 12, u * 3); else x.rect(X0, Y, l, u * 12); x.fillStyle = 'rgba(19,20,23,.92)'; x.fill(); x.fillStyle = '#f3f1ec'; scriviIn(x, tt, X0 + u * 3, Y + u * 5.4, l - u * 6, 500, u * 3.6, TIT); x.fillStyle = '#e2bd6c'; scriviIn(x, ss, X0 + u * 3, Y + u * 9.4, l - u * 6, 400, u * 2.5, SANS); x.restore(); };
  return { canvas: c, tappe: sc.length, durata, disegna(tt) {
    const g = cop.find((q) => tt < q.b) || cop[cop.length - 1], v = limita((tt - g.a) / Math.max(0.01, g.b - g.a), 0, 1), e = v < 0.5 ? 4 * v ** 3 : 1 - (-2 * v + 2) ** 3 / 2, fermo = g.da === g.al;
    // in volo si allarga un po', come un aereo
    const l0 = Math.log(g.da[2]), l1 = Math.log(g.al[2]), dist = Math.hypot(g.da[0] - g.al[0], g.da[1] - g.al[1]) * Math.min(g.da[2], g.al[2]) / W, k = Math.max(mondo[2], Math.exp(l0 + (l1 - l0) * e - (fermo ? 0 : Math.sin(Math.PI * e) * Math.min(1.1, dist * 0.35)))), cx = g.da[0] + (g.al[0] - g.da[0]) * e, cy = g.da[1] + (g.al[1] - g.da[1]) * e;
    const m = finta(area, scala, { k, x: W / 2 - cx * k, y: H / 2 - cy * k }), nuovo = segno !== g; segno = g; x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = '#060607'; x.fillRect(0, 0, w, hh);
    if (!fermo && nuovo) { const z = g.al, mf = finta(area, scala, { k: z[2], x: W / 2 - z[0] * z[2], y: H / 2 - z[1] * z[2] }); s.prepara(mf); }
    s.muta = !fermo; disegnaScena(x, s, m, area, { veloce: !fermo, prepara: fermo && nuovo });
    if (g.q) cart(g.q.t, g.q.s, w - u * 4, u * 4, Math.min(1, v * 6, (1 - v) * 6), true); cart(titoloMappa(), piede, u * 4, hh - u * 16, 1);
  } };
}
export function apriVideoGiro() {
  let dur = 15, form = '1280x800', turno = 0;
  apriFoglio({ nome: 'video-giro', titolo: 'Video della mappa', vivo: false, alChiudere: () => { turno++; }, corpo: (c, f) => {
    const box = h('div', { hidden: true, class: 'anteprima' }), barra = h('i', { style: 'width:0' }), st = h('p.piccolo-testo', { role: 'status', style: 'margin-top:8px' }), az = h('div.righe-bottoni');
    const crea = async (e) => {
      const b = e.currentTarget, mio = ++turno, via = () => mio !== turno || f.chiuso; b.disabled = true; az.replaceChildren(b); box.hidden = true; st.textContent = dico('Preparo la mappa…');
      try {
        const [w, hh] = form.split('x').map(Number), s = await scenaGiro(w, hh, dur), file = await codifica(s, dur, (p) => { if (!via()) { barra.style.width = p * 100 + '%'; st.textContent = tx`Creo il video: ${Math.round(p * 100)}%`; } }, `gratta-e-viaggia-giro-${oggi()}`, via); if (via()) return;
        box.replaceChildren(h('video', { src: URL.createObjectURL(file), autoplay: true, loop: true, muted: true, playsInline: true, controls: true })); box.hidden = false; st.textContent = tx`Pronto: ${dur} secondi, ${(file.size / 1048576).toLocaleString(LOC, { maximumFractionDigits: 1 })} MB.`;
        az.replaceChildren(...[puoMandare(file) ? bottone('.primario', 'condividi', 'Manda alla cornice', () => mandaFile(file)) : null, bottone('.secondario', 'scarica', 'Scarica il video', () => scarica(file)), b].filter(Boolean));
      } catch (er) { if (!via() && er.message !== ANNULLATO) st.textContent = dico('Il video non è riuscito: ') + (er.message || er); } b.disabled = false;
    };
    const sel = (v, voci, fai) => { const s = h('select', { onchange: (e) => fai(e.target.value) }, voci.map(([a, b]) => h('option', { value: a }, b))); s.value = v; return s; };
    metti(az, [bottone('.primario', 'video', 'Crea il video', crea)]);
    metti(c, [h('p.testo', 'La mappa vola da un tuo posto all\'altro. Dal telefono puoi mandarla all\'app Frameo.'), h('div.due', h('label.campo', h('span', 'Durata'), sel('15', [['15', '15 secondi (Frameo gratis)'], ['30', '30 secondi'], ['60', '1 minuto'], ['120', '2 minuti (Frameo+)']], (v) => { dur = +v; })), h('label.campo', h('span', 'Formato'), sel(form, [['1280x800', 'Frameo 10,1″'], ['1920x1080', '16:9'], ['800x1280', 'Verticale']], (v) => { form = v; }))), box, h('div.barretta', { style: 'margin-top:14px' }, barra), st, az]);
  } });
}
