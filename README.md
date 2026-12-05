# Gratta & Viaggia

La mappa del mondo da grattare, con i posti visitati.

**Sito:** https://simonepippolini-eng.github.io/gratta-e-viaggia/

## Come funziona

- I paesi sono coperti d'oro: tocchi un paese e lo gratti con il dito o con il mouse.
- Con «Posto» cerchi una città o un monumento, oppure usi la tua posizione. Se il paese è nuovo, ti chiede di grattarlo.
- Nel diario trovi i viaggi, i posti e i paesi grattati, con le date e le note.
- Con «Poster» scarichi un'immagine da stampare (A4 o A3) o per una cornice digitale (16:9, 4K, verticale).
- Se la cornice digitale ha un browser, apri il sito con `#cornice` alla fine dell'indirizzo: mostra la mappa a schermo intero, gira da sola tra i posti visitati e si aggiorna ogni mezz'ora.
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

Mappa: Natural Earth (pubblico dominio) via world-atlas. Librerie: d3 e topojson-client (ISC). Nomi dei paesi: i18n-iso-countries e countries-list (MIT). Ricerca dei posti: OpenStreetMap Nominatim.
