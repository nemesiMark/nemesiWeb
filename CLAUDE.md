# Nemesi — sito personale di Mark (web designer)

## Cos'è
Portfolio di Nemesi Web, lo studio di Mark: **una pagina sola che non scorre, i «mondi»** (`index.html` + `mondi/mondi.js`, Three.js r147). Si apre con l'entrata della camera (il video dell'apertura è spento, i file restano: `VIDEO = true` in `js/avvio.js`). Al centro il mondo Nemesi, collegato da linee al neon a Bio, Portfolio (quattro lavori: due siti e due giochi), Studio (Terra con Bologna e Google Maps), Tool (icone 3D di VS Code, GitHub, Vercel, Supabase, Cloudflare, Netlify), Contatti (modulo che arriva per email con Resend) e Area riservata (pianeta di lava → `area-riservata.html`). Nomi dei mondi in 3D (marmo bianco, da Blender). Clic su mondo, nome o barra → la camera vola e si apre il pannello; «Indietro», Esc o il logo riportano al centro; il blocco si gira con la «manina». Lo switch «Game» (solo sul computer: dalla 4.54 sugli schermi a tocco non c'è) accende il **Game Mode** (`mondi/gioco.js`): un personaggio originale (mai Iron Man, è protetto; dalla 4.51 androide femminile bianco uguale alle foto di Mark, da `mondi/blender/androide.py` con `androide_forma.py` e `androide_mesh.py`; fiamme rosse) vola, atterra, cammina, raccoglie 21 frammenti; switch «Manuale / Auto» per il volo automatico. Sul computer, in volo e a terra (dalla 4.53), F o clic spara il laser: il mondo colpito si frantuma e si ricompone (dalla 4.41). Accento `#CDFD67` (variabili ancora `--arancio*`). Niente sezioni nuove senza richiesta.

Il vecchio sito «film» (fino alla 3.54) è solo in locale in `~/Documents/work/archivio/nemesiWeb-film`.

**Prima di toccare i mondi, l'apertura, il gioco o il logo leggi `NOTE-TECNICHE.md`.**

Lavori: Rain Ink `~/Documents/work/sites/rainInk`, Olimp `~/Documents/work/sites/olimp`, app e giochi `~/Documents/work/apps`; online su `nemesimark.github.io/<repo>/`.

## Dove sta online
- Repo https://github.com/nemesiMark/nemesiWeb (`main`). **nemesiweb.it è su Vercel + Supabase** (DNS su Aruba; `www` rimanda a https://nemesiweb.it). Progetto Vercel `nemesiweb` (team `nemesiweb`, CLI `~/.local/lib/node/bin/vercel`): pubblica a ogni push su `main` e dopo ogni salvataggio dell'area (Deploy Hook).
- Vercel: `vercel.json` + `scripts/build_vercel.py` (testi e foto da Supabase, `genera_contenuti.py`, Word ed Excel dai repository privati in `/app/word/` e `/app/excel/`); `api/area/[azione].mjs` (area), `api/contatti.mjs` (modulo), `api/csp.mjs`; `middleware.js` apre `/app/*` solo col cookie firmato (`APP_SEGRETO`, dato da `/api/area/biglietto`). Variabili: `AREA_EMAIL`, `SUPABASE_SECRET` (solo per la build, legge `contenuti`), `DEPLOY_HOOK`, `RESEND_API_KEY`, `MITTENTE`, `APP_CHIAVE_WORD`, `APP_CHIAVE_EXCEL`, `APP_SEGRETO`. `.vercelignore` per i deploy dal Mac.
- Sicurezza: accesso all'area in cookie HttpOnly (`nemesi_t`, `nemesi_r`), dati personali via `/api/area/dati`, intestazione `X-Area: 1`; `anon` senza permessi su nessuna tabella (dalla 4.55 anche `contenuti`); COOP `same-origin`; `/.well-known/security.txt` (scade il 31/12/2027, da rinnovare); firewall di Vercel; CSP in sola osservazione: **niente script né `on…=` scritti nell'HTML**, solo file `.js`.
- Supabase: progetto `nemesiweb` (ref `ihevfmxpfuqcealnuvxz`), CLI collegata; migrazioni in `supabase/migrations/` (`supabase db push --remote --yes`), impostazioni in `supabase/config.jsonc` (SMTP di Resend). Tabelle `contenuti`, `anime`, `categorie`, `cartelle`, `preferiti`, `note`, `progetti`, `accessi`, `api_token`, `comandi`, `comandi_chiave`; foto nella cartella `foto` di Storage. Un solo account, con codice di Google Authenticator (se Mark perde il telefono: Authentication → Users → togliere il fattore MFA).
- Segreti nel Portachiavi: `supabase-nemesiweb-db`, `supabase-nemesiweb-secret`, `nemesiweb-area-password-provvisoria`, `resend-nemesiweb`.
- Fuori dal repo (`.git/info/exclude`): `chat-*.txt`, `graphify-out/`, `.DS_Store`, `mondi/tex/png/`, `mondi/sorgenti/`.

## Come si prova in locale
```bash
cd ~/Documents/work/sites/nemesiWeb && python3 -m http.server 8765   # poi http://localhost:8765
```
Da `file://` le texture non si caricano. Server in background e poi chiuso; Node in `~/.local/lib/node/bin`, puppeteer-core in `~/.claude/skills/sito-film/scripts/node_modules`.
- `node ~/.claude/skills/sito-film/scripts/copy-gate.js index.html` → deve uscire 0.
- Schermate Chrome 1440×900 e 390×844: `?subito` o `?salta`, `#bio|portfolio|studio|tool|contatti`; aspettare `window.__ready`; `window.__mondi` e, dopo clic su `#gioco`, `window.__gioco`. Nessun errore in console, 60 fps.
- Senza WebGL o dentro un riquadro la pagina è ferma, sezioni una sotto l'altra.

## Struttura essenziale
- `index.html` (barra, pannelli, CSS), `mondi/` (`mondi.js`, `gioco.js`, `tex/`, `nomi.bin`, `pilota.bin`, `blender/` con gli script per rifarli).
- `area-riservata.html` + `js/area-riservata.js` (sito), `js/area-personale.js` (Anime, Preferiti, Note con progetti, accessi e API token, Tool, Comandi; dati solo su Supabase), `js/area-effetti.js` (tema «spazio»).
- `data/testi.json`, `data/immagini.json` + `scripts/genera_contenuti.py`: testi e foto con `data-testo`/`data-slot` si cambiano nei JSON, non nell'HTML.
- `images/logo/`: **mai modificare i PNG del logo**; icone con sfondo trasparente. `images/lavori/` (1600×900), `images/anteprima.jpg` (`?v=7`).
- `LEGGIMI.md` (versioni), `NOTE-TECNICHE.md`, `api/`, `supabase/`, `vendor/`, `fonts/`.

## Regole di lavoro
- Testi in italiano; il copy non descrive mai il meccanismo della pagina (copy-gate); niente «non X, ma Y», niente lineette nei testi brevi.
- Ogni modifica → nuova versione in `LEGGIMI.md`.
- Commit e push automatici a fine lavoro (regola generale), «g» per farli a mano, su `origin main`. Prima: `python3 scripts/genera_contenuti.py --check` (deve passare) e niente file di prova `_*.html`.
- **Ogni pagina HTML nuova va resa modificabile nell'area riservata, subito**: scheda in `PAGINE` e `ORDINE_PRIMA` di `js/area-riservata.js`, `data-testo`/`data-slot`, voci nei JSON (pagina = nome del file), video se ne ha.
- Rispettare `prefers-reduced-motion` (niente video né salti, solo stacchi).
- L'area non segue più alla lettera il modello ar 1.0 della skill `area-ris` (servizio su Vercel + Supabase, sezioni personali in più): le correzioni comuni vanno prima nel modello, poi qui; verifica con `bash ~/.claude/skills/area-ris/strumenti/verifica.sh .`.

## In sospeso
- **Sicurezza**: fra qualche settimana leggere nei log di Vercel le segnalazioni «csp» e, se pulite, passare da `Content-Security-Policy-Report-Only` a `Content-Security-Policy`. HSTS sui sottodomini sconsigliato (Aruba).
- **Da far provare a Mark e chiedere come gli sembrano**: androide della 4.51 (forma, righe, mani), camminata umana, atterraggio morbido, volo automatico più calmo, gesto nuovo del laser, suoni nuovi del laser (4.52); Game Mode (laser della 4.43 con la carica del braccio e il raggio a tasto premuto della 4.47, anche da lontano con l'aiuto alla mira, e mondi in pezzi; tuta, fiamme, movimenti, comandi, camera, suoni; costanti in testa a `mondi/gioco.js`, androide in `mondi/blender/androide_forma.py`), volo automatico (`V_AUTO`, mira, atterraggio), vulcani della lava, velocità della giostra e luce dello sfondo, nomi in marmo; area dal vero (password e codice, foto, Word ed Excel, password dimenticata). Comandi funzionano: seguire solo se Mark segnala problemi.
- **Resend**: verificare `nemesiweb.it` (chiave con accesso completo + record DNS su Aruba), poi mittente `noreply@nemesiweb.it` in `supabase/config.jsonc` (`supabase config push`) e `MITTENTE` su Vercel.
- Bio: titolo e frase provvisori, da riscrivere con Mark.
- Search Console: controllare che la home sia indicizzata.
- Partita IVA accanto a «© 2026 Nemesi Web» (pannello Contatti).
