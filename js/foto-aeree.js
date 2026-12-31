// Le foto dall'aereo che gli enti pubblici regalano: da 20 centimetri a un metro a punto, contro i 10 metri del satellite. Dove non ci sono resta il satellite.
// A questi servizi arrivano solo i riquadri di mappa, mai il percorso. Tutte si possono usare citando la fonte.
import { paeseDi } from './geo.js';

const agea = (a) => (z, x, y) => `https://geoportale.agea.gov.it/image/rest/services/AgEA/Ortofoto_AgEA_${a}/ImageServer/tile/${z}/${y}/${x}`, wmts = (base, strato, stile, insieme) => (z, x, y) => `${base}?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=${strato}&STYLE=${stile}&TILEMATRIXSET=${insieme}&TILEMATRIX=${z}&TILEROW=${y}&TILECOL=${x}&FORMAT=image/jpeg`;
// k: il paese; max: fin dove si può ingrandire; c: chi citare. L'Italia è volata un terzo all'anno: chi non copre quel posto risponde con un riquadro vuoto e si passa al successivo
const FONTI = [
  { k: '380', max: 18, c: 'AGEA (CC BY 4.0)', u: agea(2024) }, { k: '380', max: 18, c: 'AGEA (CC BY 4.0)', u: agea(2023) }, { k: '380', max: 18, c: 'AGEA (CC BY 4.0)', u: agea(2022) },
  { k: '040', max: 18, c: 'basemap.at (CC BY 4.0)', u: (z, x, y) => `https://mapsneu.wien.gv.at/basemap/bmaporthofoto30cm/normal/google3857/${z}/${y}/${x}.jpeg` },
  { k: '756', max: 18, c: 'swisstopo', u: (z, x, y) => `https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/${z}/${x}/${y}.jpeg` },
  { k: '250', max: 18, c: 'IGN (Licence Ouverte)', u: wmts('https://data.geopf.fr/wmts', 'ORTHOIMAGERY.ORTHOPHOTOS', 'normal', 'PM') },
  { k: '724', max: 18, c: 'PNOA, scne.es (CC BY 4.0)', u: wmts('https://www.ign.es/wmts/pnoa-ma', 'OI.OrthoimageCoverage', 'default', 'GoogleMapsCompatible') },
  { k: '528', max: 18, c: 'PDOK (CC BY 4.0)', u: (z, x, y) => `https://service.pdok.nl/hwh/luchtfotorgb/wmts/v1_0/Actueel_orthoHR/EPSG:3857/${z}/${x}/${y}.jpeg` },
  { k: '276', max: 18, c: 'Bayerische Vermessungsverwaltung (CC BY 4.0)', u: (z, x, y) => `https://wmtsod1.bayernwolke.de/wmts/by_dop/smerc/${z}/${x}/${y}` },
  { k: '840', max: 16, c: 'USGS', u: (z, x, y) => `https://basemap.nationalmap.gov/arcgis/rest/services/USGSImageryOnly/MapServer/tile/${z}/${y}/${x}` },
];
// Quelle che possono coprire un quadrato di lato km attorno a un punto
export function fontiQui(lon, lat, km) {
  const paesi = new Set(), d = km / 2 / 111; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const k = paeseDi(lon + (i / 2) * (d / Math.max(0.2, Math.cos((lat * Math.PI) / 180))), lat + (j / 2) * d, 12); if (k) paesi.add(k); } return FONTI.filter((f) => paesi.has(f.k)).map((f) => ({ ...f, si: 0, no: 0 }));
}
const tela = () => { const c = document.createElement('canvas'); c.width = c.height = 6; return c.getContext('2d', { willReadFrequently: true }); }; let prova = null;
// Fuori dalla zona volata alcuni danno un riquadro trasparente, altri tutto bianco o tutto nero
function vuoto(im) { prova = prova || tela(); prova.clearRect(0, 0, 6, 6); prova.drawImage(im, 0, 0, 6, 6); const d = prova.getImageData(0, 0, 6, 6).data; let b = 0; for (let i = 0; i < 144; i += 4) if (d[i + 3] < 200 || Math.min(d[i], d[i + 1], d[i + 2]) > 251 || Math.max(d[i], d[i + 1], d[i + 2]) < 4) b++; return b > 9; }
// Un riquadro, dalla prima fonte che ce l'ha: { im, f } o null
export async function prendi(fonti, z, x, y, attesa = 7000) {
  for (const f of fonti.slice().sort((a, b) => b.si - a.si)) {
    if (z > f.max || (f.no > 14 && !f.si)) continue; try { const r = await fetch(f.u(z, x, y), { signal: AbortSignal.timeout ? AbortSignal.timeout(attesa) : undefined }); if (!r.ok) { f.no++; continue; } const im = await createImageBitmap(await r.blob()); if (vuoto(im)) { im.close(); f.no++; continue; } f.si++; return { im, f }; } catch (e) { f.no++; }
  } return null;
}
