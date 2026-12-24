// Icone disegnate a tratto, tutte sulla stessa griglia da 24.
const T = {
  cerca: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  mappa: '<path d="M3.5 6.5 9 4l6 2.5L20.5 4v13.5L15 20l-6-2.5L3.5 20z"/><path d="M9 4v13.5M15 6.5V20"/>',
  viaggi: '<rect x="4" y="8" width="16" height="12" rx="2.5"/><path d="M9 8V5.5A1.5 1.5 0 0 1 10.500 4h3A1.500 1.500 0 0 1 15 5.500V8M8.500 8v12M15.500 8v12"/>',
  ricordi: '<path d="M8 4h8v4.500a4 4 0 0 1-8 0z"/><path d="M8 5.500H4.800c0 3 1.200 4.800 3.600 5M16 5.500h3.200c0 3-1.200 4.800-3.600 5M12 12.500V16M8.500 20h7M9.500 20c0-2.200 1-4 2.500-4s2.500 1.800 2.500 4"/>',
  altro: '<circle cx="5.500" cy="12" r="1.300"/><circle cx="12" cy="12" r="1.300"/><circle cx="18.500" cy="12" r="1.300"/>',
  chiudi: '<path d="m6 6 12 12M18 6 6 18"/>', indietro: '<path d="M14.500 5 8 12l6.500 7"/>', avanti: '<path d="M9.500 5 16 12l-6.500 7"/>',
  piu: '<path d="M12 5v14M5 12h14"/>', meno: '<path d="M5 12h14"/>', fatto: '<path d="m5 12.500 4.500 4.500L19 7.500"/>',
  mondo: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c2.500 2.400 3.700 5.200 3.700 8.500s-1.200 6.100-3.700 8.500c-2.500-2.400-3.700-5.200-3.700-8.500S9.500 5.900 12 3.500z"/>',
  strati: '<path d="M12 4 3.5 8.500 12 13l8.500-4.500z"/><path d="m4.500 12.500 7.500 4 7.500-4M4.500 16.200l7.500 4 7.500-4"/>',
  gira: '<path d="M12 4v16"/><path d="M8.500 6.500 4 8v9.500l4.500-1.500zM15.500 6.500 20 8v9.500l-4.500-1.500z"/>',
  casa: '<path d="M4 11.500 12 5l8 6.500M6.500 10v9h11v-9M10 19v-5h4v5"/>',
  posto: '<path d="M12 21c4.500-4.700 6.500-8 6.500-11a6.500 6.500 0 0 0-13 0c0 3 2 6.300 6.500 11z"/><circle cx="12" cy="10" r="2.300"/>',
  qui: '<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1.500"/><path d="M12 2.500V6M12 18v3.500M2.500 12H6M18 12h3.500"/>',
  persone: '<circle cx="9" cy="8.500" r="3.500"/><path d="M2.800 19.500c.6-3.600 2.900-5.500 6.200-5.500s5.600 1.900 6.200 5.500"/><path d="M15.500 5.300a3.500 3.500 0 0 1 0 6.400M17.500 14.400c2.100.7 3.400 2.400 3.800 5.100"/>',
  persona: '<circle cx="12" cy="8.500" r="4"/><path d="M4.500 20c.7-4 3.500-6 7.500-6s6.800 2 7.500 6"/>',
  condividi: '<path d="M12 15V4M8 7.500 12 3.500l4 4"/><path d="M6.500 11H6a2 2 0 0 0-2 2v5.500a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V13a2 2 0 0 0-2-2h-.500"/>',
  foto: '<rect x="3.500" y="6.500" width="17" height="13" rx="2.500"/><path d="M8.500 6.500 10 4h4l1.500 2.500"/><circle cx="12" cy="13" r="3.500"/>',
  percorso: '<circle cx="6" cy="18.500" r="2"/><circle cx="18" cy="5.500" r="2"/><path d="M8 18.500h7.500a3.300 3.300 0 0 0 0-6.500h-7a3.300 3.300 0 0 1 0-6.500H16"/>',
  stella: '<path d="m12 4 2.400 5.200 5.600.7-4.100 3.900 1.100 5.700L12 16.700l-5 2.800 1.100-5.700L4 9.900l5.600-.700z"/>',
  quadro: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="m4.500 16 4.500-4.500 3.500 3.500 2.500-2.500 4.500 4.500"/><circle cx="15" cy="8.500" r="1.400"/>',
  video: '<rect x="3.500" y="6" width="12.500" height="12" rx="2.500"/><path d="m16 10.500 4.500-2.500v8L16 13.500"/>',
  nuvola: '<path d="M7 18.500a4.500 4.500 0 0 1-.500-8.970A6 6 0 0 1 18 10.500a4 4 0 0 1-.500 8z"/>',
  matita: '<path d="M5 19l1-4L16.500 4.500l3 3L9 18z"/>', cestino: '<path d="M5 7h14M9.500 7V4.500h5V7M7 7l.8 12.500h8.400L17 7M10.300 10.500v5.500M13.700 10.500v5.500"/>',
  ingranaggio: '<circle cx="12" cy="12" r="3"/><path d="M12 3.500v2.700M12 17.800v2.700M3.500 12h2.700M17.800 12h2.700M6 6l1.900 1.900M16.100 16.100 18 18M18 6l-1.900 1.900M7.900 16.100 6 18"/>',
  calendario: '<rect x="4" y="5.500" width="16" height="14.500" rx="2.500"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4"/>',
  cronologia: '<path d="M4 12a8 8 0 1 0 2.600-5.900L4 8.500M4 4v4.500h4.500"/><path d="M12 8v4.500l3 1.800"/>',
  monete: '<ellipse cx="12" cy="7" rx="7" ry="3"/><path d="M5 7v5c0 1.700 3.100 3 7 3s7-1.300 7-3V7M5 12v5c0 1.700 3.100 3 7 3s7-1.300 7-3v-5"/>',
  avviso: '<path d="M12 4.500 21 19.500H3zM12 10v4.500M12 17v.1"/>',
  copia: '<rect x="8.500" y="8.500" width="11" height="11" rx="2"/><path d="M15.500 8.500V6.500a2 2 0 0 0-2-2h-7a2 2 0 0 0-2 2v7a2 2 0 0 0 2 2h2"/>',
  nota: '<circle cx="7.500" cy="17.500" r="2.700"/><circle cx="16.800" cy="15.500" r="2.700"/><path d="M10.200 17.500V7l9.300-2v10.500"/>',
  suono: '<path d="M4 9.500v5h3.200L12 18.500v-13L7.200 9.500z"/><path d="M15 9a4.200 4.200 0 0 1 0 6M17.500 6.500a7.700 7.700 0 0 1 0 11"/>',
  muto: '<path d="M4 9.500v5h3.200L12 18.500v-13L7.200 9.500z"/><path d="m15.500 9.500 5 5M20.500 9.500l-5 5"/>',
  scarica: '<path d="M12 4v11M8 11.500l4 4 4-4M5 19.500h14"/>',
};
const NS = 'http://www.w3.org/2000/svg';
export function icona(nome, lato = 24) {
  const s = document.createElementNS(NS, 'svg');
  s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('width', lato); s.setAttribute('height', lato); s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true');
  s.innerHTML = T[nome] || '';
  return s;
}
