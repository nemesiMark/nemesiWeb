# Nemesi — sito personale di Mark (web designer)

## Cos'è
Portfolio di Nemesi Web, lo studio di web design di Mark: dalla 3.57 è **una pagina sola che non scorre, i «mondi»** (`index.html` + `mondi/mondi.js`, Three.js r147). Dalla 3.81 la pagina si apre senza video, con l'entrata della camera nei mondi (il video dell'apertura, `js/apertura.js` + `video/apertura*.mp4`, è spento ma i file restano: `VIDEO = true` in `index.html`). Al centro c'è il mondo Nemesi (cemento crepato di verde, due anelli al neon) collegato da linee al neon ai mondi: Bio (dalla 3.66, pianeta bioluminescente blu notte e viola: la biografia di Mark con foto, testo, percorso in quattro tappe e invito a Contatti), Portfolio (dalla 3.72 gigante color rame con un grande vortice e gli anelli: i sei lavori), Studio (la Terra con Bologna, sede e Google Maps), Tool (dalla 3.68 pianeta di ossidiana a faccette con i giunti accesi di verde; intorno le icone 3D degli strumenti del vecchio sito, dalla 3.89 VS Code, GitHub, Vercel, Supabase, Cloudflare e Netlify, dalla 3.68 con l'orbita intera e l'arco acceso nel colore del marchio), Contatti (dalla 3.67 pianeta di ghiaccio crepato con le crepe accese e piccoli geyser; dalla 3.61 modulo con nome, email e messaggio, dalla 3.93 collegato: arriva per email con Resend) e, dalla 3.58, l'Area riservata (pianeta di lava, dalla 3.69 con sei vulcani che eruttano a intervalli e colate in cui scende la lava fresca: porta a `area-riservata.html`). Sopra ogni mondo il suo nome in 3D (fatto in Blender, dalla 3.59 in marmo bianco); ogni tanto una linea si accende da Nemesi e illumina il suo mondo e, dalla 3.77, il suo nome, del colore del pianeta. Clic su un mondo, sul nome o sulla barra → la camera vola fino al mondo e si apre il pannello della sezione; «Indietro», Esc o il logo riportano al centro. Il blocco gira piano e si gira con la «manina». Dalla 3.90 lo switch «Game» nella barra accende il **Game Mode**: un pilota originale di Nemesi (fatto in Blender, dalla 3.92 tuta «ceramica e titanio» scelta da Mark; propulsori nei palmi e sotto gli stivali; al posto di Iron Man, che è protetto) vola fra i mondi, ci atterra (su un ginocchio se arriva forte), ci cammina e corre con i piedi piantati al suolo, raccoglie 21 frammenti, apre le sezioni sopra il gioco e interagisce con anelli, icone, geyser e vulcani. Accento `#CDFD67` (nel codice le variabili si chiamano ancora `--arancio*`). Niente sezioni nuove senza richiesta.

Il vecchio sito «film» a scorrimento (fino alla 3.54, con `portfolio.html`) è archiviato **solo in locale** in `~/Documents/work/Sites/nemesiWeb-film` (niente git, non è online; nel repo resta la storia fino al commit `46d3836`).

**Prima di toccare i mondi, l'apertura o il logo leggi `NOTE-TECNICHE.md`** (file, costanti, sistema rigido, salti, texture, contratto di verifica).

Lavori: Rain Ink `~/Documents/work/Sites/rainInk`, Olimp `~/Documents/work/Sites/olimp`, app e giochi `~/Documents/work/Apps`; online su `nemesimark.github.io/<repo>/`.

## Dove sta online
- Repo https://github.com/nemesiMark/nemesiWeb (`main`).
- **Dalla 3.87 nemesiweb.it è su Vercel + Supabase** (DNS su Aruba: A `@` 216.198.79.1 e 64.29.17.1, CNAME `www` verso Vercel; `www` rimanda a https://nemesiweb.it). Progetto Vercel `nemesiweb` (team `nemesiweb`; CLI `~/.local/lib/node/bin/vercel`), pubblica a ogni push su `main` e dopo ogni salvataggio dell'area con il Deploy Hook. GitHub Pages (azione `pubblica.yml` disattivata) e il Worker di Cloudflare (`worker/`) sono ancora lì: con l'ok di Mark spegnerli e toglierli.
- Vercel: `vercel.json` + `scripts/build_vercel.py` (legge testi e foto da Supabase, `genera_contenuti.py`, pubblica senza scripts, data, worker, supabase, api e `.md`); funzione `api/area/[azione].mjs` (area riservata); variabili `AREA_EMAIL`, `DEPLOY_HOOK`, `RESEND_API_KEY` e `MITTENTE`. Dalla 3.93 `api/contatti.mjs` (modulo dei contatti) e la password dimenticata dell'area mandano le mail con **Resend** (account di Mark, chiave di solo invio nel Portachiavi `resend-nemesiweb`; Supabase usa l'SMTP di Resend, vedi `supabase/config.jsonc`). `.vercelignore` per i deploy dal Mac.
- Supabase: progetto `nemesiweb` (ref `ihevfmxpfuqcealnuvxz`, Francoforte, organizzazione «casa»), CLI `supabase` collegata; migrazioni in `supabase/migrations/` (`supabase db push --remote --yes`), accesso in `supabase/config.jsonc`. Tabelle `contenuti` (testi, immagini, gallerie del sito), `anime`, `cartelle`, `preferiti`, `note`; foto nella cartella `foto` di Storage. Un solo account (Mark), iscrizioni chiuse. Segreti nel Portachiavi: `supabase-nemesiweb-db`, `supabase-nemesiweb-secret`, `nemesiweb-area-password-provvisoria`.
- Fuori dal repo (`.git/info/exclude`): `chat-*.txt`, `graphify-out/`, `.DS_Store`, `mondi/tex/png/` (uscita di Blender, 92 MB) e `mondi/sorgenti/` (mappe NASA grandi).
- L'archivio `~/Documents/work/_archivio/nemesiWeb/` (scena Blender dell'apertura, video di spunto, versioni vecchie) è stato eliminato il 06/12/2026 su richiesta di Mark (3.81): il video dell'apertura non si può più rifare, resta solo quello finito.

## Come si prova in locale
```bash
cd ~/Documents/work/Sites/nemesiWeb && python3 -m http.server 8765   # poi http://localhost:8765
```
Serve il server: da `file://` le texture dei mondi non si caricano.

Verifiche (server sempre in background e poi chiuso; Node in `~/.local/lib/node/bin`, puppeteer-core in `~/.claude/skills/sito-film/scripts/node_modules`):
- `node ~/.claude/skills/sito-film/scripts/copy-gate.js index.html` → deve uscire 0.
- Schermate con Chrome a 1440×900 e 390×844: `?subito` (niente video né entrata) o `?salta`, `#bio|portfolio|studio|tool|contatti`; aspettare `window.__ready`; `window.__mondi` (`vai`, `prova`, `giostra`, `stato`, `misure`, `icone`); Game Mode: clic su `#gioco`, poi `window.__gioco` (`stato`, `vai`, `tasto`, `visuale`, `prendi`). Nessun errore in console, 60 fotogrammi al secondo.
- Senza WebGL e dentro un riquadro (anteprima dell'area riservata) la pagina è ferma: sezioni una sotto l'altra.

## Struttura essenziale
- `index.html` (barra, etichette dei mondi, quattro pannelli, CSS), `mondi/mondi.js` (scena, viaggi, manina), `mondi/tex/` (texture; `m/` a metà lato), `mondi/nomi.bin` (nomi in 3D), `mondi/blender/` (script per rifare texture e nomi), `area-riservata.html` (skill `area-ris`; dalla 3.88 tema «spazio»: strato CSS «NEMESI SPAZIO» in fondo + `js/area-effetti.js`, pianeti `images/area/*.webp` resi con `mondi/blender/area.py`) + `js/area-personale.js` (sezioni personali Anime, Preferiti e, dalla 3.95, Note; dati solo su Supabase).
- `data/testi.json` (49 testi), `data/immagini.json` (foto della Bio e dei sei lavori) + `scripts/genera_contenuti.py`: testi e foto con `data-testo`/`data-slot` si cambiano nei JSON, non nell'HTML. `data/gallerie.json` è vuoto (le gallerie erano di `portfolio.html`). I nomi dei mondi non sono testi dell'area: sono in 3D.
- `mondi/gioco.js` (Game Mode, caricato solo allo switch: fisica, pilota con passi e cinematica inversa delle gambe, camera, interazioni, HUD, suoni) + `mondi/pilota.bin` (il pilota, da `mondi/blender/pilota.py`); dettagli in `NOTE-TECNICHE.md`.
- `js/apertura.js` + `video/apertura.mp4` / `apertura-m.mp4`, `js/strumenti-icone.js`, `js/caratteri-dati.js` (caratteri per `file://`), `vendor/gsap.min.js`, `vendor/three/three.min.js`.
- `images/logo/`: **mai modificare i PNG del logo**; icone sempre con sfondo trasparente. `images/lavori/` (foto dei lavori 1600×900), `images/anteprima.jpg` (anteprima dei link, `?v=7`).
- `api/`, `supabase/`, `vercel.json`, `fonts/`, `LEGGIMI.md` (versioni); finché il dominio non passa a Vercel anche `worker/` e `.github/workflows/pubblica.yml`.

## Regole di lavoro
- Testi in italiano. Il copy non descrive mai il meccanismo della pagina (copy-gate); niente «non X, ma Y», niente lineette nei testi brevi.
- Ogni modifica → nuova versione in `LEGGIMI.md`.
- Commit solo su richiesta; «g» = commit e push su `origin main`. Prima: `python3 scripts/genera_contenuti.py --check` (deve passare) e niente file di prova `_*.html`.
- **Ogni pagina HTML nuova va resa modificabile nell'area riservata, subito**: scheda in `PAGINE` e `ORDINE_PRIMA` di `area-riservata.html`, `data-testo`/`data-slot`, voci in `data/testi.json` e `data/immagini.json` (pagina = nome del file), video se ne ha.
- Rispettare `prefers-reduced-motion` (niente video né salti, solo stacchi).
- Area riservata: dalla 3.81 non segue più alla lettera il modello **ar 1.0** (stesse regole e stessa pagina, ma servizio su Vercel + Supabase invece del Worker con GitHub, e in più le sezioni personali). Prima seguiva il modello ar 1.0 della skill `area-ris` (`~/.claude/skills/area-ris/modello`, siti in `SITI.md`). Ogni correzione o miglioria all'area va prima nel modello, poi qui; verifica con `bash ~/.claude/skills/area-ris/strumenti/verifica.sh .` e, se cambia il Worker, `npx wrangler deploy` da `worker/` prima del push.

## In sospeso
- **Codice di Google Authenticator (3.98)**: migrazione `20261207150000_codice.sql` applicata il 07/12/2026; dopo la pubblicazione Mark lo attiva da «Password» e prova login, codice sbagliato, cambio password. Se perde il telefono e non ha la chiave: Supabase → Authentication → Users → il suo account → togliere il fattore MFA (oppure `delete from auth.mfa_factors` per il suo utente).
- **Game Mode (3.90, guida rifatta nella 3.91: A D girano; pilota rifatto nella 3.92)**: Mark prova la tuta «ceramica e titanio», le fiamme e i movimenti (camminata, corsa col turbo, atterraggio anche su un ginocchio, decollo) e dice come gli sembrano, insieme a comandi, velocità di rotazione, camera e suoni. Si regola dalle costanti in testa a `mondi/gioco.js` (`V_CAMMINA`, `CORSA`, `CARICA`, `EROE`, `GIRO`…) e, per la tuta, da `mondi/blender/pilota.py`.
- **Dopo il passaggio a Vercel (3.87)**: con l'ok di Mark spegnere GitHub Pages e il Worker di Cloudflare, togliere `worker/` e `pubblica.yml`, aggiornare `SITI.md` della skill area-ris (Nemesi non segue più alla lettera ar 1.0).
- Bio: dalla 3.96 c'è la foto vera di Mark, grande e panoramica; i testi (titolo, frase, quattro tappe) sono ancora provvisori e vanno riscritti insieme a Mark.
- Vulcani della lava (3.69): chiedere a Mark come gli sembrano dal vero (eruzioni più alte o più frequenti, colate più o meno accese).
- Il viaggio della 3.58 a Mark piace (3.59: solo più fluido). Deve ancora dire se vanno bene velocità della giostra e luce dello sfondo (3.56), il pianeta di lava (3.58) e, dalla 3.59, i nomi più piccoli in marmo bianco e l'accensione senza onde.
- Google: la home è cambiata (3.57) e `portfolio.html` non c'è più; sitemap con la sola home. Controllare in Search Console che la home risulti indicizzata ed eventualmente chiedere di nuovo l'indicizzazione.
- **Resend (3.93)**: verificare `nemesiweb.it` su Resend (serve una chiave con accesso completo e i record DNS su Aruba), poi mittente `noreply@nemesiweb.it` in `supabase/config.jsonc` (`supabase config push`) e `MITTENTE` su Vercel. Mark prova dal vero la password dimenticata.
- Partita IVA accanto a «© 2026 Nemesi Web» (pannello Contatti).
