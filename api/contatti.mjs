/**
 * Modulo dei contatti di Nemesi (dalla 3.93): POST /api/contatti { nome, email, messaggio, sito, t }
 * Il messaggio arriva per email a Mark con Resend; «Rispondi» scrive a chi ha compilato il modulo.
 *
 * Variabili su Vercel:
 *   RESEND_API_KEY  chiave di Resend (basta il permesso di solo invio)
 *   MITTENTE        es. «Nemesi Web <sito@nemesiweb.it>» (finché il dominio non è verificato: onboarding@resend.dev)
 *   CONTATTI_A      dove arrivano i messaggi (se manca: AREA_EMAIL)
 * Contro lo spam: il campo nascosto «sito» deve restare vuoto e il modulo deve restare aperto almeno 3 secondi
 * (t = millisecondi da quando è comparso): sono controlli contro i programmi più semplici, chi chiama a mano li aggira.
 * 4.93: l'intestazione Origin è obbligatoria e deve essere del sito (anche questa si può falsificare);
 * al massimo 5 richieste all'ora per indirizzo IP, poi 429. Il conto è dentro la funzione, quindi è indicativo:
 * la difesa principale è il limite del firewall di Vercel (5 POST al minuto per IP, insieme all'area).
 */
const ORIGINI = ["https://nemesiweb.it", "https://www.nemesiweb.it", "http://localhost:8765"];
const EMAIL = /^[^\s@<>"',;]{1,64}@[^\s@<>"',;]{1,190}\.[A-Za-z]{2,24}$/;
const MAX_ORA = 5;
const INVII = new Map();

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (req.method !== "POST") return res.status(405).json({ errore: "Metodo non ammesso" });
    const origine = req.headers.origin || "";
    if (!ORIGINI.includes(origine) && !/^https:\/\/nemesiweb-[a-z0-9-]+\.vercel\.app$/.test(origine)) return res.status(403).json({ errore: "Origine non ammessa" });
    // prima dei controlli contro lo spam, così anche le richieste scartate in silenzio consumano il limite
    const attesa = troppi(req);
    if (attesa) { res.setHeader("Retry-After", String(attesa)); return res.status(429).json({ errore: "Troppi invii: riprova più tardi o scrivi a nemesi.mark@gmail.com" }); }
    const c = req.body || {};
    const nome = pulisci(c.nome, 100), email = pulisci(c.email, 200), messaggio = String(c.messaggio || "").replace(/\r\n?/g, "\n").trim().slice(0, 5000);
    // spam: si risponde «inviato» senza mandare nulla
    if (c.sito || !(Number(c.t) >= 3000)) return res.status(200).json({ ok: true });
    if (!nome) return res.status(400).json({ errore: "Scrivi il tuo nome", campo: "nome" });
    if (!EMAIL.test(email)) return res.status(400).json({ errore: "Controlla l'email", campo: "email" });
    if (messaggio.length < 5) return res.status(400).json({ errore: "Scrivi il messaggio", campo: "messaggio" });
    const a = process.env.CONTATTI_A || process.env.AREA_EMAIL;
    if (!process.env.RESEND_API_KEY || !a) return res.status(503).json({ errore: "Invio non ancora attivo" });

    const r = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.MITTENTE || "Nemesi Web <onboarding@resend.dev>",
        to: [a],
        reply_to: `${nome.replace(/[<>"]/g, "")} <${email}>`,
        subject: `Nemesi Web · messaggio da ${nome}`,
        text: `${messaggio}\n\n— ${nome} <${email}>\nDal modulo dei contatti di nemesiweb.it`,
        html: pagina(nome, email, messaggio),
      }),
    });
    if (!r.ok) { console.error("resend", r.status, await r.text().catch(() => "")); return res.status(502).json({ errore: "Invio non riuscito" }); }
    return res.status(200).json({ ok: true });
  } catch (e) {
    console.error(e);
    return res.status(500).json({ errore: "Invio non riuscito" });
  }
}

// secondi da aspettare, 0 se l'invio si può fare (stesso IP letto in api/area/[azione].mjs)
function troppi(req) {
  const ip = String(req.headers["x-real-ip"] || req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "?";
  const ora = Date.now() / 1000;
  if (INVII.size > 2000) for (const [k, v] of INVII) if (ora - v[v.length - 1] >= 3600) INVII.delete(k);
  const volte = (INVII.get(ip) || []).filter((t) => ora - t < 3600);
  if (volte.length >= MAX_ORA) { INVII.set(ip, volte); return Math.max(1, Math.ceil(volte[0] + 3600 - ora)); }
  volte.push(ora);
  INVII.set(ip, volte);
  return 0;
}

function pulisci(v, max) { return String(v || "").replace(/[\r\n\t]+/g, " ").trim().slice(0, max); }
function h(s) { return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]); }

function pagina(nome, email, messaggio) {
  return `<!doctype html><html lang="it"><body style="margin:0;padding:32px 16px;background:#05070b;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#e9ecf2">
<div style="max-width:560px;margin:0 auto;background:#0d1119;border:1px solid #1f2633;border-top:3px solid #CDFD67;border-radius:14px;padding:26px 24px">
<p style="margin:0 0 6px;font:600 11px/1.4 ui-monospace,Menlo,monospace;letter-spacing:.14em;text-transform:uppercase;color:#CDFD67">Nemesi Web · contatti</p>
<h1 style="margin:0 0 18px;font-size:22px;line-height:1.25;color:#fff">${h(nome)}</h1>
<p style="margin:0 0 20px;font-size:14px"><a href="mailto:${h(email)}" style="color:#CDFD67">${h(email)}</a></p>
<div style="white-space:pre-wrap;font-size:16px;line-height:1.55;color:#e9ecf2">${h(messaggio)}</div>
<p style="margin:26px 0 0;font-size:12px;color:#7d8596">Rispondi a questa mail per scrivere a ${h(nome)}.</p>
</div></body></html>`;
}
