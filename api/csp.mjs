/**
 * Nemesi 4.05: segnalazioni delle regole della pagina (Content-Security-Policy-Report-Only in vercel.json).
 * Per ora le regole osservano soltanto: quando il browser vede qualcosa che le regole vieterebbero, lo dice qui
 * e la segnalazione finisce nei log di Vercel (progetto nemesiweb → Logs, cerca «csp»). Non blocca niente.
 * 4.86: corpo al massimo 16 KB e solo JSON (altrimenti 413 o 400), al massimo 30 segnalazioni al minuto per IP.
 */
const MAX_CORPO = 16 * 1024;
const VISTE = new Map();

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).end();
  if (Number(req.headers["content-length"] || 0) > MAX_CORPO) return res.status(413).end();
  const ip = String(req.headers["x-real-ip"] || req.headers["x-forwarded-for"] || "").split(",")[0].trim() || "?";
  const ora = Math.floor(Date.now() / 60000);
  if (VISTE.size > 2000) VISTE.clear();
  const v = VISTE.get(ip);
  const conto = v && v.minuto === ora ? v.conto + 1 : 1;
  VISTE.set(ip, { minuto: ora, conto });
  if (conto > 30) return res.status(429).end();
  let r;
  try {
    r = req.body; // application/json già letto da Vercel; application/csp-report può arrivare come testo
    if (Buffer.isBuffer(r)) r = r.toString("utf8");
    if (typeof r === "string") { if (r.length > MAX_CORPO) return res.status(413).end(); r = JSON.parse(r); }
  } catch (e) { return res.status(400).end(); }
  if (!r || typeof r !== "object") return res.status(400).end();
  r = (r["csp-report"] && typeof r["csp-report"] === "object") ? r["csp-report"] : r;
  if (!r["document-uri"] && !r["violated-directive"] && !r["effective-directive"]) return res.status(400).end();
  const voce = (k) => String(r[k] || "").slice(0, 300);
  console.warn("csp", JSON.stringify({ pagina: voce("document-uri"), regola: voce("violated-directive") || voce("effective-directive"), bloccato: voce("blocked-uri"), riga: r["line-number"] || null }));
  return res.status(204).end();
}
