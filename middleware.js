/**
 * Nemesi 3.100: Word ed Excel (repository privati) si aprono da nemesiweb.it/app/word/ e /app/excel/
 * solo con il «biglietto» che l'area riservata dà dopo l'accesso con password e codice
 * (cookie nemesi_app, firmato con APP_SEGRETO da api/area/[azione].mjs, valido 12 ore).
 * Senza biglietto valido si torna alla pagina d'accesso dell'area.
 */
export const config = { matcher: ["/app/:path*"] };

const enc = new TextEncoder();

function b64url(buf) {
  let s = "";
  for (const b of new Uint8Array(buf)) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function valido(cookie, segreto) {
  if (!cookie || !segreto) return false;
  const m = /(?:^|;\s*)nemesi_app=(\d{10})\.([A-Za-z0-9_-]{43})(?:;|$)/.exec(cookie);
  if (!m || Number(m[1]) < Date.now() / 1000) return false;
  const k = await crypto.subtle.importKey("raw", enc.encode(segreto), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const firma = b64url(await crypto.subtle.sign("HMAC", k, enc.encode("app." + m[1])));
  // confronto a tempo costante
  let d = firma.length ^ m[2].length;
  for (let i = 0; i < firma.length; i++) d |= firma.charCodeAt(i) ^ m[2].charCodeAt(i % m[2].length);
  return d === 0;
}

export default async function middleware(request) {
  if (await valido(request.headers.get("cookie"), process.env.APP_SEGRETO)) {
    return new Response(null, { headers: { "x-middleware-next": "1" } }); // avanti: il file dell'app
  }
  return Response.redirect(new URL("/area-riservata.html", request.url), 307);
}
