/**
 * Area riservata di Nemesi su Vercel + Supabase (dalla 3.81; prima era il Worker di Cloudflare in worker/).
 * Stessi indirizzi e stesse risposte del Worker (modello ar 1.0), così la pagina area-riservata.html
 * è cambiata poco:  POST /api/area/login · /rinnova · /salva · /password   GET /api/area/contenuti · /spazio
 * Dalla 3.93 anche la password dimenticata:  POST /api/area/recupera (Supabase manda la mail, via Resend)
 * e POST /api/area/reimposta (password nuova, solo con l'accesso che arriva dal link della mail).
 *
 * Accesso: l'account di Mark su Supabase (email in AREA_EMAIL). Il «token» è l'access token di Supabase:
 * con quello la pagina legge e scrive anche Anime e Preferiti direttamente su Supabase (regole RLS).
 * Testi e foto del sito: tabella «contenuti» (righe testi, immagini, gallerie) e foto nella cartella «foto»
 * di Supabase Storage. Dopo un salvataggio si chiede a Vercel di ripubblicare il sito (DEPLOY_HOOK):
 * scripts/build_vercel.py legge i contenuti da Supabase e li scrive nella pagina.
 *
 * Variabili su Vercel:  AREA_EMAIL (email dell'account)   DEPLOY_HOOK (indirizzo del Deploy Hook)
 * Nessuna chiave segreta: le scritture passano con il token di Mark e le regole RLS di Supabase.
 */
const SB = "https://ihevfmxpfuqcealnuvxz.supabase.co";
const CHIAVE = "sb_publishable_rJU8nuN-4iHfo6Sac18BiA_c2r15GB-"; // chiave pubblica (va bene nel codice)
const BUCKET = "foto";
const PUBBLICA = `${SB}/storage/v1/object/public/${BUCKET}/`;
const CARTELLA = "caricate/";
const MAX_TESTO = 4000;
const LINK_VALIDO = /^(https?:\/\/[^\s<>"']+|mailto:[^\s<>"']+|tel:\+?[0-9 ()./-]+|#[A-Za-z0-9_-]*|(?!.*\.\.)[A-Za-z0-9][A-Za-z0-9._\/-]*(#[A-Za-z0-9_-]*)?)$/;
const LINK_NEL_TESTO = /\[([^\]\n]+)\]\(([^)\s]+)\)/g;
const MARCHE = /\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([\s\S]+?)\*\*|==([\s\S]+?)==|`([\s\S]+?)`/g;
const MAX_FOTO_PER_SALVATAGGIO = 12;
const MAX_PER_GALLERIA = 80;
const PW_MIN = 8, PW_MAX = 128;
const LIMITE_SPAZIO = 1024 * 1024 * 1024; // Supabase gratuito: 1 GB di Storage
const FOTO_MEDIA_STIMATA = 400 * 1024;
// foto del sito: un file di images/ nel repository, oppure una foto caricata su Supabase Storage
const FOTO_VALIDA = /^images\/(?!guida\/|non-usate\/)[a-z0-9-]{1,60}\/(?:[a-z0-9-]{1,60}\/)?[A-Za-z0-9][A-Za-z0-9._-]{0,120}\.(jpe?g|png|webp|svg)(\?v=\d{1,4})?$/;
const FOTO_CARICATA = new RegExp("^" + PUBBLICA.replace(/[.*+?^${}()|[\]\\\/]/g, "\\$&") + "caricate\\/[a-z0-9-]{1,120}\\.(jpg|png|webp)$");
const PERCORSO_CARICATO = /^caricate\/[a-z0-9-]{1,120}\.(jpg|png|webp)$/;

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const azione = String((req.query && req.query.azione) || "");
  try {
    if (req.method === "POST" && azione === "login") return manda(res, 200, await login(req.body || {}));
    if (req.method === "POST" && azione === "rinnova") return manda(res, 200, await rinnova(req.body || {}));
    if (req.method === "POST" && azione === "recupera") return manda(res, 200, await recupera(req));
    const token = (req.headers.authorization || "").replace(/^Bearer /, "");
    if (!token || !(await utente(token))) return manda(res, 401, { errore: "Accesso scaduto, entra di nuovo" });
    if (req.method === "GET" && azione === "contenuti") return manda(res, 200, await statoAttuale(token));
    if (req.method === "GET" && azione === "spazio") return manda(res, 200, await spazio(token));
    if (req.method === "POST" && azione === "salva") return manda(res, 200, await salva(req.body || {}, token));
    if (req.method === "POST" && azione === "password") return manda(res, 200, await cambiaPassword(req.body || {}, token));
    if (req.method === "POST" && azione === "reimposta") return manda(res, 200, await reimposta(req.body || {}, token));
    return manda(res, 404, { errore: "Indirizzo non valido" });
  } catch (e) {
    const stato = (e && e.stato) || 500; // 401 = password sbagliata o accesso scaduto (la pagina lo distingue)
    if (!(e && e.utente)) console.error(e);
    return manda(res, stato, { errore: e && e.utente ? e.message : "Errore del servizio, riprova tra poco", ...(e && e.conflitto ? { conflitto: true } : {}) });
  }
}

function manda(res, stato, dati) { res.status(stato).json(dati); }

/* ---------- accesso (Supabase Auth) ---------- */

function sessione(d) { return { token: d.access_token, rinnovo: d.refresh_token, scade: d.expires_at || Math.floor(Date.now() / 1000) + (d.expires_in || 3600) }; }

async function entra(password) {
  const r = await fetch(`${SB}/auth/v1/token?grant_type=password`, {
    method: "POST", headers: { apikey: CHIAVE, "Content-Type": "application/json" },
    body: JSON.stringify({ email: process.env.AREA_EMAIL, password }),
  });
  const d = await r.json().catch(() => ({}));
  if (r.status === 429) throw errore("Troppi tentativi: per sicurezza riprova tra qualche minuto", 429);
  if (!r.ok) return null;
  return d;
}

async function login(corpo) {
  if (!process.env.AREA_EMAIL) throw errore("Area riservata non ancora attivata", 503);
  if (typeof corpo.password !== "string" || !corpo.password) throw errore("Scrivi la password", 400);
  const d = await entra(corpo.password);
  if (!d) { await new Promise((r) => setTimeout(r, 1200)); throw errore("Password non corretta", 401); }
  return sessione(d);
}

async function rinnova(corpo) {
  if (typeof corpo.rinnovo !== "string" || !corpo.rinnovo) throw errore("Accesso scaduto, entra di nuovo", 401);
  const r = await fetch(`${SB}/auth/v1/token?grant_type=refresh_token`, {
    method: "POST", headers: { apikey: CHIAVE, "Content-Type": "application/json" },
    body: JSON.stringify({ refresh_token: corpo.rinnovo }),
  });
  if (!r.ok) throw errore("Accesso scaduto, entra di nuovo", 401);
  return sessione(await r.json());
}

async function utente(token) {
  const r = await fetch(`${SB}/auth/v1/user`, { headers: { apikey: CHIAVE, Authorization: `Bearer ${token}` } });
  return r.ok ? r.json() : null;
}

async function cambiaPassword(corpo, token) {
  if (!(await entra(corpo.attuale))) { await new Promise((r) => setTimeout(r, 1200)); throw errore("La password attuale non è corretta", 403); }
  if (corpo.nuova === corpo.attuale) throw errore("La password nuova è uguale a quella attuale", 400);
  return impostaPassword(corpo.nuova, token);
}

/* ---------- password dimenticata (3.93) ----------
   Supabase manda all'email dell'account (AREA_EMAIL) un link che riapre area-riservata.html con un accesso
   «di recupero» (#access_token=…&type=recovery); con quello, e solo con quello, si sceglie la password nuova. */
const RITORNI = ["https://nemesiweb.it", "https://www.nemesiweb.it", "http://localhost:8765"];

async function recupera(req) {
  if (!process.env.AREA_EMAIL) throw errore("Area riservata non ancora attivata", 503);
  const origine = RITORNI.includes(req.headers.origin) ? req.headers.origin : RITORNI[0];
  const r = await fetch(`${SB}/auth/v1/recover?redirect_to=${encodeURIComponent(origine + "/area-riservata.html")}`, {
    method: "POST", headers: { apikey: CHIAVE, "Content-Type": "application/json" },
    body: JSON.stringify({ email: process.env.AREA_EMAIL }),
  });
  if (r.status === 429) throw errore("La mail è appena partita: aspetta un minuto prima di chiederne un'altra", 429);
  if (!r.ok) { console.error("recupera", r.status, await r.text().catch(() => "")); throw errore("Mail non mandata, riprova tra poco", 502); }
  return { ok: true };
}

// metodi d'accesso scritti nel token (amr): il link della mail dà «recovery» (o «otp»), la password dà «password»
function metodi(token) {
  try { return (JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString()).amr || []).map((a) => a.method); } catch (e) { return []; }
}

async function reimposta(corpo, token) {
  if (!metodi(token).some((m) => m === "recovery" || m === "otp")) throw errore("Per scegliere una password nuova apri il link della mail", 403);
  return impostaPassword(corpo.nuova, token);
}

async function impostaPassword(nuova, token) {
  if (typeof nuova !== "string" || nuova.length < PW_MIN) throw errore(`La password nuova deve avere almeno ${PW_MIN} caratteri`, 400);
  if (nuova.length > PW_MAX) throw errore("La password nuova è troppo lunga", 400);
  const r = await fetch(`${SB}/auth/v1/user`, {
    method: "PUT", headers: { apikey: CHIAVE, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ password: nuova }),
  });
  if (!r.ok) { const d = await r.json().catch(() => ({})); throw errore(d.msg === "New password should be different from the old password." ? "La password nuova è uguale a quella attuale" : "Password non cambiata, riprova", 400); }
  // gli altri dispositivi devono entrare di nuovo; qui si entra subito con la password nuova
  await fetch(`${SB}/auth/v1/logout?scope=others`, { method: "POST", headers: { apikey: CHIAVE, Authorization: `Bearer ${token}` } }).catch(() => {});
  const d = await entra(nuova);
  if (!d) throw errore("Password cambiata: entra di nuovo con quella nuova", 401);
  return sessione(d);
}

/* ---------- dati su Supabase ---------- */

async function sb(token, percorso, metodo = "GET", corpo, intest = {}) {
  const r = await fetch(`${SB}${percorso}`, {
    method: metodo,
    headers: { apikey: CHIAVE, Authorization: `Bearer ${token}`, ...(corpo !== undefined ? { "Content-Type": "application/json" } : {}), ...intest },
    body: corpo !== undefined ? JSON.stringify(corpo) : undefined,
  });
  if (!r.ok) {
    if (r.status === 401) throw errore("Accesso scaduto, entra di nuovo", 401);
    const e = new Error(`Supabase ${r.status}: ${(await r.text()).slice(0, 200)}`); e.stato = 502; throw e;
  }
  return r.status === 204 ? null : r.json().catch(() => null);
}

async function statoAttuale(token) {
  const righe = await sb(token, "/rest/v1/contenuti?select=chiave,valore,aggiornato");
  const v = Object.fromEntries((righe || []).map((r) => [r.chiave, r]));
  const g = v.gallerie && v.gallerie.valore, i = v.immagini && v.immagini.valore, t = v.testi && v.testi.valore;
  return {
    gallerie: g && typeof g === "object" && !Array.isArray(g) ? g : {},
    immagini: Array.isArray(i) ? i : [], testi: Array.isArray(t) ? t : [],
    versioni: Object.fromEntries(Object.entries(v).map(([k, r]) => [k, r.aggiornato])),
  };
}

async function elencoFoto(token) {
  const d = await sb(token, `/storage/v1/object/list/${BUCKET}`, "POST", { prefix: CARTELLA.slice(0, -1), limit: 1000, offset: 0 });
  return (d || []).filter((o) => o && o.id).map((o) => ({ nome: CARTELLA + o.name, peso: Number(o.metadata && o.metadata.size) || 0 }));
}

async function spazio(token) {
  const foto = await elencoFoto(token);
  const usato = foto.reduce((s, f) => s + f.peso, 0);
  return { usato, limite: LIMITE_SPAZIO, mediaFoto: foto.length >= 5 ? Math.round(usato / foto.length) : FOTO_MEDIA_STIMATA };
}

/* ---------- salvataggio ----------
 * Corpo come nel Worker, ma le foto nuove la pagina le ha già caricate su Storage: nuoveFoto = { "nuova:ID": "caricate/…" }.
 * Si scrivono solo le righe cambiate, ognuna solo se nel frattempo non è cambiata da un'altra parte
 * (aggiornato = quello letto): altrimenti conflitto, come in ar 1.0. */
async function salva(corpo, token) {
  if (!corpo || typeof corpo !== "object") throw errore("Dati non validi", 400);
  const nuove = corpo.nuoveFoto && typeof corpo.nuoveFoto === "object" ? corpo.nuoveFoto : {};
  if (Object.keys(nuove).length > MAX_FOTO_PER_SALVATAGGIO) throw errore("Troppe foto in una volta", 400);
  const percorsi = {};
  for (const [id, p] of Object.entries(nuove)) {
    if (!/^nuova:[a-z0-9]{6,32}$/.test(id) || typeof p !== "string" || !PERCORSO_CARICATO.test(p)) throw errore("Foto non valida", 400);
    percorsi[id] = PUBBLICA + p;
  }
  const fotoOk = (f) => f in percorsi || FOTO_VALIDA.test(f) || FOTO_CARICATA.test(f);
  const vera = (f) => percorsi[f] || f;

  let gallerie = null;
  if (corpo.gallerie && typeof corpo.gallerie === "object" && !Array.isArray(corpo.gallerie)) {
    gallerie = {};
    for (const [nome, voci] of Object.entries(corpo.gallerie)) {
      if (!/^[a-z0-9-]{1,60}$/.test(nome) || !Array.isArray(voci)) throw errore("Galleria non valida", 400);
      if (voci.length > MAX_PER_GALLERIA) throw errore("Troppe foto in una galleria", 400);
      gallerie[nome] = voci.map((v, i) => {
        if (v && v.rif != null) {
          if (typeof v.rif !== "string" || !/^[a-z0-9-]{1,40}$/.test(v.rif)) throw errore(`Lavoro non valido (n. ${i + 1})`, 400);
          return { rif: v.rif };
        }
        const titolo = pulisci(v && v.titolo, 80), foto = String((v && v.foto) || "");
        if (!titolo) throw errore(`Manca il titolo della foto n. ${i + 1}`, 400);
        if (!fotoOk(foto)) throw errore(`Foto non valida (n. ${i + 1})`, 400);
        const o = { foto: vera(foto), titolo };
        const alt = pulisci(v && v.alt, 200); if (alt) o.alt = alt;
        const descr = pulisci(v && v.descrizione, 120); if (descr) o.descrizione = descr;
        const link = String((v && v.link) || "").trim();
        if (link) {
          if (link.length > 300 || !/^https?:\/\/[^\s<>"']+$/.test(link)) throw errore(`Indirizzo non valido (n. ${i + 1}): deve iniziare con https://`, 400);
          o.link = link;
        }
        const prov = String((v && v.provvisoria) || "");
        if (prov && FOTO_VALIDA.test(prov) && !(foto in percorsi)) o.provvisoria = prov;
        return o;
      });
    }
  }

  const scelte = {};
  if (Array.isArray(corpo.immagini)) for (const im of corpo.immagini) {
    if (!im || typeof im.id !== "string" || !/^[a-z0-9-]{1,40}$/.test(im.id)) throw errore("Immagine non valida", 400);
    const foto = String(im.foto || "");
    if (!fotoOk(foto)) throw errore("Foto non valida", 400);
    scelte[im.id] = { foto: vera(foto), alt: pulisci(im.alt, 200) };
  }

  const testiScelti = {};
  if (Array.isArray(corpo.testi)) for (const t of corpo.testi) {
    if (!t || typeof t.id !== "string" || !/^[a-z0-9-]{1,80}$/.test(t.id)) throw errore("Testo non valido", 400);
    const testo = pulisciTesto(t.testo);
    if (!testo) throw errore("Il testo non può essere vuoto", 400);
    for (const m of testo.matchAll(LINK_NEL_TESTO))
      if (!LINK_VALIDO.test(m[2])) throw errore(`Indirizzo del link non valido: ${m[2].slice(0, 60)}`, 400);
    testiScelti[t.id] = testo;
  }

  const ora = await statoAttuale(token);
  controllaPrima(corpo.prima, ora);
  for (const id of Object.keys(testiScelti))
    if (!ora.testi.some((v) => v.id === id)) throw errore("Testo sconosciuto: ricarica la pagina", 400);
  const testi = ora.testi.map((v) => {
    if (!(v.id in testiScelti)) return v;
    const o = { ...v, testo: v.tipo === "semplice" ? testiScelti[v.id].replace(/\s+/g, " ") : testiScelti[v.id] };
    if (formattazione(o.testo) !== formattazione(String(v.testo || ""))) throw errore("Si possono cambiare solo le parole, non grassetto e testi cliccabili", 400);
    return o;
  });
  for (const nome of Object.keys(gallerie || {}))
    if (!(nome in ora.gallerie)) throw errore("Galleria sconosciuta: ricarica la pagina", 400);
  const galNuove = { ...ora.gallerie, ...(gallerie || {}) };
  const immagini = ora.immagini.map((v) => {
    if (!scelte[v.id]) return v;
    const o = { ...v, foto: scelte[v.id].foto, alt: scelte[v.id].alt || v.alt };
    if (o.foto !== v.foto) delete o.provvisoria;
    return o;
  });

  const cambi = [];
  if (JSON.stringify(galNuove) !== JSON.stringify(ora.gallerie)) cambi.push(["gallerie", galNuove]);
  if (ora.immagini.length && JSON.stringify(immagini) !== JSON.stringify(ora.immagini)) cambi.push(["immagini", immagini]);
  if (ora.testi.length && JSON.stringify(testi) !== JSON.stringify(ora.testi)) cambi.push(["testi", testi]);

  for (const [chiave, valore] of cambi) {
    const prima = ora.versioni[chiave];
    const filtro = prima ? `chiave=eq.${chiave}&aggiornato=eq.${encodeURIComponent(prima)}` : `chiave=eq.${chiave}`;
    const fatte = await sb(token, `/rest/v1/contenuti?${filtro}`, "PATCH", { valore, aggiornato: new Date().toISOString() }, { Prefer: "return=representation" });
    if (!fatte || !fatte.length) throw conflitto();
  }

  // foto caricate che non usa più nessuno (comprese quelle appena caricate e poi non scelte): si cancellano
  const usate = new Set([...Object.values(galNuove).flat(), ...immagini].map((x) => x && x.foto).filter(Boolean));
  const daCancellare = (await elencoFoto(token)).map((f) => f.nome).filter((n) => !usate.has(PUBBLICA + n));
  if (daCancellare.length) await sb(token, `/storage/v1/object/${BUCKET}`, "DELETE", { prefixes: daCancellare }).catch(() => {});

  if (cambi.length && process.env.DEPLOY_HOOK) await fetch(process.env.DEPLOY_HOOK, { method: "POST" }).catch(() => {});
  return { gallerie: galNuove, immagini, testi };
}

/* ---------- ar 1.0: niente salvataggi sopra le modifiche fatte altrove ---------- */
function forma(x) {
  return JSON.stringify(x, (k, v) => (v && typeof v === "object" && !Array.isArray(v)
    ? Object.fromEntries(Object.keys(v).filter((c) => v[c] != null && v[c] !== "").sort().map((c) => [c, v[c]])) : v));
}
function conflitto() {
  const e = errore("Nel frattempo questo contenuto è stato cambiato da un'altra parte (da un altro dispositivo o da chi cura il sito): ricarica la pagina e rifai la modifica.", 409);
  e.conflitto = true;
  return e;
}
function controllaPrima(prima, ora) {
  if (!prima || typeof prima !== "object") return;
  for (const [nome, voci] of Object.entries(prima.gallerie || {}))
    if (forma((ora.gallerie || {})[nome] || []) !== forma(voci)) throw conflitto();
  for (const [id, p] of Object.entries(prima.immagini || {})) {
    const s = (ora.immagini || []).find((v) => v.id === id);
    if (!s || forma({ foto: s.foto, alt: s.alt }) !== forma({ foto: p && p.foto, alt: p && p.alt })) throw conflitto();
  }
  for (const [id, p] of Object.entries(prima.testi || {})) {
    const s = (ora.testi || []).find((v) => v.id === id);
    if (!s || String(s.testo || "") !== String(p)) throw conflitto();
  }
}

/* ---------- utilità ---------- */
function formattazione(t) {
  const out = [];
  for (const m of t.matchAll(MARCHE))
    out.push(m[1] != null ? `L${m[2]}(${formattazione(m[1])})` : m[3] != null ? `B(${formattazione(m[3])})` : m[4] != null ? `M(${formattazione(m[4])})` : "C");
  return out.join(",");
}
function errore(messaggio, stato) { const e = new Error(messaggio); e.stato = stato; e.utente = true; return e; }
function pulisci(v, max) {
  return typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f<>]/g, "").replace(/\s+/g, " ").trim().slice(0, max) : "";
}
function pulisciTesto(v) {
  if (typeof v !== "string") return "";
  return v.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f]/g, "")
    .split("\n").map((r) => r.replace(/[ \t]+/g, " ").trim()).join("\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, MAX_TESTO);
}
