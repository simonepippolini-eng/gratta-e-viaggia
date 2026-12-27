// Google torna qui dopo il rinnovo silenzioso del permesso. La risposta sta nella parte dell'indirizzo che non va in rete:
// si passa alla nostra pagina che l'ha chiesta e si toglie subito dall'indirizzo.
(function () {
  var h = location.hash.slice(1); history.replaceState(null, '', location.pathname);
  if (window.parent !== window) { window.parent.postMessage({ gev: 'accesso', h: h }, location.origin); return; }
  var q = new URLSearchParams(h), g = null, dove = '';
  try { g = JSON.parse(sessionStorage.getItem('gev.giro') || 'null'); sessionStorage.removeItem('gev.giro'); } catch (e) { /* niente */ }
  if (g && g.segno === q.get('state')) {
    if (/^(\?[^#]*)?(#.*)?$/.test(g.dove || '')) dove = g.dove || '';
    try {
      if (q.get('access_token') && (q.get('scope') || '').indexOf('/auth/drive.file') > 0) localStorage.setItem('gev.permesso', JSON.stringify({ t: q.get('access_token'), scade: Date.now() + (+q.get('expires_in') || 3600) * 1000 }));
      else localStorage.setItem('gev.giro-no', 'true'); // Google vuole la persona: non si riprova finché non rientra
    } catch (e) { /* memoria piena */ }
  }
  location.replace('./' + dove);
})();
