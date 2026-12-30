// Se un pezzo dell'app non arriva (la rete cade, o il sito risponde male per un attimo) la pagina resterebbe ferma sul marchio: si riprova da sola tre volte, poi lo dice. Script semplice, perché deve partire anche quando i moduli no.
(function () {
  var K = 'gev.riprova', it = !/"en"/.test(leggi(localStorage, 'gev.lingua') || '') && (leggi(localStorage, 'gev.lingua') || /^it/i.test(navigator.language || ''));
  function leggi(dove, k) { try { return dove.getItem(k); } catch (e) { return null; } }
  function scrivi(v) { try { if (v) sessionStorage.setItem(K, v); else sessionStorage.removeItem(K); return true; } catch (e) { return false; } }
  window.addEventListener('error', function (e) {
    var t = e.target; if (!t || t.tagName !== 'SCRIPT' || window.__gev) return; var n = +leggi(sessionStorage, K) || 0;
    if (n < 3 && scrivi(String(n + 1))) { setTimeout(function () { location.reload(); }, 700 * (n + 1)); return; }
    scrivi(''); var p = document.getElementById('avvio-testo'), b = document.createElement('button'); if (!p) return; b.type = 'button'; b.className = 'secondario'; b.style.marginTop = '16px'; b.textContent = it ? 'Riprova' : 'Try again'; b.onclick = function () { location.reload(); };
    p.textContent = it ? 'Non riesco a scaricare l\'app. Controlla la connessione. ' : 'I can\'t download the app. Check your connection. '; p.appendChild(b);
  }, true);
  window.addEventListener('load', function () { setTimeout(function () { if (window.__gev) scrivi(''); }, 4000); });
})();
