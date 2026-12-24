// La musica del riepilogo: «Giro del mondo», scritta per l'app, oppure il lettore di Spotify con una canzone scelta da chi guarda.
// Il brano va a 120 battiti: una battuta dura 2 secondi, come le schermate del riepilogo (sempre un numero pari di secondi).
import { h } from './fogli.js';
import { leggiLS, scriviLS, limita } from './base.js';

const SR = 48000, BATTUTA = 2, GIRO = [7, 47]; // da 7 a 47 s il brano si ripete senza stacchi
export const FINALE = 10; // il finale dura 10 secondi, come l'ultima schermata
const RIT = 1024 / SR;    // silenzio che la codifica AAC mette in testa
let ctx = null, suoni = null, grezzi = null;
const file = () => grezzi || (grezzi = Promise.all(['corpo', 'finale'].map(async (n) => { const r = await fetch(`musica/${n}.aac`); if (!r.ok) throw new Error('musica'); return r.arrayBuffer(); })).catch((e) => { grezzi = null; throw e; }));
function contesto() { if (!ctx) { const A = window.AudioContext || window.webkitAudioContext; if (A) ctx = new A(); } return ctx; }
const leggi = async () => suoni || (suoni = await Promise.all((await file()).map((b) => ctx.decodeAudioData(b.slice(0)))));

export const muto = () => leggiLS('gev.muto', false);
// Da chiamare subito, dentro il tocco: alcuni telefoni fanno partire l'audio solo così
export function suonatore() {
  const c = contesto(); if (!c) return null;
  if (c.state !== 'running') c.resume().catch(() => {});
  const g = c.createGain(); g.gain.value = muto() ? 0 : 1; g.connect(c.destination);
  let corpo = null, fine = null, zero = 0, chiuso = false;
  const nodo = (b) => { const s = c.createBufferSource(), v = c.createGain(); s.buffer = b; s.connect(v); v.connect(g); return { s, v }; };
  const smorza = (n, t, d = 0.12) => { if (!n) return; n.v.gain.setValueAtTime(1, t); n.v.gain.linearRampToValueAtTime(0, t + d); n.s.stop(t + d + 0.02); };
  const o = {
    pronto: false,
    async prepara() { await leggi(); o.pronto = !chiuso; return o.pronto; },
    parti(pos = 0) {
      if (!o.pronto || chiuso) return; o.zitto(); const t = c.currentTime + 0.03; pos = pos < GIRO[1] ? pos : GIRO[0] + ((pos - GIRO[0]) % (GIRO[1] - GIRO[0]));
      corpo = nodo(suoni[0]); corpo.s.loop = true; corpo.s.loopStart = GIRO[0] + RIT; corpo.s.loopEnd = GIRO[1] + RIT; corpo.s.start(t, pos + RIT); zero = t - pos;
    },
    finale() { // entra sulla prossima battuta; se siamo appena oltre, recupera il ritardo
      if (!corpo || chiuso) return; const ora = c.currentTime + 0.01, t = zero + Math.ceil((ora - zero - 0.15) / BATTUTA) * BATTUTA, q = Math.max(t, ora);
      fine = nodo(suoni[1]); fine.s.start(q, RIT + Math.max(0, ora - t)); smorza(corpo, q); corpo = null;
    },
    zitto() { const t = c.currentTime; smorza(corpo, t); smorza(fine, t); corpo = fine = null; },
    muto(v) { scriviLS('gev.muto', v); g.gain.setTargetAtTime(v ? 0 : 1, c.currentTime, 0.04); },
    pausa(v) { if (v) c.suspend().catch(() => {}); else if (!chiuso) c.resume().catch(() => {}); },
    get inFinale() { return !!fine; }, get suona() { return !!(corpo || fine); }, get bloccato() { return c.state !== 'running'; },
    chiudi() { if (chiuso) return; o.zitto(); chiuso = true; setTimeout(() => { g.disconnect(); }, 300); },
  };
  return o;
}

// ---------- Nel video: i pacchetti AAC già pronti si copiano così come sono, senza ricodificarli ----------
function pacchetti(buf) {
  const d = new Uint8Array(buf), o = []; let i = 0;
  while (i + 7 <= d.length && d[i] === 0xff && (d[i + 1] & 0xf0) === 0xf0) { const n = ((d[i + 3] & 3) << 11) | (d[i + 4] << 3) | (d[i + 5] >> 5); if (n < 8) break; o.push(d.subarray(i + (d[i + 1] & 1 ? 7 : 9), i + n)); i += n; }
  return o;
}
export const AUDIO = { codec: 'aac', numberOfChannels: 2, sampleRate: SR };
export const AUDIO_META = { decoderConfig: { codec: 'mp4a.40.2', numberOfChannels: 2, sampleRate: SR, description: new Uint8Array([0x11, 0x90]) } };
export async function traccia(durata) {
  const [a, b] = (await file()).map(pacchetti), passo = 1024 / SR, giro = ((GIRO[1] - GIRO[0]) * SR) / 1024, limite = Math.floor(GIRO[1] / passo), fine = Math.round((durata - FINALE) / passo), o = [];
  for (let i = 0; i * passo < durata; i++) { let j = i; while (j >= limite) j -= giro; o.push({ dati: i >= fine ? b[Math.min(i - fine, b.length - 1)] : a[j], t: Math.round(i * passo * 1e6), d: Math.round(passo * 1e6) }); }
  return o;
}
// Per i browser che registrano il video in tempo reale
export async function flusso(durata) {
  const c = contesto(); if (!c) return null; await c.resume(); await leggi(); const u = c.createMediaStreamDestination(), a = c.createBufferSource(), b = c.createBufferSource();
  a.buffer = suoni[0]; a.loop = true; a.loopStart = GIRO[0] + RIT; a.loopEnd = GIRO[1] + RIT; b.buffer = suoni[1]; a.connect(u); b.connect(u);
  return { traccia: u.stream.getAudioTracks()[0], parti() { const t = c.currentTime + 0.02, f = Math.max(0, durata - FINALE); a.start(t, RIT); a.stop(t + f); b.start(t + f, RIT); }, ferma() { for (const s of [a, b]) try { s.stop(); } catch (e) { /* mai partito */ } u.disconnect(); } };
}

// ---------- Spotify ----------
// Accetta i link di «Condividi» e gli indirizzi spotify:…; ritorna «playlist:37i9…» oppure ''
export function daSpotify(t) {
  const m = /(?:open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?|spotify:)(?:user[/:][^/:\s]+[/:])?(track|album|playlist|artist)[/:]([A-Za-z0-9]{22})(?![A-Za-z0-9])/i.exec(String(t || ''));
  return m ? `${m[1].toLowerCase()}:${m[2]}` : '';
}
export const COSA = { track: 'una canzone', album: 'un album', playlist: 'una playlist', artist: 'un artista' };
export function lettore(id, alto = 80) {
  const [tipo, cod] = id.split(':');
  return h('iframe.spotify', { src: `https://open.spotify.com/embed/${tipo}/${cod}?utm_source=generator&theme=0`, title: 'Lettore Spotify', allow: 'autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture', height: String(limita(alto, 80, 352)), width: '100%' });
}
