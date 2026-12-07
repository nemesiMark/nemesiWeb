/**
 * Nemesi 4.05: segnalazioni delle regole della pagina (Content-Security-Policy-Report-Only in vercel.json).
 * Per ora le regole osservano soltanto: quando il browser vede qualcosa che le regole vieterebbero, lo dice qui
 * e la segnalazione finisce nei log di Vercel (progetto nemesiweb → Logs, cerca «csp»). Non blocca niente.
 */
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).end();
  try {
    const r = (req.body && (req.body["csp-report"] || req.body)) || {};
    const voce = (k) => String(r[k] || "").slice(0, 300);
    console.warn("csp", JSON.stringify({ pagina: voce("document-uri"), regola: voce("violated-directive") || voce("effective-directive"), bloccato: voce("blocked-uri"), riga: r["line-number"] || null }));
  } catch (e) { /* segnalazione illeggibile: niente */ }
  return res.status(204).end();
}
