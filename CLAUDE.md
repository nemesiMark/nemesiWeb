# Nemesi — sito personale di Mark (web designer)

## Cos'è
Portfolio di Nemesi Web, lo studio di Mark: **una pagina sola che non scorre, i «mondi»** (`index.html` + `mondi/mondi.js`, Three.js r147). Niente sezioni nuove senza richiesta.
- Apertura: entrata della camera. Il video dell'apertura è spento (`VIDEO = false` in `js/avvio.js`), ma i file restano in `video/`; per riaccenderlo: `VIDEO = true` e di nuovo `<script src="js/apertura.js">` in fondo a `index.html`.
- Mondi: al centro Nemesi, collegato da linee al neon a Bio, Portfolio (due siti e due giochi), Studio (Terra con Bologna e Google Maps), Tool (icone 3D), Contatti (modulo via Resend) e Area riservata (pianeta di lava → `area-riservata.html`). Nomi in 3D di marmo bianco, da Blender.
- Comandi: clic su mondo, nome o barra → la camera vola e si apre il pannello; «Indietro», Esc o il logo riportano al centro; la «manina» gira il blocco.
- **Game Mode** (`mondi/gioco.js`, switch «Game», solo sul computer): un androide femminile bianco originale (mai Iron Man; da `mondi/blender/androide*.py`, fiamme rosse) vola, atterra, cammina e raccoglie 21 frammenti. Scendendo il pilota si riduce di 7 volte e i mondi hanno il terreno vero (`mondi/terreno.js`). Su Portfolio c'è un canyon con un monumento per ogni lavoro (`mondi/luoghi.js`). Switch «Manuale / Auto» per il volo automatico. F o clic spara il laser: il mondo colpito si frantuma e si ricompone.
- Accento `#CDFD67` (le variabili si chiamano ancora `--arancio*`).

**Prima di toccare i mondi, l'apertura, il gioco o il logo leggi `NOTE-TECNICHE.md`.**

Il vecchio sito «film» (fino alla 3.54) è solo in locale in `~/Documents/work/archivio/nemesiWeb-film`. I lavori del Portfolio stanno in `~/Documents/work/sites/` e `~/Documents/work/apps/`.

## Dove sta online
- Repo https://github.com/nemesiMark/nemesiWeb (`main`). **nemesiweb.it è su Vercel + Supabase** (DNS su Aruba; `www` rimanda a https://nemesiweb.it). Progetto Vercel `nemesiweb` (team `nemesiweb`, CLI `vercel`): pubblica a ogni push su `main` e dopo ogni salvataggio dell'area (Deploy Hook).
- Vercel: `vercel.json` + `scripts/build_vercel.py` (testi e foto da Supabase, `genera_contenuti.py`, Word ed Excel dai repository privati in `/app/word/` e `/app/excel/`); `api/area/[azione].mjs` (area), `api/contatti.mjs` (modulo), `api/csp.mjs`; `middleware.js` apre `/app/*` solo col cookie firmato (`APP_SEGRETO`, dato da `/api/area/biglietto`). Variabili: `AREA_EMAIL`, `SUPABASE_SECRET` (solo per la build, legge `contenuti`), `DEPLOY_HOOK`, `RESEND_API_KEY`, `MITTENTE`, `APP_CHIAVE_WORD`, `APP_CHIAVE_EXCEL`, `APP_SEGRETO`. `.vercelignore` per i deploy dal Mac.
- Sicurezza: accesso all'area in cookie HttpOnly (`nemesi_t`, `nemesi_r`), dati personali via `/api/area/dati`, intestazione `X-Area: 1`; `anon` senza permessi su nessuna tabella; COOP `same-origin`; `/.well-known/security.txt` (scade il 31/12/2027, da rinnovare); firewall di Vercel; CSP in sola osservazione: **niente script né `on…=` scritti nell'HTML**, solo file `.js`.
- Supabase: progetto `nemesiweb` (ref `ihevfmxpfuqcealnuvxz`), CLI collegata; migrazioni in `supabase/migrations/` (`supabase db push --remote --yes`), impostazioni in `supabase/config.jsonc` (SMTP di Resend). Tabelle `contenuti`, `amministratori`, `impostazioni`, `anime`, `categorie`, `cartelle`, `preferiti`, `note`, `progetti`, `accessi`, `api_token`, `comandi`, `comandi_chiave`; foto nella cartella `foto` di Storage. Un solo account, con codice di Google Authenticator (se Mark perde il telefono: Authentication → Users → togliere il fattore MFA).
- Segreti nel Portachiavi: `supabase-nemesiweb-db`, `supabase-nemesiweb-secret`, `nemesiweb-area-password-provvisoria`, `resend-nemesiweb`.
- Fuori dal repo (`.git/info/exclude`): `chat-*.txt`, `graphify-out/`, `.DS_Store`, `mondi/tex/png/`, `mondi/sorgenti/`.

## Come si prova in locale
```bash
cd ~/Documents/work/sites/nemesiWeb && python3 -m http.server 8765   # poi http://localhost:8765
```
Da `file://` le texture non si caricano. Node in `~/.local/lib/node/bin`, puppeteer-core in `~/.claude/skills/sito-film/scripts/node_modules`.
- `node ~/.claude/skills/sito-film/scripts/copy-gate.js index.html` → deve uscire 0.
- Schermate Chrome 1440×900 e 390×844: `?subito` o `?salta`, `#bio|portfolio|studio|tool|contatti`; aspettare `window.__ready`; `window.__mondi` e, dopo clic su `#gioco`, `window.__gioco`. Nessun errore in console, 60 fps.
- Senza WebGL o dentro un riquadro la pagina è ferma, sezioni una sotto l'altra.

## Struttura essenziale
- `index.html` (barra, pannelli, CSS), `mondi/` (`mondi.js`, `gioco.js`, `terreno.js` (rilievo, rocce e cieli del Game Mode), `luoghi.js` (monumenti da scoprire nel Game Mode), `suoni.js` (suoni del Game Mode, calcolati nel browser: nessun file audio), `tex/`, `nomi.bin`, `pilota-pc.bin` (il pilota del Game Mode), `pilota.bin` (leggero, solo di riserva dalla 4.54), `blender/` con gli script per rifarli).
- `area-riservata.html` + `js/area-riservata.js` (sito), `js/area-personale.js` (Anime, Preferiti, Info con note, progetti, accessi e API token, Tool, Comandi; dati solo su Supabase), `js/area-effetti.js` (tema «spazio»).
- Testi e foto con `data-testo`/`data-slot`: la fonte vera è la tabella `contenuti` di Supabase, che la build di Vercel riscrive in `data/testi.json` e `data/immagini.json` prima di `scripts/genera_contenuti.py`. Mai cambiarli solo nell'HTML o solo nei JSON: dall'area, oppure su Supabase (con l'ok di Mark) e negli stessi JSON di `data/`.
- `images/logo/`: **mai modificare i PNG del logo**; icone con sfondo trasparente. `images/lavori/` (1600×900), `images/anteprima.jpg` (`?v=7`).
- `LEGGIMI.md` (versioni), `NOTE-TECNICHE.md`, `api/`, `supabase/`, `vendor/`, `fonts/`.

## Regole di lavoro
- Il copy non descrive mai il meccanismo della pagina (copy-gate); niente «non X, ma Y», niente lineette nei testi brevi.
- Ogni modifica → nuova versione in fondo a `LEGGIMI.md` (`### x.y — gg/mm/aaaa`, numero dopo l'ultimo): leggi solo la fine del file.
- Prima di ogni commit: `python3 scripts/genera_contenuti.py --check` (deve passare) e niente file di prova `_*.html`. Ramo `origin main`.
- Pagina HTML nuova (regola di `sites/CLAUDE.md`): scheda in `PAGINE` e `ORDINE_PRIMA` di `js/area-riservata.js`, `data-testo`/`data-slot`, voci nei JSON e su Supabase (pagina = nome del file), video se ne ha.
- Ogni tabella nuova con dati personali ha nella sua migrazione la regola restrittiva «serve il codice» (`privato.codice_ok()`, modello: `20261215120000_codice_tabelle_nuove.sql`).
- Rispettare `prefers-reduced-motion` (niente video né salti, solo stacchi).
- L'area non segue più alla lettera il modello ar 1.0 della skill `area-ris` (servizio su Vercel + Supabase, sezioni personali in più): la regola «prima nel modello, poi nel sito» di `sites/CLAUDE.md` vale per le parti comuni.

## In sospeso
- **Lava**: pianeta dell'area riservata molto più realistico.
- **Pianeti**: rifare la grafica, ora sembrano palle.
- **Luoghi da scoprire nel Game Mode**: Mark vuole pianeti da esplorare. Portfolio è fatto (4.99: canyon e quattro monumenti). I luoghi di Studio, Tool, Contatti, Bio e Area riservata si scelgono con Mark.
- **Interazione**: al clic su un mondo serve più di un pannello, con un effetto forte al primo sguardo.
- **Sicurezza**: la CSP è in sola osservazione dal 07/12/2026 (4.05). Da fine dicembre 2026: leggere nei log di Vercel le segnalazioni «csp» e, se pulite, passare da `Content-Security-Policy-Report-Only` a `Content-Security-Policy`. HSTS sui sottodomini sconsigliato (Aruba).
- **Da far provare a Mark**: elenco in `NOTE-TECNICHE.md`, sezione «Da far provare a Mark».
- **API token in chiaro** (`api_token`): Mark deve scegliere fra cifratura nella funzione dell'area, cifratura con frase segreta nel browser o password manager.
- **Tetto comune ai tentativi**: richiede un archivio condiviso (vedi `NOTE-TECNICHE.md`, «Sicurezza: limiti noti»); decide Mark.
- **Resend**: verificare `nemesiweb.it` (chiave con accesso completo + record DNS su Aruba), poi mittente `noreply@nemesiweb.it` in `supabase/config.jsonc` (`supabase config push`) e `MITTENTE` su Vercel.
- Bio: titolo e frase provvisori, da riscrivere con Mark.
- Search Console: controllare che la home sia indicizzata.
- **Descrizione**: `<meta name="description">` e `og:description` in `index.html` citano ancora Word ed Excel, tolti dal Portfolio nella 4.00: da riscrivere con Mark.
- **Partita IVA**: da mettere accanto a «© 2026 Nemesi Web» (pannello Contatti).
