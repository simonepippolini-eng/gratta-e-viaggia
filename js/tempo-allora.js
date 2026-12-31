// Che tempo faceva, ora per ora, il giorno di un'uscita: nuvole, pioggia, neve che cade e neve a terra, vento, temperatura. Serve al percorso in 3D.
// Dati di Open-Meteo. Gli si manda il giorno e un punto arrotondato a circa dieci chilometri, mai il percorso.
import { oggi, limita } from './base.js';

const ARCHIVIO = 'https://archive-api.open-meteo.com/v1/archive', RECENTE = 'https://api.open-meteo.com/v1/forecast', COSA = ['temperature_2m', 'relative_humidity_2m', 'rain', 'snowfall', 'snow_depth', 'cloud_cover', 'wind_speed_10m', 'wind_direction_10m', 'weather_code'];
// al(minuto): { t gradi, um umidità, mm pioggia all'ora, cm neve all'ora, manto metri di neve a terra, nuv nuvole 0..1, vento [x, y] metri al secondo, c codice }, z: la quota a cui valgono
export async function tempoAllora(lon, lat, g) {
  const d = (x) => Math.round(x * 10) / 10, r = await fetch(`${Date.parse(oggi()) - Date.parse(g) < 80 * 864e5 ? RECENTE : ARCHIVIO}?latitude=${d(lat)}&longitude=${d(lon)}&start_date=${g}&end_date=${g}&hourly=${COSA.join()}&timezone=auto`, { signal: AbortSignal.timeout ? AbortSignal.timeout(9000) : undefined }); if (!r.ok) throw new Error('meteo');
  const j = await r.json(), H = j.hourly; if (!H || !H.temperature_2m || H.temperature_2m[12] == null) return null; const v = (k, i) => (H[k] && H[k][i] != null ? H[k][i] : 0);
  return { z: j.elevation || 0, al: (m) => {
    const o = limita(m / 60, 0, 22.99), i = Math.floor(o), u = o - i, q = (k) => v(k, i) + (v(k, i + 1) - v(k, i)) * u, w = q('wind_speed_10m') / 3.6, da = (v('wind_direction_10m', Math.round(o)) * Math.PI) / 180;
    return { t: q('temperature_2m'), um: q('relative_humidity_2m') / 100, mm: q('rain'), cm: q('snowfall'), manto: q('snow_depth'), nuv: q('cloud_cover') / 100, vento: [-Math.sin(da) * w, -Math.cos(da) * w], c: v('weather_code', Math.round(o)) };
  } };
}
// Quello che si scrive: due parole
export const cheTempo = (q) => (q.c >= 95 ? 'temporale' : q.cm > 0.05 || (q.c >= 71 && q.c <= 77) || q.c === 85 || q.c === 86 ? 'neve' : q.mm > 0.1 || (q.c >= 51 && q.c <= 82) ? 'pioggia' : q.c === 45 || q.c === 48 ? 'nebbia' : q.nuv > 0.8 ? 'coperto' : q.nuv > 0.35 ? 'nuvole' : 'sereno');
