// Disegna la mappa fuori dallo schermo: poster, video, riepilogo. E la «tela» che scrive SVG al posto dei pixel.

// Una finta mappa per la scena. area: rettangolo sulla tela; veduta: riquadro da inquadrare (in unità);
// scala: quanti pixel della tela vale 1 px di stile (scritte, linee)
export function riquadro(area, veduta, scala, { aria = 0.94, maxK = 60 } = {}) {
  const W = area.w / scala, H = area.h / scala, [x0, y0, x1, y1] = veduta;
  const k = Math.min(maxK, aria * Math.min(W / (x1 - x0), H / (y1 - y0)));
  return finta(area, scala, { k, x: W / 2 - ((x0 + x1) / 2) * k, y: H / 2 - ((y0 + y1) / 2) * k });
}
export function finta(area, scala, v) {
  const W = area.w / scala, H = area.h / scala;
  return {
    v, v0: v, W, H, m: 0, dpr: scala,
    riquadroVista(m = 0) { return [(-m - v.x) / v.k, (-m - v.y) / v.k, (W + m - v.x) / v.k, (H + m - v.y) / v.k]; },
    aUnitaTela(x) { x.setTransform(scala * v.k, 0, 0, scala * v.k, area.x + scala * v.x, area.y + scala * v.y); },
    aPixelTela(x) { x.setTransform(scala, 0, 0, scala, area.x, area.y); },
    rinfresca() {}, disegnaSopra() {},
  };
}
export function disegnaScena(x, scena, m, area, { raggio = 0, veloce = false, prepara = true } = {}) {
  if (prepara) scena.prepara(m);
  x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.beginPath();
  if (raggio && x.roundRect) x.roundRect(area.x, area.y, area.w, area.h, raggio); else x.rect(area.x, area.y, area.w, area.h);
  x.clip();
  m.aUnitaTela(x);
  scena.disegna(x, m, veloce);
  x.restore(); x.setTransform(1, 0, 0, 1, 0, 0);
}
export const TIT = '"Unbounded", "Bandiere GEV", system-ui, sans-serif', SANS = '"Onest", "Bandiere GEV", system-ui, sans-serif';
export const caratteriPronti = () => (document.fonts ? Promise.all(['600 20px Unbounded', '500 20px Onest'].map((f) => document.fonts.load(f)).concat(document.fonts.load('20px "Bandiere GEV"', '🇮🇹'))).catch(() => null) : Promise.resolve());
// Scrive un testo che ci sta, rimpicciolendolo se serve
export function scriviIn(x, t, X, Y, max, peso, px, fam, allinea = 'left') {
  x.textAlign = allinea; let s = px; x.font = `${peso} ${s}px ${fam}`;
  while (x.measureText(t).width > max && s > px * 0.35) { s *= 0.94; x.font = `${peso} ${s}px ${fam}`; }
  x.fillText(t, X, Y); return s;
}
// Va a capo per parole; ritorna le righe
export function aCapo(x, t, max) {
  const o = []; let r = '';
  t.split(/\s+/).forEach((p) => { const q = r ? r + ' ' + p : p; if (x.measureText(q).width > max && r) { o.push(r); r = p; } else r = q; });
  if (r) o.push(r); return o;
}

// ---------- SVG ----------
const f3 = (v) => +(+v).toFixed(3), f2 = (v) => +(+v).toFixed(2);
export class SentieroSvg {
  constructor() { this.d = ''; }
  moveTo(x, y) { this.d += `M${f3(x)} ${f3(y)}`; } lineTo(x, y) { this.d += `L${f3(x)} ${f3(y)}`; } closePath() { this.d += 'Z'; }
}
const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const STATO = ['fillStyle', 'strokeStyle', 'lineWidth', 'globalAlpha', 'font', 'textAlign', 'textBaseline', 'lineJoin', 'lineCap', 'letterSpacing', 'taglio', 'tratti', 'mt'];
export class TelaSvg {
  constructor(w, h) {
    Object.assign(this, { w, h, parti: [], defs: [], n: 0, pila: [], sent: new SentieroSvg(), fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, globalAlpha: 1, font: '10px sans-serif', textAlign: 'left', textBaseline: 'alphabetic', lineJoin: 'round', lineCap: 'round', letterSpacing: '0px', taglio: null, tratti: null, mt: [1, 0, 0, 1, 0, 0], grad: new Map() });
    this.righello = document.createElement('canvas').getContext('2d'); this.vettoriale = true;
  }
  save() { this.pila.push(Object.fromEntries(STATO.map((k) => [k, this[k]]))); } restore() { Object.assign(this, this.pila.pop() || {}); }
  setTransform(a, b, c, d, e, f) { this.mt = [a, b, c, d, e, f]; }
  per(m) { const [a, b, c, d, e, f] = this.mt, [A, B, C, D, E, F] = m; this.mt = [a * A + c * B, b * A + d * B, a * C + c * D, b * C + d * D, a * E + c * F + e, b * E + d * F + f]; }
  translate(x, y) { this.per([1, 0, 0, 1, x, y]); } rotate(r) { const c = Math.cos(r), s = Math.sin(r); this.per([c, s, -s, c, 0, 0]); } scale(x, y) { this.per([x, 0, 0, y, 0, 0]); }
  get tr() { return this.mt.every((v, i) => v === [1, 0, 0, 1, 0, 0][i]) ? '' : ` transform="matrix(${this.mt.map((v) => +v.toFixed(5)).join(' ')})"`; }
  setLineDash(a) { this.tratti = a && a.length ? a.map(f3).join(' ') : null; }
  beginPath() { this.sent = new SentieroSvg(); } moveTo(x, y) { this.sent.moveTo(x, y); } lineTo(x, y) { this.sent.lineTo(x, y); } closePath() { this.sent.closePath(); }
  rect(x, y, w, h) { this.sent.d += `M${f3(x)} ${f3(y)}h${f3(w)}v${f3(h)}h${f3(-w)}Z`; }
  roundRect(x, y, w, h, r) { r = Math.min(r, w / 2, h / 2); this.sent.d += `M${f3(x + r)} ${f3(y)}h${f3(w - 2 * r)}a${f3(r)} ${f3(r)} 0 0 1 ${f3(r)} ${f3(r)}v${f3(h - 2 * r)}a${f3(r)} ${f3(r)} 0 0 1 ${f3(-r)} ${f3(r)}h${f3(2 * r - w)}a${f3(r)} ${f3(r)} 0 0 1 ${f3(-r)} ${f3(-r)}v${f3(2 * r - h)}a${f3(r)} ${f3(r)} 0 0 1 ${f3(r)} ${f3(-r)}Z`; }
  arc(x, y, r) { this.sent.d += `M${f3(x + r)} ${f3(y)}A${f3(r)} ${f3(r)} 0 1 1 ${f3(x - r)} ${f3(y)}A${f3(r)} ${f3(r)} 0 1 1 ${f3(x + r)} ${f3(y)}Z`; } // solo cerchi interi
  sfum(g, tipo) { return { tipo, g, st: [], addColorStop(o, c) { this.st.push([o, c]); } }; }
  createLinearGradient(...g) { return this.sfum(g, 'linear'); } createRadialGradient(...g) { return this.sfum(g, 'radial'); }
  // la lamina diventa una sfumatura; le altre superfici (spazzolatura, macchie) nel vettoriale non servono
  createPattern(t) { const p = t.vett ? this.sfum([-520, -260, 300, 420], 'linear') : { tipo: 'nulla' }; if (t.vett) for (let i = 0; i < 3; i++) t.vett.forEach(([o, c]) => p.st.push([(i + o) / 3, c])); p.setTransform = () => {}; return p; }
  vernice(v) {
    if (typeof v !== 'string') {
      if (v.tipo === 'nulla') return null;
      const ch = v.tipo + v.g.map(f2).join() + v.st.join(';');
      if (!this.grad.has(ch)) {
        const id = 'g' + ++this.n; this.grad.set(ch, id);
        const st = v.st.map(([o, c]) => { const k = this.colore(c); return `<stop offset="${f3(o)}" stop-color="${k.c}"${k.a < 1 ? ` stop-opacity="${k.a}"` : ''}/>`; }).join(''), g = v.g.map(f3);
        this.defs.push(v.tipo === 'linear' ? `<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${g[0]}" y1="${g[1]}" x2="${g[2]}" y2="${g[3]}">${st}</linearGradient>` : `<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${g[3]}" cy="${g[4]}" r="${g[5]}" fx="${g[0]}" fy="${g[1]}">${st}</radialGradient>`);
      }
      return { c: `url(#${this.grad.get(ch)})`, a: 1 };
    }
    return this.colore(v);
  }
  colore(c) { const m = /^rgba?\(([^)]+)\)$/.exec(c.trim()); if (m) { const v = m[1].split(',').map(parseFloat); return { c: `rgb(${v[0]},${v[1]},${v[2]})`, a: v.length > 3 ? v[3] : 1 }; } const e = /^#([\da-f]{6})([\da-f]{2})$/i.exec(c); return e ? { c: '#' + e[1], a: f2(parseInt(e[2], 16) / 255) } : { c, a: 1 }; }
  get comuni() { return (this.globalAlpha < 1 ? ` opacity="${f2(this.globalAlpha)}"` : ''); }
  metti(s) { this.parti.push(this.taglio ? `<g clip-path="url(#${this.taglio})">${s}</g>` : s); }
  fill(s) { const p = s && s.d !== undefined ? s : this.sent, v = this.vernice(this.fillStyle); if (!v || !p.d) return; this.metti(`<path d="${p.d}"${this.tr} fill="${v.c}"${v.a < 1 ? ` fill-opacity="${v.a}"` : ''}${this.comuni}/>`); }
  stroke(s) { const p = s && s.d !== undefined ? s : this.sent, v = this.vernice(this.strokeStyle); if (!v || !p.d) return; this.metti(`<path d="${p.d}"${this.tr} fill="none" stroke="${v.c}"${v.a < 1 ? ` stroke-opacity="${v.a}"` : ''} stroke-width="${+this.lineWidth.toFixed(4)}" stroke-linejoin="round" stroke-linecap="round"${this.tratti ? ` stroke-dasharray="${this.tratti}"` : ''}${this.comuni}/>`); }
  fillRect(x, y, w, h) { const p = this.sent; this.sent = new SentieroSvg(); this.rect(x, y, w, h); this.fill(); this.sent = p; }
  clearRect() {}
  clip(s) { const id = 'c' + ++this.n; this.defs.push(`<clipPath id="${id}"><path d="${(s && s.d !== undefined ? s : this.sent).d}"${this.tr}/></clipPath>`); this.taglio = id; }
  // caratteri che ogni tipografia ha
  tipo() { const m = /^\s*(italic\s+)?(?:(\d{3}|bold)\s+)?([\d.]+)px\s+(.+)$/.exec(this.font) || [], serif = /Palatino|Georgia/.test(m[4] || ''); return { it: !!m[1], bold: m[2] === 'bold' || +m[2] >= 500, px: parseFloat(m[3] || 10), fam: serif ? 'Times New Roman, Times, serif' : 'Helvetica, Arial, sans-serif', serif }; }
  measureText(t) { const q = this.tipo(); this.righello.font = `${q.it ? 'italic ' : ''}${q.bold ? 'bold ' : ''}${q.px}px ${q.serif ? '"Times New Roman", Times, serif' : 'Helvetica, Arial, sans-serif'}`; return this.righello.measureText(t); }
  strokeText(t, x, y) { const q = this.tipo(), v = this.vernice(this.strokeStyle); if (!v) return; this.metti(`<text x="${f3(x)}" y="${f3(y)}"${this.tr} font-family="${q.fam}" font-size="${f3(q.px)}"${q.bold ? ' font-weight="bold"' : ''}${q.it ? ' font-style="italic"' : ''} text-anchor="start" fill="none" stroke="${v.c}"${v.a < 1 ? ` stroke-opacity="${v.a}"` : ''} stroke-width="${f3(this.lineWidth * 0.6)}" stroke-linejoin="round">${esc(t)}</text>`); }
  fillText(t, x, y) { const q = this.tipo(), v = this.vernice(this.fillStyle); if (!v) return; this.metti(`<text x="${f3(x)}" y="${f3(y)}"${this.tr} font-family="${q.fam}" font-size="${f3(q.px)}"${q.bold ? ' font-weight="bold"' : ''}${q.it ? ' font-style="italic"' : ''} text-anchor="${this.textAlign === 'center' ? 'middle' : this.textAlign === 'right' ? 'end' : 'start'}" fill="${v.c}"${v.a < 1 ? ` fill-opacity="${v.a}"` : ''}${this.comuni}>${esc(t)}</text>`); }
  drawImage(img, x, y, w, h) { const u = img.toDataURL('image/png'); this.metti(`<image x="${f3(x)}" y="${f3(y)}" width="${f3(w)}" height="${f3(h)}"${this.tr} preserveAspectRatio="none" href="${u}" xlink:href="${u}"/>`); }
  testo(wmm, hmm) { return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${wmm}mm" height="${hmm}mm" viewBox="0 0 ${this.w} ${this.h}"><defs>${this.defs.join('')}</defs>${this.parti.join('')}</svg>`; }
}
