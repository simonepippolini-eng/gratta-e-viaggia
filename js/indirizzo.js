// Questo è l'indirizzo di quando l'app si chiamava Gratta & Viaggia: porta a quello nuovo con tutto quello che c'era dopo (viaggi condivisi, scorciatoie, musica).
// Dentro la vecchia app Android invece ci si ferma qui: un avviso e un pulsante per passare a Maparasa. La vecchia app si riconosce perché unisce il suo ponte alla pagina;
// se non arriva è il browser interno di un'altra app (una chat, per esempio), e allora si va al nuovo indirizzo come tutti.
(function () {
  var qui = '/gratta-e-viaggia/', p = location.pathname, dopo = p.indexOf(qui) === 0 ? p.slice(qui.length).replace(/^index\.html$/, '') : '';
  function vai() { location.replace(location.origin + '/maparasa/' + dopo + location.search + location.hash); }
  if (!/; wv\)/.test(navigator.userAgent)) { vai(); return; }
  var it = true; try { var l = localStorage.getItem('gev.lingua') || ''; it = /it/.test(l) || (!/en/.test(l) && /^it/i.test(navigator.language || '')); } catch (e) { it = /^it/i.test(navigator.language || ''); }
  function due(a, b) { return it ? a : b; }
  function el(id) { return document.getElementById(id); }
  // La 19, col pulsante solo suo, sta qui: la vecchia app la scarica e la installa sopra di sé, poi ci pensa lei a prendere Maparasa
  var APK = 'https://github.com/simonepippolini-eng/gratta-e-viaggia/raw/main/app/Gratta-e-Viaggia.apk';
  function dico(t) { el('esito').textContent = t; }
  function mostra() {
    document.documentElement.lang = due('it', 'en'); el('titolo').textContent = due('Aggiornamento importante', 'Important update');
    el('testo').textContent = due('Gratta & Viaggia adesso è Maparasa e qui non si può più proseguire. Tocca il pulsante e scarichi la nuova app: si prende tutto da sola, viaggi, spostamenti, passi, impostazioni e i salvataggi sul tuo Drive.', 'Gratta & Viaggia is now Maparasa and you can’t go on from here. Tap the button to get the new app: it brings everything over by itself, trips, movements, steps, settings and what’s saved in your Drive.');
    el('nota').textContent = due('Il telefono ti chiede due conferme: una per aggiornare questa app, una per installare Maparasa. Se Google vuole controllarle, accetta. Non si cancella niente.', 'Your phone will ask you twice: once to update this app, once to install Maparasa. If Google wants to scan them, say yes. Nothing gets deleted.');
    var b = el('passa'); b.textContent = due('Passa a Maparasa', 'Move to Maparasa'); el('browser').textContent = due('Non ci riesci? Aprila nel browser', 'Not working? Open it in your browser'); el('browser').href = location.origin + '/maparasa/';
    b.onclick = function () {
      var a = window.__gevApp; if (!a || !a.cerca) { location.href = APK; return; } // le prime versioni non sanno aggiornarsi da sole
      b.disabled = true; dico(due('Cerco l’aggiornamento…', 'Looking for the update…'));
      a.cerca().then(function (si) { b.disabled = false; if (si) dico(due('Tocca Aggiorna, aspetta qualche secondo e poi Installa', 'Tap Update, wait a few seconds, then Install')); else { dico(''); location.href = APK; } }, function () { b.disabled = false; dico(due('Serve internet: controlla la connessione e riprova', 'You need the internet: check your connection and try again')); });
    };
    document.body.className = 'pronta';
  }
  addEventListener('load', function () { var n = 0, t = setInterval(function () { if (window.__gevPonte) { clearInterval(t); mostra(); } else if (++n > 50) { clearInterval(t); vai(); } }, 100); });
})();
