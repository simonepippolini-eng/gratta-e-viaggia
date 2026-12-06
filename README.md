# Gratta & Viaggia

La mappa del mondo da grattare, con i posti visitati.

**Sito:** https://simonepippolini-eng.github.io/gratta-e-viaggia/

## Come funziona

- I paesi sono coperti d'oro: tocchi un paese e lo gratti con il dito o con il mouse.
- La mappa del mondo mostra i paesi, colorati per numero di visite. Toccando un paese grattato si apre la sua mappa: le regioni d'argento da grattare (in Italia le 20 regioni, in Ungheria le contee e Budapest, negli Stati Uniti gli stati…), con i nomi e i segnaposto.
- Dopo una grattata ti chiede che posto hai visitato, mette il segnaposto e ti fa grattare la sua regione.
- Il metallo dice quante volte ci sei stato: 1 titanio, 2 acciaio, 3 argento, 4 oro bianco, da 5 in su platino (paese «masterato»). Ogni anno senza visite il metallo perde lucentezza come l'argenteria in vetrina e diventa un dorato sporco, con le macchie della patina; dopo 5 anni è ossidato. Il platino non si ossida. Un viaggio nuovo lo fa tornare lucido.
- Dopo ogni grattata (o dalla scheda di un paese o di una regione) crei un video verticale da condividere: la moneta che gratta l'oro, il paese che compare, la data e i posti. Lo sfondo può essere scuro, una tua foto del posto, oppure trasparente: un adesivo PNG da incollare sopra una foto nelle storie, come quelli di Strava. Per montarlo sopra un tuo video c'è il video trasparente: un WebM con il canale alfa (VP9) che si apre già scontornato in Kdenlive, Shotcut, OBS e Chrome.
- La mappa ha una «skin» incisa, come le mappe online: paralleli e meridiani, fusi orari, laghi, fiumi, catene montuose e strade principali. Guardando il mondo intero vedi pochi dettagli; avvicinandoti compaiono fiumi minori, vette e strade (i dati di strade e fiumi dettagliati si scaricano solo per il continente che stai guardando). Le scritte crescono con lo zoom ma restano poche e leggibili: oceani e mari, poi i nomi dei paesi (quando ci stanno dentro), capitali e grandi città, catene montuose, regioni con i loro confini, fiumi e vette. Le più importanti hanno la precedenza, non si sovrappongono mai e ce n'è al massimo una ogni tanto spazio di schermo.
- Nelle impostazioni scegli il paese dove vivi: non si ossida mai e nel poster compare per primo, con la scritta «casa» al posto della data.
- Lo sfondo si sceglie nelle impostazioni: nero, blu notte o grafite.
- All'apertura la mappa è centrata sui posti che hai visitato; ⤢ ti porta lì o a tutto il mondo.
- Con «Posto» cerchi una città o un monumento, oppure usi la tua posizione.
- Nel diario trovi i viaggi, i posti e i paesi grattati, con le date e le note.
- Con «Poster» scegli l'inquadratura: tutto il mondo oppure «Dove sono stato», dove entrano tutti i paesi grattati, solo con la parte principale (la Francia senza Guyana e isole lontane). L'elenco ha le bandiere, la data dell'ultima visita e la coroncina per i paesi masterati. Scarichi un'immagine, oppure un PDF o un SVG vettoriali per stampare quadri grandi (A2, A1, A0, 50×70, 70×100), nitidi a qualsiasi misura. Ci sono anche i formati o per una cornice digitale (Frameo 16:10, 16:9, 4K, verticale) e, dal telefono, la mandi direttamente all'app Frameo.
- Sempre da «Poster» crei un video MP4 del giro sulla mappa (15 secondi per Frameo gratis, fino a 2 minuti con Frameo+).
- Se la cornice ha un browser, apri il sito con `#cornice` alla fine dell'indirizzo: mappa a schermo intero che gira da sola e si aggiorna ogni mezz'ora. Tocca lo schermo per uscire.
- Si può installare come app: dal telefono «Aggiungi a schermata Home», dal computer l'icona di installazione nella barra degli indirizzi. Funziona anche offline e salva appena torna la rete.

## Privacy

Questo repository è pubblico ma contiene **solo il codice**: nessun dato personale.

I tuoi paesi e i tuoi posti stanno nel file `viaggi.json` del repository **privato** `gratta-e-viaggia-dati`. Il sito lo legge e lo scrive direttamente da GitHub con una chiave (token) che resta solo sui tuoi dispositivi. Senza la chiave il sito mostra solo una mappa vuota.

### Creare la chiave (una volta sola)

1. Apri https://github.com/settings/personal-access-tokens/new
2. **Token name:** Gratta e Viaggia. **Expiration:** quella che preferisci.
3. **Repository access:** «Only select repositories» → `gratta-e-viaggia-dati`.
4. **Permissions → Repository permissions → Contents:** «Read and write». Nient'altro.
5. **Generate token**, copia la chiave e incollala nel sito su ogni dispositivo.

Se perdi un dispositivo, cancella la chiave da GitHub (Settings → Developer settings → Personal access tokens) e creane una nuova.

## Crediti

Confini delle regioni, fiumi, laghi, catene montuose, strade, fusi orari e nomi dei mari: Natural Earth (dominio pubblico), semplificati con mapshaper. Bandiere: font «Twemoji Country Flags» (codice MIT di TalkJS, disegni Twemoji CC-BY 4.0). Video: mp4-muxer (MIT). File PDF: jsPDF e svg2pdf.js (MIT).


Mappa: Natural Earth (pubblico dominio) via world-atlas. Librerie: d3 e topojson-client (ISC). Nomi dei paesi: i18n-iso-countries e countries-list (MIT). Ricerca dei posti: OpenStreetMap Nominatim.
