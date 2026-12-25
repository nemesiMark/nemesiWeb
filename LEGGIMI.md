# Nemesi — sito

## Area riservata fino alla 3.80 (Worker di Cloudflare e GitHub Pages)

Dalla 3.81 l'area usa Vercel e Supabase: vedi CLAUDE.md e le versioni.

Copiata da quella di Olimp con la skill `area-ris` (stesso impianto, aspetto e funzioni); cambiano nome, logo, caratteri del sito (Inter Tight, Geist), barra in alto nera come quella del sito e colore d'accento: il verde scuro del logo `#8ECE05` (più scuro `#79B003`), con il testo scuro `#0B1200` sopra (il bianco non avrebbe contrasto). Prefisso di localStorage `nemesiweb-`.

- **Accesso**: `area-riservata.html` (lucchetto in fondo alla barra, `noindex`), password controllata dal Worker, sessione di 30 giorni, «Esci», «Cambia password» (impronta PBKDF2 nel KV `DATI`), dopo 5 errori tutto bloccato per 15 minuti. Guida che si apre da sola al primo accesso, con le schede Foto | Testi (fino alla 3.34 anche Menu) e 6 schermate in `images/guida/` (i `data-punti` vengono da `riquadri.py` della skill). Riquadro «Spazio per le foto» su 1 GB.
- **Schede** (dalla 3.57): solo `Home`, la pagina dei mondi. Foto = le 6 foto dei lavori del Portfolio (`lavoro-*`, 1600 × 900); Testi = `index-t001`…`t040` divisi in Mondi (angoli), Portfolio, Studio, Tool, Contatti: 40 alla 3.57, 32 dalla 3.58 (i nomi dei mondi `t003`…`t010` sono diventati scritte in 3D fatte in Blender); anteprima «come sul sito» sulla pagina ferma (dentro un riquadro la pagina mostra le sezioni una sotto l'altra). `portfolio.html`, le sue gallerie e i lavori aggiunti con il + sono andati con il vecchio sito; `data/gallerie.json` è vuoto.
- **Schede fino alla 3.56**: `Home` (la pagina del sito), `Portfolio` (dalla 3.31: le stesse foto e testi dei lavori più i 7 testi `portfolio-t001`…`t007` in cima alla pagina) (la scheda `Menu` per il sottomenu Portfolio è stata tolta nella 3.35). In Home: **Foto** = le 6 foto dei lavori (`data/immagini.json`, `data-slot` sulle `<img>`: `lavoro-rainink`, `lavoro-olimp`, `lavoro-word`, `lavoro-excel`, `lavoro-metalgear`, `lavoro-radente`), tutte 16:9 a 1600 × 900, con nome e descrizione del lavoro nella stessa finestra; anteprima identica al sito (computer e telefono) con la foto da trascinare e ingrandire. **Testi** = 40 testi (`data/testi.json`, `data-testo` `index-t001`…`index-t040`): angoli dell'apertura, occhielli e titoli dei capitoli (ogni titolo è due testi: la parte scura e la parte verde), nome e descrizione dei lavori, testi del riquadro della mappa, frase finale e pulsante Scrivimi (il clic non si cambia).
- **Non si cambiano da qui**: le lastre dei Tool (`js/strumenti-icone.js`), le voci principali della barra, i nomi dei mondi in 3D (dalla 3.58), l'email, i numeri dei lavori, «Visita il sito ↗» e simili, il piè di pagina, il logo, i testi per Google.
- **Attenzione**: i testi e le foto con `data-testo` / `data-slot` si cambiano in `data/testi.json` e `data/immagini.json` (o dall'area), non a mano nell'HTML: `python3 scripts/genera_contenuti.py` li riscrive nella pagina (`--check` per controllare). Per un testo nuovo: `data-testo` nell'elemento e una voce nel JSON.
- **File**: `area-riservata.html` (in testa `<meta name="ar-api">`, con l'indirizzo del Worker; nello script `PAGINE`, `FORME`), `worker/area-riservata-worker.js` e `worker/wrangler.toml` (Worker `nemesiweb-area-riservata`, REPO `nemesiMark/nemesiWeb`, KV `DATI` id `0e74b3797bac4e6bbf0f678b438d95d0`), `scripts/genera_contenuti.py`, `data/*.json` (`gallerie.json`: dalla 3.36 i lavori aggiunti al Portfolio), `.github/workflows/pubblica.yml` (pubblica a ogni push su main), `js/vendor/sortable/`, `images/caricate/` (foto caricate dal titolare).
- **Attivazione** (fatta il 22/11/2026, versione 3.21; Worker https://nemesiweb-area-riservata.nemesi-mark.workers.dev):
  1. GitHub: token fine-grained solo per `nemesiWeb`, «Contents: Read and write».
  2. Cloudflare: dalla cartella `worker/` `npx wrangler kv namespace create DATI` (id in `wrangler.toml`), `npx wrangler deploy`.
  3. `npx wrangler secret put ADMIN_PASSWORD`, `SESSION_SECRET`, `GITHUB_TOKEN` (valori scritti nel terminale, mai nei file).
  4. GitHub → Settings → Pages → Source «GitHub Actions» e in `pubblica.yml` rimettere `push: branches: [main]`.
  5. Indirizzo del Worker in `<meta name="ar-api">`, poi push.

## Versioni

### 1.0 — 20/11/2026
- Prima versione: pagina unica scroll-film in puro codice.
- Apertura: wordmark NEMESI fatto di 21 aste → griglia a 6 colonne con misure → titolo → 4 riquadri lavori → il lavoro 01 a tutto schermo.
- Sezioni: Lavori (4, inventati), Servizi (4), motto «Niente di troppo», Metodo (4 fasi, corsa orizzontale), Studio, Contatti.
- Caratteri: Bodoni Moda, Geist, Geist Mono. Colori: carta #EEEBE4, inchiostro #111110, vermiglio #E0401A.
- Verifiche: copy-gate pulito, fluidità max 19 ms, schermate computer 1440×900 e telefono 390×844, movimento ridotto.

### 1.1 — 20/11/2026
- Lavori: solo Rain Ink Tattoo (01) e Olimp (02), con testi veri e link ai siti online; tolti i quattro lavori inventati.
- Copertine = schermate dei siti online (cartella images/lavori, versione computer e telefono); nel film due riquadri invece di quattro.

### 1.2 — 20/11/2026
- Apertura animata della hero (circa 1,7 s, una volta al caricamento): si disegna il righello, poi le 21 aste di NEMESI si tracciano lettera per lettera, poi le due righe del titolo salgono dalla maschera, infine colonna laterale e menu.
- Chi scorre, tocca o preme un tasto durante l'apertura la completa subito; niente apertura con «movimento ridotto» o con `?jump`.
- Corretto: il testo della hero catturava l'opacità iniziale nascosta (ora `fromTo`).

### 1.3 — 20/11/2026
- Fine del film: Olimp non sparisce più. I due riquadri si allargano in due pannelli uguali (16:10) sotto il titolo, con didascalia cliccabile (numero, nome, settore) che porta alla scheda; header sempre chiaro.
- Lavori: ogni progetto è una scheda completa (titolo grande, schermata computer + schermata telefono, descrizione, sei funzioni realizzate, pulsante «Visita il sito»). Sul telefono si vede solo la schermata del computer.

### 1.4 — 20/11/2026
- Apertura in 3D (Three.js r147, js/scena.js): le 21 aste di NEMESI sono travi lucide scure sospese nel buio, con luce vermiglia e ambra, braci, foschia e bagliore. Scorrendo la ripresa gira e le aste si ricompongono nella scritta, che diventa color carta e passa la mano alle aste HTML (stessi pixel). Poi il film prosegue come prima (griglia, titolo, lavori), tutto su fondo notte.
- Testi della hero più piccoli, in basso a sinistra; angoli di inquadratura e due etichette in alto.
- Più colore («Notte e vermiglio»): film, Servizi e Contatti su fondo notte; motto su campo vermiglio; numeri, fasi del Metodo, elenchi e dettagli in vermiglio; accenti dei titoli in ambra.
- Apertura al caricamento: la scena emerge dal buio, poi titolo, menu e righello.

### 1.5 — 20/11/2026
- Anteprime dei lavori rifatte (1440×810): Rain Ink con la sua barra di navigazione e la frase sotto la scritta RAIN INK; Olimp con la terza foto della hero (album sul tavolo). Immagini centrate nei pannelli.
- Tolto tutto quello che c'era dopo il film (schede dei lavori, Servizi, motto, Metodo, Studio) con il relativo CSS e JS: da ripensare. Resta solo il piè di pagina con i contatti (`<footer id="contatti">`).
- Menu: solo «Lavori» (porta alla fine del film, l'indice dei due lavori) e «Scrivimi». Le didascalie dei pannelli aprono i siti online in una nuova scheda.
- Verifiche: copy-gate pulito, fluidità max 18,9 ms, schermate computer e telefono.

### 1.6 — 20/11/2026
- Colori un po' più chiari (variante «A» scelta dal confronto): notte da #0E0C0B a #1F1A16, notte-2 da #17130F a #2A231D, vermiglio da #E8431C a #EE5028, ambra da #F2A93B a #F5B655; sfumature dietro i testi e fondo delle copertine intonati.
- Scena 3D intonata: sfondo e foschia #1F1A16, travi #3A302A (prima #2B231F), luce d'ambiente #4a382e.

### 1.7 — 20/11/2026
- Tornati i colori di prima (quelli della 1.5): la versione più chiara della 1.6 è tolta, sia nella pagina sia nella scena 3D.
- Tolta la sezione dei contatti («Hai un progetto? Scrivimi.», email, info, riga © e «Torna su») con il suo CSS e JS: ora la pagina finisce con i due pannelli dei lavori.
- Il bottone «Scrivimi» in alto apre l'email (mailto:ciao@nemesi.studio) invece di portare alla sezione.

### 1.8 — 20/11/2026
- Nuovi caratteri (proposta 2 tra tre messe a confronto): Instrument Serif per titoli e accenti in corsivo, Instrument Sans per i testi, JetBrains Mono per etichette e misure (prima Bodoni Moda, Geist, Geist Mono).
- Titoli più grandi per compensare il serif stretto: hero clamp(40px, 5.4vw, 88px), titolo dei lavori clamp(44px, 7vw, 112px); spaziatura dei titoli -0,02em.

### 1.9 — 20/11/2026
- Caratteri presi da Rain Ink Tattoo: Inter Tight (titoli in grassetto 700, corsivo per gli accenti in ambra e vermiglio; nomi dei lavori 600) e Inter per i testi. Restano JetBrains Mono per etichette e misure.
- Titoli riproporzionati per il carattere più pesante: hero clamp(34px, 4.4vw, 70px), frase sulla griglia clamp(32px, 4.2vw, 66px), titolo dei lavori clamp(36px, 5.6vw, 90px); spaziatura -0,03em.

### 1.10 — 21/11/2026
- Hero più essenziale: tolte la scritta «Disponibile da gennaio 2027» in alto a destra e la frase sotto il titolo («Siti, identità per il web e negozi online…»), con il loro CSS e la loro animazione d'apertura.

### 1.11 — 21/11/2026
- Hero: nascosto il titolo «Web design su misura. Niente di troppo.» (commentato nel codice, CSS e animazione restano per poterlo rimettere).

### 1.12 — 21/11/2026
- La scritta ad aste ora è «NEMESI WEB» (nuove lettere W, come una M capovolta, e B squadrata): su computer una riga sola (lettere più basse per starci), su telefono NEMESI sopra e WEB sotto. Anche la scena 3D ha le aste in più (35 invece di 21) e anche il logo in alto è NEMESI WEB.
- Nel passaggio alla griglia si muove tutta la scritta: le 21 aste di NEMESI diventano le linee come prima, le 14 di WEB volano anche loro sulle linee (verticali dalla 3ª colonna in poi, orizzontali sulle righe 1–3 e 5–7) e lì si spengono per non raddoppiarle. Aste più ravvicinate nella partenza (0,003 invece di 0,005) perché il movimento finisca in tempo.
- Titolo della scheda ed etichette: «Nemesi Web».

### 1.13 — 21/11/2026
- Barra di avanzamento ridisegnata: tolta la barra di scorrimento del browser; al suo posto, a destra, un filo sottile con tacche fitte (come il righello in basso). Il tratto percorso si riempie di vermiglio, con una tacca vermiglia che scende; sei tacche più lunghe segnano i capitoli del film (01–06), la corrente in vermiglio con il numero accanto. Al passaggio del mouse compaiono tutti i numeri e un punto sulla tacca.
- Si clicca (scorrimento morbido fino a quel punto) e si trascina come una barra normale; sul telefono più sottile e senza numeri. Compare con l'apertura.

### 1.14 — 21/11/2026
- Fine del film: tolte le didascalie sotto i pannelli (numero, nome, settore, freccia) e il righello in basso, che svanisce quando i lavori si allargano. I due pannelli scendono fino al margine e sono più grandi.
- I due pannelli sono cliccabili: aprono Rain Ink Tattoo e Olimp in una nuova scheda (il nome resta per i lettori di schermo). Al passaggio del mouse la schermata si ingrandisce appena.

### 1.15 — 21/11/2026
- Passaggio dai blocchetti 3D alla scritta NEMESI WEB molto più fluido:
  - il progresso della scena ora è ammorbidito (insegue lo scorrimento con un ritardo di circa 0,12 s), così i passi della rotella non danno più scatti;
  - curva più dolce (sinusoidale invece che cubica: velocità massima dimezzata), aste più ravvicinate tra loro (ritardi 0,12 + 0,04 invece di 0,16 + 0,06) e movimento di ciascuna più lungo;
  - le aste arrivano tutte entro l'82% della scena e la ripresa entro il 90%: al passaggio alle aste HTML è tutto fermo, niente salti; quando la scena si ferma si allinea esattamente.
- Risoluzione della scena 3D sul computer un po' più bassa (1,35 invece di 1,5 pixel per punto) per avere più fotogrammi al secondo sugli schermi Retina.

### 1.16 — 21/11/2026
- Pannelli dei lavori: al passaggio del mouse una cornice al neon ambra evidenzia il pannello scelto (filo chiaro #FFE3A6 di 1,5 px, staccato 6 px dal bordo, con alone ambra fuori e dentro), entrando con una leggera dissolvenza; la stessa cornice compare navigando con la tastiera (Tab).

### 1.17 — 21/11/2026
- Filo di avanzamento: i numeri dei capitoli (01–06) ora stanno a destra del filo invece che a sinistra, così «01» non si sovrappone più all'angolo in alto a destra della hero.

### 1.18 — 21/11/2026
- Titolo dei lavori: «Siti chiari, intuitivi, costruiti per durare.» (prima «veloci»).

### 1.19 — 21/11/2026
- Nuova sezione dopo il film, «App e giochi»: quattro riquadri 16:10 in fila (due per fila sul telefono) con numero, nome e genere sotto: 03 Parola (testi), 04 Foglio (calcolo), 05 Metal Gear (gioco d'azione), 06 Radente (gioco di volo). Schermate in images/lavori (parola-d, foglio-d, metalgear-d, radente-d, 2000×1125).
- Ogni riquadro apre l'app o il gioco online (GitHub Pages) in una nuova scheda; al passaggio del mouse la stessa cornice al neon ambra dei pannelli del film. Entrano in fila con una leggera salita.
- Header: dopo il film prende un fondo notte semitrasparente sfocato con un filo sotto, così il contenuto che scorre non si sovrappone a logo e menu; resta sempre chiaro.
- Filo di avanzamento: le tacche dei capitoli si ricalcolano sulla fine del film (la pagina ora è più lunga).

### 1.20 — 21/11/2026
- Sito chiaro («Tavolo luminoso»): tutto su fondo carta fredda #F6F6F3 invece che notte. Restano uguali film, movimento, impianto e caratteri.
- Colori: testo e aste in grafite #1E1F22, testo secondario #6A6B6F, linee al 14% di grafite, fondo secondario #ECECE7; un solo accento vermiglio più scuro #C9370F (contrasto leggibile su fondo chiaro). Tolta l'ambra: i corsivi dei titoli ora sono vermigli.
- Scena 3D: fondo e foschia color carta, travi in grafite satinata, luci da studio chiaro con una luce vermiglia di taglio; tolti braci, macchie di foschia, bagliore dietro la scultura e bagliore in post (UnrealBloom, con i suoi due script). Alla fine le travi diventano color inchiostro, identiche alle aste HTML.
- Header, filo di avanzamento e righello in grafite; dopo il film l'header ha un fondo carta semitrasparente sfocato. Bottone «Scrivimi» grafite con testo chiaro.
- Pannelli dei lavori e riquadri di App e giochi: al passaggio del mouse una cornice vermiglia sottile al posto del neon ambra; i riquadri hanno un filo grigio intorno.
- Verifiche: copy-gate pulito, fluidità max 24,8 ms, schermate computer 1440×900 e telefono 390×844.

### 1.21 — 21/11/2026
- Nuovo logo «nemesi web»: simbolo ridisegnato in vettoriale (images/logo/nemesi-mark.svg, dall'originale images/logo/nemesi-web-originale.png) con nastro grafite e due pezzi viola sfumati, filo viola, scritta in Outfit 500 («nemesi» grafite, «web» viola sfumato). Anche icona della scheda. Il logo è sempre visibile (prima compariva solo dopo la scritta ad aste).
- Accento del sito dal vermiglio al viola del logo: #6D2FE8 (lilla #B66BFA per le sfumature, viola scuro #4A16B8 per i rilievi). Anche la luce di taglio della scena 3D è viola (#7B3FF2).
- Navbar come quella di Rain Ink, ma chiara: lastra sospesa con angoli arrotondati, bordo sottile e ombra morbida, luce viola che corre avanti e indietro sul bordo (9 s; ferma con «movimento ridotto»), più bassa scorrendo. Voci Siti, App, Giochi: al passaggio del mouse si sollevano e si ingrandiscono; la voce della sezione in cui sei è in rilievo con un trattino viola. «Scrivimi» è un bottone viola in rilievo con la busta, si abbassa al clic.
- Telefono: logo, panino (tre linee che diventano una X) e quadratino viola con la busta; il menu scende piegato in avanti con le voci in fila (30 ms l'una); si chiude toccando fuori, una voce o con Esc.
- Sezioni separate: «App» (03 Parola, 04 Foglio) e «Giochi» (05 Metal Gear, 06 Radente), due riquadri grandi per riga, ognuna con la sua intestazione. «Siti» porta alla fine del film (Rain Ink e Olimp).
- Verifiche: copy-gate pulito, fluidità max 19,8 ms, schermate computer e telefono, menu del telefono aperto senza errori.

### 1.22 — 21/11/2026
- Navbar più stretta: al massimo 720 px, centrata (prima larga quanto la pagina). Sul telefono resta come prima.
- Sfondo «grigio perla» #E4E4E8 al posto della carta quasi bianca (#F6F6F3), anche nella scena 3D; pannelli #EDEDF0; testo secondario un po' più scuro (#5C5D62) per restare leggibile sul grigio.
- Bastoncini più fluidi:
  - il film insegue lo scorrimento con dolcezza (scrub 0,6 s invece che agganciato al millimetro);
  - il volo delle aste dalla scritta alla griglia è più lungo (0,27 invece di 0,2 della timeline), con curva sinusoidale al posto di quella cubica (niente scatto a metà corsa) e partenze più ravvicinate (0,002);
  - nella scena 3D il progresso ammorbidito insegue lo scorrimento con una costante di ~280 ms (prima 120 ms).
- Tolta la frase «Ogni elemento deve guadagnarsi il posto.» con il suo CSS e la sua animazione; il titolo «Siti chiari, intuitivi, costruiti per durare.» arriva prima (0,46 invece di 0,53 della timeline).
- Verifiche: copy-gate pulito, fluidità max 19,4 ms, schermate computer e telefono.

### 1.23 — 21/11/2026
- Navbar a larghezza intermedia: al massimo 960 px (nella 1.22 erano 720).
- Fondo della navbar avorio caldo (#FDFAF5 → #F8F1E6, bordo e ombre calde); voce attiva e passaggio del mouse da bianco ad avorio #F4ECDF; anche il menu del telefono è avorio.
- Logo e accento in arancio al posto del viola: simbolo con pezzi arancio sfumati (#FFC27A → #F5892A → #C94A06), filo e «web» arancio. Accento #F07A1A per luci, filo a destra, trattino della voce attiva e luce di taglio della scena 3D; #C2540A per i corsivi dei titoli e #A34604 per i numeri piccoli (contrasto leggibile sul grigio); bottone «Scrivimi» arancio scuro (#E8731A → #BD4F08) con testo bianco.
- Riquadri dei lavori (Rain Ink, Olimp) e di App e Giochi: al passaggio del mouse (e con Tab) contorno al neon arancio, con filo chiaro #FFD2A1 e alone arancio fuori e dentro.
- Verifiche: copy-gate pulito, fluidità, schermate con il mouse sopra i riquadri.

### 1.24 — 21/11/2026
- Logo arancio identico all'originale viola: ricavato dall'immagine originale cambiando solo il viola in arancio (stesse forme, sfumature e bagliore), con il nero reso trasparente. File: images/logo/nemesi-web-arancio.png (completo, con «Web design • Digital solutions»), images/logo/nemesi-web-nav.png (per la navbar, senza motto), images/logo/favicon.png (icona della scheda). Tolto il simbolo vettoriale nemesi-mark.svg e il carattere Outfit.
- Navbar scura come Rain Ink: lastra grafite (#24252A → #121316) con rilievo e ombra profonda, voci grigio chiaro, voce attiva su grafite più chiaro con trattino arancio, luce arancio sul bordo, panino scuro; menu del telefono scuro.
- App e Giochi in stile film: ognuna è una scena fissata (2,4 altezze di schermo, scrub 0,6 s). Le linee della griglia a 6 colonne si tracciano, sale il titolo grande («App», «Giochi»); in App i riquadri si aprono dall'alto dentro una cella e poi si allargano affiancati, in Giochi entrano di lato come una pellicola (inclinati, poi si posano); alla fine compaiono numero, nome e genere. «App» e «Giochi» nel menu portano alla fine della loro scena.
- Titolo «Siti chiari, intuitivi, costruiti per durare.»: la maschera delle parole tagliava il corsivo a destra (tra «costruiti» e «per» sembrava mancare lo spazio); ora ha un margine per la sporgenza.
- Aste 3D più definite: si disegnano direttamente sul canvas (tolta la post-produzione EffectComposer, che spegneva l'antialias), antialias anche sul telefono, risoluzione fino a 2× sugli schermi Retina (prima 1,35×). Tolti i sei script della post-produzione.
- Corretto: nella 1.22 un commento aveva inghiottito `invalidateOnRefresh:true` del film.
- Verifiche: copy-gate pulito, fluidità max 19,9 ms, schermate delle scene su computer e telefono, nessun errore in console.

### 1.25 — 21/11/2026
- Bastoncini più scuri: travi 3D in grafite #232428 (prima #3A3B40) con luci un po' più basse; alla fine e nelle aste HTML colore #141518 (prima #1E1F22).
- Ancora più fluidi: il film e le scene di App e Giochi inseguono lo scorrimento in 1 s (prima 0,6 s), lo scorrimento morbido è più dolce (lerp di Lenis 0,07 invece di 0,09) e nella scena 3D il progresso ammorbidito ha una costante di ~400 ms (prima 280 ms).
- Verifiche: copy-gate pulito, fluidità max ~20 ms (tre misure).

### 2.0 — 21/11/2026 · «Dritto e rovescio», sito rifatto da zero
- Rifatto tutto da capo con la skill sito-film (Corsia A, solo codice). Il concept è stato scelto dopo lo sparring con un sub-agent: «Dritto e rovescio». Nemesi è l'opposto, e i lavori sono coppie di opposti: Siti «Pelle e carta», App «Lettere e numeri», Giochi «Piano e profondità». Appunti di produzione in BRIEF.md.
- Un solo oggetto per tutto il film, la «lastra»: nera laccata, a due strati, con il bordo arancio acceso come le facce laterali del logo e una luce che le corre intorno. La camera va solo avanti.
  - Apertura: il logo grande (PNG originale, mai modificato) sopra una riga di luce arancio, cioè la lastra vista di taglio. Il logo vola nella navbar e si posa esattamente sul logo della barra.
  - Siti: la lastra si alza e si accende su Rain Ink (01); mezzo giro e sul rovescio c'è Olimp (02).
  - App: mezzo giro su Parola (03), poi la lastra si sdoppia nello spessore e sulla faccia interna c'è Foglio (04).
  - Giochi: gli strati si richiudono e mezzo giro porta Metal Gear (05). La camera la attraversa mentre la faccia si sbriciola in pixel che bruciano d'arancio, poi vola tra anelli di luce fino allo schermo di Radente (06).
  - Scrivimi: la lastra torna da dietro la camera, gira e mostra una faccia vuota con «Manca solo il tuo progetto.», il bottone Scrivimi e l'email.
- Colori presi dal logo nero e arancio:
  - nero #08080A, grafite #17171B / #212126, bianco #F4F3F1, fumo #8E8E99;
  - arancio #F56F27 (luce #FFA54D, ombra #EA4006, brace #C92C02, oro #F9D377).
  - I titoli hanno una parte bianca e un corsivo arancio chiaro, come «nemesi» e «web».
- Caratteri: Bodoni Moda per i titoli (tondo e corsivo), Geist per i testi, Geist Mono per le etichette. Sono copie locali in fonts/, senza richieste a Google.
- Testi:
  - Siti: «Siti chiari, intuitivi, costruiti per durare.» (resta quello approvato).
  - App: «Scrivere e calcolare, dal browser al Mac.»
  - Giochi: «Mondi interi, dentro una pagina web.»
  - Finale: «Manca solo il tuo progetto.»
  - Didascalie dei sei lavori: numero, nome, una riga e l'azione (Visita il sito, Apri l'app, Gioca).
- Navbar scura come prima: lastra grafite con la luce arancio che corre, Siti / App / Giochi e Scrivimi; sul telefono panino e busta. Le voci portano ai capitoli del film. A destra c'è il filo di avanzamento con le tacche dei capitoli.
- Al passaggio del mouse (e con Tab) la lastra si accende di un alone al neon arancio. Il lavoro si apre con un clic, perché i link veri stanno sopra le facce 3D, deformati con la stessa prospettiva.
- Apertura al caricamento (circa 2 s): barra di caricamento, poi si accende la riga di luce, compare il logo e scende la navbar.
- Con «riduci movimento» o senza WebGL c'è una pagina statica completa: logo, riga di luce in CSS, i sei lavori con le immagini e Scrivimi.
- Aperto dal disco (doppio clic): immagini e caratteri arrivano incorporati da js/lavori-dati.js e js/caratteri-dati.js, caricati solo in quel caso.
- File:
  - nuovo js/lastra.js (scena 3D);
  - immagini dei lavori a 1600 px (images/lavori/<nome>.jpg);
  - tolti js/scena.js (la 1.25 è in archivio/1.25 e nella storia di git) e gli script di Three.js non più usati (post-produzione, RoomEnvironment, RoundedBoxGeometry).
- Verifiche:
  - copy-gate pulito;
  - fluidità max 19,7 ms (p95 18,5) su tutto il film;
  - schermate su computer 1440×900 e telefono 390×844;
  - pagina statica e apertura dal disco.

### 2.1 — 21/11/2026
- Apertura rifatta: niente più logo grande al centro. Il logo resta nella barra, visibile da subito, e nella pagina statica.
- Al suo posto ci sono le aste 3D, cioè i pezzi della lastra: 12 file di bastoncini neri laccati con i fianchi arancio.
  - Stanno in una vista esplosa, una fila sopra l'altra.
  - Si muovono di continuo con un'onda di torsione e una di rollio, e una luce scorre lungo ogni asta.
  - Scorrendo, una fila alla volta (dal fondo verso chi guarda) smette di girare, i pezzi si chiudono e la fila scende al suo posto sulla lastra distesa, con un lampo arancio all'arrivo.
  - Poi una riga di luce passa sulla lastra e la salda.
- Da lì in poi tutto resta come nella 2.0: la lastra si alza e lo schermo si apre dal basso verso l'alto con Rain Ink.
- All'inizio la camera guarda la lastra dall'alto e scende mentre la lastra si alza.
- Apertura al caricamento: le aste si accendono una dopo l'altra, poi scende la barra.
- Menu più fluido (Siti, App, Giochi, logo e filo a destra):
  - prima il film correva a tutta velocità fino alla tappa e i giri sembravano a scatti;
  - ora un salto lungo passa per un attimo di nero (0,34 s), riparte poco prima della tappa e ci arriva scorrendo piano (1,4 s);
  - i salti brevi restano uno scorrimento morbido.
- Il copione si allunga di 1,1 schermi, quelli dell'apertura: ora il film finisce a 12,1 schermi.
- Verifiche:
  - copy-gate pulito;
  - fluidità max 18,2 ms su tutto il film;
  - salto dal menu: la pagina salta quando il nero è pieno, e poi avanza per fotogramma 9 volte più piano di prima;
  - schermate su computer e telefono, apertura al caricamento, pagina statica.

### 2.2 — 22/11/2026
- Nuova icona della scheda: il logo è ora `images/logo/favicon.png` (originale 1536×1024, sfondo trasparente). La vecchia icona è `favicon2.png` e non è più usata.
- Prima Chrome riceveva direttamente l'originale, rettangolare e da 1,3 MB, e nella scheda lo mostrava male.
- Ora dall'originale (che resta intatto) si ricavano icone quadrate, ritagliate attorno al logo:
  - `favicon-32.png` e `favicon-16.png` per la scheda, con sfondo trasparente (si legge sia sulle schede chiare sia su quelle scure);
  - `favicon-180.png` per la schermata Home di iPhone e iPad, su fondo nero.
- Nei link c'è `?v=2.2` perché Chrome tiene a lungo in memoria le icone vecchie.

### 2.3 — 22/11/2026
- Sfondo meno scuro: da quasi nero #08080A a grafite scuro #17171C, nella pagina e nella scena 3D (fondo, nebbia, sfumatura ai bordi più leggera). Anche i grigi vicini salgono di pari passo.
- Aste dell'apertura: sullo sfondo più chiaro le barrette nere ora si staccano. In più il bordo della faccia nera che guarda la luce prende un filo di luce calda, nitido a un pixel, che si accende quando ci passa la luce che scorre.
- Bordo arancio della lastra: di fronte lo spigolo è più sottile di un pixel e si vedeva sgranato, a puntini. Ora c'è un filo disegnato sul bordo della faccia, largo sempre un pixel a qualunque distanza, che si unisce allo spigolo: la linea resta leggera ma continua.
- Caratteri:
  - titoli in Bodoni con taglio ottico fisso (`opsz` 24): con «auto» Chrome sceglieva il taglio da manifesto, con filetti così sottili che le lettere si spezzavano;
  - scritte piccole in maiuscolo (es. «DESIGN E SVILUPPO», «PORTFOLIO 2026», «VISITA IL SITO») più grandi e più spesse;
  - grigi dei testi più chiari: descrizioni, email, piede.
- Verifiche: copy-gate pulito, fluidità max 21,4 ms, schermate su computer (anche a densità doppia) e telefono.

### 2.4 — 22/11/2026
- Alone arancio attorno alla lastra (al passaggio del mouse): prima si fermava di colpo sul bordo di un riquadro; ora il piano è più grande e l'alone si spegne piano fino a zero.
- Barra di navigazione con il fondo nero (anche il menu a tendina del telefono).
- Titoli nel carattere della scritta RAIN INK: Inter Tight 800, al posto del Bodoni. La seconda riga resta arancio, dritta. Tolti i file del Bodoni; rigenerato `js/caratteri-dati.js`.

### 2.5 — 22/11/2026
- Barra: i tasti Siti, App, Giochi e Scrivimi hanno il fondo nero come la barra; al passaggio del mouse prendono un contorno arancio sfumato. Nero anche il tasto del menu sul telefono.
- Scrivimi diventa un tasto come gli altri (apre l'email); sul telefono sta nel menu.
- In fondo a destra, al posto di Scrivimi, il tasto arancio «Area riservata» con il lucchetto (sul telefono solo il lucchetto). Per ora porta a `area-riservata.html`, una pagina segnaposto con «Presto qui i tuoi progetti.» e «Torna al sito».

### 2.6 — 22/11/2026
- Barra: «Scrivimi» diventa «Contattaci» (anche nel filo a destra); il tasto dell'area riservata è solo il lucchetto, senza scritta.
- Alone al passaggio del mouse uguale su tutti i lavori: su Metal Gear (che sta sul retro della lastra, dopo i mezzi giri) l'alone esterno non si vedeva, perché il piano dell'alone era visibile solo da davanti. Ora si vede da entrambi i lati.
- Metal Gear: nuova anteprima presa dal gioco online dopo l'aggiornamento grafico (`metalgear-d.jpg` 2000×1125 e `metalgear.jpg` 1600×900), aggiornata anche in `js/lavori-dati.js`.

### 2.7 — 22/11/2026
- Radente: nuova anteprima presa dal gioco online dopo l'aggiornamento grafico (Radente 2.0, con il jet): `radente-d.jpg` 2000×1125 e `radente.jpg` 1600×900, aggiornata anche in `js/lavori-dati.js`.

### 2.8 — 22/11/2026
- Sfondo delle pagine grigio cemento `#9AA0A8` (prima grafite `#17171C`) in `index.html`, `area-riservata.html` e nella scena 3D (colore di fondo e nebbia in `js/lastra.js`); `theme-color` aggiornato.
- Testi sul cemento scuri: `--inchiostro` #15161A, secondari `--fumo-c` #383C44, arancio dei testi `--arancio-t` #A82E00 (l'arancio chiaro non si leggeva). Vignettatura ai bordi più leggera, filo di avanzamento scuro.
- Il finale sulla faccia nera della lastra resta con testi chiari. Barra, menu del telefono e bottoni restano neri.
- Area riservata: il logo sta su una piastra nera, perché la scritta «nemesi» è bianca.

### 2.9 — 22/11/2026
- Nuova apertura: il logo in 3D (`js/logo3d.js`, Three.js r147). È il nastro nero piegato con il dorso grigio e il filo arancio, con il triangolo e la barra arancio accesi.
- Effetto come nel video di riferimento: un filtro a schermo taglia il logo in strisce verticali sottili, sfalsate e tremolanti, con frange rosso/blu e un filo di arcobaleno. Il logo si compone dall'alto in circa 2 s, resta e gira piano, con qualche riga che ogni tanto scatta.
- Passaggio al sito: quando il sito ha caricato (e il logo è rimasto almeno fino a 2,9 s) il logo si sfalda in una pioggia di strisce che cadono. Il fondo si scioglie e dietro si accendono le aste dell'apertura, poi scende la barra. Chi scorre, tocca o preme un tasto salta il logo.
- Il logo prende il posto della vecchia barra di caricamento (`.pre`). Con `?jump`, «riduci movimento» o senza WebGL non c'è.
- Verifiche: sito pronto in circa 5,1 s (3,0 s saltando il logo), fluidità max 19,9–25,6 ms, controllo dei testi pulito, schermate computer e telefono.

### 3.0 — 22/11/2026
- Il colore d'accento passa dall'arancio al verde lime `#CDFD67`, preso dal bottone di riferimento, ovunque. Cambiano bottoni («Contattaci», «Scrivimi», area riservata), aloni e neon, la luce che corre sul bordo della barra, il bordo della lastra, le aste dell'apertura, gli anelli, la riga di luce, il pulviscolo, i riflessi dello studio 3D e il logo in 3D dell'apertura.
- Ogni arancio è diventato il verde con la stessa luminosità; i toni scuri sono un po' più cupi. Il testo dei bottoni è blu notte `#030B1F`, come nel riferimento. I testi d'accento sul cemento sono verde scuro `#2F5600`, per restare leggibili.
- Logo e icone della scheda: nuove copie verdi (`nemesi-web-verde.png`, `nemesi-web-nav-verde.png`, `favicon-verde*.png`, link `?v=3.0`). Gli originali arancio restano intatti in `images/logo/`.
- Verifiche: controllo dei testi pulito, fluidità max 22,7 ms, schermate di apertura, film, finale, area riservata e telefono.

### 3.1 — 22/11/2026
- Le parole d'accento dei titoli («costruiti per durare.», «dentro una pagina web.», «i tuoi progetti.» nell'area riservata) ora sono nel verde lime `#CDFD67` del bottone (prima verde scuro `#2F5600`). Un'ombra blu notte leggera le stacca dal grigio cemento.
- Le scritte piccole d'accento (numeri dei lavori, «Gioca», la parola evidenziata sopra i titoli) restano verde scuro, perché in lime a quella misura sul cemento non si leggerebbero.

### 3.2 — 22/11/2026
- App: Parola ora si chiama **Word** (03) e Foglio **Excel** (04), nelle didascalie, nelle etichette per i lettori di schermo e nella descrizione della pagina. Gli indirizzi restano `nemesimark.github.io/parola/` e `/foglio/`.
- Nuove anteprime `parola-d.jpg`/`parola.jpg` (Word, dal sito online) e `foglio-d.jpg`/`foglio.jpg` (Excel, dal sito online), aggiornate anche in `js/lavori-dati.js`.

### 3.3 — 22/11/2026
- Barra: la linea verde non corre più sul bordo, ora è fissa e accesa su tutto il contorno, con un alone leggero.
- Tasti Siti, App, Giochi, Contattaci in rilievo come quello del lucchetto: scuri, con luce sul bordo alto e spessore sotto; al passaggio del mouse si alzano con un filo verde, al clic si abbassano. In rilievo anche il tasto del menu sul telefono e le voci del menu aperto.
- Verifiche: controllo dei testi pulito, fluidità max 46,1 ms, schermate barra su computer (anche al passaggio del mouse) e telefono (anche con il menu aperto).

### 3.4 — 22/11/2026
- Logo in SVG, nero e verde, ricalcato sul logo originale: forme ridisegnate a vettori sopra il disegno originale, sfumature e luci misurate sull'originale. File: `nemesi-web.svg` (con il motto, pagina statica), `nemesi-web-barra.svg` (barra del sito e area riservata, stessa misura e posizione di prima), `nemesi-simbolo.svg` (solo il simbolo), `icona.svg` con `icona-16/32/180.png` (icone della scheda e dell'iPhone, `?v=3.4`). Il motto è in Jost (licenza OFL) convertito in tracciati. I PNG del logo restano intatti.
- Logo in 3D rifatto (`js/logo3d.js`, forma in `js/logo-forma.js`): costruito dalla forma vettoriale, con la faccia nera davanti, il nastro grigio che si piega all'indietro, il triangolo verde incassato, la barra, lo spessore con il bordo verde e il neon attaccato ai bordi. Sulle facce c'è il disegno del logo, quindi di fronte è identico all'originale; una banda di luce passa sul nastro e sui pannelli e il logo gira appena.
- Apertura come il video di riferimento, su nero: le strisce verticali piovono dall'alto con i colori del logo (frange verde giallo a sinistra e verde menta a destra), il pieno sale dal basso con il bordo frastagliato e le sbavature, poi il logo resta con la luce che passa.
- Dopo il logo: il pieno torna strisce dal basso e le strisce cadono, il nero scende a colonne sottili partendo dal centro e scopre il cemento; le file delle aste cadono dall'alto una dopo l'altra girando e si accendono con un lampo quando toccano; poi scende la barra. Si può scorrere 1,6 s dopo l'inizio dell'uscita.
- Durante il nero la scena 3D dietro disegna un fotogramma su tre e per tutta l'apertura non abbassa la risoluzione; sul telefono la barra del browser è nera durante l'apertura.
- Corretto: con un indirizzo `#capitolo` il velo dell'apertura restava sopra la pagina e la barra non compariva.
- Il ricalco del logo e il laboratorio del logo 3D sono in `archivio/logo-svg/` (fuori da git); il video di riferimento è escluso da git.
- Verifiche: controllo dei testi pulito, fluidità max 19,7 ms, sito pronto in 6,6 s (4,0 s toccando dopo 1 s), apertura registrata su computer 1440×900 e telefono 390×844, da file locale, con «riduci movimento», con `#siti` e area riservata.

### 3.5 — 22/11/2026
- Repository dei lavori rinominati come le cartelle: i link portano ai nuovi indirizzi `rainInk/` (prima `inkubo/`), `olimp/` (prima `trama/`), `word/` (prima `parola/`) ed `excel/` (prima `foglio/`). La cartella del sito ora si chiama `nemesiWeb`.

### 3.6 — 22/11/2026
- Tolti i file di riepilogo della chat (`riepilogo-*.txt`, mai finiti online): ora il passaggio tra chat lo fa la mod di handoff. Aggiornato `CLAUDE.md`.

### 3.7 — 22/11/2026
- Nuova pagina di prova `strumenti.html` (per ora a parte, non collegata dal sito): sei lastre 3D laccate con gli spessori verdi (Claude, VS Code, GitHub, Figma, Cloudflare, Supabase) in giostra intorno a un asse verde, su pavimento a griglia. Girano da sole una alla volta e seguono lo scorrimento; si fermano sempre con una lastra davanti, con didascalia e punti per sceglierla (anche frecce della tastiera).
- Icone da simple-icons (CC0) in `images/strumenti/`, tracciati in `js/strumenti-icone.js`. Con «riduci movimento» o senza WebGL: griglia ferma di lastre.
- Verifiche: controllo dei testi pulito, fluidità max 18,6 ms, schermate 1440×900 e 390×844.

### 3.8 — 22/11/2026
- Icona del sito di nuovo con lo sfondo trasparente (come dalla 2.2): dalla 3.4 `icona.svg` e `icona-16/32/180.png` avevano un quadrato nero arrotondato dietro il logo, che compariva nei segnalibri. Tolto il fondo anche nel generatore (`archivio/logo-svg/trace/build_svg2.py`), così non torna quando si rigenera il logo. Link delle icone a `?v=3.8`.

### 3.8 — 22/11/2026
- `strumenti.html`: lastre nei colori originali come le icone delle app, corpo intero (facce e spessori) del colore della marca: Claude arancio con logo bianco, VS Code blu con logo bianco, GitHub nero con logo bianco, Figma nero con il logo a cinque colori, Cloudflare bianco con la nuvola arancio, Supabase nero con il logo verde. Anche la griglia ferma usa questi colori.
- Più definizione: marchi disegnati su texture da 2048 px con filtro anisotropo, bordi arrotondati più lisci, disegno almeno a 1,5× anche sugli schermi normali; tolta la correzione di tono che sbiadiva i colori delle marche.
- Verifiche: controllo dei testi pulito, fluidità max 19,2 ms, schermate 1440×900 e 390×844.

### 3.9 — 22/11/2026
- Strumenti: aggiunto Netlify (petrolio con il logo turchese), ora sono sette lastre.
- Lavoro 02: al posto di Olimp c'è l'anteprima dell'area riservata di Rain Ink (`images/lavori/areariservata.jpg`, dalla schermata Portfolio della sua guida, senza il riquadro viola). Stesso effetto nel film, ma senza collegamento: si vede e non si clicca. Didascalia «02 Rain Ink · Area riservata, Foto e testi del sito, gestiti dal titolare». Rigenerato `js/lavori-dati.js`.
- Nuovo capitolo nel film, tra Siti e App: «Strumenti, Con cosa lavoro ogni giorno.». A metà del mezzo giro verso Word la lastra si ferma di taglio, si fa sottile e diventa l'asse verde; dal suo bordo escono a ventaglio sette lastre nere che si accendono nei colori delle marche e girano una alla volta davanti, con la didascalia sotto; poi rientrano e il mezzo giro riprende verso Word. La camera sale un poco per guardare la giostra dall'alto.
- Tecnica: in `js/lastra.js` il copione K è rimasto quello di prima; `GW` e `warp()` fermano il film per `GW.gd` (3,1) schermi. In `index.html` i tempi dopo l'inizio della giostra passano da `X()`. Il film ora finisce a 15,2 schermi. Tappa «Strumenti» sul filo di avanzamento. Nella pagina ferma (riduci movimento) gli strumenti sono un elenco con le icone.
- Verifiche: controllo dei testi pulito, fluidità max 20,4 ms, schermate 1440×900 e 390×844 di tutta la giostra, di Word, di Radente e del finale.

### 3.10 — 22/11/2026
- Lavoro 02 (area riservata di Rain Ink): al passaggio del mouse si illumina come gli altri lavori (contorno al neon), però resta senza collegamento e il puntatore non diventa la manina.

### 3.11 — 22/11/2026
- Giostra degli strumenti: l'asse verde ora parte dal piano dell'orbita e sale (più corto, non arriva al titolo), senza scendere sotto le lastre; la didascalia (casa, nome, riga) sta un poco più in basso. Così testo e asse non si sovrappongono più.

### 3.12 — 22/11/2026
- Giostra degli strumenti, nuova chiusura verso le App («risucchio e saldatura»): la giostra accelera e stringe il raggio, le lastre si assottigliano in fili di luce verde e finiscono dentro l'asse, che lampeggia; la lastra torna intera di taglio e finisce il mezzo giro su Word, mentre la barra di luce accende Word. Prima le lastre rientravano sparse e la lastra si riapriva di sbieco.
- La lastra davanti della giostra porta al sito ufficiale dello strumento (nuova scheda): velo trasparente deformato sulla sua faccia, con il contorno al neon al passaggio del mouse; raggiungibile anche con la tastiera. Indirizzi in `js/strumenti-icone.js` (`url`). Nella pagina ferma il nome di ogni strumento è un collegamento.
- Verifiche: controllo dei testi pulito, fluidità e schermate della chiusura fotogramma per fotogramma.

### 3.13 — 22/11/2026
- Giostra degli strumenti, ingresso uguale all'uscita (al contrario): la lastra di taglio si assottiglia nell'asse, lampo, dall'asse escono fili di luce verde che girano, rallentano, si allargano in lastre e si accendono nei colori delle marche.
- Giro da sole: se chi guarda resta fermo dentro la giostra, dopo un attimo (1,3 s) le lastre continuano a passare davanti una alla volta, ogni 3,2 s, e si fermano sempre con una lastra davanti; appena si scorre di nuovo, il giro riparte da dove sono arrivate. Ai capi della giostra il giro da sole si scioglie in quello dei fili.
- Verifiche: schermate dell'ingresso fotogramma per fotogramma; da fermi la lastra davanti passa 2 → 3 → 4 → 5 ogni 3,2 s; fluidità nella norma.

### 3.14 — 22/11/2026
- Apertura un poco più lenta e morbida: tutto il movimento del logo 3D (strisce, pieno, luce, uscita) e la caduta delle aste, la barra e gli angoli scorrono più piano del 18% (`LENTO` in `js/logo3d.js`, `intro.timeScale` in `index.html`), sempre insieme.
- Giostra: quando si riprende a scorrere dopo il giro da sole, si riparte dalla lastra che si ha davanti. Scendendo il giro va sempre avanti e arriva all'ultima lastra giusto per l'uscita; salendo torna indietro fino alla prima. Niente più giro all'indietro all'uscita (`gioMap`, ancora `xa`/`fa` in `AUTO`).
- Barra: nuova voce «Tool» tra Siti e App (indirizzo `#tool`, anche `#strumenti` funziona); nel filo laterale «Strumenti» diventa «Tool».
- Eliminata la pagina di prova `strumenti.html`.

### 3.15 — 22/11/2026
- Apertura ancora più lenta: `LENTO` 1,4 (prima 1,18), stesso `timeScale` per la timeline `intro`.
- Barra: tolta la linea verde sul contorno (con l'alone che sembrava pulsare); al suo posto una sfumatura verde ferma e morbida su tutti i lati (`box-shadow` di `.slab`).
- Giostra: tolta la lastra sottile che restava dentro l'asse verde a giostra aperta; sparisce nel lampo d'ingresso e torna nel lampo d'uscita.

### 3.16 — 22/11/2026
- Tasti della barra (Siti, Tool, App, Giochi, Contattaci e il lucchetto): al passaggio del mouse zoom più marcato (1,1) e alone verde sfumato su tutti i lati; tolta la linea di contorno verde. Anche il tasto scelto con la tastiera ha l'alone al posto della linea.

### 3.17 — 22/11/2026
- Nuovo capitolo «Studio» (voce nella barra tra Giochi e Contattaci, indirizzo `#studio`): dopo Radente la lastra torna con la faccia vuota, avanza verso chi guarda e la faccia si apre nella mappa a tutto schermo; poi si richiude, la lastra torna al suo posto e compare «Manca solo il tuo progetto.».
- La mappa è quella di «Dove siamo» di Rain Ink 6.26 (skill mappa-uni, `js/mappa.js`, MapLibre 5.6.0 in `vendor/maplibre/`): dalla Terra vista dallo spazio a via dello Scalo 12 in 14 s, con le soste Italia → Emilia-Romagna → Bologna → Porto-Saragozza, contorni al neon verde lime (`#F6FFE4`, `#CDFD67`, `#A6EF0B`) e segnaposto «Nemesi Web» che apre Google Maps. Parte quando la faccia si è aperta del tutto.
- Consenso: il sito non ha altri cookie, quindi niente barra; vale il riquadro «Mostra la mappa» (scelta ricordata in localStorage, chiave `nemesi_cookie_v1`).
- Copione: `MW` in `js/lastra.js` ferma il film a `K.fin1` per 3,2 schermi (`poseMappa`, `S.mappa()`), `X()` in `index.html` slitta anche dopo la mappa; la frase finale e il bottone Scrivimi arrivano dopo la mappa e non si cliccano prima che compaiano. `K.end` passa da 15,2 a 18,4.
- Pagina ferma («riduci movimento»): sezione Studio con la mappa nel riquadro alto 600 px, come in Rain Ink.

### 3.18 — 22/11/2026
- Studio: quando la mappa si apre (dalla faccia fino al tutto schermo) titolo e occhiello diventano chiari, con un'ombra leggera, così si leggono sopra le foto satellitari; «Bologna» nell'occhiello in verde lime.
- Giostra Tool: asse verde più basso (alto 1,5 invece di 2,2): parte sempre dall'orbita e finisce poco sopra le lastre, lontano dal titolo.

### 3.19 — 22/11/2026
- Mappa dello studio: tolta la sosta sul quartiere Porto-Saragozza. Ora Italia → Emilia-Romagna → Bologna (sosta di 3 s, come l'ultimo livello di Rain Ink) e poi si scende dritti al civico di via dello Scalo 12; la durata resta 14 s.

### 3.20 — 22/11/2026
- Barra riorganizzata: **Portfolio** (con il sottomenu Siti · App · Giochi), Studio, Tool, Contattaci e il lucchetto. Sul computer il sottomenu si apre sotto Portfolio al passaggio del mouse o con la tastiera (stessa lastra scura con la sfumatura verde, freccia che gira); sul telefono le tre voci stanno sempre in vista, rientrate sotto Portfolio. Dentro Siti, App o Giochi resta acceso anche Portfolio. Il filo laterale resta nell'ordine del film.
- **Area riservata** (skill area-ris, copia di quella di Olimp): vedi la sezione «Area riservata» qui sotto. Non ancora attivata.
- Le foto dei lavori sulla lastra 3D ora vengono dall'`<img data-slot>` della pagina (non più da nomi fissi), così una foto cambiata dall'area riservata cambia anche sulla lastra.
- Dentro un riquadro (anteprima dell'area riservata) la pagina resta ferma, come con «riduci movimento».

### 3.21 — 22/11/2026
- **Area riservata attivata**: Worker `nemesiweb-area-riservata` su Cloudflare (https://nemesiweb-area-riservata.nemesi-mark.workers.dev) con il suo KV `DATI` e i secret; indirizzo in `<meta name="ar-api">`; GitHub Pages ora pubblica con GitHub Actions (`pubblica.yml` parte a ogni push su main).

### 3.22 — 22/11/2026
- Area riservata, anteprima dei testi del menu (Siti, App, Giochi): il tratteggio verde ora sta dentro il pulsante, prima usciva fuori ed era tagliato dal sottomenu e coperto dalle voci vicine.

### 3.23 — 22/11/2026
- Giostra dei Tool: l'asta verde al centro c'è solo all'ingresso e all'uscita (la lastra di taglio che si stringe, il lampo, i fili di luce); mentre le lastre si aprono si spegne e a giostra aperta non si vede più.

### 3.24 — 23/11/2026
- **Pagina Portfolio** (`portfolio.html`): nella barra «Portfolio» ora apre una pagina nuova, ferma (senza film e senza animazioni di scorrimento), con tutti i lavori come nella pagina statica: Siti (Rain Ink 01, area riservata 02), App (Word 03, Excel 04), Giochi (Metal Gear 05, Radente 06), ognuno con la foto 16:9, il contorno verde al neon al passaggio, numero, nome, descrizione e «Visita il sito ↗ / Apri l'app ↗ / Gioca ↗». In testa il titolo «Siti, app e giochi, tutti qui.» e tre tasti per saltare alle sezioni; in fondo «Manca solo il tuo progetto.» con Scrivimi.
- Barra: Portfolio → `portfolio.html`; Siti, App, Giochi → `portfolio.html#siti`, `#app`, `#giochi` (anche dalla home). Nella pagina Portfolio il logo torna alla home e Studio e Tool portano al punto del film (`index.html#studio`, `index.html#tool`).
- `scripts/genera_contenuti.py`: con `COPIE` le foto e i testi dei lavori cambiati dall'area riservata vanno sia in `index.html` sia in `portfolio.html`. Titolo e tasti in testa alla pagina Portfolio non si cambiano dall'area.

### 3.25 — 23/11/2026
- Pagina Portfolio: al posto di «02 Rain Ink · Area riservata» c'è **02 Olimp**, cliccabile (https://nemesimark.github.io/olimp/, «Visita il sito ↗»), con l'anteprima della home di Olimp sulla terza foto della presentazione (l'album sul tavolo). Schermata nuova in `images/lavori/olimp.jpg` (1600×900) e `olimp-d.jpg` (2000×1125), presa dal sito online. Nella home resta l'area riservata di Rain Ink.
- Pagina Portfolio: ogni lavoro sta sulla **lastra della home**, rifatta in CSS con le misure e le luci di `js/lastra.js` (larghezza della lastra = 100 `--u`): cornice nera laccata, angoli, bordo verde più chiaro dal lato della luce con la luce calda che gli gira intorno in 15 s, lucido obliquo sul vetro, alone tenue dietro. Come nella home la lastra ondeggia piano e guarda il puntatore ovunque sia sulla pagina (stessi angoli e smorzamento). Al passaggio sulla lastra o su «Visita il sito ↗»: alone verde chiaro fuori dalla sagoma (`FS_NEON`), riflesso verde lungo il bordo dello schermo, bordo più acceso; gli aloni si sommano alla luce (`mix-blend-mode: plus-lighter`). Con «riduci movimento» la lastra sta ferma.

### 3.26 — 23/11/2026
- **Area riservata, misura della foto** (come Olimp 3.39): quando si carica una foto nuova di misura diversa da quella del posto, sotto la misura si sceglie **Adatta in automatico** (già scelto: ritaglio alla forma del posto con la parte scelta nell'anteprima e misura esatta, es. 1600 × 900, anche ingrandendo) oppure **Usa la mia foto così com'è** (stessi pixel, niente tagli né ridimensionamenti; si toglie solo l'EXIF; oltre i 4 MB del Worker si abbassa la qualità JPEG e se non basta un messaggio chiede di adattarla). Se la foto è già della misura giusta la scelta non compare. Avvisi gialli e guida «Foto: formati e misure» aggiornati. Worker non toccato.

### 3.27 — 23/11/2026
- Guida dell'area riservata: rifatta la schermata `fissa-scheda` (ora con «Misura giusta: …»), punti che lampeggiano ricalcolati con `riquadri.py`; nel passo delle foto una riga sulla scelta **Adatta in automatico / Usa la mia foto così com'è**.

### 3.28 — 23/11/2026
- Home, capitolo Siti: il lavoro 02 ora è **Olimp** (stessa anteprima della pagina Portfolio, `images/lavori/olimp.jpg`), cliccabile: apre https://nemesimark.github.io/olimp/ con «Visita il sito ↗». Didascalia «02 Olimp, Album fotografici su misura, dal 1969».
- Il posto della foto si chiama ora `lavoro-olimp` (prima `lavoro-areariservata`): si cambia dall'area riservata e vale per home e Portfolio (in `portfolio.html` aggiunti `data-slot` e `data-testo`). Testi `index-t009`/`index-t010` aggiornati; in `js/lavori-dati.js` la foto di Olimp al posto di quella dell'area riservata.

### 3.29 — 23/11/2026
- Dominio nuovo **nemesiweb.it** (GitHub Pages, dominio personalizzato). Il Worker dell'area riservata accettava solo `https://nemesimark.github.io`, quindi dal dominio nuovo l'accesso dava «Nessuna connessione, riprova». In `worker/wrangler.toml` `ORIGINS` ora comprende anche `nemesiweb.it` e `www.nemesiweb.it` (http e https); Worker ripubblicato con `npx wrangler deploy`.
- Da fare: in GitHub → Settings → Pages spuntare «Enforce HTTPS» appena il certificato è pronto.

### 3.30 — 23/11/2026
- Barra dei cookie semplice (`js/cookie.js`, in home e Portfolio): compare in basso dopo l'apertura finché non si sceglie; «Accetta» attiva la mappa dello studio dallo spazio, «Rifiuta» la lascia spenta (resta il riquadro «Mostra la mappa»). Stessa chiave della mappa (`nemesi_cookie_v1`); non compare nell'anteprima dell'area riservata.

### 3.31 — 23/11/2026
- Area riservata: nuova scheda **Portfolio** (tra Home e Menu) per `portfolio.html`, con Foto e Testi. Le sei foto e i testi dei lavori sono gli stessi della Home (cambiati in una pagina cambiano anche nell'altra; sulla scheda c'è scritto «uguale anche in Home»); in più i 7 testi solo di Portfolio (`portfolio-t001`…`t007`: occhiello, titolo in due parti, le tre scorciatoie Siti, App, Giochi).
- L'area legge le pagine vere (`PRESENTI`) e mostra in ogni scheda i testi e le foto che la pagina contiene davvero, anche se ripresi da un'altra; le anteprime si aprono sulla pagina della scheda aperta.
- Regola: **ogni pagina HTML nuova va aggiunta subito all'area riservata** (`PAGINE` e `ORDINE_PRIMA` in `area-riservata.html`, `data-testo`/`data-slot` nella pagina, voci in `data/*.json`), con foto, testi e video se la pagina ne ha.

### 3.32 — 23/11/2026
- Area riservata solo HTTPS: «Enforce HTTPS» è attivo su GitHub Pages (certificato approvato per nemesiweb.it e www.nemesiweb.it), tolte le origini `http://` da `ORIGINS` in `worker/wrangler.toml`.
- Il Worker rifiuta le richieste arrivate in http («Usa l'indirizzo sicuro (https)», 403) e quelle dal browser con un'origine non ammessa (403); da `ORIGINS` prende solo gli indirizzi `https://`. Ripubblicato e provato: http 403, https da nemesiweb.it e www ammesso, origine http o estranea 403.

### 3.33 — 23/11/2026
- Per farsi trovare da Google: `robots.txt` (tutto aperto tranne `area-riservata.html`, indica la sitemap) e `sitemap.xml` (home e portfolio su https://nemesiweb.it/).
- In `index.html` e `portfolio.html`: link `canonical` all'indirizzo su nemesiweb.it, meta Open Graph (titolo, descrizione, indirizzo, lingua) e `twitter:card`. Descrizione della home aggiornata con Olimp.
- Da fare: verifica del sito in Google Search Console (tag HTML), invio della sitemap, immagine per le anteprime (`og:image`).

### 3.34 — 23/11/2026
- Google: sito verificato in Search Console come proprietà di dominio, con il record TXT sul DNS di Aruba (nessun tag nell'`<head>`); `sitemap.xml` inviata.
- Immagine per le anteprime dei link (WhatsApp, social): `images/anteprima.jpg`, 1200 × 630. Fondo scuro, logo con il motto, «Siti, app e giochi per il web.», nemesiweb.it · Bologna, a destra la lastra nera con il bordo verde acceso che mostra Rain Ink. Sorgente in `archivio/og/og.html` (fuori da git), fotografata a 1200 × 630 con Chrome.
- In `index.html` e `portfolio.html`: `og:image` (con misure e testo alternativo), `twitter:card` ora `summary_large_image`, `twitter:image`.

### 3.35 — 23/11/2026
- Barra: Portfolio non apre più il sottomenu (Siti, App, Giochi) né ha la freccia; è un link semplice che porta a `portfolio.html`, sul computer e sul telefono. Tolti markup e CSS del sottomenu in `index.html` e `portfolio.html`.
- Area riservata: tolta la scheda **Menu** (e la sua parte della guida), perché il sottomenu non c'è più; tolti da `data/testi.json` i testi `menu-t001`…`menu-t003`.

### 3.36 — 23/11/2026
- Area riservata, scheda **Portfolio**: in Siti, App e Giochi i lavori stanno su due colonne come nella pagina, e in fondo a ogni capitolo c'è il riquadro **+** («Aggiungi un sito», «Aggiungi un'app», «Aggiungi un gioco»). Un lavoro nuovo ha foto (16:9, 1600 × 900), nome, descrizione e indirizzo (facoltativo; «www.sito.it» diventa «https://www.sito.it»). I lavori aggiunti si spostano, modificano ed eliminano come le foto delle gallerie di Olimp; i sei lavori della Home restano fissi in cima.
- `portfolio.html`: i lavori aggiunti compaiono sotto quelli del loro capitolo, sempre su due colonne (una sul telefono), con lo stesso aspetto della lastra; senza indirizzo la foto non è cliccabile. Si vedono solo qui, non nella Home.
- Numeri rifatti di fila in `portfolio.html` (un sito in più: Word diventa 04 e così via; nella Home i numeri restano 01–06). Le scorciatoie in cima mostrano i numeri di ogni capitolo (fino a tre tutti, «01 · 02 · 03», di più «01 … 05»).
- Dati in `data/gallerie.json` (`portfolio-siti`, `portfolio-app`, `portfolio-giochi`: `{foto, titolo, descrizione?, link?}`); `scripts/genera_contenuti.py` li scrive fra i segni `<!-- portfolio-…:inizio -->` e `:fine -->` e rinumera. Il Worker accetta e controlla `descrizione` e `link` (va ripubblicato con `npx wrangler deploy`).

### 3.37 — 23/11/2026
- Area riservata, scheda **Portfolio**: anche i sei lavori della Home si spostano, si modificano e si tolgono, come quelli aggiunti («Sposta o modifica»). «Modifica o elimina» apre la finestra della foto della Home (foto, nome, descrizione: cambiano anche nella Home) con in più **Togli dal Portfolio**: il lavoro sparisce solo da `portfolio.html` e resta nella Home. Un lavoro della Home tolto si rimette con il riquadro **Rimetti «…» (dalla Home)** in fondo al suo capitolo.
- Dati: in `data/gallerie.json` i lavori della Home sono `{"rif": "lavoro-rainink"}` nell'ordine scelto; `scripts/genera_contenuti.py` copia il loro `<li>` da `index.html`, quindi in `portfolio.html` tutti i lavori stanno fra i segni `<!-- portfolio-…:inizio/fine -->`. Il Worker accetta i `rif` (ripubblicato).

### 3.38 — 23/11/2026
- Area riservata, schermata di accesso: sfondo nero con la pioggia di codice alla Matrix attorno al riquadro (katakana a mezza larghezza specchiati, cifre e simboli; testa quasi bianca e scia verde che si spegne, alcuni segni cambiano mentre scendono). Disegnata su canvas, circa 30 passi al secondo, ferma quando la scheda è nascosta o dopo l'accesso; con «movimento ridotto» resta un fotogramma fermo.

### 3.39 — 23/11/2026
- Olimp: nuova anteprima presa dal sito online dopo il cambio di stile (hero chiara con l'album «Elisa & Andrea» sul piedistallo), senza il banner dei cookie: `olimp-d.jpg` 2000×1125, `olimp.jpg` 1600×900 (Home e Portfolio) e `olimp-m.jpg` 900×1947 (telefono); aggiornata anche in `js/lavori-dati.js`.

### 3.40 — 23/11/2026
- Olimp: anteprima rifatta dal sito online dopo il nuovo cambio (Inter Tight in tutto il sito, titoli in grassetto): `olimp-d.jpg`, `olimp.jpg`, `olimp-m.jpg` e la copia in `js/lavori-dati.js`.

### 3.41 — 24/11/2026
- Apertura: al posto del logo 3D c'è un video di 9,2 s, il logo che gira sulla superficie liquida, sprofonda nel vortice con le scie verdi e sfuma nel grigio della pagina (`video/apertura.mp4` 1280×720, 2,6 MB; sul telefono `video/apertura-m.mp4` 960×540, 1,9 MB; senza audio). Ricavati da `Logo_spinning_on_liquid_surface_fc0a59fb_1080p.mp4` (10 s), che resta fuori dal repo con le prove precedenti: il video finiva su un grigio neutro `#7F7F7F` fermo da 8,67 s; in codifica la sfumatura finale è stata portata al grigio del sito (esce esatto `#9AA0A8`) e il grigio fermo è stato accorciato a mezzo secondo.
- Uscita (`js/apertura.js`): quando manca un secondo alla fine le aste cominciano a cadere dietro il video, così appena il video finisce sparisce in 0,45 s e sotto c'è già la pagina dello stesso grigio con le aste in arrivo; poi scende la barra. Toccare, scorrere o premere un tasto anticipa l'uscita; se il video è bloccato o non parte entro 3 s il nero sfuma direttamente.
- Il video si scarica dall'`<head>` solo quando c'è l'apertura (non con `?jump`, con un indirizzo `#capitolo` o con «riduci movimento»).
- `js/logo3d.js` e `js/logo-forma.js` restano nel repo ma la home non li carica più.

### 3.42 — 24/11/2026
- Apertura: il video gira solo alla prima visita (nella stessa scheda del browser) e quando si ricarica la pagina. Tornando alla home da un'altra pagina del sito (per esempio dal Portfolio) la pagina parte subito, senza video; il video in quel caso non si scarica nemmeno. Si ricorda con `sessionStorage` (`nemesiVisto`) e il tipo di navigazione (`reload`).

### 3.43 — 24/11/2026
- Apertura: nuovo video del logo Nemesi sul fluido (10 s, con un secondo di colore pieno alla fine già nel file), ricavato da `Nemesi_logo_spinning_on_fluid_045bc653_1080p.mp4` (fuori dal repo): `video/apertura.mp4` 1280×720, 4,5 MB; `video/apertura-m.mp4` 960×540, 2,9 MB; senza audio.

### 3.44 — 24/11/2026
- Apertura: video del logo velocizzato a 2× (da 10 s a 5 s, 48 fotogrammi al secondo): `video/apertura.mp4` 3,6 MB, `video/apertura-m.mp4` 2,3 MB. Il colore pieno finale ora dura mezzo secondo, quindi le aste cominciano a cadere quando mancano 0,5 s alla fine (`ANTICIPO` in `js/apertura.js`, prima 1 s).

### 3.45 — 24/11/2026
- Apertura: nuovo video, il logo che ruota nel liquido metallico, velocizzato a 1,5× (6,7 s, 36 fotogrammi al secondo), ricavato da `Logo_rotating_in_metallic_liquid_861272f2_1080p.mp4` (fuori dal repo): `video/apertura.mp4` 1280×720; `video/apertura-m.mp4` 960×540; senza audio. Il video finiva su un grigio più scuro della pagina (`#808185`): nell'ultimo secondo e mezzo (da 5 s) i colori passano gradualmente al grigio del sito, così il fermo finale esce `#9BA0A7`, a un punto da `#9AA0A8`.

### 3.46 — 24/11/2026
- Apertura: nuovo video, il logo che rompe il muro (10 s, velocità normale), ricavato da `Logo_breaking_wall_92fa1b71.mp4` (fuori dal repo): `video/apertura.mp4` 1280×720, 2,7 MB; `video/apertura-m.mp4` 960×540, 1,6 MB; senza audio. Il video finiva sul grigio neutro `#808080`, più scuro della pagina: da 8,5 s i colori passano gradualmente al grigio del sito e il fermo finale esce `#9AA0A7`.

### 3.47 — 24/11/2026
- Apertura: nuovo video, il logo che rompe il muro grigio (10 s, velocità normale), ricavato da `Logo_breaking_gray_wall_0e950237.mp4` (fuori dal repo): `video/apertura.mp4` 1280×720, 2,2 MB; `video/apertura-m.mp4` 960×540, 1,2 MB; senza audio. Il video finiva sul muro grigio scuro con le crepe (circa `#707272`, non uniforme): da 8,5 s sfuma nel grigio pieno del sito e da 9,4 s resta fermo su `#9BA0A8`.

### 3.48 — 24/11/2026
- Apertura più rapida tra la fine del video e la pagina: il video ora finisce a 9,4 s (sfuma nel grigio del sito da 8,4 a 9,1 s e resta fermo solo 0,3 s; 2,1 MB e 1,2 MB) e nella timeline `intro` tutto parte prima: aste da 0,75 a 0,3, accensione da 0,95 a 0,5, barra da 1,3 a 0,85, angoli da 1,5 a 1,0, scorrimento libero da 1,6 a 1,1 (tempi della timeline, rallentata di 1,4).

### 3.49 — 24/11/2026
- Apertura: grigio finale del video uguale a quello della hero. Il video finisce sul grigio della pagina (nel browser esce 155, 160, 168 contro 154, 160, 168: con la compressione dei video non si può avere più preciso di un punto) e nell'ultimo mezzo secondo sfuma sopra la pagina mentre finisce di girare, invece di restare fermo e sparire dopo: così il passaggio dal video al grigio vero della pagina è continuo.

### 3.50 — 24/11/2026
- App e giochi installabili: sotto «Apri l'app» / «Gioca» di Word, Excel, Metal Gear e Radente c'è «Installa l'app ↓» / «Installa il gioco ↓» (nel film, nella pagina ferma e in `portfolio.html`). Porta a `nemesimark.github.io/<app>/?installa`: lì l'app mostra un riquadro con il pulsante «Installa» (Chrome, Edge, Android) o i passi per iPhone/iPad e Safari su Mac.
- Nelle quattro app (cartelle in `~/Desktop/Apps`): `manifest.webmanifest`, `sw.js` (funzionano anche senza rete), `icone/`, `installa.js`. Metal Gear 2.1, Radente 2.1. Turni escluso.
- Nel film «Installa» si raggiunge anche con Tab (porta al lavoro, come le lastre). Verifiche: copy-gate pulito, `genera_contenuti.py --check` passa, fluidità max 19,6 ms, schermate 1440×900 e 390×844.

### 3.51 — 24/11/2026
- Apertura sul telefono: il logo che sfonda il muro era tagliato, perché il video orizzontale veniva ingrandito fino a riempire lo schermo verticale (se ne vedeva solo il 26% centrale). Ora con lo schermo in verticale (telefoni e tablet) parte `video/apertura-m.mp4` rifatto in verticale, 720×1280, 1,1 MB: il video intero al centro a tutta larghezza, sopra e sotto lo stesso video molto sfocato e poco saturo; nell'ultimo secondo lo sfondo torna al grigio della pagina, quindi il finale resta grigio pieno come prima. La scelta del file ora dipende dall'orientamento (`innerWidth < innerHeight`) e non dalla larghezza; `?v=2` evita la vecchia copia in memoria.

### 3.52 — 24/11/2026
- Apertura: nuovo video fatto in Blender (10,8 s, senza audio): su una parete scura di cemento il logo prende la rincorsa e la colpisce quattro volte (0,8 · 1,9 · 2,9 · 3,8 s), con lampo verde, polvere e crepe che si allargano; al quarto colpo la parete si sfonda, stacco dall'altra parte del muro e rallentatore di 5 s (1/6) con blocchi e schegge che volano e il logo che entra; poi il logo arriva addosso alla camera e la polvere grigia copre lo schermo. Da 9,5 s grigio pieno `#9AA0A8` per 1,3 s (in Chrome esce 154, 160, 168, uguale alla pagina).
- `video/apertura.mp4` 1280×720, 2,4 MB; `video/apertura-m.mp4` 720×1280, 1,4 MB, inquadrato apposta in verticale (niente più fasce sfocate). `?v=3` su tutti e due in `index.html` e `js/apertura.js`.
- Scena e script di montaggio in `archivio/apertura-blender/` (fuori dal repo), spiegati in `NOTE-TECNICHE.md`.

### 3.53 — 25/11/2026
- Apertura: nuovo video fatto in Blender (9 s, senza audio), un'unica ripresa continua senza stacchi. La camera è bassa davanti a un muro di cemento a vista altissimo e guarda un po' in su; scende dall'alto del muro sul punto d'impatto, che sta al centro dello schermo. Il logo, nascosto dietro, colpisce quattro volte (1,0 · 2,3 · 3,6 · 4,9 s): crepe che si allargano con il lampo verde, schegge, calcinacci dall'alto. Il quarto colpo sfonda il muro a velocità vera, poi rallentatore (5,2–6,6 s), con i blocchi che volano verso la camera.
- Polvere vera: simulazione di fumo (Mantaflow). Sbuffi a ogni colpo, il 3° più contenuto per lasciar vedere lo sfondamento; nuvola piena illuminata da dietro, scie di polvere dietro i pezzi più grossi, il logo esce dalla polvere e la smuove.
- Finale: il logo si ferma davanti alla camera, che entra nella striscia verde luminosa sotto l'arco (7,7–8,5 s) finché lo schermo è tutto `#CDFD67` (fino a 9,0 s).
- Passaggio alla hero («taglio di luce», `js/apertura.js`): il verde si stringe in una linea luminosa orizzontale che si accorcia verso il centro e si spegne in 0,8 s; sotto le aste cadono già. Se si salta prima, il video sfuma come prima.
- `video/apertura.mp4` 1920×1080, 6,4 MB; `video/apertura-m.mp4` 1080×1920, 4,8 MB: stessa ripresa vista in verticale (più muro sopra, pavimento sotto). Render Eevee a 64 campioni, nebbia a 2 px, grana fine. `?v=4` su tutti e due in `index.html` e `js/apertura.js`.
- Scena e script in `archivio/apertura-blender/` (fuori dal repo): `scena2.py`, `rendi2.py`, `monta5.sh`, spiegati in `NOTE-TECNICHE.md`.

### 3.54 — 25/11/2026
- Cartella di lavoro dell'apertura spostata dalla Scrivania in `video/nemesi-apertura/` (scena Blender e fumo già calcolato, fuori dal repo); percorso scritto nel `CLAUDE.md`.

### 3.55 — 25/11/2026
- Nuova pagina di prova **solo in locale** `mondi.html`, con la cartella `mondi/` (tutte e due in `.git/info/exclude`: non vanno online con «g»). È un'unica pagina che non scorre: barra uguale al sito, video dell'apertura e stesso taglio di luce; quando la linea si chiude al centro, la luce entra nel mondo Nemesi (cemento crepato come il muro del video, crepe che si accendono di verde, anello al neon), sorge il sole, la camera si allontana e quattro linee al neon partono verso i mondi delle sezioni, che si accendono e lampeggiano: 01 Portfolio (gigante gassoso con anelli), 02 Studio (la Terra con Bologna accesa), 03 Tool (luna con le officine e sette satelliti nei colori degli strumenti), 04 Contatti (gigante di ghiaccio che manda segnali).
- Clic su un mondo, sul suo puntino, sulla sua etichetta o sulla barra: salto nell'iperspazio (la camera punta il mondo, scie di luce, campo che si allarga mentre si corre, onda d'urto, lampo) e uscita di colpo in orbita, con i contenuti della sezione: i sei lavori, la sede con Google Maps (la Terra gira e mostra Bologna), gli strumenti, Scrivimi. «Indietro», Esc o il logo riportano al centro tirando indietro la camera; funzionano le frecce del browser e gli indirizzi `mondi.html#portfolio|studio|tool|contatti`. Un clic sul mondo centrale manda un'onda di luce nelle crepe.
- Texture cotte in Blender 5.3 da script (`mondi/blender/`: `pianeti.py`, `terra.py`, `prepara.sh`), Terra dalle mappe NASA di pubblico dominio; Three.js r147 con post-produzione propria (bloom, aberrazione, grana). Telefono e tablet (mondi disposti in verticale), movimento ridotto (niente video né salti, solo stacchi) e pagina senza WebGL (sezioni una sotto l'altra). Verifiche: copy-gate pulito, 60 fotogrammi al secondo anche su schermo Retina (fermo, salto, sezione, ritorno), schermate 1440×900, 390×844, 844×390 e 820×1180.

### 3.56 — 25/11/2026
- Pagina di prova `mondi.html` (sempre solo in locale), dopo il parere di Mark:
  - **Sfondo più chiaro**: il cielo fatto in Blender ha più del doppio della luce (via lattea e nebulose si vedono), sotto c'è un fondo blu notte appena sollevato dal nero e la vignetta sugli angoli è più leggera. Pianeti, aste e testi come prima.
  - **Il mondo centrale porta con sé aste e mondi**: Nemesi, le quattro aste e i mondi sono un solo blocco che gira piano intorno alla verticale (un giro in 2 minuti); i mondi passano davanti e dietro, ma tengono il loro asse e continuano a girare su se stessi. Col mouse sopra un mondo la giostra si ferma, così si clicca bene; nelle sezioni resta ferma e riparte piano al ritorno. Le etichette scelgono il lato libero e si abbassano quando il loro mondo passa dietro Nemesi o dietro un altro.
  - **Manina**: sopra Nemesi il cursore è una mano aperta, che si chiude mentre si trascina. Trascinando (anche dallo spazio vuoto, col dito sul telefono) il blocco si gira in ogni direzione; lasciato, continua per inerzia e si rimette dritto piano piano. Il clic semplice su Nemesi manda ancora l'onda di luce nelle crepe.
  - **Iperspazio più forte, all'andata e al ritorno**: carica (la camera si tende, le stelle tremano e si allungano), scatto con lampo e onda d'urto, tunnel di luce con raggi azzurri al centro e verdi ai bordi, rollio della camera, sfocatura da velocità; frenata di colpo con lampo, onda intorno al mondo e piccolo rimbalzo. Il ritorno ha la stessa forza: la camera viene risucchiata all'indietro, all'arrivo c'è il colpo secco e le aste ripartono da Nemesi una dopo l'altra. Durate 2,2 s e 1,9 s.
  - Se il mondo scelto è passato dietro Nemesi, la camera lo inquadra dall'esterno e la rotta gira fuori dagli anelli. Verifiche: nessun errore in console, 60 fotogrammi al secondo fermo, nel salto, nella sezione e nel ritorno (1440×900 a 2× e 390×844), schermate a più angoli della giostra su computer, telefono in verticale e in orizzontale.

### 3.57 — 25/11/2026
- **La pagina dei mondi è la home**: `mondi.html` è diventata `index.html` e va online su https://nemesiweb.it/. Titolo, descrizione, `canonical`, anteprime per i social e icone come prima; tolto il `noindex`. Nuova immagine di anteprima dei link (`images/anteprima.jpg?v=2`, 1200×630) con i mondi.
- **Vecchio sito archiviato**: il film a scorrimento (index, `portfolio.html`, lastra, mappa, cookie, logo 3D, ScrollTrigger, Lenis, MapLibre, foto `-d` e `-m`, `BRIEF.md`) è copiato com'era alla 3.54 in `~/Documents/work/Sites/nemesiWeb-film`, solo in locale e senza git, con un suo `CLAUDE.md`; dal repo sono stati tolti i file che servivano solo a lui (restano nella storia fino al commit `46d3836`). `portfolio.html` non c'è più: il Portfolio è il primo mondo. Niente più barra dei cookie: la pagina non chiede nulla a servizi esterni (Google Maps è solo un link).
- **Area riservata**: una sola scheda, Home, con le 6 foto dei lavori e 40 testi (nomi dei mondi, angoli, occhielli e titoli delle sezioni, nomi e descrizioni dei lavori, pulsanti della mappa e Scrivimi); guida aggiornata. Dentro un riquadro (anteprime dell'area) e senza WebGL la pagina resta ferma: le etichette dei mondi fanno da indice in cima e portano alla loro sezione.
- **Texture più leggere**: JPEG q76 e normali q82, senza differenze visibili; a lato pieno solo le cinque che il computer grande usa davvero. Sul computer da 6,3 a circa 5 MB, sul telefono da 3,3 a 2,8 MB; online 6 MB di texture invece di 14. `mondi/tex/png/` e `mondi/sorgenti/` restano fuori dal repo.
- Pubblicazione: sitemap con la sola home; `NOTE-TECNICHE.md` e `mondi/blender/` non vanno più online. `CLAUDE.md` e `NOTE-TECNICHE.md` riscritti per i mondi.
- Verifiche: copy-gate pulito, `genera_contenuti.py --check` passa, nessun errore in console, schermate 1440×900 e 390×844 (centro e Portfolio), pagina senza WebGL, area riservata provata con il servizio simulato (scheda, foto, 40 testi, anteprime su computer e telefono).

### 3.58 — 25/11/2026
- **Nomi dei mondi in 3D**: sopra ogni mondo c'è solo il suo nome, in lettere maiuscole Inter Tight ExtraBold estruse e con lo spigolo smussato, fatte in Blender (`mondi/blender/nomi.py` → `mondi/nomi.bin`, 300 KB). Facciata argento satinato che prende la luce del sole, fianchi scuri, un lento dondolio che mostra lo spessore; col mouse sopra diventano verde chiaro. Tolti i numeri 01–04 e le righe sotto i nomi; i numeri dei lavori nel Portfolio restano. Le etichette restano come zone cliccabili invisibili (tastiera e lettori di schermo); senza WebGL e nelle anteprime dell'area si vedono i nomi scritti. Linee, anelli e onde si interrompono dietro i nomi.
- **Pianeta di lava, l'Area riservata**: quinto mondo, sotto Nemesi, crosta di basalto quasi nera rotta da fratture e laghi di lava accesi che tremolano, foschia arancione (texture cotte in Blender, `lava()` in `pianeti.py`, solo in `m/`, circa 1 MB). Clic sul pianeta, sul suo nome o sul lucchetto della barra: la camera vola fino al pianeta, ci si tuffa dentro e si apre `area-riservata.html` (passando dal nero della pagina d'accesso, o dal chiaro se l'accesso è ancora valido). Con Cmd o Ctrl il lucchetto apre l'area in un'altra scheda; con «riduci movimento» si va subito all'area. Tornando indietro dall'area non riparte il video dell'apertura e la camera torna al centro.
- **Accensione delle linee**: tolti i puntini che lampeggiavano accanto ai mondi. Ogni due secondi circa una linea si accende: la luce parte da Nemesi, corre lungo tutta la linea e arriva al mondo, che si illumina di verde (un'onda gli corre sopra e un anello si allarga intorno). Succede anche col mouse sopra un mondo, all'entrata e quando le linee si riaccendono tornando al centro.
- **Anelli di Nemesi più spessi**: i due anelli al neon sono tubi veri (prima anelli piatti, che visti di taglio diventavano sottilissimi e a puntini), con l'alone; il primo circa il doppio di prima, il secondo più spesso e più acceso.
- **Viaggio più vero**: niente più tunnel, lampi, onde d'urto, scie verdi e campo che si allarga. La camera si gira verso il mondo mentre parte, accelera dolcemente, attraversa lo spazio (il pulviscolo le sfila accanto in scie, i mondi vicini passano di lato) e frena a lungo fino a fermarsi in orbita: il mondo cresce perché ci si avvicina davvero. Rotta curva che gira intorno a Nemesi e agli altri mondi, leggero tremolio e inclinazione nella curva, un filo di sfocatura di movimento. 3 s all'andata (3,3 fra due mondi), 2,7 al ritorno, che arretra finché si vede tutto il sistema.
- **Email**: `nemesi.mark@gmail.com` (pulsante Scrivimi e indirizzo nel pannello Contatti).
- Area riservata: 32 testi (i nomi dei mondi non si cambiano più da lì), note e guida aggiornate. Anteprima dei link rifatta con il pianeta di lava (`images/anteprima.jpg?v=3`), `mondi.js?v=4`.
- Verifiche: copy-gate pulito, `genera_contenuti.py --check` passa, nessun errore né avviso in console, 60 fotogrammi al secondo fermi e in viaggio (anche a 2×), schermate 1440×900 e 390×844 a vari angoli della giostra, viaggi verso Portfolio, Studio, Contatti e area riservata, ritorno dall'area (con e senza la pagina in memoria), entrata, «riduci movimento», pagina senza WebGL, area riservata con il servizio simulato.

### 3.59 — 26/11/2026
- **Viaggio più fluido** (rotta, durate, pulviscolo e sfocatura restano quelli della 3.58):
  - Un solo orologio per tutta la scena, preso dal tempo del fotogramma e agganciato al periodo dello schermo. Prima l'orologio delle animazioni (GSAP) avanzava a passi da 12 a 18 ms invece di 16,7: la camera, che nel viaggio corre veloce, andava a piccoli scatti. Ora i passi sono tutti uguali.
  - Niente più salto della camera all'arrivo: la parallasse del mouse passava di colpo dal valore del centro a quello della sezione proprio quando la camera si fermava; ora cambia piano durante il viaggio. Allo stesso modo le linee, l'alone del mondo e Bologna passano piano alla luce della sezione invece di cambiare all'arrivo.
  - Il tremolio in corsa (4–5 volte al secondo) è diventato un ondeggiare lento; l'inclinazione nella curva comincia e finisce senza strappi; la rotta ha una tabella delle lunghezze più fitta (256 tratti), quindi la velocità non ha piccoli gradini.
- **Icone degli strumenti intorno a Tool**: le sette lastre laccate della giostra dei Tool del vecchio sito (Claude, VS Code, GitHub, Figma, Cloudflare, Netlify, Supabase), con la stessa forma, i colori delle marche, il marchio sulla faccia, la stessa lacca e lo stesso studio di luci, girano intorno alla luna su orbite inclinate, rivolte a chi guarda con un lento ondeggiare che mostra lo spessore. Ognuna si lascia dietro una scia del colore del suo marchio (Figma con i suoi cinque colori), che si accende e passa dietro la luna. Prendono il posto dei sette puntini colorati e delle orbite sottili: da lontano sono piccole con la scia, nella sezione Tool grandi. Nella sezione la luna è un poco più piccola, così le icone restano nello schermo e fuori dal pannello. Un clic vicino alle icone porta a Tool come un clic sulla luna.
- **Nomi dei mondi più piccoli e in marmo bianco**: un quarto più piccoli (altezza delle maiuscole sul computer 12–16 px invece di 15–21, sul telefono 11–12 invece di 14–16), bianco caldo con venature grigio azzurre leggere, luce morbida e lucido sullo smusso; col mouse sopra diventano ancora verdi.
- **Accensione dei mondi**: tolti l'onda che correva sul mondo e l'anello che si allargava intorno quando arriva la luce; resta la luce verde sulla faccia rivolta a Nemesi.
- `mondi.js?v=5`; anteprima dei link rifatta con le icone e i nomi nuovi (`images/anteprima.jpg?v=4`).
- Verifiche: copy-gate pulito, `genera_contenuti.py --check` passa, nessun errore né avviso in console; orologio di GSAP a passi uguali (prima da 12 a 18 ms), nessun salto della camera all'arrivo con il mouse in un angolo; circa 3 ms di lavoro per fotogramma a 1440×900 a 2×; schermate della sezione Tool a 1280×800, 1440×900 (anche a 2×), 1920×1080 e 390×844, del centro su computer e telefono, viaggio verso Tool, entrata, accensioni, «riduci movimento», pagina senza WebGL.

### 3.60 — 26/11/2026
- **Tool senza Figma**: intorno alla luna di Tool girano sei icone (Claude, VS Code, GitHub, Cloudflare, Netlify, Supabase). Figma resta nella lista degli strumenti del pannello.
- **Sfondo più chiaro**: il cielo dietro i mondi è un po' più luminoso (circa un quinto in più; luce del cielo 1,6 invece di 1,3, fondo blu notte più alto).
- `mondi.js?v=6`.
- Verifiche: schermate del centro (1440×900 e 390×844) e della sezione Tool, nessun errore in console.

### 3.61 — 26/11/2026
- **Modulo nel pannello Contatti**: sotto «Manca solo il tuo progetto.» ci sono i campi Nome, Email e Messaggio e il pulsante «Invia richiesta», al posto del pulsante Scrivimi (l'indirizzo email resta scritto sotto e si può cliccare). Sul computer nome ed email stanno affiancati, sul telefono uno sotto l'altro. **Per ora il modulo non è collegato a nessun servizio: il pulsante non invia nulla.**
- Area riservata: 35 testi. Le etichette dei campi (`t041`–`t043`) e il pulsante (`t040`, ora «Invia richiesta», senza link) si cambiano da lì. Nella guida l'esempio di pulsante è diventato «Apri in Google Maps».
- Verifiche: copy-gate pulito, `genera_contenuti.py --check` passa, schermate del pannello Contatti a 1440×900, 1280×720 e 390×844, clic sul pulsante senza effetti, nessun errore in console.

### 3.62 — 26/11/2026
- **Passaggio del mouse sui mondi**: tolto il cerchio verde con le tacche che girava intorno al mondo. Al suo posto il nome in 3D sopra il mondo si illumina di rosso, con un alone (prima lo spigolo diventava verde). Vale per tutti e cinque i mondi, anche passando sul nome o arrivandoci con la tastiera. La linea verde verso il mondo continua ad accendersi.
- `mondi.js?v=7`.
- Verifiche: schermate a 1440×900 col mouse su Portfolio e su Contatti, nessun errore in console.

### 3.63 — 26/11/2026
- **Accensione del colore del mondo**: quando la luce che corre lungo la linea arriva al mondo, la faccia rivolta a Nemesi si accende del colore del mondo e non più di verde: Portfolio crema, Studio azzurro, Tool grigio chiaro, Contatti azzurro ghiaccio, Area riservata arancio lava. La linea e la luce che corre restano verdi.
- `mondi.js?v=8`.
- Verifiche: schermata a 1440×900 con tutti i mondi accesi insieme, nessun errore in console.

### 3.64 — 26/11/2026
- **Barra rivista**: è una lastra di vetro trasparente (si vede il cielo sotto, sfocato) con un filo di bordo; niente più fondo nero, alone verde e tasti grigi in rilievo.
- **Voci in marmo**: Portfolio, Studio, Tool, Contattaci in maiuscolo spaziato, bianco marmo con venature grigio azzurre come i nomi dei mondi. Col mouse sopra (o con la tastiera) il colore scorre sul rosso acceso con un alone rosso e sotto si allunga un filo rosso, come i nomi in 3D. La sezione aperta ha il filo rosso sotto.
- Lucchetto e menu del telefono in vetro: il lucchetto chiaro diventa rosso col mouse sopra; il menu a tendina del telefono è vetro scuro sfocato.
- Verifiche: schermate a 1440×900 (anche a 2×) con e senza mouse sopra, telefono 390×844 col menu aperto, nessun errore in console.

### 3.65 — 26/11/2026
- **Linee fino ai mondi**: le linee verdi arrivano fino alla superficie del mondo. Prima si fermavano un po' prima (a 1,16 raggi dal centro) e, guardando da vicino o dal lato in ombra, restavano staccate, come su Portfolio. Dove toccano resta un piccolo punto verde acceso.
- `mondi.js?v=9`.
- Verifiche: schermate a 1440×900 del centro e delle sezioni Portfolio, Studio, Tool e Contatti; la linea tocca il bordo del mondo, nessun errore in console.

### 3.66 — 26/11/2026
- **Nuovo mondo Bio** (la biografia di Mark): pianeta vivo e bioluminescente, scuro, blu notte e viola, con oceani e foreste appena accennati; sulla parte in ombra una rete di venature color acqua e viola, macchie di luce e un filo di luce lungo le coste, che pulsano piano a onde. Atmosfera viola, si accende nel suo colore `#B98CFF`, nome «BIO» in 3D in marmo, rosso col mouse sopra.
- Posizione: sul computer dietro, in alto a destra, dalla parte opposta a Studio; sul telefono in cima, al centro, fra Portfolio e Tool. Scelta provando tutti i posti possibili perché la camera non si allontani: i mondi restano grandi come prima (computer, telefono e telefono in orizzontale).
- **Pannello Bio**: occhiello, titolo in due parti, foto (ritratto 4:5, 800×1000) con un testo accanto, percorso in quattro tappe e pulsante «Parliamo del tuo progetto» che porta a Contatti. **Testi e foto sono provvisori** (la foto è una sagoma): si cambiano dall'area riservata.
- Barra: voce «Bio» prima di Portfolio; fra 761 e 900 px le voci sono un poco più strette, così cinque voci stanno accanto al logo.
- Area riservata: in Home la foto della Bio (scheda «Bio», forma verticale 4:5, 800×1000) e 14 testi nuovi nella sezione Bio (`index-t044`…`t057`, 49 testi in tutto); guida aggiornata (sezioni, tabella delle misure).
- Blender: `bio()` in `mondi/blender/pianeti.py` (texture `bio-colore`, `bio-luce`, `bio-normale`, `bio-fase`: rosso = fase della pulsazione, verde = mare), «BIO» in `nomi.py`; `prepara.sh` mette rilievo e fase di Bio a un quarto del lato.
- Anteprima dei link rifatta con Bio (`anteprima.jpg?v=5`). `mondi.js?v=10`, `nomi.bin?v=2`.
- Verifiche: copy-gate pulito, `genera_contenuti.py --check` passa; schermate a 1440×900 e 390×844 del centro e della sezione Bio, viaggio a metà, nome rosso col mouse sopra, pulsante verso Contatti, entrata con `?salta`, pagina ferma senza WebGL, barra a 761, 780 e 900 px; nessun errore in console.

### 3.67 — 26/11/2026
- **Contatti cambia pianeta**: al posto del gigante di ghiaccio liscio un pianeta di ghiaccio crepato, sempre turchese. Crosta chiara con macchie di ghiaccio più vecchio, una rete di crepe accese di turchese (piene sul lato in ombra, ancora visibili di giorno, con un respiro lento) e quattro «strisce» più larghe intorno al polo sud, accese quasi di bianco.
- **Piccoli geyser**: da 14 bocche sulle crepe (quattro sulle strisce del polo sud, un poco più alte) escono getti brevi di cristalli di ghiaccio, a intervalli e ognuno per conto suo; sono più chiari dalla parte del sole. Con «riduci movimento» vanno piano.
- Scelta di Mark fra tre proposte provate nel sito (tempesta, aurore, geyser): la terza, con i geyser piccoli. Restano le onde del segnale, l'atmosfera turchese e l'accensione `#8FE6EE`.
- Texture nuove `crepe-colore` e `crepe-luce` (2048×1024 in `mondi/tex/m/`) da `mondi/blender/crepe.py`, che non usa Blender ma numpy e stampa le bocche dei geyser (`BOCCHE` in `mondi.js`). Tolta `ghiaccio-colore.jpg` (il PNG cotto è in `archivio/texture-vecchie/`).
- Anteprima dei link rifatta (`anteprima.jpg?v=6`). `mondi.js?v=11`.
- Verifiche: copy-gate pulito, `genera_contenuti.py --check` passa; schermate a 1440×900 e 390×844 del centro e della sezione Contatti, «riduci movimento», pagina ferma senza WebGL; nessun errore in console.

### 3.68 — 26/11/2026
- **Tool cambia pianeta**: al posto della luna di roccia un pianeta di ossidiana, vetro nero tagliato a faccette. Ogni faccetta riflette il cielo vero e il verde di Nemesi e lampeggia quando prende il sole; alcuni giunti fra le faccette sono accesi di verde da dentro, con un respiro lento (più pieni sul lato in ombra). Atmosfera appena verde, giro su se stesso in 70 s.
- **Scie delle icone**: si vede l'orbita intera come un filo sottilissimo e, dietro ogni icona, un arco acceso più fine di prima, con l'anima bianca vicino all'icona che sfuma nel colore del marchio.
- **Rotazioni delle icone**: guardano chi guarda ma girate un poco verso l'esterno dell'orbita, come su una giostra: ai lati del pianeta mostrano il fianco laccato. Ondeggiare più leggero.
- L'orbita di Netlify è più inclinata: nella sezione Tool si vedeva di taglio, una riga azzurra dritta sopra il pianeta.
- Scelta di Mark fra tre proposte provate nel sito (titanio lavorato, circuito, ossidiana): la terza, con scie e rotazioni della stessa proposta. Gli script delle prove sono in `archivio/prova-tool/` (fuori da git).
- Texture nuove `ossidiana-colore`, `ossidiana-luce`, `ossidiana-normale` (2048×1024 in `mondi/tex/m/`) da `ossidiana()` in `mondi/blender/pianeti.py`: la normale di ogni faccetta si scrive direttamente, senza rilievo, così i bordi restano netti. Tolte le texture della luna (`luna-*.jpg`; i PNG cotti sono in `archivio/texture-vecchie/`); `luna()` resta in `pianeti.py` ma non si usa più.
- Anteprima dei link rifatta (`anteprima.jpg?v=7`). `mondi.js?v=12`.
- Verifiche: copy-gate pulito, `genera_contenuti.py --check` passa; schermate a 1440×900 e 390×844 del centro e della sezione Tool, «riduci movimento»; nessun errore in console.

### 3.69 — 26/11/2026
- **Vulcani sul pianeta dell'area riservata**: il pianeta di lava resta com'era e si aggiungono sei vulcani (tre grandi e tre piccoli), fatti in Blender. Sono coni veri, alti un quinto del raggio del pianeta: sporgono dal profilo e sul bordo si vedono di lato, con la cima che erutta. Fianchi di basalto con creste di cenere chiara e solchi scuri che scendono dal cratere (da davanti si riconoscono dalla raggiera), piede in ombra, un lato al sole e uno in ombra (anche di notte, più tenue). Cratere con il lago di lava sempre acceso. Sui coni niente fratture né laghi.
- **Colate accese**: scendono dall'orlo del cratere, strette sul cono e larghe in pianura, serpeggiano, si allargano a ventaglio in fondo e qualche volta si dividono; la lava ci scorre sempre piano verso il basso. Quando il vulcano erutta, la lava fresca scende per le colate fino in fondo con la testa più chiara e poi si spegne in qualche secondo.
- **Eruzioni**: ogni vulcano erutta a intervalli, ognuno con il suo ciclo (da 9 a 12,5 s, attivo per poco più della metà) e a spinte: schizzi di lava che partono dal cratere, salgono e ricadono, bianchi e gialli alla bocca, rossi in cima, spenti ricadendo, ognuno con una breve scia; la bocca si accende con un bagliore. Si vedono anche da lontano.
- Prima prova mostrata a Mark: vulcani solo disegnati (non si vedevano) ed eruzioni rare; poi coni in rilievo, eruzioni più frequenti, colate più accese.
- Con «riduci movimento» le eruzioni vanno piano (come i geyser di Contatti).
- Texture rifatte `lava-colore`, `lava-luce`, `lava-normale` e nuove `lava-colate` (maschera delle colate) e `lava-alto` (rilievo dei coni, sposta la superficie), tutte e due 1024×512, da `lava()` in `mondi/blender/pianeti.py` con `vulcani()` e la tabella `VULCANI`; le texture della lava passano a `?v=3` (`VER` in `mondi.js`). Il pianeta di lava ha una sfera più fitta (384×192, sul telefono 288×144). Nuove prove `__mondi.vulcani(true)` (tutte le bocche attive) e `__mondi.passo(dt)` (filmati a passo fisso). `mondi.js?v=13`.
- Verifiche: copy-gate pulito, `genera_contenuti.py --check` passa; foto e filmati da vicino e dal centro (computer a 1× e 2×), telefono 390×844, «riduci movimento»; 60 fotogrammi al secondo; nessun errore in console.

### 3.70 — 26/11/2026
- **Nomi accesi del colore del loro pianeta**: col mouse sopra un mondo (o sul suo nome) la scritta in marmo non si accende più di rosso ma del colore del suo pianeta, lo stesso della luce che arriva dalla linea: Portfolio oro chiaro, Studio blu, Tool grigio acciaio, Contatti azzurro ghiaccio, Area riservata arancio lava, Bio viola. Le voci della barra restano rosse.
- In `mondi.js` i colori stanno in `COL_MONDI` (usati sia per la luce della linea sia per i nomi); nello shader dei nomi la tinta della facciata si ricava dal colore. `mondi.js?v=14`.
- Verifiche: copy-gate pulito, `genera_contenuti.py --check` passa; schermate a 1440×900 con il mouse su Studio, Area e Bio; nessun errore in console.

### 3.71 — 26/11/2026
- **Tre alternative per il pianeta Portfolio**, fatte in Blender, da provare con `?portfolio=1`, `2` o `3` (senza resta il gigante color sabbia):
  1. **Rame**: gigante a fasce rame, ruggine e crema con un grande vortice a spirale e quattro vortici piccoli; anelli tinti di rame.
  2. **Mosaico d'oro**: tessere d'oro e d'ottone (qualcuna di rame, poche brunite) con le fughe scure; ogni tessera è appena inclinata e lampeggia quando incontra il sole, riflette il cielo e il verde di Nemesi; poche tessere accese da dentro, più visibili sul lato in ombra. Senza anelli.
  3. **Opale**: bianco latte con veli azzurri e rosati e il «fuoco» dell'opale a chiazze, che cambia colore con lo sguardo e mentre il pianeta gira; anelli appena più freddi.
- Il nome si accende del colore della variante (rame, oro, azzurro perla).
- Blender: `rame()`, `mosaico()`, `opale()` in `mondi/blender/pianeti.py` (`quali=rame,mosaico,opale`); texture in `mondi/tex/m/` (`rame-colore`, `mosaico-colore|normale|luce`, `opale-colore|fase`). Nello shader dei pianeti nuovi modi `METALLO` e `OPALE`; gli anelli hanno una tinta (`uTinta`). `mondi.js?v=15`.
- Quando Mark sceglie: la variante scelta diventa quella fissa e si tolgono le altre (e le loro texture).
- Verifiche: copy-gate pulito, `genera_contenuti.py --check` passa; schermate a 1440×900 delle tre varianti dal centro e dentro Portfolio; nessun errore in console.

### 3.72 — 26/11/2026
- **Portfolio diventa il pianeta di rame** (scelto da Mark fra le tre alternative della 3.71): gigante a fasce rame, ruggine e crema con il grande vortice a spirale e quattro vortici piccoli, anelli tinti di rame, nome acceso di rame. Tolte le prove `?portfolio=` e le alternative mosaico d'oro e opale (modi `METALLO` e `OPALE` dello shader e funzioni di Blender: restano nella storia git). La funzione `gigante()` resta in `pianeti.py` ma non si usa più. `mondi.js?v=16`.

### 3.73 — 27/11/2026
- Anteprima dei testi nell'area riservata uguale al sito: nella pagina ferma (senza WebGL e dentro il riquadro dell'anteprima) ogni pannello ha la stessa larghezza che ha sopra il suo mondo (Studio 540 px, Portfolio 820 px…), invece di allargarsi fino a 900 px. Così i titoli vanno a capo negli stessi punti (es. «Lo studio è / a Bologna, i / progetti ovunque.»).

### 3.74 — 27/11/2026
- Titolo di Studio su due righe come lo voleva Mark: «Lo studio è a Bologna,» sulla prima e la parte verde «i progetti ovunque.» tutta sulla seconda, sul computer e sul telefono (anche nell'anteprima dell'area riservata). Pannello di Studio da 540 a 580 px, perché la prima riga ci stia intera anche sugli schermi grandi.

### 3.75 — 27/11/2026
- Area riservata: le anteprime («Come si vedrà sul sito» e le misure delle foto) aprono sempre la pagina online di adesso, con un numero nuovo nell'indirizzo a ogni apertura dell'area. Prima il browser poteva mostrare per una decina di minuti la versione vecchia tenuta in memoria (così Studio si vedeva ancora su tre righe dopo la 3.74).

### 3.76 — 03/12/2026
- Pulizia della cartella (da 5,9 GB a circa 220 MB), il sito resta identico.
- Spostati in `~/Documents/work/_archivio/nemesiWeb/`: la cartella di lavoro dell'apertura (`nemesi-apertura/`, 5,6 GB, scena Blender e fumo già calcolato) e gli otto video di riferimento per il logo (`video-riferimento/`).
- Tolti dal sito i file non più usati, conservati in `archivio/` (fuori dal repo): le vecchie versioni PNG del logo e delle icone della scheda (`archivio/logo/`), le icone originali degli strumenti (`archivio/strumenti/`), `images/lavori/areariservata.jpg` (`archivio/lavori/`) e la vecchia texture color sabbia di Portfolio `gigante-colore.jpg` (`archivio/texture-vecchie/`). Restano in `images/logo/` il logo di riferimento del ricalco (`favicon.png`, `favicon-verde.png`) e gli SVG.
- Cancellati gli screenshot delle proposte del 26/11, i `.DS_Store` e la cache di Python.
- Anche la cartella `archivio/` (20 MB) è passata in `~/Documents/work/_archivio/nemesiWeb/archivio/`: il progetto ora contiene solo il sito. Negli script di confronto del ricalco del logo corretto il percorso del logo (puntava ancora alla Scrivania).

### 3.77 — 03/12/2026
- **Nome acceso dalla luce della linea**: quando la luce che corre lungo la linea arriva al mondo, insieme al pianeta si accende anche il suo nome in 3D, dello stesso colore (Portfolio oro chiaro, Studio blu, Tool grigio acciaio, Contatti azzurro ghiaccio, Area riservata arancio lava, Bio viola), e poi si spegne insieme alla luce sul pianeta. È lo stesso effetto del mouse sopra, che resta com'era.
- `mondi.js?v=17`. Verifiche: schermate a 1440×900 prima e durante l'accensione, nessun errore in console.

### 3.78 — 03/12/2026
- **Pannelli più leggibili**: il vetro di schede, modulo e riquadri passa da quasi nero a grigio fumé trasparente, con bordo e riflesso in alto più visibili; anche «Indietro» è più chiaro.
- Testi secondari più luminosi dentro i pannelli (descrizioni, etichette, occhiello, email, firma).
- Campi del modulo di Contatti più chiari del pannello, bordo verde più acceso quando ci si scrive.
- Alone scuro dietro il pannello aperto, sfumato verso il pianeta (sul telefono dall'alto verso il basso): il testo si legge anche sopra linee e anelli accesi.
- Sopra un mondo con il pannello lo spazio si schiarisce un poco (cielo più acceso, fondo blu notte più alto) e torna com'era al centro.
- `mondi.js?v=18`. Verifiche: copy-gate pulito, schermate a 1440×900 e 390×844 di Portfolio, Contatti e Bio, nessun errore in console.

### 3.79 — 03/12/2026
- **Area riservata allineata al modello ar 1.0** della skill area-ris (revisione della skill):
  - si salva solo quello che è cambiato, con il valore che c'era quando la pagina l'ha letto: se intanto è cambiato da un'altra parte (un altro dispositivo, o a mano nei JSON) il Worker non salva, la pagina dice «Nel frattempo questo contenuto è stato cambiato da un'altra parte…» e ricarica i contenuti. Prima ogni salvataggio rimandava tutti i testi e tutte le foto com'erano all'apertura della pagina, e poteva riportare indietro modifiche fatte nel frattempo o cancellare una foto appena caricata da un altro dispositivo;
  - tornando sulla pagina dopo almeno un minuto i contenuti si rileggono da soli (se non c'è una finestra aperta o una modifica non salvata);
  - se GitHub rifiuta il collegamento (chiave non valida o senza permessi) la pagina lo dice chiaramente invece di far uscire con «Accesso scaduto» a ogni tentativo;
  - `<meta name="ar-versione" content="1.0">` in `area-riservata.html`.
- Worker pubblicato su Cloudflare lo stesso giorno, subito dopo il sito (la pagina nuova funzionava anche con quello di prima, perché manda solo le modifiche); controllato online: risponde dal sito e rifiuta gli altri indirizzi.
- `pubblica.yml`: azioni di GitHub aggiornate (checkout v7, configure-pages v6, upload-pages-artifact v5, deploy-pages v5), GitHub avvisava che le vecchie usavano Node 20, ormai superato.
- Verifiche: `verifica.sh` della skill (generatore, Worker con GitHub finto, pagina in Chrome col servizio finto: testi, foto fisse, conflitti, rilettura) tutto riuscito.

### 3.80 — 04/12/2026
- Area riservata: il Worker accetta solo le richieste da `https://nemesiweb.it` e `https://www.nemesiweb.it`; tolto `https://nemesimark.github.io`, il vecchio indirizzo del sito che non serviva più (lì ci sono anche gli altri siti e le app di Mark).
- Worker pubblicato su Cloudflare prima del sito; controllato online: dal sito risponde, da nemesimark.github.io rifiuta con «Origine non ammessa».

### 3.81 — 06/12/2026 (in corso: passaggio a Vercel + Supabase)
- **Supabase** (progetto `nemesiweb`, ref `ihevfmxpfuqcealnuvxz`, Francoforte, organizzazione «casa»): tabelle `contenuti` (testi, immagini, gallerie del sito: lettura pubblica, scrittura solo dell'amministratore), `anime`, `cartelle`, `preferiti` (solo dell'account che li crea), `amministratori`, `impostazioni`; cartella `foto` di Storage (lettura pubblica). Iscrizioni chiuse: un solo account, quello di Mark. Migrazioni in `supabase/migrations/`, impostazioni dell'accesso in `supabase/config.jsonc`. Testi e foto di adesso copiati da `data/*.json`.
- Password del database, chiave segreta e password provvisoria dell'area nel Portachiavi del Mac (`supabase-nemesiweb-db`, `supabase-nemesiweb-secret`, `nemesiweb-area-password-provvisoria`).
- **Funzione di Vercel** `api/area/[azione].mjs` al posto del Worker di Cloudflare: stessi indirizzi e risposte (login, rinnova, contenuti, spazio, salva, password), accesso con Supabase Auth (il token dura un'ora e si rinnova da solo), niente salvataggi sopra modifiche fatte altrove (come ar 1.0), foto caricate su Supabase Storage e cancellate quando non servono più; dopo un salvataggio chiede a Vercel di ripubblicare (`DEPLOY_HOOK`).
- **Pubblicazione su Vercel** (`vercel.json`, `scripts/build_vercel.py`): legge testi e foto da Supabase, li scrive nella pagina con `genera_contenuti.py` (che ora accetta le foto su Supabase) e pubblica senza scripts, data, worker, supabase, api e i `.md`.
- **Area riservata**: menu a sinistra (Sito / Personale; sul telefono si apre con ☰) e due sezioni nuove, i cui dati stanno solo su Supabase:
  - **Anime**: Oggi (in ordine di ora, con «tra 2 h 15 min» e «Uscito ✓», aggiornato ogni 30 secondi), Settimana (da lunedì a domenica, oggi evidenziato; sul telefono scorre di lato), Elenco (filtri per stato, ricerca, «+1 ep.» che segna finito l'anime all'ultimo episodio). Uscita ogni settimana (giorno e ora) o in una data precisa («Uscite con data in arrivo»). Il numero accanto ad «Anime» dice quanti escono ancora oggi. Ore sempre italiane.
  - **Preferiti**: barra come quella di Chrome (icona del sito e nome; sul telefono riquadri), cartelle con tendina, elenco di tutti i link con riordino trascinando ⋮⋮, modifica ed eliminazione (due tocchi).
  - Barra in alto più stretta sul telefono (prima usciva dallo schermo).
- Verifiche (in locale, con un server che imita Vercel): accesso, password sbagliata, testi salvati e rimessi, conflitto, foto caricata e poi tolta, rinnovo dell'accesso, anime e preferiti aggiunti, schermate 1440×900 e 390×844 senza errori in console. Dati di prova cancellati.
- Da fare: Mark prova https://nemesiweb.vercel.app e l'area (poi cambia la password provvisoria), poi DNS su Aruba e, con il suo ok, spegnere GitHub Pages e il Worker.
- **Video dell'apertura spento** (richiesta di Mark): la pagina si apre con l'entrata della camera nei mondi, senza video. I file (`video/apertura.mp4`, `apertura-m.mp4`, `js/apertura.js`) restano; per rimetterlo `VIDEO = true` nello script in cima a `index.html` e di nuovo `<script src="js/apertura.js">` in fondo. Provato a 1440×900 e 390×844: nessun video scaricato, nessun errore.
- **Pulizia**: eliminato (nel Cestino del Mac) l'archivio `~/Documents/work/_archivio/nemesiWeb/` (5,7 GB: scena Blender e fumo dell'apertura, video di spunto, versioni e texture vecchie). Nel progetto non c'era altro di inutile: restano le sorgenti delle texture (fuori da git), il vecchio sito film e i file originali del logo, come deciso con Mark.
- **Vercel**: progetto `nemesiweb` collegato e pubblicato su https://nemesiweb.vercel.app con `AREA_EMAIL`; provati online accesso, password sbagliata, testo salvato e rimesso, conflitto, foto caricata e tolta, rinnovo; file interni (data, scripts, supabase, `.md`) non raggiungibili. Vercel collegato al repo GitHub (pubblica a ogni push su `main`) con il Deploy Hook «area-riservata» come `DEPLOY_HOOK`.
- **GitHub Pages fermo alla 3.80**: disattivata l'azione «Pubblica il sito» (`.github/workflows/pubblica.yml`), così https://nemesiweb.it/ resta com'era, con la vecchia area riservata funzionante, finché il dominio non passa a Vercel.

### 3.82 — 06/12/2026
- **Area riservata, Anime → Settimana a griglia** (come la lista di Mark): un giorno per riga, nome del giorno a sinistra, titoli al centro (interi, vanno a capo) e ora a destra, linea tra i giorni, «–» nei giorni senza uscite; oggi con la barra verde a sinistra e «· oggi». Sul telefono il giorno va sopra i titoli (prima le colonne scorrevano di lato). Clic su un titolo → scheda dell'anime.
- Inseriti su Supabase i 9 anime della lista di Mark (in corso, ogni settimana: lunedì Psyren 17:00 … domenica Dragon Ball Super 18:30).
- Provato in locale a 1440×900 e 390×844 con i dati veri: nessun errore in console.

### 3.83 — 06/12/2026
- **Area riservata, Anime → Settimana**: nuova colonna **Episodi** («visti / totali», «?» se il totale non è segnato; più chiara se non è segnato niente) tra il titolo e l'ora, e riga d'intestazione Giorno · Anime · Episodi · Ora (sul telefono senza «Giorno»).
- Provato in locale a 1440×900 e 390×844 con gli anime veri (accesso finto nella prova: Mark ha già cambiato la password provvisoria): nessun errore in console.

### 3.84 — 06/12/2026
- **Preferiti dell'area = barra dei preferiti di Chrome di Mark**: inserite su Supabase le 5 cartelle (🛒e-commerce, 🎬Streaming, ⚽Sport, 🤖AI, Altro) e i 38 link, con gli stessi nomi, indirizzi e ordine (dal file esportato da Chrome il 06/12/2026, poi spostato nel Cestino).
- Nella barra dell'area cartelle e link stanno ora mescolati nell'ordine salvato, come in Chrome (prima i link sciolti venivano sempre prima delle cartelle). Link e cartelle condividono la stessa numerazione: trascinando in «Tutti i link» una cartella resta subito prima dei suoi link; link e cartelle nuovi vanno in fondo.
- Provato in locale a 1440×900 e 390×844 con i dati veri (accesso finto nella prova), tendina della cartella AI compresa.
- **Cartella «Lavori»** nei Preferiti: i 9 lavori con `index.html` (Nemesi, Nemesi film, Olimp, Rain Ink, Excel, Metal Gear, Radente, Turni, Word) con link `http://localhost:8800/…/index.html`. Chrome non apre i link `file://` da una pagina web, quindi i file locali li serve il server fisso «Lavori locali» (`~/Applications/Lavori locali.app`, parte all'accensione del Mac, solo da questo Mac, cartella `~/Documents/work`).

### 3.85 — 06/12/2026
- **Barra dei Preferiti a tasti quadrati più grandi** (richiesta di Mark): griglia di riquadri (112 px sul computer, 96 px sul telefono) con l'icona grande (40 px) sopra e il nome sotto (fino a due righe); al passaggio del mouse il tasto si alza un poco (fermo con «riduci movimento»); la cartella aperta ha il bordo scuro. Le tendine delle cartelle restano un elenco compatto.
- I link ai lavori sul Mac (`localhost`) mostrano l'iniziale invece del mappamondo di Google.
- Provato in locale a 1440×900 e 390×844 con i dati veri (accesso finto nella prova), tendina «Lavori» compresa.

### 3.86 — 06/12/2026
- **Preferiti solo a quadrati** (richiesta di Mark): tolti gli elenchi «Tutti i link» e «Cartelle»; i quadrati riempiono tutto il riquadro (il numero di colonne si sceglie per non lasciare buchi nell'ultima riga: 5 sul computer con 15 quadrati, 3 sul telefono), icone e nomi crescono con il quadrato; le cartelle hanno l'icona di una cartella.
- **«✎ Modifica»**: in modifica i quadrati hanno il bordo tratteggiato e la matita; un tocco apre la scheda del link o della cartella (cambiare o eliminare), trascinando si spostano (i link di una cartella la seguono); «Fatto» torna normale. Dentro una tendina, in modifica, un tocco sul link apre la sua scheda.
- **Icone vere** di Olimp, Rain Ink e dei lavori sul Mac (Nemesi, Nemesi film, Excel, Metal Gear, Radente, Turni, Word): copie piccole in `images/preferiti/` (Nemesi usa `images/logo/icona.svg`). Le icone da Google ora a 128 px.
- Provato in locale a 1440×900 e 390×844 con i dati veri (accesso finto): niente errori, in modifica il tocco apre la scheda senza aprire il sito.

### 3.87 — 06/12/2026
- **nemesiweb.it passa a Vercel**: su Aruba (Gestione DNS) i record A di `@` ora sono `216.198.79.1` e `64.29.17.1` (tolti i 4 di GitHub) e il CNAME `www` punta a `8cfb9d6071d744cf.vercel-dns-017.com`; MX, TXT di Google, `ftp`, `admin`, `_domainconnect` e `localhost` invariati. Su Vercel `www.nemesiweb.it` rimanda a `nemesiweb.it` (308).
- Controllato alle 22:54: `http://nemesiweb.it`, `http://www.` e `https://www.` finiscono su **https://nemesiweb.it/** (308), certificati validi per entrambi, sito (video spento) e area riservata nuovi, `/api/area/login` risponde, i file interni danno 404.
- Da fare con l'ok di Mark: spegnere GitHub Pages e il Worker di Cloudflare, togliere `worker/` e `pubblica.yml`.

### 3.88 — 06/12/2026
- **Area riservata «spazio», più premium** (richiesta di Mark, direzione scelta: scuro come il sito): sfondo nero-blu con nebulose verdi, viola e rame e un cielo di stelle che brillano, scorrono piano verso il puntatore e ogni tanto una stella cadente verde (canvas `#cielo`); pannelli di vetro scuro; verde neon `#CDFD67` con bagliori; ogni sezione ha il suo colore (Sito verde, Anime viola, Preferiti rame).
- **Pianeti fatti in Blender** (`mondi/blender/area.py`, con le texture dei mondi): Nemesi, Bio e il gigante rame con gli anelli come icone del menu (`images/area/*.webp`, 256 px) e, grandi e sfumati, dietro il titolo di ogni sezione; per l'accesso Nemesi grande con i due anelli al neon (`images/area/eroe.webp`) che galleggia e respira dietro il riquadro.
- **Accesso**: riquadro di vetro con un bordo di luce che gira (verde, turchese, viola), simbolo di Nemesi, titolo che sfuma nel verde; la pioggia di codice alla Matrix è tolta.
- **Animazioni**: filo di luce che scorre sotto la barra in alto; quando si apre una sezione titoli, righe e quadrati salgono uno dopo l'altro; luce che segue il puntatore su righe e quadrati; i quadrati dei Preferiti si inclinano verso il puntatore e l'icona si stacca; in Modifica i quadrati tremano piano; tendine e finestre si aprono con un piccolo scatto; «Uscito» e «tra poco» degli anime illuminati; pulsante verde con un riflesso che passa. Con «riduci movimento» tutto fermo.
- Tutto in uno strato CSS in fondo a `area-riservata.html` («NEMESI SPAZIO») + `js/area-effetti.js`; funzioni e testi dell'area invariati.
- Provato in locale a 1440×900 e 390×844 (accesso, Testi e foto, Anime Oggi e Settimana, Preferiti, finestra nuovo anime), nessun errore in console, 60 fotogrammi al secondo. `verifica.sh` della skill area-ris dà gli stessi 8 «NO» di prima (controlla il salvataggio su GitHub di ar 1.0, che Nemesi non usa più dalla 3.81).

### 3.89 — 06/12/2026
- **Tool**: tolti Claude e Figma, aggiunto **Vercel** («Pubblica i siti e fa girare le aree riservate.», lastra nera con il triangolo bianco). Ordine nel pannello e intorno al pianeta: VS Code, GitHub, Vercel, Supabase, Cloudflare, Netlify (sei, due colonne piene). Le icone 3D che girano intorno al pianeta seguono gli stessi dati (`js/strumenti-icone.js`); scia di Vercel bianca.
- Provato `?subito#tool` a 1440×900 e 390×844: nessun errore in console; copy-gate OK.

### 3.90 — 07/12/2026
- **Game Mode** (richiesta di Mark): nella barra in alto c'è lo switch «Game». Acceso, la camera scende sopra Nemesi, il pilota compare (una linea di luce lo disegna dai piedi alla testa) e si gioca: si vola fra i mondi, ci si atterra, ci si cammina sopra e li si esplora. Spento (switch, Esc o logo), il pilota si spegne e la camera torna a vedere tutto il sistema, con le linee che si riaccendono.
- **Il pilota**: personaggio originale di Nemesi al posto di Iron Man (personaggio Marvel protetto, non si può rifare), nella versione «grafite e verde» scelta da Mark: armatura grafite satinata, piastre bianco perla (spalle, colletto, strisce su braccia e gambe, cresta del casco), visiera scura a fascia con la riga verde, simbolo di Nemesi acceso sul petto, luci verdi su cintura, zaino, dischi del casco e polsi; **propulsori nei palmi e sotto gli stivali**. Fatto tutto da script in Blender (`mondi/blender/pilota.py` → `mondi/pilota.bin`: 13 parti con i loro giunti, 26.000 triangoli, 333 KB).
- **Comandi**: Spazio propulsori (sale), W A S D o frecce direzioni, Maiuscole turbo (consuma l'energia, che torna da sola), C scende, E interagisce, M audio, H mostra i comandi, Esc esce; trascinando con il mouse si gira la visuale, con la rotella la si avvicina. Sul telefono leva a sinistra e tasti a destra (propulsori, turbo, scendi); funziona anche un gamepad.
- **Volo**: ogni mondo ha la sua gravità (forte vicino alla superficie, sparisce lontano); vicino a un mondo si vola seguendo la curva della superficie, nello spazio aperto si va dove si guarda. Atterraggio con le ginocchia che si piegano e la polvere, camminata (col turbo corsa), il mondo che gira si porta dietro il pilota. In volo il corpo si stende verso dove va e si piega nelle curve; fiamme, aloni e scarico dei propulsori, luce verde sul suolo e ombra morbida sotto il pilota; col turbo il pulviscolo del viaggio sfila intorno.
- **Esplorare e interagire**: 21 frammenti da raccogliere (tre per mondo e tre intorno a Nemesi, uno proprio sopra Bologna), ognuno con una colonna di luce per trovarlo da lontano: presi i tre di un mondo, la sua linea si accende e il mondo si illumina; presi tutti, si riaccende tutto il sistema («Ricomincia» li rimette al loro posto). Vicino a un mondo **E apre il suo pannello sopra il gioco** (Indietro o Esc per tornare a volare); su Nemesi E manda l'onda di luce nelle crepe; sul pianeta di lava E porta all'area riservata. Anelli al neon di Nemesi: spinta. Anelli del Portfolio: scintille di rame. Icone di Tool: si urtano, girano e mostrano il nome. Geyser di Contatti: lanciano in alto. Vulcani: le eruzioni spingono via e il suolo scotta. Bologna: messaggio dello studio.
- **HUD**: mondo in cui si è, energia del turbo, frammenti presi, audio, segni dei mondi (nome, tre punti per i frammenti, freccia quando sono fuori schermo), messaggi, pulsante dell'azione. Suoni fatti al momento con Web Audio (propulsori, vento, frammenti, anelli, urti, geyser, eruzioni), spegnibili; frammenti presi e audio restano salvati nel browser.
- `mondi/gioco.js` si carica solo col primo clic sullo switch: la pagina all'apertura non pesa di più. `mondi.js?v=19` con i ganci del gioco (stato, camera, ombra e luce dei propulsori sulle superfici, icone di Tool che si possono urtare). Con «riduci movimento» entrata e uscita sono stacchi e non ci sono scosse.
- Provato in locale a 1440×900 e 390×844 (con e senza `?subito`, con «riduci movimento», pannelli e modulo dei contatti sopra il gioco, uscita verso l'area riservata, tutti i frammenti e «Ricomincia»): nessun errore in console, 60 fotogrammi al secondo anche col turbo; la barra sta in una riga a ogni larghezza; copy-gate OK.

### 3.91 — 07/12/2026
- **Game Mode, guida più facile** (Mark non riusciva a direzionare bene): A e D (e le frecce a sinistra e a destra, e la leva del telefono) ora **girano** il pilota e la visuale insieme, come un volante, invece di spostarlo di lato; W e S vanno avanti e indietro. Prima la camera inseguiva piano la direzione del volo e si metteva contro le curve, che finivano a spirale: tolto l'inseguimento. In volo le curve «tengono»: lo scivolamento di lato si spegne in fretta (`PRESA`) e la velocità gira insieme al pilota. Velocità di rotazione `GIRO` (2,1 in volo) e `GIRO_TERRA` (2,6) in testa a `mondi/gioco.js`. Il gamepad resta com'era (levetta sinistra per muoversi anche di lato, destra per la visuale); il trascinamento col mouse continua a girare la visuale. Aggiornati i comandi nell'aiuto (H). `gioco.js?v=2`.

### 3.92 — 07/12/2026
- **Game Mode, pilota rifatto** (richiesta di Mark: tuta premium e chiara, fiamme e movimenti nuovi, soprattutto quando cammina, atterra e decolla):
  - **Tuta «ceramica e titanio»** (scelta da Mark fra tre direzioni chiare): piastre di ceramica bianca lucida, con la vernice trasparente, appoggiate su una sottotuta di tessuto tecnico grafite (fra una piastra e l'altra si vede la fessura scura); finiture di titanio satinato (cintura, collare, ginocchiere, talloni, cresta del casco, bordo degli stinchi, gomiti, nocche); visiera fumé con riflessi verde oro su una cornice di grafite; luci verdi sottili (simbolo di Nemesi sul petto, scanalature accese su braccia e spallacci, fili sulle cosce e sugli stinchi, anelli ai polsi, zaino). Pettorali in rilievo, addominali a fasce, spallacci a due strati, zaino con le alette e due bocchette, stivali con il gambaletto e la caviglia che si piega (parte nuova `piede`). L'occlusione ambientale è calcolata in Blender per ogni vertice (fessure e incastri più scuri); in pagina lo shader del pilota la usa, con il secondo riflesso nitido della ceramica e i riflessi più larghi sulle piastre piccole (niente scintillio). `pilota.bin` versione 2: 54.000 triangoli, 700 KB (`?v=2`).
  - **Fiamme dei propulsori**: anima bianca incandescente vicino all'ugello, verde di Nemesi che sfuma in un verde più freddo verso la coda, diamanti d'urto fermi lungo l'asse, turbolenza che scorre e strappa la coda, coda che resta indietro quando il pilota si muove; all'accensione si gonfiano e si accendono di colpo. Fiamme un poco più larghe.
  - **A terra**: le gambe si calcolano con la cinematica inversa e i piedi restano piantati al suolo (provato: la suola di un piede a terra non si sposta). Camminata vera (un terzo più lenta di prima: `V_CAMMINA` 0,075, prima 0,13) e con Maiuscole la corsa (`CORSA` = 2,6 volte, con la fase in volo e le braccia che pompano; a terra consuma meno energia del turbo in volo). Il tallone si alza prima dello stacco, la punta si alza prima di appoggiare; il bacino sale, scende e ondeggia, il busto gira al contrario, la testa resta ferma; girandosi sul posto fa dei passetti; fermandosi, un ultimo passo riporta i piedi sotto il corpo; da fermo respira, sposta il peso e si guarda intorno. Passi con un suono leggero.
  - **Atterraggio**: scendendo vicino al suolo le gambe si allungano verso terra; al contatto il bacino scende e risale (più forte l'urto, più giù), con la polvere e un'onda di luce sul suolo; arrivando di corsa fa un paio di passi prima di fermarsi. Oltre una certa velocità (`EROE`) atterra su un ginocchio con il pugno destro a terra, un colpo degli stivali che attutisce e la scossa, poi si rialza (subito, se ci si muove).
  - **Decollo**: con Spazio si piega sulle gambe mentre i propulsori si accendono (`CARICA` = 0,13 s), poi si stacca con l'onda di luce e la polvere; le gambe si distendono spingendo prima di lasciare il suolo.
  - **In volo** gambe e braccia restano indietro quando si accelera e vanno avanti quando si frena; da fermi a mezz'aria le gambe ondeggiano piano.
  - `gioco.js?v=3`, `mondi.js?v=20` (l'onda di luce sul suolo la disegna lo shader dei mondi: `uOnda`, `uOndaF`).
- Provato in locale a 1440×900 e 390×844 (camminata, corsa, giro sul posto, atterraggio leggero, in corsa e su un ginocchio, decollo, volo, pannelli sopra il gioco, frammenti, uscita): nessun errore in console, 60 fotogrammi al secondo a terra e in volo; copy-gate OK.

### 3.93 — 07/12/2026
- **Resend per le mail del sito** (richiesta di Mark): account Resend di Mark, chiave di solo invio nel Portachiavi (`resend-nemesiweb`) e su Vercel (`RESEND_API_KEY`, `MITTENTE`). Mittente provvisorio `onboarding@resend.dev` (Resend lo lascia usare solo verso l'email dell'account, che è quella di Mark: basta per tutte e due le cose); quando `nemesiweb.it` sarà verificato su Resend (record DNS su Aruba) diventerà `noreply@nemesiweb.it` / `sito@nemesiweb.it`.
- **Area riservata, password dimenticata**: sotto «Entra» il link «Password dimenticata?»; il servizio (`POST /api/area/recupera`) chiede a Supabase di mandare la mail all'account (Supabase ora spedisce con l'SMTP di Resend, mail in italiano nello stile di Nemesi: `supabase/templates/recupero.html`, impostazioni in `supabase/config.jsonc`). Il link della mail riapre l'area con il riquadro «Scegli la password nuova» (`POST /api/area/reimposta`, accettato solo con l'accesso che arriva dal link); dopo il cambio si entra subito, gli altri dispositivi devono entrare di nuovo. Link scaduto o già usato: avviso sotto «Entra». Un'altra mail solo dopo un minuto.
- **Modulo dei contatti collegato**: `js/contatti.js` → `api/contatti.mjs` → Resend → la Gmail di Mark, con «Rispondi» che scrive a chi ha compilato il modulo. Controllo dei campi (nome, email, messaggio) con il campo sbagliato segnato in rosso, «Invio in corso…», «Messaggio inviato. Ti rispondo presto.» in verde o l'errore con l'indirizzo email. Contro lo spam un campo nascosto e un tempo minimo di compilazione; si accettano solo richieste dal sito.
- Provato in locale con `vercel dev`: messaggio di prova arrivato via Resend, mail di recupero spedita da Supabase via Resend, riquadro della password nuova (anche a 390×844), link scaduto; nessun errore in console; copy-gate OK.

### 3.94 — 07/12/2026
- **Password dimenticata, link valido 15 minuti** (richiesta di Mark; prima un'ora): `otp_expiry` 900 in `supabase/config.jsonc`, mandato su Supabase con `supabase config push`; la mail ora dice «Il link vale 15 minuti e si usa una volta sola». Dopo i 15 minuti il link porta all'area con l'avviso del link scaduto.

### 3.95 — 07/12/2026
- **Area riservata, sezione Note** (richiesta di Mark): nel menu, sotto Preferiti, «Note» con il pianeta di ghiaccio di Contatti (reso in Blender, `images/area/ghiaccio.webp`, `quali=ghiaccio` in `mondi/blender/area.py`) e il colore turchese. Note come fogli di vetro (titolo facoltativo, testo con gli a capo, data «oggi alle…», «ieri alle…»), le più recenti prima; «Tienila in cima» le fissa in alto con il filo turchese. «+ Nota» apre la finestra (⌘ Invio salva), un tocco su una nota la riapre per cambiarla o eliminarla (due tocchi). Ricerca in titoli e testi con la parola evidenziata. Entrata e luce del puntatore come nelle altre sezioni.
- Dati solo su Supabase: tabella `note` (migrazione `20261207120000_note.sql`, già applicata), le vede e le cambia solo l'account di Mark (RLS come Anime e Preferiti). Nella pagina d'accesso, «scrivere le tue note».
- Provato in Chrome a 1440×900 e 390×844 con dati finti: aggiunta, modifica, fissata, ricerca, eliminazione; nessun errore in console.

### 3.96 — 07/12/2026
- **Bio, la foto vera di Mark** (richiesta di Mark): al posto della sagoma la sua foto davanti ai graffiti (`images/bio/ritratto.jpg`, 1800×1004, stesso percorso così l'area riservata e Supabase restano allineati). Sul computer la foto è grande e panoramica (2:1, tutta la larghezza del pannello, ora 680 px), con bordo di vetro, alone verde, filo acceso sul lato basso, sfumature scure a sinistra e in basso e la frase sopra la parte bassa a sinistra, dove Mark guarda; al passaggio del puntatore la foto si avvicina piano (niente con «movimento ridotto»). Sul telefono foto 16:10 a tutta larghezza e frase sotto.
- I testi della Bio restano quelli di prima: si riscrivono dopo, insieme a Mark.
- Provato in Chrome a 1440×900 (il pannello entra senza scorrere) e 390×844; copy-gate pulito, `genera_contenuti.py --check` passa, nessun errore in console.

### 3.97 — 07/12/2026
- **Sicurezza** (dal report di sicurezza del 07/12/2026, in sola lettura su nemesiweb.it e Supabase):
  - «Esci» nell'area riservata chiude anche la sessione su Supabase (`/auth/v1/logout`): il rinnovo rimasto in memoria non vale più.
  - Preferiti: come link si aprono solo indirizzi `http`/`https` (il database già accettava solo quelli); un indirizzo diverso diventa `#`.
  - `vercel.json`: intestazioni di sicurezza su tutte le pagine (`frame-ancestors 'self'` + `X-Frame-Options: SAMEORIGIN`, così il sito si vede solo nell'anteprima dell'area; `nosniff`, `Referrer-Policy`, `Permissions-Policy` senza fotocamera, microfono, posizione, pagamenti e USB; la leva del Game Mode resta libera).
  - Lasciati com'erano, per scelta: la tabella `contenuti` leggibile da tutti (contiene solo ciò che è già online e su GitHub, e la legge `build_vercel.py` con la chiave pubblica; scrivono solo gli utenti in `amministratori`), la chiave pubblica di Supabase nella pagina (è fatta per stare lì), `Access-Control-Allow-Origin: *` di Vercel sulle pagine statiche (nessun cookie da proteggere).
  - `artifacts/` (copie del report) fuori dal repo (`.git/info/exclude`).

### 3.98 — 07/12/2026
- **Codice di Google Authenticator per entrare nell'area riservata** (richiesta di Mark; MFA TOTP di Supabase). Si attiva da «Password» → «Codice di Google Authenticator: Attiva»: compare il QR da inquadrare (e la chiave da scrivere a mano, da conservare nel Portachiavi), si conferma con il primo codice. Da lì al login, dopo la password, compare il campo «Codice» (alla sesta cifra si entra da soli); dallo stesso punto si toglie, con un codice di adesso.
- Servizio (`api/area/[azione].mjs`): `login` con `codice` (l'accesso con la sola password non esce mai dal servizio e si chiude), `GET /mfa`, `POST /mfa-nuova`, `/mfa-conferma`, `/mfa-togli`; con il codice attivo ogni altra richiesta vuole un accesso «aal2». Cambio password: si resta dentro con l'accesso di adesso; password dimenticata: dopo la password nuova si entra con password e codice.
- Database (`supabase/migrations/20261207150000_codice.sql`): regole «serve il codice» su tutte le tabelle e sulle foto; con il codice attivo, con la sola password non si legge e non si scrive niente nemmeno chiamando Supabase direttamente. Finché il codice non è attivo non cambia nulla.
- Provato in Chrome (1440×900 e 390×844) con risposte simulate: campo del codice, codice sbagliato, entrata, finestra con il QR, attivazione.

### 3.99 — 07/12/2026
- **Portfolio con quattro lavori** (richiesta di Mark): tolti Word ed Excel, restano i due siti (Rain Ink, Olimp) e i due giochi (Metal Gear, Radente), numerati 01-04, in due colonne sul computer (quattro in fila sugli schermi bassi). Titolo «Siti e giochi, tutti qui.». Tolti da `data/testi.json` (index-t019…t022), `data/immagini.json` (lavoro-word, lavoro-excel), dalla scheda Portfolio dell'area e dalla guida («quattro lavori»); su Supabase con la migrazione `20261207180000_portfolio_quattro.sql`. Le foto `images/lavori/parola.jpg` e `foglio.jpg` restano per Tool.
- **Area riservata, sezione Tool** (sotto Personale, dopo Note): due riquadri con l'anteprima, Word ed Excel, che aprono le app online (nemesimark.github.io/word/ e /excel/). Pianeta di ossidiana con i giunti accesi di verde (`images/area/ossidiana.webp`, nuovo in `mondi/blender/area.py`). Nell'elenco della pagina d'accesso «aprire Word ed Excel».
- Provato in Chrome a 1440×900 e 390×844 (area con risposte simulate e Portfolio del sito); copy-gate pulito, nessun errore.

### 3.100 — 07/12/2026
- **Word ed Excel privati** (richiesta di Mark, «livello 2»): i repository `nemesiMark/word` e `nemesiMark/excel` diventano privati e GitHub Pages si spegne; le app stanno in `nemesiweb.it/app/word/` e `/app/excel/` e si aprono **solo dall'area riservata**, dopo password e codice.
  - `scripts/build_vercel.py` scarica le app dai repository privati con due chiavi di sola lettura (deploy key su GitHub, `APP_CHIAVE_WORD` e `APP_CHIAVE_EXCEL` su Vercel) e le mette in `_site/app/` (senza `mac/`, `test/`, `.md`).
  - `middleware.js` (Vercel) lascia passare `/app/*` solo con il cookie `nemesi_app` (scadenza + firma HMAC con `APP_SEGRETO`, 12 ore, `HttpOnly`); senza, rimanda all'area riservata.
  - Servizio: `POST /api/area/biglietto` (dà il cookie, solo a chi è dentro con il codice) e `/biglietto-via` (lo toglie, a ogni «Esci»). I riquadri di Tool chiedono il biglietto e aprono l'app in una scheda nuova.
  - `vercel.json`: `/app/*` con `Cache-Control: private, no-cache` e `noindex`; `robots.txt`: `Disallow: /app/`.
  - Nei repository delle app un'azione di GitHub chiama il Deploy Hook di Vercel a ogni push, così l'app online si aggiorna come prima.

### 4.00 — 07/12/2026
- **Bio senza le quattro tappe** (richiesta di Mark): tolto il percorso (Gli inizi, I siti, App e giochi, Oggi); sotto la foto resta solo il pulsante «Parliamo del tuo progetto». Tolti da `index.html` (elenco e CSS `.tappe`) e da `data/testi.json` (index-t049…t056); su Supabase con la migrazione `20261207200000_bio_senza_tappe.sql`, applicata.

### 4.01 — 07/12/2026
- **Area riservata, Anime**: tolto il pulsante «+1 ep.» dall'elenco (richiesta di Mark); accanto a ogni anime resta solo «Modifica», dove si cambiano anche gli episodi visti. Tolto da `js/area-personale.js` insieme al suo codice.

### 4.02 — 07/12/2026
- **Area riservata, Preferiti: ordine scelto da Mark**. Con «✎ Modifica» ogni quadrato (link o cartella) ha in basso due frecce, ‹ per spostarlo prima e › per spostarlo dopo (sul primo manca ‹, sull'ultimo ›); l'ordine si salva subito su Supabase. Il trascinamento resta e ora usa il puntatore (`forceFallback`), così funziona uguale su computer e telefono. Testo d'aiuto aggiornato. In `js/area-personale.js` (`FRECCE`, `sposta`) e nel CSS di `area-riservata.html` (`#pr-barra .sposta`).
- Provato in Chrome a 1100×800 e 390×844 con dati simulati: le frecce spostano link e cartelle, salvano l'ordine e non aprono la scheda; nessun errore.

### 4.03 — 07/12/2026
- **Preferiti: si trascinano col mouse** (richiesta di Mark, al posto delle frecce della 4.02, tolte). Con «✎ Modifica» si prende un quadrato con la manina e si lascia dove si vuole; l'ordine si salva subito. Il trascinamento non era mai partito: il selettore `'>a,>.cart'` non valeva per Sortable e i link erano esclusi (`ignore` predefinito `a, img`). Ora `draggable: 'a[data-id],.cart'` (filtro sulla tendina delle cartelle), `ignore` vuoto, link e icone con `draggable="false"`, trascinamento col puntatore; in modifica il riquadro perde la sfocatura dietro (`backdrop-filter`), che faceva comparire il quadrato trascinato fuori posto; il clic che chiude un trascinamento non apre la scheda.
- Provato in Chrome con il mouse e dati simulati: link e cartelle si spostano e l'ordine si salva; il clic semplice apre ancora la scheda; nessun errore.

### 4.04 — 07/12/2026
- **Game Mode: volo automatico** (richiesta di Mark). In gioco, sotto il nome del mondo, c'è lo switch «Manuale / Auto» (anche col tasto V; la scelta resta salvata). In Manuale tutto resta com'era. In Auto il pilota cammina e vola come sempre, ma il mondo che guarda dritto davanti a sé (a terra conta il verso del pilota, nello spazio lo sguardo della camera) diventa il bersaglio: si accende (lampo del pianeta che si ripete finché resta nel mirino; per Nemesi l'onda nelle crepe), il suo segno sullo schermo si ingrandisce e pulsa e in basso compare «Spazio · Vola su …». Con Spazio (o il tasto dei propulsori sul telefono, o toccando l'invito) il pilota si piega, decolla, sale, punta il mondo girando intorno a quelli in mezzo, rallenta, si raddrizza e atterra in piedi; la camera gli resta dietro. S, C, giù o la leva indietro annullano il volo (l'invito diventa «Annulla»). Senza bersaglio Spazio fa i propulsori di sempre. In `mondi/gioco.js`: `AUTO`, `V_AUTO`, `cercaMira()`, `aggiornaMira()`, `partiAuto()`, `pilotaAuto()`, `evita()`, `annullaAuto()`, `fineAuto()`, `modoAuto()`; HUD `.gm-modo` e `.gm-mira`; `gioco.js?v=4`, `mondi.js?v=21`.
- Provato in Chrome a 1440×900 e 390×844: il mondo si accende quando il pilota lo guarda, Spazio parte e atterra; voli automatici verso tutti e sette i mondi, ciascuno atterrato sul mondo giusto in 1,5–5,6 secondi; nessun errore.

### 4.05 — 07/12/2026
- **Sicurezza** (richiesta di Mark, dopo il rapporto del controllo esterno: punti 1, 2, 3 e 4 della proposta).
  1. **Supabase, niente permessi ai visitatori senza accesso** (migrazione `20261207220000_niente_anon.sql`, già online): il ruolo `anon` non arriva più ad anime, cartelle, preferiti, note, impostazioni e amministratori (prima lo fermavano solo le regole RLS) e su `contenuti` può solo leggere; nessun permesso automatico alle tabelle future. Provato da fuori: 401 su tutte, `contenuti` si legge, la scrittura è rifiutata.
  2. **Meno tentativi d'accesso**: su Supabase (`supabase/config.jsonc`, già online) accessi con la password e codici controllati da 30 a 15 ogni 5 minuti per indirizzo; sul firewall di Vercel la regola «Area: tentativi d'accesso» (POST a login, password, recupera, reimposta, mfa-conferma, mfa-togli: 5 al minuto per IP, poi 5 minuti fermo) pubblicata da Mark il 07/12/2026 (`vercel firewall publish`).
  3. **Regole su cosa la pagina può caricare**, per ora solo in osservazione (`Content-Security-Policy-Report-Only` in `vercel.json`, tranne `/app/`): script solo dal sito, foto dal sito, da Supabase e (icone dei Preferiti) da Google; le segnalazioni vanno a `api/csp.mjs` e si leggono nei log di Vercel («csp»). Per poterle poi applicare davvero, niente più script scritti nell'HTML: `js/avvio.js` e `js/file-locale.js` (dalla home), `js/area-riservata.js` (tutto il programma dell'area, prima dentro `area-riservata.html`); l'icona che non arriva nei Preferiti passa all'iniziale senza `onerror`.
  4. **Accesso nei cookie HttpOnly**: token e rinnovo di Supabase non stanno più nel browser (`localStorage`) ma in due cookie (`nemesi_t`, `nemesi_r`; HttpOnly, Secure, SameSite=Strict, solo `/api/area`) che il JavaScript della pagina non può leggere; il token scaduto lo rinnova il servizio. Anime, Preferiti e Note passano da `/api/area/dati` (solo quelle quattro tabelle, cambi e cancellazioni di una riga alla volta); le foto nuove si caricano con un indirizzo firmato (`/api/area/carica`); «Esci» è `/api/area/esci` (chiude la sessione su Supabase e toglie anche il biglietto di Word ed Excel). Ogni chiamata vuole l'intestazione `X-Area: 1` e un'origine del sito. Chi era dentro con la versione di prima deve entrare una volta di nuovo (lo dice la pagina). Il mondo dell'area nella home capisce se si è dentro dal segno `nemesiweb-ar-dentro`.
- Provato: servizio con Supabase simulato (accesso, cookie, rinnovo automatico, dati, indirizzi non ammessi, Esci, biglietto); in Chrome home e Game Mode senza segnalazioni delle regole, area con servizio simulato (vecchio accesso tolto, entrata, Anime, Note, Preferiti, ricarica restando dentro, Esci). `genera_contenuti.py --check` e copy-gate puliti. Da provare dal vero dopo la pubblicazione: entrata con password e codice, foto caricata, Word ed Excel.

### 4.06 — 07/12/2026
- **Area riservata, campi più comodi** (richiesta di Mark): in tutti i campi (anche «Cerca un titolo» e «Cerca nelle note») più spazio fra il testo e il bordo, così il cursore non lo tocca; menu a tendina con una freccia propria, grande e centrata (sul telefono più stretta; «Ogni settimana» diventa «Settimanale», che ci sta intera); negli Anime «Episodi visti» ed «Episodi totali» hanno ai lati due pulsanti grandi «−» e «+» (40 px) al posto delle freccette del browser, numero al centro.
- Provato in Chrome a 1440×900 e 390×844 con dati simulati: i pulsanti cambiano il numero, nessun errore in console.

### 4.07 — 07/12/2026
- **Area riservata, Anime: anno e voto** (richiesta di Mark). Due colonne nuove nella tabella `anime` su Supabase (migrazioni `20261207230000_anime_anno.sql` e `20261207231000_anime_voto.sql`, già online): `anno` (anno d'uscita; per le serie a cavallo di due anni quello d'inizio) e `voto` (il voto di Mark, da 0 a 100). Nella finestra dell'anime una riga nuova «Anno» e «Il mio voto» sopra «Dove lo guardi» (controllo: anno fra 1900 e 2100, voto fino a 100); nella lista il dettaglio comincia con anno e voto (es. «2013 · voto 92 · visti 25 di 25»). `area-personale.js?v=4`.
- Dati: aggiunte su richiesta di Mark le stagioni di Attack on Titan (7, finite) e Jujutsu Kaisen (3 finite, la quarta «Da iniziare»), con i titoli ufficiali internazionali; anno compilato per tutti gli anime tranne Jujutsu Kaisen Season 4 (data non annunciata). I voti li mette Mark.
- Provato in Chrome a 1440×900 e 390×844 con dati simulati: anno e voto si leggono e si salvano, il voto 150 è rifiutato; nessun errore in console.

### 4.08 — 07/12/2026
- **Area riservata, Anime: voto a stelle** (richiesta di Mark). Nella lista il voto (0-100) si vede come 5 stelle nel colore dell'accento, ognuna riempita per la sua parte (20 punti a stella: 92 = quattro piene e la quinta quasi piena); passando sopra compare «92/100». Nella finestra dell'anime le stesse stelle, più grandi, sotto «Il mio voto», cambiano mentre si scrive. In `js/area-personale.js` (`stelle()`, `stelleVoto()`) e nel CSS (`.stelle`, `.voto-stelle`); `area-personale.js?v=5`.
- Dati (richiesta di Mark, come per Attack on Titan: stagioni uscite «Finito» con tutti gli episodi visti, quelle annunciate «Da iniziare», titoli ufficiali internazionali, anno): Demon Slayer (5 stagioni e il film Infinity Castle; parte 2 da iniziare), One-Punch Man (3; Season 3 Part 2 dal 09/01/2027), Solo Leveling (2; Season 3), Bleach (serie originale e le 4 parti di Thousand-Year Blood War), Dr. Stone (8 con lo speciale Ryusui), My Hero Academia (8, finita), The Eminence in Shadow (2), Chainsaw Man (stagione 1 e film Reze Arc; Assassins Arc), Mushoku Tensei (5; Season 3 Part 2), Shangri-La Frontier (2; Season 3 dal 10/01/2027), Gachiakuta (1; Season 2). In tutto 51 voci.
- Dati, sempre con lo stesso metodo: Dark Gathering (1; Season 2 nel 2027), Mashle: Magic and Muscles (2; Season 3 dal 09/01/2027), Wistoria: Wand and Sword (2; Season 3 annunciata), Tower of God (stagione 1 e le due parti della 2, Return of the Prince e Workshop Battle; la terza non è ancora annunciata). 11 voci, 83 anime in tutto.
- Dati, visti da Mark (stesso metodo): Naruto e Naruto Shippuden, Kaiju No. 8 (2; film The Final Mission nel 2027), Dandadan (2; Season 3 nel 2027), Made in Abyss (2 e il film Dawn of the Deep Soul; film Awakening Mystery uscito in Giappone il 23/10/2026), Hell's Paradise (2), Undead Unluck (1 e lo speciale Winter Arc; Season 2 nel 2028), Ragna Crimson (1), Mob Psycho 100 (3), Blue Lock (2 e il film Episode Nagi; Season 3 senza data). «Da iniziare» per scelta di Mark: Steins;Gate (serie, film, Steins;Gate 0), Tokyo Ghoul (4), Berserk (serie del 1997, film dell'Età dell'oro, serie 2016 e 2017), Monster, Code Geass (R1, R2, Re;surrection, Roze of the Recapture). 41 voci, 124 anime in tutto.
- Provato in Chrome a 1440×900 e 390×844 con dati simulati (voti 92, 47, 100, 0 e vuoto): stelle giuste nella lista e nella finestra; nessun errore in console.

### 4.09 — 08/12/2026
- **Area riservata, Anime: stagioni raggruppate per serie** (richiesta di Mark). Nell'Elenco (e in ogni filtro) le stagioni della stessa serie stanno in una riga sola: etichetta di stato, freccia, nome della serie e quante sono, sotto gli anni (es. «2013-2023»), quante finite e da iniziare se sono miste, episodi visti in tutto e la media dei voti a stelle. Clic sulla riga → sotto si aprono le stagioni in ordine d'anno, rientrate, ognuna col suo «Modifica»; altro clic → si chiudono. Cercando un titolo le serie trovate sono già aperte (si cerca anche nel nome della serie). Una serie con una sola stagione nell'elenco resta una riga normale.
- Colonna nuova `serie` nella tabella `anime` su Supabase (migrazione `20261208000000_anime_serie.sql`, già online), compilata per le 29 serie con più stagioni (112 voci). Nella finestra dell'anime il campo «Serie» sotto il titolo, con i nomi già usati da scegliere. In `js/area-personale.js` (`rigaSerie()`, `disegnaElenco()`) e nel CSS (`.gruppo`, `.apri-s`, `.stag`); `area-personale.js?v=6`.
- Provato in Chrome a 1440×900 e 390×844 con gli anime veri (servizio simulato): 41 righe invece di 124, apertura e chiusura, ricerca; nessun errore in console.

### 4.10 — 08/12/2026
- **Area riservata, Anime: numero delle stagioni in verde** (richiesta di Mark). Il tondino accanto al nome della serie (es. «Attack on Titan 7») ora è verde acceso con bordo verde, intonato all'etichetta «Finito», invece che grigio poco leggibile (`.elenco-a .quante` nello strato «NEMESI SPAZIO» di `area-riservata.html`).

### 4.11 — 08/12/2026
- **Area riservata, Anime: primi voti** (richiesta di Mark), solo su Supabase e solo alle voci già viste (quelle «Da iniziare» restano senza voto): Attack on Titan 95 (7 stagioni), Bleach 80 (5), Blue Lock 80 (3), Chainsaw Man 80 (2), Dandadan 70 (2), Dark Gathering 85 (1). 21 voci.
- Altri voti (stessa regola): Demon Slayer 95 (6), Dr. Stone 70 (8), Gachiakuta 75 (1), Hell's Paradise 75 (2), Jujutsu Kaisen 90 (3), Kaiju No. 8 75 (2), Made in Abyss 85 (3), Mashle: Magic and Muscles 85 (2), Mob Psycho 100 75 (3). 30 voci.
- Altri voti: Mushoku Tensei 85 (5), My Hero Academia 75 (8), Naruto 90 (Naruto e Shippuden), One-Punch Man 90 (3), Ragna Crimson 75 (1), Undead Unluck 80 (2). 21 voci.

### 4.12 — 08/12/2026
- **Area riservata, Anime: stelle colorate secondo il voto** (richiesta di Mark, le stelle sole distinguevano poco 75, 80 e 85): 90 e oltre oro, da 80 a 89 verde, da 70 a 79 giallo, sotto 70 grigio, nella lista e nella finestra. In `js/area-personale.js` (`stelle()`, classe della fascia) e nel CSS (`.stelle.oro|verde|giallo|basso`); `area-personale.js?v=7`.

### 4.13 — 08/12/2026
- **Area riservata, Anime: voto a 10 tacche** (richiesta di Mark): al posto delle 5 stelle 10 trattini verticali da 10 punti ciascuno (75 = sette pieni e l'ottavo a metà), accesi col colore della fascia (90 e oltre oro, 80-89 verde, 70-79 giallo, sotto grigio), nella lista e nella finestra. Tolto il numero delle stagioni accanto al nome della serie: resta la freccia. In `js/area-personale.js` (`stelle()`, `rigaSerie()`) e nel CSS (`.tacche`, tolti `.stelle` e `.quante`); `area-personale.js?v=8`.

### 4.14 — 08/12/2026
- **Area riservata, Anime: filtro e ordine nell'Elenco** (richiesta di Mark). Accanto a «Cerca un titolo» il pulsante con l'imbuto apre un pannello: **Ordina per** Nome, Voto, Anno o Ultimo modificato (per le serie contano la media dei voti, la prima uscita e l'ultima modifica; quelli senza valore in fondo), con il pulsante del verso (A → Z, dal più alto, più recenti…; secondo clic sulla stessa scheda lo inverte); **Voto** per fascia (90+, 80-89, 70-79, sotto 70, senza voto); **Anno** (prima del 2000, 2000-2009, 2010-2019, dal 2020, senza anno); «Azzera». Si somma alle schede dello stato e alla ricerca; le scelte restano sul dispositivo; se c'è un filtro o un ordine diverso dal nome l'imbuto resta acceso con un puntino. In `js/area-personale.js` (`aggiornaFiltro()`, `passaFiltro()`, `ordina()`) e nel CSS (`.cerca-f`, `.btn-filtro`, `.pannello-f`); `area-personale.js?v=9`.
- Provato in Chrome a 1440×900 e 390×844 con gli anime veri (servizio simulato): ordine per voto e per anno, filtro 80-89; nessun errore in console.

### 4.15 — 08/12/2026
- **Area riservata, sezioni più rapide** (richiesta di Mark: passando fra Anime, Preferiti, Note e Tool sembrava ricaricare tutto ogni volta). I dati già letti si mostrano subito; si rileggono da Supabase in silenzio solo se sono di più di un minuto fa e la lista si ridisegna solo se qualcosa è cambiato (prima ogni clic rileggeva e ridisegnava tutto, con le icone dei Preferiti che si ricaricavano). L'entrata animata degli elementi c'è solo la prima volta che si apre una sezione. In `js/area-personale.js` (`vai()`, `vecchio()`, `cambiati()`) e `js/area-effetti.js` (`entra()`); `area-personale.js?v=10`, `area-effetti.js?v=2`.
- **Anime: ordine di base per voto**, dal più alto (per le serie la media); «Azzera» torna al voto. Le scelte si ricordano con una chiave nuova (`anime-filtro2`), così su ogni dispositivo si riparte dal voto.
- Provato in Chrome a 1440×900 con gli anime veri (servizio simulato): ogni sezione letta una volta sola nei passaggi, lista «Tutti» dal 95 in giù; nessun errore in console.

### 4.16 — 08/12/2026
- **Area riservata, Anime: giorno della settimana solo per quelli in corso** (richiesta di Mark: «Death Note · 2006 · Lunedì» non aveva senso). Nella lista giorno e ora si vedono solo per gli anime in corso; per quelli da iniziare con una data «dal 10/01/2027»; per finiti e in pausa niente. In `rigaAnime()` di `js/area-personale.js`; `area-personale.js?v=11`.
- **Dati, ricerca delle nuove stagioni** (richiesta di Mark, su Supabase): aggiunti da iniziare *The Eminence in Shadow: Lost Echoes* (film, Giappone maggio 2027) e *The Vermilion Mask Part 2* (aprile 2027; ora The Vermilion Mask ha la sua serie); anno 2027 a Dandadan Season 3, Kaiju No. 8: The Final Mission, Mushoku Tensei Season 3 Part 2 e Dark Gathering Season 2; One Piece in pausa con la nota «riprende nel 2027». Niente di annunciato per Hell's Paradise 3, Ragna Crimson 2, Tower of God 3, Overgeared 2, Psyren 2, The Exiled Heavy Knight 2 e Bleach (Hell Arc); date ancora non ufficiali per Demon Slayer Infinity Castle Part 2, Chainsaw Man Assassins Arc, Jujutsu Kaisen Season 4, Solo Leveling Season 3 (2027-2028), Gachiakuta Season 2 e Wistoria Season 3.

### 4.17 — 08/12/2026
- **Area riservata, Preferiti: icona vera di Google Flow** (richiesta di Mark: il servizio di Google dava un mappamondo sfocato). `images/preferiti/flow.png` dall'icona ufficiale di Flow (gstatic, 192×192), con il fondo nero reso trasparente; voce in `ICONE` di `js/area-personale.js`; `area-personale.js?v=12`.

### 4.18 — 08/12/2026
- **Area riservata, Preferiti: nuova icona di Word** (richiesta di Mark: come quella di Excel). `images/preferiti/word.svg` ora è un riquadro tutto blu sfumato con la W bianca a quattro pezzi staccati, come la E di Excel. Stessa icona in Word (`~/Documents/work/Apps/word`: favicon, icone dell'app installabile, app per Mac reinstallata); `word.svg?v=2` e `area-personale.js?v=13`.
- **Dati, cartella Lavori** (su Supabase): Word ed Excel ora si aprono dal server locale (`http://localhost:8800/Apps/word/` e `/Apps/excel/`) come gli altri lavori, invece che da nemesiweb.it/app/.

### 4.19 — 08/12/2026
- **Area riservata, Tool: anteprima di Word rifatta** (richiesta di Mark) con la nuova icona: `images/lavori/parola.jpg` (1600×900, stessa inquadratura di prima, dall'app sul server locale); `parola.jpg?v=2` in `area-riservata.html`.

### 4.20 — 08/12/2026
- **Area riservata: nuova sezione Comandi** (richiesta di Mark), sotto Tool, con il pianeta di lava (`images/area/lava.webp`, reso con `mondi/blender/area.py quali=lava`) e il colore `--lava` #FF7A3D. Ogni comando ha nome, app (facoltativa) e tasti; i comandi stanno in gruppi per app, con i tasti disegnati come tasti veri (⌃ ⌥ ⇧ ⌘). Un clic sul nome preme i tasti sul Mac; la matita apre la scheda per cambiarlo o eliminarlo; «+ Comando» ne aggiunge uno; si cerca per nome, app o tasti.
- Tasti: si registrano dalla tastiera («Registra») o si scrivono (`cmd+shift+4`, più passi separati da spazi, tasti speciali in italiano: `invio`, `spazio`, `esc`, `su`, `f5`…). ⌘W, ⌘T, ⌘N e ⌘Q il browser non li lascia registrare.
- Come funziona: la pagina apre `shortcuts://run-shortcut?name=Nemesi Comandi` con tre righe (chiave, app, passi); il comando rapido «Nemesi Comandi» (azione «Esegui AppleScript», script dato da «Collega il Mac») porta davanti l'app e preme i tasti con System Events, solo se la chiave è giusta. La chiave è casuale, sta su Supabase (tabella `comandi_chiave`) e dentro lo script.
- Supabase: migrazione `20261208120000_comandi.sql` (tabelle `comandi` e `comandi_chiave`, solo per il proprio account, niente permessi ad anon); `api/area/[azione].mjs` lascia passare le due tabelle. `area-personale.js?v=14`, `area-effetti.js?v=3`.

### 4.21 — 08/12/2026
- **Area riservata: menu a sinistra in vetro grigio chiaro** (richiesta di Mark): tutta la colonna ha un velo grigio chiaro sfocato con le stelle dietro, bordo destro più luminoso e titoli («Sito», «Personale») un po' più chiari. Sul telefono lo stesso velo su fondo scuro, per leggere bene sopra la pagina.

### 4.22 — 08/12/2026
- **Area riservata: menu a sinistra molto più trasparente** (richiesta di Mark): velo grigio quasi invisibile (7% → 4%), sfocatura più leggera (8 px invece di 22) e bordo più tenue; sul telefono fondo scuro al 60% invece dell'88%.

### 4.23 — 08/12/2026
- **Area riservata: menu a sinistra e barra in alto in vetro grigio chiaro al 50%** (richiesta di Mark): stesso fondo per tutti e due (`rgba(150,156,170,.5)`, sfocatura 16 px, bordo chiaro), anche sul telefono.

### 4.24 — 08/12/2026
- **Area riservata: menu a sinistra e barra in alto molto più trasparenti** (richiesta di Mark): vetro grigio dal 50% al 18%, sfocatura 10 px invece di 16.

### 4.25 — 08/12/2026
- **Area riservata: menu a sinistra e barra in alto ancora più trasparenti** (richiesta di Mark): vetro grigio dal 18% al 7%, sfocatura 6 px invece di 10.

### 4.26 — 08/12/2026
- **Comandi: registrazione dei tasti** (segnalazione di Mark): premendo «Registra», ⌘ ⇧ ⌥ ⌃ tenuti premuti compaiono subito nell'anteprima (con «… premi il tasto da usare insieme»); prima non si vedeva niente finché non si premeva anche l'altro tasto. Lasciati da soli spariscono: il comando si registra solo con la combinazione intera (es. ⌘⇧4).
- Nell'aiuto sotto «Tasti»: le combinazioni che il Mac si tiene (⌘⌥Esc, ⌘Tab) non arrivano alla pagina e vanno scritte, es. `cmd+alt+esc`.

### 4.27 — 08/12/2026
- **CLAUDE.md accorciato** (richiesta di Mark, per pesare meno all'avvio di ogni sessione): tolta la storia delle versioni («dalla 3.xx»), restano solo lo stato attuale, gli indirizzi, le regole e le cose in sospeso. Il sito non cambia.

### 4.28 — 08/12/2026
- **Studio: la foto dello studio di Mark** (richiesta di Mark) nel pannello del mondo Studio, fra il titolo e l'indirizzo: riquadro con angoli arrotondati e alone verde come la foto di Bio, 2:1 sul computer e 16:9 sul telefono, leggero ingrandimento al passaggio del mouse (spento con il movimento ridotto).
- Foto in `images/studio/studio.jpg` (1600×893, 310 KB); l'originale da 2752×1536 è in `mondi/sorgenti/studio-originale.jpg`, fuori dal repo.
- Modificabile dall'area riservata: voce `studio-foto` in `data/immagini.json` e nella scheda Studio di `js/area-riservata.js`. Voce aggiunta anche su Supabase nella 4.29.
- Provato a 1440×900 e 390×844: pannello intero sul computer, nessun errore in console; copy-gate pulito.

### 4.29 — 08/12/2026
- **Studio: foto grande come quella di Bio** (richiesta di Mark): pannello largo 680 px come Bio, foto 2:1 (678×339 sul computer) e 16:10 sul telefono. Per stare nello schermo senza scorrere, sul computer indirizzo e pulsante «Apri in Google Maps» vanno sulla stessa riga (`.riga-sede`); sul telefono restano uno sotto l'altro.
- Supabase: voce `studio-foto` aggiunta alla riga `immagini` della tabella `contenuti` (con l'ok di Mark), così la foto si cambia anche dall'area riservata.
- Provato a 1440×900 e 390×844: pannello intero sul computer, nessun errore in console; copy-gate pulito.

### 4.30 — 08/12/2026
- **Studio: riquadro dell'indirizzo largo quanto la foto** (richiesta di Mark), con «Apri in Google Maps» dentro, in basso a destra, all'altezza delle coordinate; tolta la riga `.riga-sede` della 4.29. Sul telefono il pulsante va sotto l'indirizzo, sempre dentro il riquadro.
- Provato a 1440×900 e 390×844: pannello intero sul computer, nessun errore in console; copy-gate pulito.

### 4.31 — 08/12/2026
- **Game Mode, volo automatico: si punta ogni mondo che si vede** (segnalazione di Mark): prima il mirino prendeva solo il mondo dritto davanti al pilota (circa 10°) e quelli alti nel cielo non li prendeva mai; ora basta che il mondo sia sullo schermo e non coperto da un altro mondo (o da quello sotto i piedi). Se se ne vedono più di uno vince il più vicino al centro; quello già nel mirino ha un vantaggio, così girando non salta subito su un altro.
- Provato a 1440×900 girando la visuale di 45° alla volta sul mondo Nemesi: Bio di lato e in alto finisce nel mirino e il volo parte; senza mondi in vista il mirino resta vuoto. Nessun errore in console.

### 4.32 — 08/12/2026
- **Game Mode, visuale del volo automatico che guarda avanti** (richiesta di Mark): la camera resta dietro e sopra il pilota, ma invece di puntare su di lui guarda un punto davanti lungo la rotta, si inclina un poco meno verso il basso e si allontana un poco. Il pilota scende nel terzo basso dello schermo e davanti si vede il mondo verso cui va, anche quando sale o scende. In discesa torna piano la visuale normale, per vedere dove atterra; il volo manuale non cambia. Costanti `AUTO_AVANTI`, `AUTO_PITCH`, `AUTO_DIST` in testa a `mondi/gioco.js`.
- Provato a 1440×900 e 390×844 con un volo da Nemesi a Portfolio: in crociera pilota a circa il 72% dell'altezza sul computer e il 70% sul telefono, Portfolio davanti; nessun errore in console.

### 4.33 — 09/12/2026
- **Game Mode, pilota più premium** (richiesta di Mark, approvato): da tuta «ceramica e titanio» a **tuta da pilota spaziale**. Tessuto tecnico chiaro con l'addome trapuntato, cuciture e soffietti; tela scura su fianchi, interno di braccia e cosce e guanti; imbragatura di cinghie con fibbie di titanio; pettorale di ceramica più piccolo col simbolo acceso; anello del collo con la scanalatura accesa; tubi corrugati dall'addome allo zaino; zaino con prese d'aria, maniglia e luci; casco con visiera più grande, presa d'aria, lampada e disco acceso; spalle trapuntate più piccole; display al polso; dita a tre falangi; tasca sulla coscia; stivali da volo col cinturino. Nuovi materiali `tela` e `cinghia`.
- `mondi/blender/pilota.py` ha due livelli: `livello=sito` (questo `pilota.bin`, circa 49.000 vertici) e `livello=alto` per il gioco in Unreal (`~/Documents/work/Apps/nemesiGame`), con sezioni lisce (Hermite) più fitte e i dettagli del tessuto nella geometria. Stessi perni e stesse parti: `gioco.js` non cambia.
- `pilota.bin?v=3`, `gioco.js?v=5`, `mondi.js?v=23`.

### 4.34 — 10/12/2026
- **Studio: foto nuova** (richiesta di Mark): `images/studio/studio.jpg` rifatta da `new-studio.jpg` (2720×1530 → 1600×900, 365 KB); stesso percorso, quindi la voce `studio-foto` su Supabase resta valida. L'originale è in `mondi/sorgenti/studio-nuovo-originale.jpg`, fuori dal repo. Misure dell'`<img>` in `index.html` aggiornate a 1600×900.
- Aggiunta anche `images/studio/studio-original.jpeg` (già messa da Mark nel commit).

### 4.35 — 10/12/2026
- **Game Mode, visuale col mouse nel volo automatico** (richiesta di Mark): mentre il pilota vola da solo basta muovere il mouse, senza tenere premuto il tasto, per girare la visuale (destra e sinistra intorno al pilota, su e giù), con la stessa sensibilità del trascinamento. Quando il mouse si ferma la visuale resta dove la si lascia fino alla fine di quel volo (la camera non torna più da sola dietro al pilota); il volo seguente riparte con la camera che si mette dietro. Il pilota segue sempre la sua rotta. Volo manuale e telefono come prima.
- Per le prove: `window.__gioco.cam()` (direzione e inclinazione della camera) e `libera` in `__gioco.volo()`.
- Provato in Chrome 1440×900: senza volo il mouse non gira nulla; in volo verso Bio il mouse gira la visuale e, fermo, la visuale resta lì; atterraggio regolare, 61 fps, nessun errore in console.
- `gioco.js?v=6`.

### 4.36 — 10/12/2026
- **Game Mode, visuale col mouse anche nel volo manuale** (richiesta di Mark): sempre, a terra e in volo, basta muovere il mouse senza tasto premuto per girare la visuale; resta dove la si lascia. Nello spazio aperto il pilota va dove guarda la camera, quindi col mouse si sceglie anche la direzione di volo. Telefono come prima (si trascina col dito).
- `gioco.js?v=7`.

### 4.37 — 10/12/2026
- **Game Mode, mouse agganciato col clic** (richiesta di Mark): un clic sulla scena aggancia il mouse (la freccia sparisce) e muovendolo si gira la visuale, a terra, in volo manuale e in volo automatico; la visuale resta dove la si lascia. Esc sgancia il mouse senza uscire dal gioco (un secondo Esc esce come prima), così la freccia torna libera per switch e pulsanti; aprendo un pannello o spegnendo il gioco si sgancia da solo. Col mouse libero muoverlo non gira più la visuale. Telefono come prima (si trascina col dito). Nei comandi: «Clic · Visuale col mouse».
- Provato in Chrome 1440×900: col mouse libero la visuale resta ferma; clic → mouse agganciato e la visuale gira; Esc → sganciato, si resta nel gioco; secondo Esc → esce. Nessun errore in console.
- `gioco.js?v=8`.

### 4.38 — 10/12/2026
- **Pulizia** (richiesta di Mark): spento GitHub Pages del repository (il dominio era già su Vercel) e cancellato da Cloudflare il Worker `nemesiweb-area-riservata`; tolti dal repo `worker/`, `.github/workflows/pubblica.yml` e `images/studio/studio-original.jpeg` (non usata). Nel Cestino del Mac: `.playwright-mcp/`, `artifacts/`, `.claude/settings.local.json.bak-artifact`, `worker/imposta-segreti.sh`, `__pycache__`, `.DS_Store`, `supabase/.temp/`.
- Restano apposta: video dell'apertura e `js/apertura.js` (spenti), PNG e SVG del logo, `mondi/tex/png/` e `mondi/sorgenti/`. Cancellato da Cloudflare anche lo spazio KV `DATI` del vecchio Worker (conteneva solo la vecchia password).
- Controllato: https://nemesiweb.it risponde 200, l'indirizzo del Worker 404.

### 4.39 — 10/12/2026
- **Game Mode, tuta nuova dalla foto di Mark** (richiesta di Mark): rifatta in Blender (`mondi/blender/pilota.py`) la tuta del pilota come nella foto (`mondi/sorgenti/tuta-foto.jpg`, fuori dal repo): piastre bianco perla lucide con il filo d'oro intorno, sottotuta blu notte, pantaloni chiari, corazza grande sul petto con la stella a quattro punte accesa su una stella d'oro, righe e strisce azzurre (petto, fianchi, cosce, stinchi, avambracci), collare alto, spallacci grandi a due strati col distintivo azzurro, cintura blu con la fibbia d'oro e le tasche sui fianchi, ginocchiere a scudo, stivali bianchi col cinturino; casco bianco con la cornice d'oro, fascia blu, luci azzurre sulla fronte e dischi sulle orecchie. Visiera scura (scelta di Mark), niente mantello.
- **Propulsori veri**: ugelli a campana come i motori a razzo (camera di combustione, gola, campana brunita dal calore con le costole, attuatori), nei palmi, sotto gli stivali (bocca a filo della suola) e sullo zaino.
- **Fiamma rossa come un razzo al decollo**: fiamme, aloni, scarico, luce dei propulsori sull'armatura e sul suolo tutti rossi (`FUOCO`, `GOLA_FIAMMA`, `CODA_FIAMMA` in `gioco.js`); la fiamma parte larga quanto la bocca dell'ugello.
- Provato: render di prova in Blender (come nella foto, tre quarti, lato, dietro, primo piano, ugelli, volo) e Chrome 1440×900 nel Game Mode (decollo e volo), nessun errore in console. `pilota.bin?v=4`, `gioco.js?v=9`.

### 4.40 — 10/12/2026
- **Game Mode, due piloti** (richiesta di Mark): sul telefono resta il pilota leggero della 4.39 (`pilota.bin?v=4`); sul computer un pilota nuovo più fedele alla foto (`mondi/pilota-pc.bin?v=1`, circa 217.000 triangoli, 1,74 MB compressi, fatto con `livello=pc` in `pilota.py`). Se il file del computer non arriva, il gioco usa quello leggero. `gioco.js?v=10`, `mondi.js?v=24`.
- Pilota del computer: dettagli del tessuto, colori misurati sulla foto e approvati da Mark, casco, busto e cosce più grandi, collo più corto, visiera grande dalla fronte al mento con la cornice d'oro spessa, righe azzurre e stella a otto punte più larghe, luci meno bruciate.
- Confronto oggettivo con la foto in `mondi/blender/foto/` (`adatta.py` ricostruisce camera e posa, `confronta.py` misura sagoma e colori). Terzo giro: sagoma in comune 0,799 (prima 0,781), contorni 20,7 px (prima 22,7), ΔE bianco/blu/oro 9,9/9,0/8,3, azzurro/stella 19,1/15,2.
- Non ancora provato nel gioco in Chrome (scelta di Mark): da provare.

### 4.41 — 10/12/2026
- **Game Mode, laser del pilota** (richiesta di Mark, punto 5 del brain dump; solo sul computer, solo in volo): F o clic sinistro (col mouse agganciato) spara dal palmo destro un raggio verso il mirino al centro dello schermo; il pilota si gira e tende il braccio col palmo verso il bersaglio. Portata 6 (i mondi stanno a 4–5 dal centro).
- Un mondo colpito: macchia rovente nel punto preso, crepe accese che corrono su tutto il mondo e lo fanno tremare (0,8 s), poi si frantuma in 54 pezzi con lampo, onda d'urto, scossa della camera e schegge accese; i pezzi restano sospesi e si allontanano piano intorno al nucleo acceso (4 s), tornano al loro posto (2,4 s) e le crepe si spengono (1,4 s). In tutto circa 8,5 secondi. Vale per tutti e sette i mondi, ognuno col colore del suo nucleo.
- Tecnica: pezzi fatti al caricamento del gioco dalla sfera di ogni mondo (`pezziGeo()`, celle di Voronoi con i bordi mossi, pareti che scendono a una punta); si muovono nello shader dei pianeti (`FRANTUMA` in `VS_PIANETA` e `FS_PIANETA`), con le stesse texture e luci del mondo intero. Mentre è in pezzi il mondo non ha suolo né atmosfera; ricomposto, se il pilota è rimasto dentro esce sulla superficie. Suoni nuovi: laser, colpo, frantuma, ricompone. Mirino `.gm-laser`, tasto F nell'elenco dei tasti.
- `mondi.js?v=25`, `gioco.js?v=11`. Prova: `__gioco.spara()`, `__gioco.rompi(id)`, `__gioco.rotture()`, `__gioco.mirino()`.
- Provato in Chrome 1440×900 (con il sì di Mark) su Portfolio, Studio, lava e Nemesi: nessun errore in console, 61 fps, gioco pronto in 3,8 s; ogni mondo passa da crepe a pezzi sospesi, ritorno e di nuovo intero.
- Dopo la prova: pareti interne dei pezzi molto più scure (prima erano tutte accese e piatte), luce solo vicino al nucleo e sul bordo; bordi dei pezzi meno a scalini (i vertici fra due pezzi si smussano senza capovolgere triangoli, provato in Node). Queste due correzioni non sono ancora state viste in Chrome.

### 4.42 — 10/12/2026
- **Game Mode, laser più forte** (richiesta di Mark dopo la prova della 4.41):
  - Raggio **rosso** (`LASER_COL` = `#FF1E14`), più largo, con anima bianca e rosa, alone rosso che pulsa e onde che scorrono. Palmo e punto colpito con bagliori rossi più grandi; scintille rosse e bianche, sempre di più finché il mondo cede; la camera vibra col raggio. La macchia rovente sul mondo è rossa e si allarga (`mondi.js`).
  - **Il raggio deve restare sul mondo 3 secondi** (`FR_T.crepe` da 0,8 a 3,0) prima che si frantumi: mentre le crepe corrono il raggio non si spegne, il braccio resta sul punto colpito e il raggio si fa più grosso; suono nuovo «raggio» per tutta la durata.
  - **Pezzi più distanti**: `FR_ESP` da 0,55 a 1,35 raggi, deriva da 0,035 a 0,08 al secondo; schegge più veloci e più numerose (900), onda d'urto più larga. Pezzi sospesi 5 s (prima 4), ritorno 3 s (prima 2,4). In tutto circa 12,5 secondi.
- `mondi.js?v=26`, `gioco.js?v=12`. Sintassi controllata; non ancora provato in Chrome.

### 4.43 — 10/12/2026
- **Game Mode, laser a qualunque distanza** (richiesta di Mark: da lontano il raggio non arrivava ai mondi; «miglioralo come farebbe un professionista»):
  - Portata da 6 a 400 (`LASER_PORTATA`): si colpisce qualunque mondo nel mirino, anche dall'altra parte del sistema. Senza bersaglio il raggio corre per 60 (`LASER_VUOTO`) e sfuma nello spazio.
  - **Aiuto alla mira** (`LASER_AIUTO` = 18 pixel): da lontano i mondi sono piccoli. Se il centro dello schermo non tocca nessun mondo, vale il mondo con il bordo dentro il cerchio del mirino, preso nel punto visibile più vicino al mirino (non se un altro mondo lo copre). Il mirino si accende col colore del mondo, come prima.
  - **Punta che corre**: dopo la carica la punta del raggio parte dal palmo con la testa accesa e il colpo arriva con lei (90 al secondo, mai più di 0,3 s).
  - **Raggio misurato anche in pixel**: vicino al pilota è largo come prima; lontano non scende mai sotto 5 pixel e l'anima bianca mai sotto un pixel. Onde, spirale e impulsi nuovi che corrono verso il bersaglio si spengono dove diventerebbero troppo fitti, così da lontano il raggio non sfarfalla.
  - **Niente più disco rosa sul bersaglio**: nella 4.42 il bagliore del palmo (un disco largo circa 260 pixel) e l'alone del raggio visto di punta coprivano il mondo colpito. Ora il bagliore del palmo è piccolo (lampo breve quando parte il raggio) e il raggio visto di punta scende fino al 45 % della larghezza.
  - **Lampi in pixel** con la striscia orizzontale delle lenti anamorfiche dei film, sopra la scena e spenti se un mondo li copre: palmo, punta del raggio e punto colpito (più forte al primo contatto e mentre il mondo si crepa), mondo che si frantuma (col colore del suo nucleo, grande almeno quanto il mondo).
  - Scintille e schegge più grandi da lontano (restano di un pixel o due); getto di scintille al primo contatto; suono del colpo con un tonfo, più piano da lontano.
- Prove nuove: `__gioco.guarda(id, dx, dy)` gira la visuale verso un mondo (dx, dy = pixel di scarto dal mirino); `__gioco.laser()` dà lo stato del colpo, il mondo nel mirino, l'aiuto e la distanza.
- `mondi.js?v=27`, `gioco.js?v=13`.
- Provato in Chrome 1440×900, due giri con il sì di Mark: Portfolio colpito da 23 (prima il raggio arrivava a 6), Contatti da 22, Tool da vicino; aiuto alla mira su Studio (bordo a 9 pixel dal mirino: preso; a 32 pixel: no); raggio nel vuoto; nessun errore in console, 60 fps mentre si spara.

### 4.44 — 10/12/2026
- **Nebulosa viva** (brain dump, punto 4), in `mondi/mondi.js` (`FS_CIELO`, `NEB`, `aggiornaNebulosa()`):
  - **Plasma**: filamenti viola e azzurri che scorrono piano dentro la nebulosa, solo dove la texture del cielo è accesa. Sul telefono il rumore ha un'ottava in meno.
  - **Fulmini**: ogni 3–9 secondi un fulmine ramificato in un punto acceso della nebulosa, dentro la vista, con due o tre scariche ravvicinate e il lampo che illumina la nube intorno. Larghezza misurata in pixel, quindi netta a qualunque distanza.
  - Con «riduci movimento» niente fulmini e plasma quasi fermo; niente fulmini a scheda nascosta.
- **Laser**: il raggio si spegneva appena colpito il mondo (richiesta capita male, tolto nella 4.45).
- Scritto e controllato nella sintassi, non ancora provato nel browser.

### 4.45 — 10/12/2026
- **Laser, tolta la linea rossa orizzontale** (correzione di Mark: il raggio andava bene). La linea era la striscia orizzontale «anamorfica» dei lampi della 4.43, che attraversava lo schermo sul punto colpito. Ora i lampi (palmo, punta, punto colpito, mondo che si frantuma) restano tondi, senza striscia.
- Rimesso il raggio come nella 4.43: resta sul mondo finché si crepa, con il suo suono (la 4.44 lo spegneva subito dopo il colpo, per errore).
- Controllato nella sintassi, non ancora provato nel browser.

### 4.46 — 10/12/2026
- **Laser, carica e slancio del braccio** (richiesta di Mark): con F o clic il pilota prima piega il braccio destro e porta il gomito indietro per caricare il colpo (0,3 s, `LASER_ARMA`); il busto gira e porta indietro la spalla; il palmo si accende piano. Poi distende il braccio di scatto verso il mirino (0,09 s, `LASER_SLANCIO`) e il busto torna avanti: il raggio parte a braccio teso.
- Suoni: un soffio che sale durante la carica (`arma`); il suono del laser parte con il raggio, non più con il tasto.
- La durata del raggio resta come prima (`LASER_DUR` cresce della carica in più).
- Controllato nella sintassi, non ancora provato nel browser.

### 4.47 — 10/12/2026
- **Laser, carica più ampia** (richiesta di Mark): la carica dura 0,55 s invece di 0,3 (`LASER_ARMA`). La mano va più indietro, quasi sulla spalla; il gomito va più indietro; il busto gira di più. Poi lo slancio (0,1 s) e il raggio.
- **Laser, si può smettere** (richiesta di Mark): il raggio resta acceso finché tieni premuto F o il tasto del mouse. Quando lasci, si spegne (con un colpo secco dura almeno 0,3 s, `LASER_MIN`).
- Le crepe del mondo crescono solo mentre il raggio lo colpisce: servono 3 s di raggio continuo per frantumarlo. Se smetti prima, le crepe si richiudono in 1,6 s (`FR_RAFFREDDA_CREPE`) e il mondo torna intero. Se lo colpisci di nuovo prima, le crepe riprendono da dove erano.
- Il suono del raggio sul mondo si spegne quando smetti. La guida dei tasti dice «tieni premuto».
- Controllato nella sintassi, non ancora provato nel browser.

### 4.48 — 10/12/2026
- **Switch «Game» più affidabile** (segnalazione di Mark: a volte va premuto più volte). Prima un clic durante l'uscita dal gioco (circa 2 s) andava perso. Ora quel clic riaccende il gioco appena la camera è tornata al centro.
- Un secondo clic entro 350 ms (doppio clic involontario) non spegne più il gioco appena acceso.
- Se l'avvio non parte, lo switch non resta bloccato in carica e il clic dopo funziona.
- `mondi/gioco.js?v=14`, `mondi/mondi.js?v=28`. Scritto e controllato con `node --check`, non ancora provato nel browser.

### 4.49 — 10/12/2026
- **Laser, il raggio segue la visuale** (richiesta di Mark): quando il raggio colpisce un mondo e giri la visuale col mouse, il raggio segue il mirino. Prima restava fermo sul primo punto colpito.
- La macchia rovente e le scintille si spostano con il raggio. Le crepe continuano a crescere dal primo punto colpito.
- Se il mirino lascia il mondo, il mondo si raffredda e le crepe si richiudono. Il raggio va nel vuoto o sul mondo nuovo, che comincia a creparsi.
- `mondi/gioco.js?v=15`, `mondi/mondi.js?v=29`. Scritto e controllato con `node --check`, non ancora provato nel browser.

### 4.50 — 10/12/2026
- **Nuovo personaggio del Game Mode** (richiesta di Mark, dal video del blockout in Unreal): al posto del pilota con la tuta c'è un **androide** originale. Corpo bianco lucido, testa ovale senza viso con due fasce grigie, righe scure sul corpo, giunti grigi a sfera, mani grigio scuro.
- I propulsori sono nascosti: un piccolo foro nel palmo e nella suola. Le fiamme, il volo, la camminata e il laser restano come prima.
- Nuovo script `mondi/blender/androide.py`: usa le funzioni di `pilota.py` e scrive `pilota.bin` (telefono, 45 mila triangoli) e `pilota-pc.bin` (computer, 114 mila). Braccia 2 cm più vicine al corpo. `pilota.py` resta per nemesiGame.
- `pilota.bin?v=5`, `pilota-pc.bin?v=2`, `mondi/gioco.js?v=16`, `mondi/mondi.js?v=30`.
- Provato in Chrome a 1440×900 e 390×844: in piedi, camminata, volo con le fiamme, nessun errore in console.

### 4.51 — 10/12/2026
- **Androide rifatto da capo, uguale alle 5 foto di Mark** (manichino femminile del video; la 4.50 era fatta di tubi e scatole). Corpo continuo e morbido: seno, vita stretta, fianchi, glutei. Testa a uovo inclinata in avanti, con le mezzelune grigie ai lati del viso. Collo scuro coi tendini dentro un colletto bianco.
- Disegno come nelle foto: medaglione ovale sul petto con le linee sotto il seno; sulla schiena il ferro di cavallo, i fianchi scuri a clessidra e i lacci sui reni; righe dell'inguine e dei glutei; fasce scure sopra i gomiti, ai polsi e alle ginocchia; mani scure con le piastre bianche sul dorso.
- Costruzione nuova in Blender: `androide_forma.py` (il corpo come funzione di distanza, diviso nelle 15 parti con giunti a sfera nei perni: ruotando le parti scorrono senza compenetrarsi), `androide_mesh.py` (mesh, bordi netti dei materiali, solchi incisi, occlusione, file del gioco), `androide.py` (parti in Blender, render di prova, file). Computer `pilota-pc.bin`: 373.700 triangoli, 4,6 MB. Telefono `pilota.bin`: 113.800 triangoli, 1,4 MB. Non usa più `pilota.py`, che resta per nemesiGame.
- **Camminata umana** (Mark: «sembra un robot»). Prima il piede appoggiava 48 cm davanti all'anca e le ginocchia restavano sempre piegate; ora appoggia dove la gamba ci arriva. Velocità 1,4 m/s (prima 1,9, passo da marcia), piedi quasi sulla linea del corpo, bacino più alto, anche che ondeggiano, braccia in leggero ritardo e verso il centro, piede che sale subito dopo lo stacco. Corsa a 4 m/s.
- **Decollo**: carica sulle gambe più lunga (0,22 s invece di 0,13) e spinta più forte.
- **Atterraggio morbido**: vicino al suolo gli stivali frenano da soli, il contatto arriva a 0,15 invece di oltre 0,6. Premendo giù (C) si arriva forte come prima, anche in ginocchio.
- **Volo automatico più calmo** (dal brain dump: troppo veloce fra mondi vicini, atterraggio brusco): la velocità dipende dalla distanza, accelera e frena con dolcezza, scende in piedi con gli stivali accesi e tocca terra piano (0,14 invece di 0,3). Da Nemesi a Bio: 4,7 s.
- **Laser, gesto nuovo**: il raggio parte dopo 0,3 s invece di 0,65. Il braccio sale piegato verso il mirino e la spalla va avanti, poi il braccio si distende di scatto. Al colpo il braccio e il busto rinculano; col raggio acceso il braccio trema appena.
- `pilota.bin?v=6`, `pilota-pc.bin?v=3`, `mondi/gioco.js?v=17`, `mondi/mondi.js?v=31`.
- Provato in Chrome a 1440×900 e 390×844: 60 fps, nessun errore in console; camminata e corsa viste di lato, decollo, atterraggio manuale e automatico, laser.

### 4.52 — 10/12/2026
- **Suoni nuovi del laser** (richiesta di Mark). Braccio che si arma: fischio che sale e si taglia netto quando parte il raggio. Partenza del raggio: «zap» che scende, con un colpo basso. Raggio acceso: ronzio basso che pulsa, con un canto acuto che vibra e un crepitio; mentre il mondo si crepa il ronzio si apre e diventa più brillante. Raggio che tocca il mondo: sfrigolio e tonfo, più piano da lontano.
- Quando si smette di sparare, le sorgenti del raggio si fermano subito (prima restavano accese, senza volume, fino a 30 s).
- Frantumazione e ricomposizione del mondo restano come prima.
- `mondi/gioco.js?v=18`, `mondi/mondi.js?v=32`.
- Non ancora sentito dal vero: da provare da Mark.

### 4.53 — 11/12/2026
- **Laser anche a terra** (richiesta di Mark): ora si spara anche dopo l'atterraggio su un mondo, camminando o fermi. Non si spara mentre si carica il decollo e nella posa su un ginocchio.
- Il mondo su cui si sta non si rompe (si cadrebbe dentro): se il mirino punta il suolo, il raggio si ferma lì. Gli altri mondi si colpiscono come in volo; l'aiuto alla mira ignora il mondo sotto i piedi.
- Nella guida dei tasti: «Laser, tieni premuto» (prima «Laser in volo»).
- `mondi/gioco.js?v=19`, `mondi/mondi.js?v=33`.
- Non ancora provato dal vero: da provare da Mark.

### 4.54 — 11/12/2026
- **Niente Game Mode sul telefono** (richiesta di Mark): sugli schermi a tocco (telefoni e tablet, `pointer: coarse`) lo switch «Game» non c'è più e il menu torna all'angolo destro della barra. Il CSS lo nasconde subito; `mondi/mondi.js` lo toglie dalla pagina, così il gioco non si carica.
- Il codice dei comandi a tocco in `mondi/gioco.js` (leva e tasti) resta, ma non si usa più.
- `mondi/mondi.js?v=34`.
- Non ancora provato su un telefono vero.

### 4.55 — 11/12/2026
- **Sicurezza** (report dell'11/12/2026, punti F1 e F8, richiesta di Mark):
  - La tabella `contenuti` non si legge più senza accesso: migrazione `20261211120000_contenuti_privati.sql` (tolta la regola «tutti leggono», `anon` senza permessi, legge solo l'amministratore). La build di Vercel la legge con la chiave segreta `SUPABASE_SECRET` (nuova variabile su Vercel, Production e Preview, dal Portachiavi).
  - Intestazione `Cross-Origin-Opener-Policy: same-origin` su tutte le pagine.
  - Nuovo `/.well-known/security.txt` (contatto: pagina Contatti, scade il 31/12/2027); la build ora pubblica la cartella `.well-known`.
- Gli altri punti del report: F3 e F4 restano in sospeso come deciso; F7 era già coperto (il server chiede sempre il codice); F5 e F6 lasciati com'erano.

### 4.56 — 11/12/2026
- **Note di progetto** (richiesta di Mark): nella sezione Note il pulsante «+ Progetto» apre un modulo con Progetto, Gruppo (Sito, App, Gioco), Repo GitHub (vuoto = nessun repo), Online / deploy, Database e Altri servizi.
  - Sotto le note, una tabella per gruppo (Siti, App, Giochi) con le cinque colonne; un clic su una riga apre il modulo per cambiarla o eliminarla. Filtro Tutti / Siti / App / Giochi (ricordato nel browser); la ricerca delle note cerca anche nei progetti. Sul telefono ogni riga diventa una scheda.
  - Dati su Supabase, tabella `progetti` (migrazione `20261211130000_progetti.sql`, solo l'account di Mark, `anon` senza permessi). Inseriti i 13 lavori di `Sites/` e `Apps/` (4 siti, 6 app, 3 giochi).
- **Note tutte della stessa misura**: altezza fissa di 220 px; titolo al massimo su 2 righe, testo su 5.

### 4.57 — 11/12/2026
- Corretto: le tabelle dei progetti restavano vuote. Il servizio `/api/area/dati` (`api/area/[azione].mjs`) accetta solo le tabelle del suo elenco e `progetti` mancava: aggiunta.

### 4.57 — 11/12/2026
- **Accessi e API token nelle Note** (richiesta di Mark): accanto a «+ Nota» e «+ Progetto» ci sono «+ Accesso» e «+ API token».
  - Accesso: Email, Login (Password, Passkey, Google, GitHub, Apple, Microsoft, Codice via email, SMS; anche più di uno, ognuno con il suo colore) e Progetti. Tabella con filtro per modo di accesso.
  - API token: Titolo, API token (nella tabella si vedono solo le ultime 4 cifre, tasto «Copia»; nel modulo «Mostra» / «Nascondi») e Monitoraggio attività (link alla pagina dei consumi, solo `http`/`https`, senza schema si aggiunge `https://`).
  - Un clic su una riga apre il modulo per cambiarla o eliminarla; sul telefono ogni riga diventa una scheda.
- **Filtro unico** in cima alla sezione: Tutto, Note, Progetti, Siti, App, Giochi, Accessi, API token, Monitoraggio attività (ricordato nel browser). «Monitoraggio attività» mostra solo i titoli dei token con accanto il link ai consumi. La ricerca cerca in tutto.
- Dati su Supabase, tabelle `accessi` e `api_token` (migrazione `20261211140000_accessi_token.sql`, solo l'account di Mark, `anon` senza permessi).

### 4.58 — 11/12/2026
- **API token: campo «Log in with»** (richiesta di Mark): testo libero fra Titolo e API token, anche come colonna nella tabella e nella ricerca. Colonna `login_con` (migrazione `20261211150000_token_login_con.sql`).
- **Niente Portachiavi nei moduli Accesso e API token**: tutti i campi sono testo semplice. Il token non è più un campo password: i pallini li fa il CSS (`-webkit-text-security`), così Safari non propone le password di iCloud. Anche Email e Monitoraggio attività sono campi di testo.
- Corretto: il servizio `/api/area/dati` non accettava le tabelle `accessi` e `api_token`, quindi non si salvava niente: aggiunte all'elenco.

### 4.59 — 11/12/2026
- Corretto: Safari proponeva ancora le password di iCloud nel campo «Log in with». Safari ignora `autocomplete="off"` e riconosce i campi di accesso dal nome: ora gli id non contengono più «login» o «email» (`tk-via`, `ac-ind`), ogni campo dei moduli Accesso e API token ha un `name` con «search» e le etichette «Log in with» ed «Email» hanno uno spazio invisibile.

### 4.60 — 11/12/2026
- Corretto: Safari proponeva le password di iCloud in tutti i campi della sezione Note (anche in «Cerca»), nonostante i trucchi della 4.59. Ora i campi di una riga della sezione (Cerca, Titolo della nota, Progetto, Repo GitHub, Email, Titolo, Log in with, API token, Monitoraggio attività) sono `textarea` di una riga (classe `campo1`): Safari non propone mai il Portachiavi nelle textarea.
  - Aspetto uguale a prima. Invio salva il modulo, gli a capo incollati diventano spazi, Esc svuota la ricerca.

### 4.61 — 11/12/2026
- Corretto: il Portachiavi di iCloud si agganciava anche alle textarea della 4.60. Ora i nove campi di una riga della sezione Note sono riquadri modificabili (`contenteditable="plaintext-only"`, `role="textbox"`): nell'HTML restano `textarea.campo1`, e `js/area-personale.js` le sostituisce all'avvio con un `div` che ha la stessa `id` e una proprietà `value`, così il resto del codice non cambia.
  - Testo segnaposto con `data-ph`, limite di caratteri, Invio salva, a capo diventano spazi, Esc svuota la ricerca, clic sull'etichetta porta nel campo. Il token resta a pallini (`-webkit-text-security`).

### 4.62 — 11/12/2026
- **Nuovo accesso: campi «Titolo» e «Note»** (richiesta di Mark): Titolo prima di Email, Note dopo Progetti, tutti e due facoltativi. Entrano nella ricerca; il titolo, se c'è, è anche il titolo della finestra. Colonne `titolo` e `note` (migrazione `20261211160000_accessi_titolo_note.sql`).
- **Login: Facebook e Google Authenticator** fra i modi di accesso, anche nei filtri sopra la tabella, con il loro colore.
- `area-personale.js?v=16`.

### 4.63 — 11/12/2026
- **Tabella degli accessi con Titolo e Note** (richiesta di Mark): colonne Titolo (prima di Email, in bianco e in grassetto) e Note (dopo Progetti); un campo vuoto mostra «—». Sul telefono, se manca il titolo, la scheda comincia dall'email.
- `area-personale.js?v=17`.

### 4.64 — 11/12/2026
- **Preferiti divisi in categorie** (richiesta di Mark): gruppi con un titolo, uno sotto l'altro, tutti con quadrati della stessa misura. Siti (Nemesi, Olimp, Rain Ink), Sviluppo (GitHub, Claude, ChatGPT, Gemini, Google Flow), News (ANSA, Il Post, HDblog, Gazzetta), Strumenti (Vercel, Supabase, Cloudflare, Netlify), Intrattenimento (YouTube, AnimeWorld, Streaming Community). Il resto (cartella Lavori, Anthropic news, DeepSeek, Openuncensored, Programmi tv) sta in «Altro», in fondo.
- Nuova tabella `categorie` e colonna `categoria_id` in `preferiti` e `cartelle` (migrazioni `20261211170000_preferiti_categorie.sql` e `20261211171000_preferiti_streaming.sql`); il servizio dell'area la lascia passare. Aggiunto Gazzetta; i link già presenti hanno solo cambiato posto e nome.
- Pulsante «+ Categoria»; in «Modifica» i quadrati si trascinano anche da una categoria all'altra, le categorie si spostano dal titolo, ✎ cambia nome o elimina (i link vanno in «Altro»). Le schede di link e cartelle hanno il menu «Categoria».
- `area-personale.js?v=18`.

### 4.65 — 11/12/2026
- **Quadrati dei Preferiti molto più piccoli** (richiesta di Mark): larghezza minima 92 px sul computer (prima 150) e 72 px sul telefono (prima 96), quindi più quadrati per riga. Icona al massimo 40 px, nome a 12 px, spazio interno ridotto; angoli come prima.
- `area-personale.js?v=19`.

### 4.66 — 11/12/2026
- **Preferiti: filtri per categoria in alto** (richiesta di Mark): un pulsante per ogni categoria («Altro» solo se ha link) più «Tutte». Ogni pulsante accende o spegne la sua categoria, quindi se ne vedono anche più insieme; «Tutte» le riaccende tutte. Le categorie spente restano salvate nel browser (`nemesiweb-pref-nascoste`). Se sono tutte spente compare un avviso.
- **Molto meno spazio tra le categorie**: 10 px tra un gruppo e l'altro (prima fino a 30) e titolo senza i 22 px sopra che gli dava la regola `.pers h2`.
- `area-personale.js?v=20`.

### 4.67 — 11/12/2026
- **Filtro dei Preferiti uguale a quello delle Note** (richiesta di Mark): stessi pulsanti (`pg-filtri` e `tab`), stesso colore del pulsante scelto e stessa posizione, sotto la riga del titolo. Come nelle Note si sceglie una cosa sola: «Tutte» o una categoria. La scelta resta salvata nel browser (`nemesiweb-filtro-pref`); se la categoria non c'è più, torna «Tutte». Tolti i filtri a più scelte della 4.66 e il loro stile.
- `area-personale.js?v=21`.

### 4.68 — 11/12/2026
- **Filtro dei Preferiti a scelta multipla e arancio** (richiesta di Mark): stessi pulsanti delle Note, ma ogni categoria si accende o si spegne e se ne vedono più insieme; «Tutte» toglie le scelte e mostra tutto (nessuna scelta = Tutte). Pulsante scelto color rame, il colore della sezione. Scelta salvata nel browser (`nemesiweb-filtro-pref2`).
- `area-personale.js?v=22`.

### 4.69 — 11/12/2026
- **Accessi ordinati per titolo** (richiesta di Mark): la tabella va in ordine alfabetico di titolo, non più di email. Un accesso senza titolo si ordina con la sua email.
- `area-personale.js?v=23`.

### 4.70 — 12/12/2026
- **Preferiti: «+ Link» e «Modifica» aprivano la scheda «Nuovo progetto»** (segnalato da Mark). Causa: in `js/area-personale.js` le variabili della scheda dei link (`dP`, `apertoP`) avevano lo stesso nome di quelle dei Progetti, che le sovrascrivevano. Ora i Progetti usano `dPg` e `apertoPg`.
- Stesso errore negli Anime: «+ Anime» e il clic su un anime aprivano la scheda degli Accessi (`dA` doppia). Ora gli Accessi usano `dAc`. Controllato con uno script: nel file non ci sono altri nomi doppi.
- Preferiti senza link né categorie: la barra dei filtri ora si nasconde.
- `area-personale.js?v=24`.

### 4.71 — 12/12/2026
- **Area più chiara e più leggibile** (richiesta di Mark, «troppo scuro»): resta il tema spazio, ma lo sfondo passa da quasi nero (`#04060c`) a grigio-blu (`#1b2232`). Riquadri, tabelle, quadrati dei Preferiti, note, comandi, finestre e menu a tendina sono più chiari.
- Testi grigi più chiari (per esempio `#8c95a9` → `#bcc5d6`, `#c9d0de` → `#e6eaf2`) e testi più grandi: tabelle di Note e Accessi 16 px, settimana degli Anime 17 px, testo delle note 16 px, etichette dei login 13,5 px.
- Regole nuove in fondo allo stile di `area-riservata.html` (blocco «4.71»).

### 4.72 — 12/12/2026
- **Note, filtro in alto a scelta multipla** come in Preferiti: si accendono più voci insieme (Note, Siti, App, Giochi, Accessi, API token); nessuna scelta = Tutto. Tolte le voci «Progetti» e «Monitoraggio attività». Il filtro si ricorda nel browser con la chiave nuova `filtro-note2`.
- **API token**: tolto il campo «Log in with» dalla finestra e la colonna dalla tabella. I valori già scritti restano su Supabase (`login_con`) e la ricerca li trova ancora.

### 4.73 — 12/12/2026
- **Tabella API token più ordinata**: colonne a 32% (Titolo), 30% (API token) e il resto per il monitoraggio; il token e «Copia» stanno sulla stessa riga (`.tk-cella`), righe centrate in altezza e più ariose sul computer.

### 4.74 — 12/12/2026
- **Preferiti, icone di Streaming Community e Fctv33**: Google dava solo il globo grigio. Ora le icone vere sono in `images/preferiti/` (`streamingcommunity.svg`: logo bianco su cerchio nero; `fctv33.svg`: esagono bianco), prese dai siti. Si riconoscono dall'indirizzo (`streaming-community`, `fctv33`), così restano anche quando il dominio cambia. `area-personale.js?v=25`.

### 4.75 — 12/12/2026
- **Area riservata, la sezione Note si chiama Info** (menu, titolo e riassunto della pagina d'ingresso).
- **Filtro di Info a scelta singola**: tolto «Tutto», si sceglie una voce sola fra Note, Siti, App, Giochi, Accessi e API token. Di base è scelta Note. La scelta resta nel browser (chiave nuova `filtro-info`). `area-personale.js?v=26`.

### 4.76 — 12/12/2026
- **Info, Accessi: email da un menu a tendina** con le tre email di Mark e «Altro». Con «Altro» compare il campo «Altra email», da scrivere a mano. Un accesso nuovo parte dalla prima email; un accesso con un'email diversa dalle tre si apre su «Altro». Nel file pubblico le email sono scritte al contrario e in base64. `area-personale.js?v=27`.

### 4.77 — 12/12/2026
- **Titoli e intestazioni più evidenti in tutta l'area riservata** (blocco CSS «4.77» in fondo allo stile di `area-riservata.html`):
  - titoli di sezione (Progetti, Accessi, API token…): bianchi, più grandi, in grassetto, con una barretta verde accento a sinistra;
  - sottotitoli dei gruppi (Siti, App, Giochi · numero): verde accento, in grassetto;
  - intestazioni delle colonne (tabelle di Info, settimana degli Anime, tabella della Guida): bianche, in grassetto, su fondo verde leggero con una riga verde sotto; sul telefono le etichette delle righe sono verdi;
  - categorie dei Preferiti, gruppi dei Tool, giorni degli Anime e titoli di «Testi e foto»: più chiari e in grassetto.

### 4.78 — 12/12/2026
Revisione di grafica e funzioni dell'area riservata, con schermate di prova (computer 1440×900 e telefono 390×844, dati finti, nessun errore in console).
- **Telefono, pagina che scorreva di lato**: il pianeta in alto a destra usciva di 24 px. Ora `html,body{overflow-x:clip}`.
- **Telefono, menu delle sezioni**: era quasi trasparente e la pagina dietro si leggeva. Ora ha un fondo scuro pieno.
- **Info, solo il «+» di quello che si vede**: «+ Nota», «+ Progetto» (Siti, App, Giochi), «+ Accesso» o «+ API token», sempre verde. Prima c'erano sempre tutti e quattro (due righe sul telefono).
- **Info, progetto salvato in un altro gruppo**: il filtro passa a quel gruppo, così il progetto si vede subito.
- **Info, Progetti**: gli indirizzi nelle celle (https://…, github.com/…, sito.it) sono link; il clic sul link apre il sito, il clic sul resto della riga apre la scheda.
- **Info, Accessi sul telefono**: i modi di accesso (Google, Password…) stanno in fila nella loro colonna; prima il secondo finiva sotto l'etichetta. Il filtro del login è una riga sola che scorre di lato.
- **Preferiti sul telefono**: i nomi lunghi vanno a capo con il trattino («Crunchy-roll»), non più a metà parola senza segno.
- **Anime, Settimana**: le intestazioni (Giorno, Anime, Episodi, Ora) hanno tutte la stessa misura e lo stesso colore.
- **Testi e foto**: le spiegazioni sotto i titoli delle sezioni sono più grandi e più chiare.
- **Salva fermo mentre salva** in link, cartelle e categorie dei Preferiti: un doppio clic creava due link uguali.
- **Messaggio di errore giusto**: se una sezione non si carica dice «Non caricato, riprova»; prima diceva «Non salvato».
- `area-personale.js?v=28`, `area-riservata.js?v=2`.

### 4.79 — 12/12/2026
- **Info, API token sul computer**: la colonna «API token» (token e «Copia») sta al centro; «Monitoraggio attività» sta contro il bordo destro. Sul telefono non cambia niente.

### 4.80 — 12/12/2026
- **Menu laterale dell'area sul computer**: resta stretto, con i soli pianeti; si apre sopra la pagina quando passi con il mouse (o con Tab) e mostra i nomi. Il numero degli anime di oggi resta visibile sul pianeta. Sul telefono il menu non cambia.

### 4.81 — 12/12/2026
- **Cambio di sezione più rapido**: un secondo dopo l'entrata l'area legge in silenzio anche le altre sezioni (Anime, Preferiti, Info, Comandi). Al primo cambio i contenuti ci sono già; prima arrivavano solo dopo il clic.
- **Entrata più breve**: gli elementi salgono in meno di 0,7 secondi (prima quasi 2) e senza sfocatura, che pesava sul Mac.
- `area-personale.js?v=29`, `area-effetti.js?v=4`.

### 4.82 — 12/12/2026
- **Menu stretto dell'area**: il numero degli anime di oggi si vede intero sull'angolo del pianeta; prima il bordo del tasto lo tagliava.

### 4.83 — 12/12/2026
- **Barra in alto dell'area**: a sinistra c'è solo il simbolo del logo, senza la scritta «nemesi web». «Cambia password» ed «Esci» stanno sempre contro il bordo destro; prima, nelle sezioni senza «Guida», restavano accanto ad «Area riservata».

### 4.84 — 12/12/2026
- **Esci con conferma**: il tasto «Esci» apre una finestra «Vuoi uscire?» con «Annulla» ed «Esci»; prima l'uscita era immediata. Se la sessione scade, l'area esce da sola come prima.
- `area-riservata.js?v=3`.

### 4.85 — 12/12/2026
- **Accesso all'area**: tolto l'elenco «Entra per:» sopra la password; restano logo, titolo e campi.

### 4.86 — 14/12/2026
- **Sicurezza, dalla verifica dell'11/12** (F3, F4, F7, F9):
  - accesso all'area: al massimo 5 tentativi al minuto e 20 all'ora per indirizzo; mail «password dimenticata» al massimo 3 all'ora. Oltre il limite la risposta è 429 con `Retry-After`. Il conto è dentro la funzione, quindi è indicativo: firewall di Vercel e limiti di Supabase restano la difesa principale;
  - JSON illeggibile → 400 (prima 500); password oltre 128 caratteri rifiutata anche dal servizio; `maxlength="128"` sui campi della password attuale;
  - `/api/csp`: corpo al massimo 16 KB, solo segnalazioni vere (altrimenti 400), al massimo 30 al minuto per indirizzo;
  - intestazioni nuove: `Cross-Origin-Resource-Policy: same-site`, `X-Permitted-Cross-Domain-Policies: none`.
- Non cambiati: CSP ancora in sola osservazione (si attiva dopo la lettura dei log, vedi CLAUDE.md); cartella `foto` di Storage pubblica, perché contiene solo le foto del sito (mai foto riservate lì).

### 4.87 — 14/12/2026
- **Area riservata, forma delle foto di Bio e Studio** (richiesta di Mark): ora è quella del sito, 2:1 sul computer e 16:10 sul telefono. Prima l'area chiedeva per la Bio una foto verticale 4:5 (800×1000), rimasta dalla sagoma della 3.66: una foto nuova sarebbe stata ritagliata male. Anche Studio chiedeva 16:9 invece di 2:1.
- Misure giuste: Bio 1800×900, Studio 1600×800 (`FORME.ritratto` e `FORME.studio` in `js/area-riservata.js`). Le note della finestra dicono che sul telefono la foto si vede un po' tagliata ai lati.
- Guida, tabella «Foto: formati e misure»: Bio corretta, Studio aggiunta.
- Le foto di oggi e le pagine del sito non cambiano.
- `area-riservata.js?v=4`.

### 4.88 — 14/12/2026
- Il gioco in Unreal (nemesiGame) è stato eliminato (richiesta di Mark): tolti i riferimenti da `NOTE-TECNICHE.md` e da `mondi/blender/pilota.py`. `pilota.py` resta perché `androide.py` ne usa le funzioni.
- Il sito non cambia.

### 4.89 — 14/12/2026
- Aggiunto il commento «prova» in `index.html` (richiesta di Mark). Il sito non cambia.

### 4.90 — 14/12/2026
- Tolto il commento «prova» da `index.html` (richiesta di Mark). Il sito non cambia.

### 4.91 — 15/12/2026
- «Indietro» resta fermo in cima al pannello mentre si scorre (prima usciva dalla vista); sfondo del tasto più pieno. Non provato nel browser.

### 4.92 — 15/12/2026
- Preparata la migrazione che chiede il codice di Google Authenticator anche per `comandi`, `comandi_chiave`, `progetti`, `accessi`, `api_token` e `categorie`. Applicata su Supabase: le 13 tabelle hanno la regola. Non provata con un accesso vero.

### 4.93 — 15/12/2026
- **Modulo dei contatti, limite agli invii** (dalla verifica di sicurezza, punto [MEDIO]):
  - `api/contatti.mjs`: `Origin` obbligatoria (senza, 403); al massimo 5 richieste all'ora per IP, poi 429 con `Retry-After`. Il conto è dentro la funzione, quindi è indicativo. `Origin` si può falsificare: ferma solo le chiamate più semplici;
  - `js/contatti.js`: messaggio chiaro quando arriva il 429;
  - firewall di Vercel: il piano Hobby permette una sola regola di limite, quindi il modulo si aggiunge a quella dell'area (5 POST al minuto per IP, poi 5 minuti fermi). Pubblicata il 15/12 con l'ok di Mark e provata online: dal sesto POST il firewall blocca.
- Non fatti: Turnstile e un tetto giornaliero comune a tutte le copie della funzione (serve un archivio condiviso). Gli attacchi da molti IP possono ancora esaurire la quota di Resend.
- Provata la funzione con richieste finte (nessuna email). Modulo non provato nel browser.

### 4.94 — 15/12/2026
- **Email personali fuori dal JavaScript pubblico** (dalla verifica di sicurezza, punto [MEDIO]): nella finestra «Accesso» dell'area, le tre email proposte sono le più usate fra gli accessi salvati, lette dopo il login. Nel file pubblico non c'è più alcun elenco.
- Restano nella cronologia del repository pubblico le versioni precedenti del file.
- Non provata nel browser.

### 4.95 — 15/12/2026
- **Controllo di tre rischi di sicurezza** segnalati a Mark:
  - `/app/` (Word ed Excel): provata in produzione senza accesso, è chiusa su tutti i percorsi e domini provati;
  - limiti dei tentativi: il firewall di Vercel vale anche per indirizzi scritti con `%xx`; corretto il commento in `api/area/[azione].mjs` sui limiti di Supabase;
  - API token in chiaro: confermato, la soluzione va scelta con Mark.
- Dettagli in `NOTE-TECNICHE.md`, «Sicurezza: limiti noti». Il sito non cambia.

### 4.96 — 22/12/2026
- **Game Mode, grafica migliorata in quattro punti** (richiesta di Mark). La pagina iniziale non cambia, tranne il fulmine:
  - **suolo dei mondi da vicino**: grana, sassi, sabbia, neve, basalto e ghiaia che compaiono solo quando la camera scende, diversi per ogni mondo. Sulla Terra le nuvole si aprono sopra il pilota e il mare ha le onde;
  - **ombra dell'androide**: ha la forma del corpo e segue il sole (prima era una macchia tonda);
  - **polvere e fumo**: sbuffi irregolari con il colore del suolo e la luce del sole, all'atterraggio, sotto i propulsori e sotto i passi. I geyser di Contatti da vicino sono vapore;
  - **fiamme dei propulsori**: volume vero, coda lunga, alone sfumato e scintille sottili. Il rosso resta.
- Corretto il fulmine della nebulosa: l'alone finiva con un taglio dritto.
- Misure su MacBook Air M1, 1440×900 a doppia densità, prima e dopo: da 54-59 a 53-58 fps. Dal clic sullo switch al gioco 0,2 secondi in più.
- Provata in Chrome senza finestra su tutti i mondi, con rotture del laser e uscita dal gioco: console pulita.
- `mondi.js?v=35`, `gioco.js?v=20`.

### 4.97 — 22/12/2026
- **Game Mode, mondi grandi da esplorare** (richiesta di Mark: il pilota era troppo grande). Solo sul computer:
  - **scala in discesa**: scendendo, pilota, camera, velocità e gravità si riducono insieme, fino a 7 volte. Dallo spazio non cambia nulla;
  - **terreno vero**: colline, montagne, crateri e canyon con il rilievo, diversi per ogni mondo. Da lontano i mondi restano lisci: il rilievo cresce scendendo;
  - **rocce**: massi, sassi e ghiaia sempre negli stessi punti, con la loro ombra. I massi alti si aggirano, sugli altri si sale;
  - **cielo e foschia**: ogni mondo ha il suo cielo, con tramonto e notte. Le nuvole di Studio si vedono da sotto.
- Il pilota poggia i piedi sulla pendenza. In volo plana e sale da solo davanti alle colline. La camera sale quando una collina o un masso lo copre. Vicino al suolo i mondi girano più piano. Frammenti, laser, onde, polvere e volo automatico seguono il terreno.
- **Più veloce di prima**: la nebulosa non si calcola più dove è spenta o dietro al suolo. Le stelle non passano più davanti al suolo.
- Misure su MacBook Air M1, 1440×900 a doppia densità, qualità bloccata al massimo, pilota a terra su quattro mondi: da 51-64 a 65-79 fps. Dal clic sullo switch al gioco circa mezzo secondo in più.
- Provata in Chrome senza finestra su tutti i mondi: discesa, camminata, corsa, volo, atterraggio forte, rottura del laser, volo automatico, 21 frammenti, uscita dal gioco. Console pulita. La pagina iniziale non cambia.
- `mondi.js?v=36`, `gioco.js?v=21`, `terreno.js?v=1` (nuovo).

### 4.98 — 23/12/2026
- **Area riservata, menu laterale coperto** (segnalato da Mark): in «Testi e foto» la barra delle pagine («Home») passava sopra il menu aperto e ne tagliava le voci. Ora il menu aperto sta sopra la barra. La correzione vale anche per il menu a comparsa su tablet.

### 4.99 — 23/12/2026
- **Game Mode, il canyon di Portfolio** (scelta di Mark: i primi luoghi da scoprire). Solo sul computer:
  - un **canyon** scavato nel mondo, con pareti a gradini e strati di roccia rossi, ocra e crema;
  - **quattro monumenti**, uno per ogni lavoro: la macchinetta da tatuaggio di Rain Ink Tattoo, l'album con le fedi di Olimp, il mech di Metal Gear, il jet nell'anello di Radente. Ognuno ha una parte che si muove e una stele con foto, nome e testo del Portfolio;
  - dallo spazio quattro **fasci di luce** indicano dove scendere;
  - avvicinandosi il monumento si accende e conta come scoperto («Olimp · 2 di 4»). Il gioco ricorda quelli scoperti. Con **E** si apre il sito del lavoro in una scheda nuova.
- I monumenti fanno ombra, fermano il laser e non si attraversano. Su Portfolio le pareti ripide non si salgono a piedi. Nel canyon la camera si avvicina al pilota per non entrare nelle pareti.
- Se il laser rompe Portfolio i monumenti spariscono, poi tornano con il mondo.
- Misure su MacBook Air M1, 1440×900 a doppia densità, qualità bloccata al massimo, davanti ai monumenti: 66-74 fps.
- Provata in Chrome senza finestra: urti a piedi e in volo, pareti, azione E, laser, rottura del mondo, frammenti di Portfolio, movimento ridotto, uscita dal gioco, pagina iniziale su computer e telefono. Console pulita.
- `mondi.js?v=37`, `gioco.js?v=22`, `terreno.js?v=2`, `luoghi.js?v=1` (nuovo).

### 5.00 — 25/12/2026
- **Game Mode, movimenti del pilota ricontrollati uno per uno** (richiesta di Mark: alcuni sembravano innaturali):
  - **camminata e corsa**: le gambe seguono gli angoli di una corsa vera e i passi seguono la velocità. Si parte, si gira e si frena con una spinta umana: chi arriva veloce striscia i piedi;
  - **ostacoli**: il pilota aggira da solo i massi alti e sale i gradini con le gambe;
  - **decollo**: si piega, distende le gambe, poi si stacca da terra;
  - **testa**: guarda il bersaglio, dove si va o dove si atterra. Da fermo il corpo si muove appena e i due lati non sono mai uguali;
  - **laser**: rifatti la carica del braccio, lo slancio e il rinculo. Chi spara da fermo si pianta sulle gambe;
  - nessun giunto gira più in fretta di quello di una persona.
- **Atterraggio in cima ai monumenti** (richiesta di Mark: prima il pilota scivolava via): ora sta in piedi sulla superficie vera. Scendendo si porta da solo sopra il punto più comodo. Da lì spara e riparte. La parte mobile del monumento rallenta e si ferma sotto i suoi piedi.
- **Laser rifatto**: raggio di plasma rosso con l'anima bianca sottile. Illumina mano, braccio, petto e suolo. Dal punto colpito partono scintille e fumo. Quando si spara la camera passa sopra la spalla destra, così il pilota non copre il bersaglio.
- **Suoni rifatti da zero**: 59 suoni calcolati nel browser, nessun file audio da scaricare. Vengono da destra o da sinistra, da vicino o da lontano. I passi cambiano da un mondo all'altro, nel canyon c'è l'eco, con un pannello aperto il mondo si sente attutito.
- **Mondi che si rompono e si ricompongono, rifatti**: le crepe e lo scoppio partono dal punto colpito. I pezzi sono blocchi spessi di roccia, con sassi e polvere intorno al nucleo acceso. L'onda d'urto spinge il pilota in volo. Poi il nucleo richiama i pezzi: il punto colpito si chiude per ultimo.
- **Corretti anche quattro difetti vecchi**:
  - palle bianche in cima alle colonne di luce dei frammenti;
  - scatto al primo colpo di laser;
  - pagina ferma per 5,5 secondi alla prima accensione di «Game». Ora si ferma al massimo per 0,6 secondi;
  - pannello che poteva restare aperto sopra il gioco, se si accendeva «Game» durante un viaggio verso un mondo.
- Misure su MacBook Air M1, 1440×900 a doppia densità, qualità bloccata al massimo: 66-75 fps a terra su quattro mondi, 69-99 mentre un mondo si rompe. Dal clic sullo switch al gioco: 7,4 secondi alla prima visita (prima 8,2) e 4 alle successive (prima 3,6). La pagina iniziale è veloce come prima.
- Provata in Chrome senza finestra su tutti e sette i mondi: camminata, corsa, volo, atterraggi, laser, rottura e ricomposizione, cime dei quattro monumenti, volo automatico, audio spento e riacceso, movimento ridotto, uscita dal gioco, pagina iniziale su computer e telefono. Console pulita. I suoni sono misurati (volume, picchi, frequenze), non ascoltati.
- `mondi.js?v=38`, `gioco.js?v=23`, `terreno.js?v=3`, `luoghi.js?v=2`, `suoni.js?v=1` (nuovo).
