-- Nemesi 3.99: Portfolio con quattro lavori (tolti Word ed Excel, ora nella sezione Tool dell'area riservata).
-- Testi e foto del sito come in data/testi.json e data/immagini.json (prima erano uguali, tranne la descrizione della foto della Bio).
update public.contenuti set valore = $j$[
  {
    "id": "index-t001",
    "pagina": "index.html",
    "sezione": "Mondi",
    "descrizione": "Angolo in basso a sinistra",
    "tipo": "semplice",
    "testo": "Design e sviluppo"
  },
  {
    "id": "index-t002",
    "pagina": "index.html",
    "sezione": "Mondi",
    "descrizione": "Angolo in basso a destra",
    "tipo": "semplice",
    "testo": "Portfolio 2026"
  },
  {
    "id": "index-t044",
    "pagina": "index.html",
    "sezione": "Bio",
    "descrizione": "Occhiello: nome della sezione",
    "tipo": "semplice",
    "testo": "Bio"
  },
  {
    "id": "index-t045",
    "pagina": "index.html",
    "sezione": "Bio",
    "descrizione": "Occhiello: accanto al nome",
    "tipo": "semplice",
    "testo": "Chi sono"
  },
  {
    "id": "index-t046",
    "pagina": "index.html",
    "sezione": "Bio",
    "descrizione": "Titolo, prima parte (chiara)",
    "tipo": "semplice",
    "testo": "Piacere, sono Mark,"
  },
  {
    "id": "index-t047",
    "pagina": "index.html",
    "sezione": "Bio",
    "descrizione": "Titolo, seconda parte (verde)",
    "tipo": "semplice",
    "testo": "web designer."
  },
  {
    "id": "index-t048",
    "pagina": "index.html",
    "sezione": "Bio",
    "descrizione": "Testo accanto alla foto",
    "tipo": "testo",
    "testo": "Sviluppo siti, app e giochi, dall'idea fino alla pubblicazione online.\nAccompagno ogni progetto in ogni fase del suo percorso."
  },
  {
    "id": "index-t049",
    "pagina": "index.html",
    "sezione": "Bio",
    "descrizione": "Percorso, tappa 1: anno o titolo (verde)",
    "tipo": "semplice",
    "testo": "Gli inizi"
  },
  {
    "id": "index-t050",
    "pagina": "index.html",
    "sezione": "Bio",
    "descrizione": "Percorso, tappa 1: la riga sotto",
    "tipo": "semplice",
    "testo": "Il disegno incontra il codice."
  },
  {
    "id": "index-t051",
    "pagina": "index.html",
    "sezione": "Bio",
    "descrizione": "Percorso, tappa 2: anno o titolo (verde)",
    "tipo": "semplice",
    "testo": "I siti"
  },
  {
    "id": "index-t052",
    "pagina": "index.html",
    "sezione": "Bio",
    "descrizione": "Percorso, tappa 2: la riga sotto",
    "tipo": "semplice",
    "testo": "Rain Ink Tattoo e Olimp."
  },
  {
    "id": "index-t053",
    "pagina": "index.html",
    "sezione": "Bio",
    "descrizione": "Percorso, tappa 3: anno o titolo (verde)",
    "tipo": "semplice",
    "testo": "App e giochi"
  },
  {
    "id": "index-t054",
    "pagina": "index.html",
    "sezione": "Bio",
    "descrizione": "Percorso, tappa 3: la riga sotto",
    "tipo": "semplice",
    "testo": "Word, Excel, Metal Gear e Radente."
  },
  {
    "id": "index-t055",
    "pagina": "index.html",
    "sezione": "Bio",
    "descrizione": "Percorso, tappa 4: anno o titolo (verde)",
    "tipo": "semplice",
    "testo": "Oggi"
  },
  {
    "id": "index-t056",
    "pagina": "index.html",
    "sezione": "Bio",
    "descrizione": "Percorso, tappa 4: la riga sotto",
    "tipo": "semplice",
    "testo": "Nemesi Web, a Bologna."
  },
  {
    "id": "index-t057",
    "pagina": "index.html",
    "sezione": "Bio",
    "descrizione": "Pulsante che porta a Contatti",
    "tipo": "semplice",
    "testo": "Parliamo del tuo progetto"
  },
  {
    "id": "index-t011",
    "pagina": "index.html",
    "sezione": "Portfolio",
    "descrizione": "Occhiello: nome della sezione",
    "tipo": "semplice",
    "testo": "Portfolio"
  },
  {
    "id": "index-t012",
    "pagina": "index.html",
    "sezione": "Portfolio",
    "descrizione": "Occhiello: accanto al nome",
    "tipo": "semplice",
    "testo": "Lavori 2026"
  },
  {
    "id": "index-t013",
    "pagina": "index.html",
    "sezione": "Portfolio",
    "descrizione": "Titolo, prima parte (chiara)",
    "tipo": "semplice",
    "testo": "Siti e giochi,"
  },
  {
    "id": "index-t014",
    "pagina": "index.html",
    "sezione": "Portfolio",
    "descrizione": "Titolo, seconda parte (verde)",
    "tipo": "semplice",
    "testo": "tutti qui."
  },
  {
    "id": "index-t015",
    "pagina": "index.html",
    "sezione": "Portfolio",
    "descrizione": "Nome del lavoro Rain Ink Tattoo",
    "tipo": "semplice",
    "testo": "Rain Ink Tattoo"
  },
  {
    "id": "index-t016",
    "pagina": "index.html",
    "sezione": "Portfolio",
    "descrizione": "Descrizione di Rain Ink Tattoo",
    "tipo": "semplice",
    "testo": "Studio di tatuaggi a Montelupone"
  },
  {
    "id": "index-t017",
    "pagina": "index.html",
    "sezione": "Portfolio",
    "descrizione": "Nome del lavoro Olimp",
    "tipo": "semplice",
    "testo": "Olimp"
  },
  {
    "id": "index-t018",
    "pagina": "index.html",
    "sezione": "Portfolio",
    "descrizione": "Descrizione di Olimp",
    "tipo": "semplice",
    "testo": "Album fotografici su misura, dal 1969"
  },
  {
    "id": "index-t023",
    "pagina": "index.html",
    "sezione": "Portfolio",
    "descrizione": "Nome del lavoro Metal Gear",
    "tipo": "semplice",
    "testo": "Metal Gear"
  },
  {
    "id": "index-t024",
    "pagina": "index.html",
    "sezione": "Portfolio",
    "descrizione": "Descrizione di Metal Gear",
    "tipo": "semplice",
    "testo": "Operazione Omega, azione in sei livelli"
  },
  {
    "id": "index-t025",
    "pagina": "index.html",
    "sezione": "Portfolio",
    "descrizione": "Nome del lavoro Radente",
    "tipo": "semplice",
    "testo": "Radente"
  },
  {
    "id": "index-t026",
    "pagina": "index.html",
    "sezione": "Portfolio",
    "descrizione": "Descrizione di Radente",
    "tipo": "semplice",
    "testo": "Volo 3D in cinque mondi"
  },
  {
    "id": "index-t027",
    "pagina": "index.html",
    "sezione": "Studio",
    "descrizione": "Occhiello: nome della sezione",
    "tipo": "semplice",
    "testo": "Studio"
  },
  {
    "id": "index-t028",
    "pagina": "index.html",
    "sezione": "Studio",
    "descrizione": "Occhiello: accanto al nome",
    "tipo": "semplice",
    "testo": "Bologna"
  },
  {
    "id": "index-t029",
    "pagina": "index.html",
    "sezione": "Studio",
    "descrizione": "Titolo, prima parte (chiara)",
    "tipo": "semplice",
    "testo": "Lo studio è a Bologna,"
  },
  {
    "id": "index-t030",
    "pagina": "index.html",
    "sezione": "Studio",
    "descrizione": "Titolo, seconda parte (verde)",
    "tipo": "semplice",
    "testo": "i progetti ovunque."
  },
  {
    "id": "index-t031",
    "pagina": "index.html",
    "sezione": "Studio",
    "descrizione": "Pulsante della mappa",
    "tipo": "semplice",
    "testo": "Apri in Google Maps",
    "link": "https://www.google.com/maps/search/?api=1&query=Via+dello+Scalo+12+40131+Bologna+BO"
  },
  {
    "id": "index-t032",
    "pagina": "index.html",
    "sezione": "Tool",
    "descrizione": "Occhiello: nome della sezione",
    "tipo": "semplice",
    "testo": "Tool"
  },
  {
    "id": "index-t033",
    "pagina": "index.html",
    "sezione": "Tool",
    "descrizione": "Occhiello: accanto al nome",
    "tipo": "semplice",
    "testo": "Banco di lavoro"
  },
  {
    "id": "index-t034",
    "pagina": "index.html",
    "sezione": "Tool",
    "descrizione": "Titolo, prima parte (chiara)",
    "tipo": "semplice",
    "testo": "Con cosa lavoro"
  },
  {
    "id": "index-t035",
    "pagina": "index.html",
    "sezione": "Tool",
    "descrizione": "Titolo, seconda parte (verde)",
    "tipo": "semplice",
    "testo": "ogni giorno."
  },
  {
    "id": "index-t036",
    "pagina": "index.html",
    "sezione": "Contatti",
    "descrizione": "Occhiello: nome della sezione",
    "tipo": "semplice",
    "testo": "Contatti"
  },
  {
    "id": "index-t037",
    "pagina": "index.html",
    "sezione": "Contatti",
    "descrizione": "Occhiello: accanto al nome",
    "tipo": "semplice",
    "testo": "Bologna e ovunque"
  },
  {
    "id": "index-t038",
    "pagina": "index.html",
    "sezione": "Contatti",
    "descrizione": "Titolo, prima parte (chiara)",
    "tipo": "semplice",
    "testo": "Manca solo"
  },
  {
    "id": "index-t039",
    "pagina": "index.html",
    "sezione": "Contatti",
    "descrizione": "Titolo, seconda parte (verde)",
    "tipo": "semplice",
    "testo": "il tuo progetto."
  },
  {
    "id": "index-t041",
    "pagina": "index.html",
    "sezione": "Contatti",
    "descrizione": "Modulo: nome del primo campo",
    "tipo": "semplice",
    "testo": "Nome"
  },
  {
    "id": "index-t042",
    "pagina": "index.html",
    "sezione": "Contatti",
    "descrizione": "Modulo: nome del secondo campo",
    "tipo": "semplice",
    "testo": "Email"
  },
  {
    "id": "index-t043",
    "pagina": "index.html",
    "sezione": "Contatti",
    "descrizione": "Modulo: nome del campo del testo",
    "tipo": "semplice",
    "testo": "Messaggio"
  },
  {
    "id": "index-t040",
    "pagina": "index.html",
    "sezione": "Contatti",
    "descrizione": "Modulo: pulsante",
    "tipo": "semplice",
    "testo": "Invia richiesta"
  }
]$j$::jsonb, aggiornato = now() where chiave = 'testi';
update public.contenuti set valore = $j$[
  {
    "id": "bio-foto",
    "pagina": "index.html",
    "sezione": "Bio",
    "descrizione": "La tua foto, grande sotto il titolo",
    "foto": "images/bio/ritratto.jpg",
    "alt": "Ritratto di Mark",
    "testi": [
      "index-t048"
    ],
    "decorativa": false
  },
  {
    "id": "lavoro-rainink",
    "pagina": "index.html",
    "sezione": "Rain Ink Tattoo",
    "descrizione": "Lavoro 01 · Siti",
    "foto": "images/lavori/rainink.jpg",
    "alt": "",
    "testi": [
      "index-t015",
      "index-t016"
    ],
    "decorativa": true
  },
  {
    "id": "lavoro-olimp",
    "pagina": "index.html",
    "sezione": "Olimp",
    "descrizione": "Lavoro 02 · Siti",
    "foto": "images/lavori/olimp.jpg",
    "alt": "",
    "testi": [
      "index-t017",
      "index-t018"
    ],
    "decorativa": true
  },
  {
    "id": "lavoro-metalgear",
    "pagina": "index.html",
    "sezione": "Metal Gear",
    "descrizione": "Lavoro 03 · Giochi",
    "foto": "images/lavori/metalgear.jpg",
    "alt": "",
    "testi": [
      "index-t023",
      "index-t024"
    ],
    "decorativa": true
  },
  {
    "id": "lavoro-radente",
    "pagina": "index.html",
    "sezione": "Radente",
    "descrizione": "Lavoro 04 · Giochi",
    "foto": "images/lavori/radente.jpg",
    "alt": "",
    "testi": [
      "index-t025",
      "index-t026"
    ],
    "decorativa": true
  }
]$j$::jsonb, aggiornato = now() where chiave = 'immagini';
