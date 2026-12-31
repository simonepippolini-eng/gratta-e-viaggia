// Questo è l'indirizzo di quando l'app si chiamava Gratta & Viaggia. Porta a quello nuovo con tutto quello che c'era dopo: viaggi condivisi, scorciatoie, musica.
// Dentro l'app Android vecchia no: finché non si passa a Maparasa il sito resta qui, com'era.
(function () {
  var qui = '/gratta-e-viaggia/', p = location.pathname;
  if (p.indexOf(qui) !== 0 || /; wv\)/.test(navigator.userAgent)) return;
  location.replace(location.origin + '/maparasa/' + p.slice(qui.length).replace(/^index\.html$/, '') + location.search + location.hash);
})();
