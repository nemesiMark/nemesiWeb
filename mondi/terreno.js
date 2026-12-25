/* Terreno del Game Mode (dalla 4.97): vicino al suolo il mondo non è più una sfera liscia ma ha colline, crateri, dune, montagne, un cielo suo,
   la foschia all'orizzonte e le rocce. Si carica insieme a mondi/gioco.js, solo sul computer (WebGL 2 con texture in virgola mobile).
   Come funziona:
   - all'avvio la scheda grafica calcola una volta sola una mappa d'altezza per ogni mondo (FS_COTTURA; tipo 0..6) e la sua mappa delle pendenze;
     le altezze si leggono anche in JavaScript: il pilota cammina esattamente sulla forma che si vede (altezza() qui = altBic() negli shader);
   - il mondo vicino si disegna con una griglia ad anelli centrata sotto la camera, fitta vicino e larga lontano, al posto della sfera;
     i colori sono quelli di sempre (FS_PIANETA di mondi.js con il blocco TERRENO);
   - scendendo il rilievo cresce da 0 (la sfera vista dallo spazio) a tutto (F, fra 0,34 e 0,09 di quota).
   Misure in unità della scena: il pilota al suolo è alto 0,01. */
(function(){
'use strict';
window.TerrenoNemesi = function(api, gi){
var THREE = api.THREE, V3 = THREE.Vector3, R = api.renderer, T = api.T;
if (!api.SUOLO || !R.extensions.has('EXT_color_buffer_float')) return null;
var CORPI = gi.CORPI, SOLE = api.SOLE;
var QUOTA_ALTA = 0.34, QUOTA_BASSA = 0.09;   // il rilievo cresce scendendo fra queste due quote
function U(v){ return { value: v }; }
function clamp(x, a, b){ return x < a ? a : x > b ? b : x; }
function ss(a, b, x){ var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

/* per ogni mondo: tipo (la forma, in FS_COTTURA), W = punti della mappa, cielo (z = allo zenit, o = all'orizzonte, t = tramonto),
   velo = quanto copre le stelle allo zenit, neb = quanto è fitta la foschia, forza = quanto copre al massimo */
var DATI = {
  centro:    { tipo: 0, W: 2048, z: [0.008, 0.013, 0.009], o: [0.060, 0.085, 0.048], t: [0.30, 0.28, 0.10], velo: 0.10, neb: 2.2, forza: 0.72, roc: { a: [0.050, 0.053, 0.055], b: [0.145, 0.150, 0.152], alta: 0.72, spig: 0.7, luc: 0.10 } },
  portfolio: { tipo: 1, W: 2048, z: [0.20, 0.095, 0.052], o: [0.52, 0.29, 0.155], t: [0.90, 0.30, 0.10], velo: 0.74, neb: 4.6, forza: 0.92, roc: { a: [0.085, 0.028, 0.014], b: [0.215, 0.085, 0.040], alta: 0.55, spig: 0.8, luc: 0.05 } },
  studio:    { tipo: 2, W: 1024, z: [0.026, 0.092, 0.33], o: [0.17, 0.32, 0.58], t: [1.00, 0.40, 0.14], velo: 0.84, neb: 4.2, forza: 0.92, roc: { a: [0.085, 0.080, 0.070], b: [0.25, 0.235, 0.205], alta: 0.68, spig: 0.75, luc: 0.08 } },
  tool:      { tipo: 3, W: 1024, z: [0.004, 0.007, 0.006], o: [0.022, 0.034, 0.026], t: [0.16, 0.18, 0.09], velo: 0.05, neb: 1.4, forza: 0.55, roc: { a: [0.008, 0.009, 0.011], b: [0.030, 0.034, 0.038], alta: 1.35, spig: 1.0, luc: 0.9 } },
  contatti:  { tipo: 4, W: 1024, z: [0.022, 0.085, 0.150], o: [0.19, 0.33, 0.41], t: [0.80, 0.42, 0.38], velo: 0.50, neb: 3.6, forza: 0.88, roc: { a: [0.16, 0.38, 0.50], b: [0.56, 0.74, 0.82], alta: 1.15, spig: 1.0, luc: 0.6 } },
  area:      { tipo: 5, W: 1024, z: [0.040, 0.012, 0.007], o: [0.19, 0.055, 0.017], t: [0.60, 0.16, 0.035], velo: 0.66, neb: 4.6, forza: 0.85, roc: { a: [0.018, 0.014, 0.013], b: [0.075, 0.058, 0.050], alta: 0.80, spig: 0.95, luc: 0.12 } },
  bio:       { tipo: 6, W: 1024, z: [0.030, 0.018, 0.12], o: [0.15, 0.095, 0.30], t: [0.70, 0.22, 0.40], velo: 0.58, neb: 4.0, forza: 0.88, roc: { a: [0.060, 0.035, 0.16], b: [0.26, 0.17, 0.42], alta: 0.95, spig: 0.15, luc: 0.35 } }
};

/* Portfolio (dalla 4.99): il canyon dei lavori. Un percorso curvo scavato in un altopiano, con quattro slarghi: in ognuno sta il monumento di
   un lavoro (mondi/luoghi.js). VIA = punti del percorso [avanti, di lato, mezza larghezza] intorno al centro del canyon; POSTI = gli slarghi.
   La latitudine è quella del sole: qui il sole non scende mai sotto l'orizzonte */
var CANYON = (function(){
  var la = 0.80, lo = 0.9, C = new V3(Math.cos(la) * Math.cos(lo), Math.sin(la), Math.cos(la) * Math.sin(lo)), E = new V3(-Math.sin(lo), 0, Math.cos(lo)), N = new V3().crossVectors(E, C);
  var VIA = [[-0.40, -0.030, 0.036], [-0.33, 0.004, 0.030], [-0.255, 0.035, 0.060], [-0.170, 0.000, 0.027], [-0.085, -0.042, 0.060], [0, 0, 0.026], [0.085, 0.042, 0.062], [0.170, 0.000, 0.027], [0.255, -0.035, 0.060], [0.33, -0.004, 0.030], [0.40, 0.030, 0.036]], POSTI = [2, 4, 6, 8];
  function dir(x, y){ var a = x / 0.5, b = y / 0.5; return new V3().addScaledVector(C, Math.cos(a) * Math.cos(b)).addScaledVector(E, Math.sin(a) * Math.cos(b)).addScaledVector(N, Math.sin(b)); }
  function cr(a, b, c, d, t){ return 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t); }
  var punti = [], n = VIA.length - 1;
  for (var i = 0; i <= 32; i++){ var u = i / 32 * n, k = Math.min(n - 1, Math.floor(u)), t = u - k, a = VIA[Math.max(0, k - 1)], b = VIA[k], c = VIA[k + 1], d = VIA[Math.min(n, k + 2)], q = dir(cr(a[0], b[0], c[0], d[0], t), cr(a[1], b[1], c[1], d[1], t));
    punti.push(new THREE.Vector4(q.x, q.y, q.z, cr(a[2], b[2], c[2], d[2], t))); }
  /* per ogni posto: direzione e verso da cui si arriva seguendo il canyon dall'inizio */
  return { punti: punti, centro: C, posti: POSTI.map(function(k){ var p = VIA[k], q = VIA[k - 1], n = dir(p[0], p[1]), da = dir(q[0], q[1]).sub(n); return { n: n, da: da.addScaledVector(n, -da.dot(n)).normalize() }; }) };
})();

/* ════════════════════════════ GLSL comune ════════════════════════════ */
/* direzione ↔ coordinate della mappa: la stessa convenzione della sfera di Three (u = 0 verso -X, v = 0 al polo sud) */
var GLSL_ALT = [
  'uniform highp sampler2D tAlt;',
  'vec2 uvDi(vec3 n){ return vec2(fract(atan(n.z, -n.x) / 6.28318530718), 1.0 - acos(clamp(n.y, -1.0, 1.0)) / 3.14159265359); }',
  'vec4 cella(ivec2 q, ivec2 S){ if (q.y < 0){ q.y = -1 - q.y; q.x += S.x / 2; } else if (q.y >= S.y){ q.y = 2 * S.y - 1 - q.y; q.x += S.x / 2; } q.x = (q.x + 2 * S.x) % S.x; return texelFetch(tAlt, q, 0); }',
  /* lettura morbida (B-spline cubica, 16 punti): niente spigoli fra un punto e l'altro della mappa. Uguale ad altezza() in JavaScript */
  'float altBic(vec3 n){',
  '  ivec2 S = textureSize(tAlt, 0); vec2 p = uvDi(n) * vec2(S) - 0.5, b = floor(p), f = p - b; ivec2 i = ivec2(b);',
  '  vec2 g = 1.0 - f; vec2 w0 = g * g * g / 6.0, w1 = (4.0 - 6.0 * f * f + 3.0 * f * f * f) / 6.0, w3 = f * f * f / 6.0, w2 = 1.0 - w0 - w1 - w3;',
  '  float h = 0.0;',
  '  for (int y = 0; y < 4; y++){ float wy = y == 0 ? w0.y : y == 1 ? w1.y : y == 2 ? w2.y : w3.y;',
  '    h += wy * (cella(i + ivec2(-1, y - 1), S).r * w0.x + cella(i + ivec2(0, y - 1), S).r * w1.x + cella(i + ivec2(1, y - 1), S).r * w2.x + cella(i + ivec2(2, y - 1), S).r * w3.x); }',
  '  return h; }',
  'float altBil(vec3 n){ ivec2 S = textureSize(tAlt, 0); vec2 p = uvDi(n) * vec2(S) - 0.5, b = floor(p), f = p - b; ivec2 i = ivec2(b);',
  '  return mix(mix(cella(i, S).r, cella(i + ivec2(1, 0), S).r, f.x), mix(cella(i + ivec2(0, 1), S).r, cella(i + ivec2(1, 1), S).r, f.x), f.y); }'
].join('\n');
/* coni dei vulcani (solo lava): le stesse formule di altoLavaLocale() in gioco.js, in raggi del mondo */
var GLSL_CONI = [
  '#ifdef LAVA',
  'uniform vec4 uBocche[6]; uniform vec4 uConi[6];',
  'float coni(vec3 n){ float h = 0.0;',
  '  for (int k = 0; k < 6; k++){ float th = 2.0 * asin(min(length(n - uBocche[k].xyz) * 0.5, 1.0)), rk = uConi[k].x, rc = uBocche[k].w; if (th >= rk) continue;',
  '    h = max(h, uConi[k].y * (th < rc ? (1.0 - rc / rk) * (0.72 + 0.28 * th / rc) : 1.0 - th / rk)); }',
  '  return h; }',
  '#else',
  'float coni(vec3 n){ return 0.0; }',
  '#endif'
].join('\n');
/* il cielo visto dal suolo: lo usano la cupola e la foschia, così le montagne lontane sfumano nello stesso colore.
   uSu = alto della camera, uTg = giorno (0..1), uNeb = densità della foschia, forza, velo allo zenit, quota della camera */
var GLSL_CIELO = [
  'uniform vec3 uSu; uniform vec3 uCz; uniform vec3 uCo; uniform vec3 uCt; uniform vec4 uNeb; uniform float uTf; uniform float uTg;',
  'vec4 cieloT(vec3 d){',
  '  float mu = max(dot(d, uSu), 0.0), s = dot(d, uSole), e = dot(uSole, uSu), oriz = exp(-mu * 4.6), verso = 0.5 + 0.5 * s;',
  '  float tram = exp(-e * e * 16.0);',
  '  vec3 c = mix(uCz, uCo, oriz) * uTg;',
  '  c = mix(c, uCt * (0.16 + 0.84 * verso * verso * verso), tram * (0.25 * oriz + 0.6 * exp(-mu * 9.0)) * (0.35 + 0.65 * verso));',
  '  float sp = max(s, 0.0); c += mix(uCo, vec3(1.0), 0.35) * (pow(sp, 7.0) * 0.16 + pow(sp, 70.0) * 0.45) * smoothstep(-0.12, 0.12, e) * uNeb.y;',
  '  return vec4(c, mix(uNeb.z, uNeb.y, oriz) * (0.10 + 0.90 * max(uTg, tram * 0.7)));',
  '}'
].join('\n');

/* ════════════════════════════ cottura: la forma dei mondi ════════════════════════════
   esce: r = altezza (unità della scena, da 0 in su), g = quante rocce (0..1), b = maschera (lava: dove è incandescente; Studio e Bio: mare) */
var VS_QUADRO = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
var FS_COTTURA = [
  'varying vec2 vUv; uniform int uTipo; uniform float uR; uniform sampler2D tL; uniform sampler2D tM; uniform vec4 uPiani[16]; uniform vec4 uVia[33];',
  'uniform vec4 uBocche[6]; uniform vec4 uConi[6];',
  'uvec3 pcg(uvec3 v){ v = v * 1664525u + 1013904223u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; v ^= v >> 16u; v.x += v.y * v.z; v.y += v.z * v.x; v.z += v.x * v.y; return v; }',
  'vec3 caso(ivec3 i){ return vec3(pcg(uvec3(i + 20000)) >> 8u) / 16777216.0; }',
  'float an(ivec3 i, ivec3 o, vec3 f){ return dot(caso(i + o) * 2.0 - 1.0, f - vec3(o)); }',
  'float rum(vec3 p){ ivec3 i = ivec3(floor(p)); vec3 f = fract(p), u = f * f * f * (f * (f * 6.0 - 15.0) + 10.0);',
  '  return mix(mix(mix(an(i, ivec3(0), f), an(i, ivec3(1, 0, 0), f), u.x), mix(an(i, ivec3(0, 1, 0), f), an(i, ivec3(1, 1, 0), f), u.x), u.y),',
  '    mix(mix(an(i, ivec3(0, 0, 1), f), an(i, ivec3(1, 0, 1), f), u.x), mix(an(i, ivec3(0, 1, 1), f), an(i, ivec3(1), f), u.x), u.y), u.z) * 1.5; }',
  'const mat3 RO = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);',
  'float fb(vec3 p, int n){ float a = 0.5, s = 0.0; for (int k = 0; k < n; k++){ s += a * rum(p); p = RO * p * 2.03 + 7.1; a *= 0.5; } return s; }',
  'float cresta(vec3 p, int n){ float a = 0.5, s = 0.0, w = 1.0; for (int k = 0; k < n; k++){ float v = 1.0 - abs(rum(p)) * 1.7; v = max(v, 0.0); v *= v * w; w = clamp(v * 1.6, 0.0, 1.0); s += a * v; p = RO * p * 2.07 + 3.7; a *= 0.5; } return s; }',
  'float smin(float a, float b, float k){ float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }',
  /* celle: distanza dalla più vicina (x), dalla seconda (y), numero della cella (z) */
  'vec3 celle(vec3 q, int seme){ ivec3 b = ivec3(floor(q)); float d1 = 9.0, d2 = 9.0, id = 0.0;',
  '  for (int z = -1; z < 2; z++) for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++){ ivec3 o = b + ivec3(x, y, z); vec3 r = caso(o + seme); float d = length(vec3(o) + 0.1 + 0.8 * r - q);',
  '    if (d < d1){ d2 = d1; d1 = d; id = fract(r.x * 91.7 + r.y * 37.3); } else if (d < d2) d2 = d; }',
  '  return vec3(d1, d2, id); }',
  /* crateri: conca, fondo quasi piatto e orlo rialzato. c = grandezza della cella, quanti = 0..1; orlo cresce dove c'è materiale buttato fuori */
  'float crateri(vec3 P, float c, float quanti, int seme, inout float orlo){ ivec3 b = ivec3(floor(P / c)); float h = 0.0;',
  '  for (int z = -1; z < 2; z++) for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++){ ivec3 o = b + ivec3(x, y, z); vec3 r = caso(o + seme), r2 = caso(o + seme + 57);',
  '    if (r2.x > quanti) continue; vec3 k = (vec3(o) + r) * c; float l = length(k); if (abs(l - uR) > 0.5 * c) continue; k *= uR / l;',
  '    float Rc = c * mix(0.15, 0.40, r2.y * r2.y), t = length(P - k) / Rc; if (t > 1.7) continue;',
  '    float conca = max(t * t - 1.0, -0.78 + 0.12 * t), bordo = 0.42 * pow(min(t - 1.6, 0.0), 2.0);',
  '    h += smin(conca, bordo, 0.16) * Rc * 0.26 * smoothstep(1.7, 1.4, t); orlo += smoothstep(0.7, 1.05, t) * smoothstep(1.7, 1.1, t); }',
  '  return h; }',
  'void main(){',
  '  float th = (1.0 - vUv.y) * 3.14159265359, ph = vUv.x * 6.28318530718; vec3 n = vec3(-cos(ph) * sin(th), cos(th), sin(ph) * sin(th)), P = n * uR;',
  '  float h = 0.0, g = 0.0, m = 0.0;',
  '  float via = 1.0; for (int i = 0; i < 16; i++) if (uPiani[i].w > 0.0) via = min(via, smoothstep(uPiani[i].w * 0.35, uPiani[i].w, length(P - uPiani[i].xyz * uR)));',   // posti da lasciare piani
  '  if (uTipo == 0){',   // Nemesi: regolite con colline larghe, crateri di tre misure, canyon dove corrono le crepe accese
  '    float orlo = 0.0; float col = fb(P * 3.1, 5);',
  '    h = 0.030 + 0.050 * col + 0.010 * cresta(P * 6.0 + 4.0, 4) * smoothstep(0.0, 0.35, col);',
  '    h += crateri(P, 0.34, 0.75, 11, orlo) + crateri(P, 0.13, 0.62, 23, orlo) + crateri(P, 0.05, 0.55, 37, orlo) * 0.9;',
  '    float e = textureLod(tL, vUv, 2.0).r * 0.6 + textureLod(tL, vUv, 3.5).r * 0.6; h -= 0.018 * smoothstep(0.10, 0.55, e);',
  '    h += 0.0022 * fb(P * 34.0, 3); g = clamp(0.30 + 0.9 * fb(P * 9.0 + 2.0, 3) + 0.5 * min(orlo, 1.0), 0.05, 1.0) * (1.0 - smoothstep(0.2, 0.6, e));',
  '  } else if (uTipo == 1){',   // Portfolio: deserto di rame, colline larghe e dune con un lato dolce e uno ripido
  '    float lar = fb(P * 4.5, 3), fase = P.y * 11.0 + 1.5 * fb(P * 5.0 + 3.0, 3) + 0.25 * fb(P * 17.0, 2), t = fract(fase);',
  '    float duna = t < 0.72 ? smoothstep(0.0, 0.72, t) : 1.0 - smoothstep(0.72, 1.0, t); float forte = smoothstep(-0.30, 0.25, fb(P * 6.0 + 9.0, 2));',
  '    h = 0.016 + 0.034 * lar + 0.0125 * duna * (0.25 + 0.75 * forte) + 0.0012 * fb(P * 40.0, 2);',
  '    float mesa = smoothstep(0.24, 0.30, fb(P * 5.3 + 21.0, 4)); h += mesa * (0.020 + 0.004 * fb(P * 22.0, 3)); g = 0.05 + 0.55 * mesa * (1.0 - 0.6 * smoothstep(0.30, 0.40, fb(P * 5.3 + 21.0, 4))) + 0.12 * smoothstep(0.1, 0.4, fb(P * 14.0, 2));',
  /* il canyon (dalla 4.99): dc = distanza dal bordo del fondo (negativa dentro), s = dove si è lungo il percorso, libero = 0 alle due bocche */
  '    float dc = 9.0, s = 0.0; for (int i = 0; i < 32; i++){ vec3 a = uVia[i].xyz * uR, ba = uVia[i + 1].xyz * uR - a, pa = P - a; float k = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0), d = length(pa - ba * k) - mix(uVia[i].w, uVia[i + 1].w, k); if (d < dc){ dc = d; s = (float(i) + k) / 32.0; } }',
  '    if (dc < 0.24){ float libero = smoothstep(0.0, 0.14, s) * smoothstep(1.0, 0.86, s), dm = dc + (0.024 * fb(P * 13.0 + 5.0, 3) + 0.010 * fb(P * 46.0 + 2.0, 3)) * mix(0.3, 1.0, via) - 0.016 * smoothstep(0.55, 0.85, cresta(P * 12.0 + 8.0, 3)) * via;',
  '      float q = clamp(dm / 0.031, 0.0, 1.0) * 3.0, f = fract(q), pr = (floor(q) + mix(f * 0.26, 1.0, smoothstep(0.40, 0.84, f))) / 3.0;',   // parete a tre gradini: cengia, strapiombo, cengia
  '      float fondo = 0.0045 + (0.0030 * fb(P * 24.0 + 3.0, 3) + 0.0055 * smoothstep(-0.022, 0.0, dm)) * via, cima = 0.053 + 0.020 * fb(P * 7.0 + 13.0, 3) + 0.005 * duna;',
  '      cima = mix(h, cima, smoothstep(0.17, 0.06, dc)); h = mix(h, mix(fondo, cima, pr), libero);',
  '      float piedi = smoothstep(-0.024, -0.004, dm) * (1.0 - smoothstep(-0.002, 0.004, dm)), cresta1 = smoothstep(0.034, 0.042, dm);',
  '      g = mix(g, (0.05 + 0.60 * piedi) * (1.0 - smoothstep(0.0, 0.004, dm)) + 0.22 * cresta1, libero * smoothstep(0.12, 0.05, dc)) * via; m = libero * smoothstep(0.06, 0.03, dc); }',
  '  } else if (uTipo == 2){',   // Studio: la Terra, montagne lontane dalle coste, mare piatto
  '    float ma = textureLod(tM, vUv, 1.0).r, mb = textureLod(tM, vUv, 3.2).r; float costa = smoothstep(0.62, 0.05, mb), terra = 1.0 - smoothstep(0.35, 0.65, ma);',
  '    float zona = smoothstep(-0.12, 0.30, fb(P * 4.2 + 5.0, 3)), mon = cresta(P * 8.5, 6);',
  '    h = terra * 0.0009 + costa * (0.0075 + 0.013 * fb(P * 9.0, 4) + 0.052 * mon * mon * (0.30 + 1.15 * zona)); h = max(h, 0.0) * terra * via + 0.0004 * terra; m = 1.0 - terra;',
  '    g = terra * costa * clamp(0.12 + 0.55 * mon * zona + 0.35 * fb(P * 16.0, 2), 0.0, 0.9);',
  '  } else if (uTipo == 3){',   // Tool: terrazze di vetro nero e lame che escono dal suolo
  '    float b = 0.5 + fb(P * 6.5, 4) * 1.1, gr = 5.0, q = b * gr, s = floor(q), f = q - s; h = 0.026 * (s + smoothstep(0.78, 1.0, f)) / gr + 0.0022 * b;',
  '    vec3 c = celle(P * 17.0, 5); h += step(0.74, c.z) * 0.013 * smoothstep(0.42, 0.10, c.x) * (0.5 + 0.5 * c.z); g = 0.20 + 0.45 * smoothstep(0.6, 0.95, f);',
  '  } else if (uTipo == 4){',   // Contatti: distese di neve, creste di ghiaccio, crepacci lungo le crepe accese; piano intorno ai geyser
  '    float z = smoothstep(-0.05, 0.30, fb(P * 5.0 + 11.0, 3)), cr = cresta(P * 10.0 + 2.0, 5); float e = textureLod(tL, vUv, 1.5).r;',
  '    h = 0.013 + 0.026 * fb(P * 5.0, 4) + 0.034 * cr * cr * z + 0.0016 * rum(vec3(P.x * 60.0 + P.y * 22.0, P.y * 95.0, P.z * 60.0));',
  '    h = mix(0.004, h, via) - 0.007 * smoothstep(0.25, 0.7, e) * via; g = via * clamp(0.10 + 0.65 * z * cr + 0.25 * fb(P * 15.0, 2), 0.0, 0.9);',
  '  } else if (uTipo == 5){',   // Area riservata: placche di basalto a quote diverse, più basse dove la lava è scoperta; lisce sui fianchi dei coni
  '    float e = max(textureLod(tL, vUv, 0.0).r, textureLod(tM, vUv, 0.0).r * 0.8), eb = textureLod(tL, vUv, 2.0).r; vec3 w = P + 0.010 * vec3(fb(P * 24.0, 2), fb(P * 24.0 + 5.0, 2), fb(P * 24.0 + 9.0, 2)), c = celle(w * 21.0, 7);',
  '    float lib = 1.0; for (int k = 0; k < 6; k++){ float t = 2.0 * asin(min(length(n - uBocche[k].xyz) * 0.5, 1.0)); lib = min(lib, smoothstep(uConi[k].x * 0.85, uConi[k].x * 1.25, t)); }',
  '    float pia = smoothstep(0.02, 0.16, c.y - c.x); h = lib * (pia * (0.0015 + 0.0085 * c.z * c.z) + 0.010 * (0.5 + fb(P * 7.0, 4))) + 0.0012 * (0.5 + fb(P * 45.0, 2));',
  '    h *= 1.0 - 0.75 * smoothstep(0.18, 0.5, eb); m = smoothstep(0.34, 0.52, e); g = (1.0 - smoothstep(0.1, 0.35, eb)) * (0.25 + 0.55 * smoothstep(-0.1, 0.3, fb(P * 12.0, 2)));',
  '  } else {',   // Bio: cupole morbide come coralli, mare piatto
  '    float ma = textureLod(tM, vUv, 1.0).g, terra = 1.0 - smoothstep(0.25, 0.75, ma), mb = 1.0 - smoothstep(0.1, 0.8, textureLod(tM, vUv, 3.0).g); vec3 c = celle(P * 13.0, 9), c2 = celle(P * 34.0, 13);',
  '    float cu = sqrt(max(1.0 - pow(c.x / 0.62, 2.0), 0.0)), cu2 = sqrt(max(1.0 - pow(c2.x / 0.60, 2.0), 0.0));',
  '    h = terra * (0.0010 + mb * (0.012 * (0.55 + fb(P * 5.5, 3)) + 0.020 * cu * smoothstep(0.35, 0.6, c.z) + 0.0045 * cu2 * smoothstep(0.3, 0.6, c2.z))); m = 1.0 - terra; g = terra * mb * (0.15 + 0.4 * c.z);',
  '  }',
  '  gl_FragColor = vec4(max(h, 0.0), clamp(g, 0.0, 1.0), clamp(m, 0.0, 1.0), 1.0);',
  '}'
].join('\n');
/* pendenze: rgb = quanto sale il suolo (dislivello diviso distanza) nel riferimento del mondo, a = quanto è aperto il punto (1 = in cima, basso = in fondo a una valle) */
var FS_PENDENZE = [
  'varying vec2 vUv; uniform float uR;', GLSL_ALT,
  'void main(){',
  '  float th = (1.0 - vUv.y) * 3.14159265359, ph = vUv.x * 6.28318530718; vec3 n = vec3(-cos(ph) * sin(th), cos(th), sin(ph) * sin(th));',
  '  vec3 a = normalize(vec3(sin(ph), 0.0, cos(ph))), b = cross(n, a); float e = 3.14159265 / float(textureSize(tAlt, 0).y) * 0.6;',
  '  float ga = altBic(normalize(n + a * e)) - altBic(normalize(n - a * e)), gb = altBic(normalize(n + b * e)) - altBic(normalize(n - b * e));',
  '  float h = altBic(n), s1 = 0.0, s2 = 0.0; for (int i = 0; i < 8; i++){ float t = float(i) * 0.785398; vec3 d = a * cos(t) + b * sin(t); s1 += altBil(normalize(n + d * 0.010 / uR)); s2 += altBil(normalize(n + d * 0.030 / uR)); }',
  '  float ao = clamp(1.0 + (h - s1 / 8.0) / 0.010 * 0.9, 0.25, 1.15) * clamp(1.0 + (h - s2 / 8.0) / 0.030 * 1.1, 0.35, 1.15);',
  '  gl_FragColor = vec4((a * ga + b * gb) / (2.0 * e * uR), clamp(ao, 0.12, 1.2));',
  '}'
].join('\n');

/* 5.00: a passi, un mondo per volta («uno»), così la pagina resta viva; «forme» sono i due disegni da dare prima a api.preparaShader() */
function cuoci(){
  var q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), sc = new THREE.Scene(), cam = new THREE.Camera(); q.frustumCulled = false; sc.add(q);
  var vuota = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); vuota.needsUpdate = true;
  var la = api.MONDI.area.mat.uniforms, piani = []; for (var i = 0; i < 16; i++) piani.push(new THREE.Vector4());
  var mc = new THREE.ShaderMaterial({ vertexShader: VS_QUADRO, fragmentShader: FS_COTTURA, depthTest: false, depthWrite: false,
    uniforms: { uTipo: U(0), uR: U(1), tL: U(vuota), tM: U(vuota), uPiani: U(piani), uVia: U(CANYON.punti), uBocche: la.uBocche, uConi: la.uConi } });
  var mp = new THREE.ShaderMaterial({ vertexShader: VS_QUADRO, fragmentShader: FS_PENDENZE, depthTest: false, depthWrite: false, uniforms: { tAlt: U(null), uR: U(1) } });
  return { forme: [new THREE.Mesh(q.geometry, mc), new THREE.Mesh(q.geometry, mp)], uno: function(c){
    var D = DATI[c.id], W = D.W, H = W / 2, u = c.mat.uniforms, prima = R.getRenderTarget();
    var rt = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, format: THREE.RGBAFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: false, generateMipmaps: false });
    piani.forEach(function(p){ p.set(0, 0, 0, 0); });
    if (c.id === 'studio'){ var b = api.MONDI.studio.bologna; piani[0].set(b.x, b.y, b.z, 0.10); }
    if (c.id === 'portfolio') CANYON.posti.forEach(function(o, i){ piani[i].set(o.n.x, o.n.y, o.n.z, 0.050); });
    if (c.id === 'contatti') api.BOCCHE.slice(0, 16).forEach(function(b, i){ tv.fromArray(b).normalize(); piani[i].set(tv.x, tv.y, tv.z, 0.09); });
    mc.uniforms.uTipo.value = D.tipo; mc.uniforms.uR.value = c.r; mc.uniforms.tL.value = u.tLuce.value || vuota; mc.uniforms.tM.value = u.tMare.value || vuota; mc.uniformsNeedUpdate = true;
    q.material = mc; R.setRenderTarget(rt); R.render(sc, cam);
    var px = new Float32Array(W * H * 4); R.readRenderTargetPixels(rt, 0, 0, W, H, px);
    var alt = new Float32Array(W * H), roc = new Uint8Array(W * H), mas = new Uint8Array(W * H), mx = 0;
    for (var i = 0, n = W * H; i < n; i++){ var h = px[i * 4]; alt[i] = h; if (h > mx) mx = h; roc[i] = px[i * 4 + 1] * 255; mas[i] = px[i * 4 + 2] * 255; }
    var rp = new THREE.WebGLRenderTarget(W, H, { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter,
      wrapS: THREE.RepeatWrapping, wrapT: THREE.ClampToEdgeWrapping, anisotropy: Math.min(8, R.capabilities.getMaxAnisotropy()), depthBuffer: false, generateMipmaps: true });
    mp.uniforms.tAlt.value = rt.texture; mp.uniforms.uR.value = c.r; mp.uniformsNeedUpdate = true; q.material = mp; R.setRenderTarget(rp); R.render(sc, cam);
    c.terr = { W: W, H: H, alt: alt, roc: roc, mas: mas, max: mx, tAlt: rt.texture, tPend: rp.texture, D: D }; R.setRenderTarget(prima);
  }, fine: function(){ mc.dispose(); mp.dispose(); q.geometry.dispose(); } };
}

/* ════════════════════════════ lettura in JavaScript ════════════════════════════ */
var tv = new V3(), tv2 = new V3(), PI2 = Math.PI * 2;
function punto(t, x, y){ var W = t.W, H = t.H; if (y < 0){ y = -1 - y; x += W >> 1; } else if (y >= H){ y = 2 * H - 1 - y; x += W >> 1; } return y * W + (x + 2 * W) % W; }
/* altezza del rilievo (tutto: senza F) nella direzione locale (x, y, z), lunga 1 */
function altezza(c, x, y, z){
  var t = c.terr, a = t.alt, u = Math.atan2(z, -x) / PI2; u -= Math.floor(u);
  var px = u * t.W - 0.5, py = (1 - Math.acos(clamp(y, -1, 1)) / Math.PI) * t.H - 0.5, ix = Math.floor(px), iy = Math.floor(py), f = px - ix, g = 1 - f, h = 0;
  var x0 = g * g * g / 6, x1 = (4 - 6 * f * f + 3 * f * f * f) / 6, x3 = f * f * f / 6, x2 = 1 - x0 - x1 - x3; f = py - iy; g = 1 - f;
  var y0 = g * g * g / 6, y1 = (4 - 6 * f * f + 3 * f * f * f) / 6, y3 = f * f * f / 6, y2 = 1 - y0 - y1 - y3;
  for (var j = 0; j < 4; j++) h += (j === 0 ? y0 : j === 1 ? y1 : j === 2 ? y2 : y3) *
    (a[punto(t, ix - 1, iy + j - 1)] * x0 + a[punto(t, ix, iy + j - 1)] * x1 + a[punto(t, ix + 1, iy + j - 1)] * x2 + a[punto(t, ix + 2, iy + j - 1)] * x3);
  return h;
}
function leggi(c, m, x, y, z){ var t = c.terr, u = Math.atan2(z, -x) / PI2; u -= Math.floor(u);
  return m[punto(t, Math.floor(u * t.W), Math.min(t.H - 1, Math.floor((1 - Math.acos(clamp(y, -1, 1)) / Math.PI) * t.H)))] / 255; }

/* ════════════════════════════ griglia ad anelli sotto la camera ════════════════════════════ */
var ANELLI = 200, SPICCHI = 384;
var geo = (function(){
  var p = new Float32Array((ANELLI + 1) * SPICCHI * 3), ix = new Uint32Array(ANELLI * SPICCHI * 12), k = 0, i, j;
  for (i = 0; i <= ANELLI; i++) for (j = 0; j < SPICCHI; j++){ p[k++] = i / ANELLI; p[k++] = j / SPICCHI * PI2; p[k++] = 0; }
  /* triangoli spicchio per spicchio e due giri di seguito: così un ventaglio qualunque è un pezzo solo dell'elenco (soloVisibili) */
  for (j = 0, k = 0; j < SPICCHI * 2; j++) for (i = 0; i < ANELLI; i++){ var a = i * SPICCHI + j % SPICCHI, b = i * SPICCHI + (j + 1) % SPICCHI, c = a + SPICCHI, d = b + SPICCHI; ix[k++] = a; ix[k++] = c; ix[k++] = b; ix[k++] = b; ix[k++] = c; ix[k++] = d; }
  var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setIndex(new THREE.BufferAttribute(ix, 1)); return g;
})();
/* uniformi comuni a tutti i mondi: ce n'è uno solo attivo per volta */
var u = { tAlt: U(null), tPend: U(null), uTh: U(0), uTf: U(0), uTg: U(1), uGc: U(new V3(0, 1, 0)), uGx: U(new V3(1, 0, 0)), uGy: U(new V3(0, 0, 1)), uGs: U(new THREE.Vector2()), uSoleL: U(new V3()),
  uSu: U(new V3(0, 1, 0)), uCz: U(new V3()), uCo: U(new V3()), uCt: U(new V3()), uNeb: U(new THREE.Vector4()),
  tRoO: U(null), uRoO: U(new THREE.Vector4()), uRoX: U(new V3()), uRoY: U(new V3()),
  tMoO: U(null), uMoO: U([0, 1, 2, 3].map(function(){ return new THREE.Vector4(); })), uMoN: U(0), uMoX: U(new V3()), uMoY: U(new V3()) };
var VS_TERRENO = [
  'uniform float uTh; uniform float uDetR; uniform vec3 uGc; uniform vec3 uGx; uniform vec3 uGy; uniform vec2 uGs; uniform vec3 uSoleL;',
  '#ifdef ALTO', 'uniform sampler2D tAlto; uniform float uAlto;', '#endif',
  'varying vec3 vPw; varying vec3 vNw; varying vec3 vLo; varying float vOmbT; varying float vAltT;', GLSL_ALT, GLSL_CONI,
  'void main(){',
  '  float s = uGs.x * (exp(uGs.y * position.x) - 1.0) / uDetR; vec3 n = normalize(cos(s) * uGc + sin(s) * (cos(position.y) * uGx + sin(position.y) * uGy));',
  '  float co = coni(n);',
  '#ifdef ALTO',
  '  co = mix(textureLod(tAlto, uvDi(n), 0.0).r * uAlto, co, clamp(uTh * 5.0, 0.0, 1.0));',   // da lontano la stessa forma della sfera, così il cambio non si vede
  '#endif',
  '  vAltT = altBic(n); float h = vAltT * uTh / uDetR + co; vLo = n; vNw = normalize(mat3(modelMatrix) * n);',
  '  vec4 pw = modelMatrix * vec4(n * (1.0 + h), 1.0); vPw = pw.xyz; gl_Position = projectionMatrix * viewMatrix * pw;',
  /* ombra delle colline: si cammina verso il sole e si guarda se il suolo passa sopra il raggio (il bordo è più morbido lontano) */
  '  vOmbT = 1.0; if (dot(n, uSoleL) > -0.25 && uTh > 0.01){ vec3 p0 = n * (1.0 + h + 0.0006 / uDetR); float t = 0.0035 / uDetR;',
  '    for (int i = 0; i < 9; i++){ vec3 q = p0 + uSoleL * t; float l = length(q); vec3 m = q / l; float su = altBil(m) * uTh / uDetR + coni(m) - (l - 1.0), w = t * 0.07 + 0.0003; vOmbT = min(vOmbT, 1.0 - smoothstep(-w, w, su)); t *= 1.62; } }',
  '}'
].join('\n');
var GLSL_ARIA = [
  /* la luce che arriva dal cielo intero, non solo dal sole: le ombre prendono il colore del cielo */
  'vec3 luceCielo(vec3 N, vec3 Ng, float ndl){ float g = smoothstep(-0.12, 0.25, ndl), su = 0.5 + 0.5 * dot(N, Ng);',
  '  return (uCz * 1.0 + uCo * 0.42) * su * g + uCo * 0.12 * (1.0 - su) * g + vec3(0.036, 0.045, 0.062) * (1.0 - 0.8 * g) * su; }',
  'vec3 foschiaT(vec3 c, vec3 pw){',
  '  vec3 d = pw - cameraPosition; float l = length(d); d /= max(l, 1e-6); float hc = uNeb.w / 0.055, dh = (length(pw - uCentro) - uDetR) / 0.055 - hc;',
  '  float od = l * uNeb.x * exp(-max(hc, 0.0)) * (abs(dh) < 0.001 ? 1.0 : (1.0 - exp(-dh)) / dh);',   // aria più fitta in basso
  '  vec4 s = cieloT(normalize(d - uSu * min(dot(d, uSu), 0.0))); return mix(c, s.rgb, (1.0 - exp(-pow(od, 1.35))) * uNeb.y * uTf * (0.25 + 0.75 * s.a)); }'
].join('\n');
/* ombra delle rocce sul suolo e sulle altre rocce: la profondità vista dal sole intorno al pilota (creaRocce) */
var GLSL_OMBRA_ROCCE = [
  'uniform highp sampler2D tRoO; uniform vec4 uRoO; uniform vec3 uRoX; uniform vec3 uRoY;',
  'float ombraSassi(vec3 p, float bordo){ if (uRoO.w <= 0.0) return 1.0; vec3 r = (p - uRoO.xyz) / uRoO.w; vec3 q = vec3(dot(r, uRoX), dot(r, uRoY), -dot(r, uSole)) + 0.5; vec2 lim = abs(q.xy - 0.5); float f = smoothstep(0.5, 0.42, max(lim.x, lim.y)); if (f <= 0.0) return 1.0;',
  '  float giro = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), s = 0.0;',
  /* prima quattro letture larghe: se sono tutte uguali il punto è tutto al sole o tutto in ombra, e le altre sei non servono */
  '  for (int i = 0; i < 4; i++){ float a = float(i) * 1.570796 + giro; s += step(q.z - bordo, textureLod(tRoO, q.xy + vec2(cos(a), sin(a)) * (i < 2 ? 0.0021 : 0.0014), 0.0).r); }',
  '  if (s > 0.5 && s < 3.5){ for (int i = 0; i < 6; i++){ float a = float(i) * 2.399963 + giro + 0.6; s += step(q.z - bordo, textureLod(tRoO, q.xy + vec2(cos(a), sin(a)) * 0.0020 * sqrt((float(i) + 0.5) / 6.0), 0.0).r); } s *= 0.4; }',
  '  return mix(1.0, s * 0.25, f); }',
  /* ombra dei monumenti (mondi/luoghi.js): quattro riquadri in una mappa sola; uMoO = centro e lato, uMoN = quanti (0 = nessuno, si esce subito).
     Vicino al monumento il bordo è netto, lontano si allarga come col sole vero */
  'uniform highp sampler2D tMoO; uniform vec4 uMoO[4]; uniform float uMoN; uniform vec3 uMoX; uniform vec3 uMoY;',
  'float ombraLuoghi(vec3 p, float bordo){ if (uMoN < 0.5) return 1.0;',
  '  for (int i = 0; i < 4; i++){ if (float(i) >= uMoN) break; vec3 r = (p - uMoO[i].xyz) / uMoO[i].w; vec2 q = vec2(dot(r, uMoX), dot(r, uMoY)) + 0.5; if (max(abs(q.x - 0.5), abs(q.y - 0.5)) > 0.485) continue;',
  '    float zv = 0.5 - dot(r, uSole), z = min(zv, 0.9999) - bordo / uMoO[i].w; if (z < 0.0) return 1.0; vec2 o = vec2(float(i % 2), float(i / 2)); float giro = 6.2831853 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))), n = 0.0, m = 0.0;',
  '    for (int k = 0; k < 5; k++){ float a = float(k) * 2.399963 + giro, d = textureLod(tMoO, (o + q + vec2(cos(a), sin(a)) * 0.0065 * sqrt((float(k) + 0.5) / 5.0)) * 0.5, 0.0).r; if (d < z){ n += 1.0; m += d; } }',
  '    if (n < 0.5) return 1.0; float la = clamp((zv - m / n) * 0.022, 0.0010, 0.012), s = 0.0;',
  '    for (int k = 0; k < 10; k++){ float a = float(k) * 2.399963 + giro + 0.7; s += step(z, textureLod(tMoO, (o + q + vec2(cos(a), sin(a)) * la * sqrt((float(k) + 0.5) / 10.0)) * 0.5, 0.0).r); }',
  '    return s * 0.1; }',
  '  return 1.0; }',
  'float ombraRocce(vec3 p, float bordo){ float s = ombraSassi(p, bordo); return s > 0.0 ? s * ombraLuoghi(p, 0.0003) : 0.0; }'
].join('\n');
/* pezzo che entra nello shader dei mondi (FS_PIANETA, blocco TERRENO): coordinate, pendenza, foschia */
var FS_BLOCCO = [
  'uniform sampler2D tPend; uniform float uTh; uniform vec3 uGc; varying float vOmbT; varying float vAltT;', GLSL_CIELO, GLSL_OMBRA_ROCCE,
  /* la cucitura della mappa (u salta da 1 a 0) sta sempre dall'altra parte del mondo rispetto alla camera: qui non si vede mai */
  'vec2 uvTerreno(vec3 n){ float c = atan(uGc.z, -uGc.x) / 6.28318530718, d = atan(n.z, -n.x) / 6.28318530718 - c; return vec2(c + d - floor(d + 0.5), 1.0 - acos(clamp(n.y, -1.0, 1.0)) / 3.14159265359); }',
  /* sotto i piedi: una grana sette volte più fina di quelle di mondi.js, solo entro pochi passi (q = punto in unità della scena) */
  'void granaFine(vec3 q, float l, float v1, inout vec3 G, inout vec3 tinta){',
  '  float f = uTh * (1.0 - smoothstep(0.05, 0.30, l)); if (f < 0.002) return;',
  '  vec4 a = grana(tGrana, RB, q * 390.0), b = grana(tCelle, RC, q * 230.0); float w = clamp((a.a - 0.5) * 1.7 + 0.5, 0.0, 1.0), k = 0.5;',
  '#if defined(GAS)',
  '  float fr = q.y * 2900.0 + (v1 - 0.5) * 46.0 + (w - 0.5) * 3.0, lf = 1.0 - smoothstep(1.0, 3.0, fwidth(fr)); vec3 nord = vec3(0.0, 1.0, 0.0) - vLo * vLo.y;',   // increspature del vento
  '  G += nord * (cos(fr) + 0.3 * cos(fr * 2.0 + 0.6)) * 0.42 * lf * f; tinta *= 1.0 - 0.18 * lf * f * (0.5 - 0.5 * sin(fr)); k = 0.25;',
  '#elif defined(OSSIDIANA)',
  '  k = 0.10;',
  '#elif defined(GHIACCIO)',
  '  k = 0.30;',
  '#endif',
  '  G += (a.xyz * 0.9 + b.xyz * 0.45) * k * f; tinta *= 1.0 + (w - 0.5) * 0.9 * k * f; }',
  /* colore dei pendii: roccia scoperta dove è ripido, neve sulle cime della Terra, strati nelle pareti di Portfolio */
  'vec3 suoloT(vec3 a, float r){',
  '#if defined(TERRA)',
  '  float g = dot(a, vec3(0.3, 0.59, 0.11)); a = mix(a, g * vec3(1.10, 0.98, 0.86), r * 0.7 * uTh);',
  '  a = mix(a, vec3(0.80, 0.86, 0.94), smoothstep(0.030, 0.042, vAltT) * (1.0 - r * 0.8) * uTh);',
  '#elif defined(GAS)',
  /* strati: l'altezza (un po' mossa) si legge nel rumore come in un carotaggio; bande larghe rosso cupo, ocra e crema, con righe fini dentro */
  '  float h = vAltT + (texture(tGrana, vLo * 2.1).a - 0.5) * 0.007 + (texture(tGrana, vLo * 9.0).a - 0.5) * 0.0016; float s1 = texture(tGrana, vec3(h * 21.0, 0.37, 0.71)).a, s2 = texture(tGrana, vec3(h * 83.0, 0.13, 0.52)).a, s3 = texture(tGrana, vec3(h * 260.0, 0.81, 0.23)).a;',
  '  vec3 st = mix(vec3(0.200, 0.052, 0.026), vec3(0.480, 0.200, 0.078), smoothstep(0.34, 0.62, s1 * 0.65 + s2 * 0.35)); st = mix(st, vec3(0.700, 0.490, 0.310), smoothstep(0.585, 0.640, s2 * 0.7 + s1 * 0.3)); st *= 0.70 + 0.60 * s3;',
  '  a = mix(a, st * clamp(dot(a, vec3(0.3, 0.59, 0.11)) * 5.0, 0.6, 1.35), r * 0.88 * uTh);',
  '#elif defined(GHIACCIO)',
  '  a = mix(a, a * vec3(0.62, 0.86, 1.0), r * 0.7 * uTh);',
  '#elif !defined(OSSIDIANA)',
  '  a *= 1.0 - 0.22 * r * uTh;',
  '#endif',
  '  return a; }',
  GLSL_ARIA
].join('\n');

/* si disegna solo il ventaglio di spicchi che entra nello schermo: gli altri costavano tre quarti del lavoro senza vedersi.
   L'asse della griglia passa per la camera, quindi l'angolo di uno spicchio è l'angolo con cui la camera lo vede */
var vX = new V3(), vY = new V3(), vZ = new V3(), vD = new V3(), vInv = new THREE.Quaternion();
function soloVisibili(r, sc, cam){
  var e = cam.projectionMatrix.elements, th = 1 / e[0], tv = 1 / e[5], tutto = false, a0 = 0, mn = 0, mx = 0, i;
  vX.copy(u.uGx.value).transformDirection(this.matrixWorld); vY.copy(u.uGy.value).transformDirection(this.matrixWorld); vZ.copy(u.uGc.value).transformDirection(this.matrixWorld);
  vInv.setFromRotationMatrix(cam.matrixWorld);
  vD.copy(vZ).applyQuaternion(vInv.invert()); var z = Math.abs(vD.z); if (Math.abs(vD.x) < z * (th * 1.15 + 0.1) && Math.abs(vD.y) < z * (tv * 1.15 + 0.1)) tutto = true;   // si vede il punto sotto (o sopra) la camera
  vInv.invert();
  for (i = 0; i < 4 && !tutto; i++){ vD.set(i & 1 ? th : -th, i & 2 ? tv : -tv, -1).applyQuaternion(vInv); var a = Math.atan2(vD.dot(vY), vD.dot(vX)); if (!i) a0 = a; a -= a0; a -= Math.round(a / PI2) * PI2; mn = Math.min(mn, a); mx = Math.max(mx, a); }
  var n = Math.ceil((mx - mn + 0.4) / PI2 * SPICCHI) + 1; if (tutto || n >= SPICCHI){ geo.setDrawRange(0, ANELLI * SPICCHI * 6); return; }
  var s0 = Math.floor((a0 + mn - 0.2) / PI2 * SPICCHI); s0 -= Math.floor(s0 / SPICCHI) * SPICCHI; geo.setDrawRange(s0 * ANELLI * 6, n * ANELLI * 6);
}
var attivo = null, base = new V3(1, 0, 0), q1 = new THREE.Quaternion(), mesh = {};
function crea(c){
  var M = c.m || api.NEMESI, m0 = c.mat;
  var mat = new THREE.ShaderMaterial({ defines: Object.assign({ TERRENO: '' }, m0.defines), uniforms: Object.assign({}, m0.uniforms, u), vertexShader: VS_TERRENO,
    fragmentShader: m0.fragmentShader.replace('TERRENO_FUNZIONI', FS_BLOCCO) });
  var m = new THREE.Mesh(geo, mat); m.scale.setScalar(c.r); m.frustumCulled = false; m.visible = false; m.onBeforeRender = soloVisibili; M.sfera.parent.add(m); mesh[c.id] = m;
}

/* ════════════════════════════ cupola del cielo ════════════════════════════ */
var uC = Object.assign({ uSole: U(SOLE), uSoleCol: U(api.SOLE_COL), uRag: U(1), uNuv: U(0), tNuv: U(null), tGrana: U(gi.GRANA), uInv: U(new THREE.Matrix3()), uQc: U(new V3()), uRn: U(1), uNuvOff: api.MONDI.studio.mat.uniforms.uNuvOff, uDisco: U(1) }, u);
var cupola = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 32), new THREE.ShaderMaterial({
  uniforms: uC, side: THREE.BackSide, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
  vertexShader: 'uniform float uRag; varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * viewMatrix * vec4(cameraPosition + position * uRag, 1.0); }',
  fragmentShader: [
    'uniform vec3 uSole; uniform vec3 uSoleCol; uniform float uNuv; uniform sampler2D tNuv; uniform highp sampler3D tGrana; uniform mat3 uInv; uniform vec3 uQc; uniform float uRn; uniform float uNuvOff; uniform float uDisco; varying vec3 vD;', GLSL_CIELO,
    'void main(){ vec3 d = normalize(vD); vec4 s = cieloT(d); float al = s.a, sp = dot(d, uSole);',
    '  vec3 c = s.rgb + uSoleCol * (smoothstep(0.99955, 0.99975, sp) * 9.0 + pow(max(sp, 0.0), 900.0) * 1.2) * uDisco;',
    /* nuvole della Terra viste da sotto: dove lo sguardo incontra il loro guscio si legge la stessa mappa che si vede dallo spazio */
    '  if (uNuv > 0.01){ float b = dot(uQc, d), k = b * b - dot(uQc, uQc) + uRn * uRn; if (k > 0.0){ float t = -b + sqrt(k); vec3 q = uInv * ((uQc + d * t) / uRn);',
    '    vec2 uv = vec2(atan(q.z, -q.x) / 6.28318530718 + uNuvOff, 1.0 - acos(clamp(q.y, -1.0, 1.0)) / 3.14159265359);',
    '    float n1 = texture(tGrana, q * 1.7).a, n2 = texture(tGrana, q * 6.3).a, n3 = texture(tGrana, q * 19.0).a, n = n1 * 0.5 + n2 * 0.32 + n3 * 0.18; float nu = textureLod(tNuv, uv, 0.0).r * 0.75 + (n1 - 0.5) * 0.9 + 0.12;',
    '    nu = smoothstep(0.30, 0.95, nu + (n - 0.5) * 1.5) * exp(-t * 3.2) * smoothstep(0.0, 0.10, dot(d, uSu)) * uNuv;',
    '    vec3 cn = mix(vec3(0.95), uCo * 0.9, 0.35 + 0.4 * nu * (1.0 - n)) * (0.05 + 0.95 * uTg) + uSoleCol * pow(max(sp, 0.0), 12.0) * (1.0 - nu) * 0.5 * uTg; c = mix(c, cn, nu); al = max(al, nu); } }',
    '  gl_FragColor = vec4(c * uTf * al, al * uTf * mix(0.62, 1.0, smoothstep(0.25, 0.0, dot(d, uSu)))); }'
  ].join('\n')
}));
cupola.frustumCulled = false; cupola.renderOrder = 4.5; cupola.visible = false; api.scene.add(cupola);

/* ════════════════════════════ rocce ════════════════════════════
   massi, sassi e ghiaia intorno al pilota. Il posto di ognuna esce da un reticolo fisso del mondo e da numeri a caso sempre uguali: tornando
   nello stesso punto si ritrovano le stesse rocce. Quante ce ne sono lo dice la mappa (g in FS_COTTURA). Un solo programma per tutti i mondi */
var CLASSI = [   // s = passo del reticolo, R = fin dove si vedono, da..a = mezza larghezza, q = quante
  { s: 0.046, R: 0.40, da: 0.0042, a: 0.0130, q: 0.75 },
  { s: 0.0165, R: 0.150, da: 0.0012, a: 0.0044, q: 0.95 },
  { s: 0.0062, R: 0.054, da: 0.00035, a: 0.0012, q: 1.0 } ];
CLASSI.forEach(function(k){ k.lista = []; k.memo = new Map(); k.da0 = new V3(9, 9, 9); });
var MAXR = 900, FORME = 3, meshR = [], vicine = [], mondoR = null, rtR = null, camR = null, matRO = null, LATO_R = 0.26;
function caso4(i, j, k, s){   // quattro numeri 0..1 sempre uguali per la stessa cella
  var h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(k, 1440662683) + Math.imul(s, 1274126177)) | 0, o = [];
  for (var n = 0; n < 9; n++){ h = Math.imul(h ^ (h >>> 15), 2246822519) + 0x9E3779B9 | 0; h ^= h >>> 13; o.push((Math.imul(h, 3266489917) >>> 0) / 4294967296); }
  return o;
}
/* una roccia: una palla tagliata da piani a caso (facce piatte, spigoli consumati). La seconda copia dei punti (liscia) serve ai mondi morbidi */
function formaRoccia(seme, dett){
  var g0 = new THREE.IcosahedronGeometry(1, dett), p0 = g0.attributes.position, chiavi = {}, pos = [], ix = [], piani = [], i, j, v = new V3();
  for (i = 0; i < 15; i++){ var c = caso4(i, seme, 7, 3), z = c[0] * 2 - 1, a = c[1] * PI2, q = Math.sqrt(1 - z * z); piani.push([q * Math.cos(a), z, q * Math.sin(a), 0.62 + 0.30 * c[2]]); }
  for (i = 0; i < p0.count; i++){ v.fromBufferAttribute(p0, i).normalize(); var k = Math.round(v.x * 5000) + '_' + Math.round(v.y * 5000) + '_' + Math.round(v.z * 5000);
    if (chiavi[k] === undefined){ chiavi[k] = pos.length / 3; pos.push(v.x, v.y, v.z); } ix.push(chiavi[k]); }
  var lis = new Float32Array(pos), fac = new Float32Array(pos.length);
  for (i = 0; i < pos.length; i += 3){ var r = 1.05; for (j = 0; j < piani.length; j++){ var d = pos[i] * piani[j][0] + pos[i + 1] * piani[j][1] + pos[i + 2] * piani[j][2]; if (d > 0.05) r = Math.min(r, piani[j][3] / d); }
    fac[i] = pos[i] * r; fac[i + 1] = pos[i + 1] * r; fac[i + 2] = pos[i + 2] * r; }
  var g = new THREE.InstancedBufferGeometry(); g.setIndex(ix); g.setAttribute('position', new THREE.BufferAttribute(fac, 3)); g.computeVertexNormals(); g.setAttribute('liscia', new THREE.BufferAttribute(lis, 3)); g0.dispose();
  [['iA', 4], ['iQ', 4], ['iB', 4]].forEach(function(e){ var b = new THREE.InstancedBufferAttribute(new Float32Array(MAXR * e[1]), e[1]); b.setUsage(THREE.DynamicDrawUsage); g.setAttribute(e[0], b); });
  g.instanceCount = 0; return g;
}
/* iA = direzione dal centro e altezza del suolo, iQ = come è girata, iB = mezze larghezze (x = z, y), numero a caso, fin dove si vede */
var VS_ROCCE = [
  'attribute vec3 liscia; attribute vec4 iA; attribute vec4 iQ; attribute vec4 iB; uniform float uTh; uniform float uDetR; uniform vec3 uPl; uniform float uSpig; varying float vRb; varying vec3 vRp; varying vec3 vRn; varying vec3 vPw; varying vec3 vSu; varying float vRs;',
  '#ifndef OMBRA', 'uniform vec3 uSoleL; varying float vOmbT;', GLSL_ALT, '#endif',
  'vec3 giraQ(vec3 v, vec4 q){ return v + 2.0 * cross(q.xyz, cross(q.xyz, v) + q.w * v); }',
  'void main(){ vec3 c = iA.xyz * (uDetR + iA.w * uTh), sc = vec3(iB.x, iB.y, iB.x);',
  /* una roccia fuori dallo schermo si salta subito, prima dei conti lunghi */
  '#ifndef OMBRA', '  { vec4 k = projectionMatrix * viewMatrix * modelMatrix * vec4(c, 1.0); float m = max(iB.x, iB.y) * 4.0; if (k.w < -m || max(abs(k.x) - k.w, abs(k.y) - k.w) > m){ gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } }', '#endif',
  'float lon = length(c - uPl), sp = smoothstep(iB.w, iB.w * 0.72, lon) * smoothstep(0.55, 0.95, uTh);',
  '  vec3 f = mix(liscia, position, uSpig), nf = normalize(mix(liscia, normal, uSpig) / vec3(1.0, iB.y / iB.x, 1.0));',
  '  vec3 q = giraQ(f * sc, iQ) * sp; vec3 p = c + q + iA.xyz * iB.y * (0.30 * sp); vRb = dot(q, iA.xyz) / iB.y; vRp = f * sc * 1.0; vRs = iB.z;',
  '  vRn = mat3(modelMatrix) * giraQ(nf, iQ); vSu = mat3(modelMatrix) * iA.xyz; vec4 pw = modelMatrix * vec4(p, 1.0); vPw = pw.xyz; gl_Position = projectionMatrix * viewMatrix * pw; if (sp <= 0.0) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);',
  '#ifndef OMBRA',
  '  vOmbT = 1.0; vec3 p0 = iA.xyz * (1.0 + (iA.w * uTh + iB.y + 0.0006) / uDetR); float t = 0.0035 / uDetR;',
  '  for (int i = 0; i < 9; i++){ vec3 k = p0 + uSoleL * t; float l = length(k), su = altBil(k / l) * uTh / uDetR - (l - 1.0), w = t * 0.07 + 0.0003; vOmbT = min(vOmbT, 1.0 - smoothstep(-w, w, su)); t *= 1.62; }',
  '#endif',
  '}'
].join('\n');
var FS_ROCCE = [
  'uniform vec3 uSole; uniform vec3 uSoleCol; uniform highp sampler3D tGrana; uniform vec3 uCentro; uniform float uDetR; uniform vec3 uRa; uniform vec3 uRb; uniform float uLuc; uniform vec4 uPil; uniform vec3 uPilCol; uniform float uK;',
  'varying float vRb; varying vec3 vRp; varying vec3 vRn; varying vec3 vPw; varying vec3 vSu; varying float vRs; varying float vOmbT;', GLSL_CIELO, GLSL_ARIA, GLSL_OMBRA_ROCCE,
  'void main(){ vec3 s = vec3(vRs * 7.0, vRs * 3.0, vRs * 11.0); vec4 a = texture(tGrana, vRp * 52.0 + s), b = texture(tGrana, vRp * 210.0 + s), c = texture(tGrana, vRp * 720.0 + s);',
  '  vec3 su = normalize(vSu), V = normalize(cameraPosition - vPw); vec3 N = normalize(vRn - (1.0 - 0.72 * uLuc) * ((a.xyz * 2.0 - 1.0) * 0.30 + (b.xyz * 2.0 - 1.0) * 0.34 + (c.xyz * 2.0 - 1.0) * 0.20));',
  '  float w = clamp((a.a * 0.5 + b.a * 0.3 + c.a * 0.2 - 0.5) * 2.6 + 0.5, 0.0, 1.0); vec3 alb = mix(uRa, uRb, w) * (0.72 + 0.56 * vRs);',
  '  float sopra = smoothstep(0.45, 0.95, dot(N, su)); alb = mix(alb, uRb * 1.12, sopra * 0.45 * (0.4 + 0.6 * b.a));',   // polvere dove guarda in su
  '  float base = smoothstep(-0.32, 0.45, vRb), ndlG = dot(su, uSole); float luce = vOmbT * smoothstep(-0.06, 0.06, ndlG) * ombraRocce(vPw + N * 0.00035, 0.0022);',
  '  float dif = max(dot(N, uSole), 0.0) * luce; vec3 col = alb * dif * uSoleCol + alb * luceCielo(N, su, ndlG) * mix(0.25, 1.0, base);',
  '  vec3 R = reflect(-V, N); float fr = 0.04 + 0.96 * pow(1.0 - max(dot(N, V), 0.0), 5.0); col += uLuc * (uSoleCol * pow(max(dot(R, uSole), 0.0), 60.0) * luce * 0.9 + mix(uCz, uCo, exp(-max(dot(R, su), 0.0) * 3.0)) * fr * step(0.0, dot(R, su)) * uTg) * mix(0.3, 1.0, base);',
  '  if (uPil.w > 0.001){ vec3 dl = (uPil.xyz - vPw) / uK; float d2 = dot(dl, dl); col += uPilCol * uPil.w / (1.0 + d2 * 900.0) * (1.0 - smoothstep(0.012, 0.09, d2)) * (0.3 + 0.7 * max(dot(N, dl * inversesqrt(d2 + 1e-8)), 0.0)) * (0.1 + alb * 2.6); }',
  '  gl_FragColor = vec4(foschiaT(col, vPw), 1.0); }'
].join('\n');
var uR = Object.assign({ uSole: U(SOLE), uSoleCol: U(api.SOLE_COL), uDetR: U(1), uPl: U(new V3()), uSpig: U(1), uRa: U(new V3()), uRb: U(new V3()), uLuc: U(0), tGrana: U(null), uCentro: U(new V3()), uPil: U(new THREE.Vector4()), uPilCol: U(new V3()), uK: U(1) }, u);
var gruppoR = new THREE.Group(); gruppoR.visible = false;
function creaRocce(){
  uR.tGrana.value = gi.GRANA;
  var mat = new THREE.ShaderMaterial({ uniforms: uR, vertexShader: VS_ROCCE, fragmentShader: FS_ROCCE });
  matRO = new THREE.ShaderMaterial({ defines: { OMBRA: '' }, uniforms: uR, vertexShader: VS_ROCCE, fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }' });
  for (var i = 0; i < FORME * 2; i++){ var m = new THREE.Mesh(formaRoccia(i * 5 + 1, i < FORME ? 4 : 1), mat); m.frustumCulled = false; gruppoR.add(m); meshR.push(m); }
  rtR = new THREE.WebGLRenderTarget(PX_R, PX_R, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, stencilBuffer: false });
  rtR.depthTexture = new THREE.DepthTexture(PX_R, PX_R, THREE.UnsignedIntType); rtR.depthTexture.minFilter = rtR.depthTexture.magFilter = THREE.NearestFilter;
  camR = new THREE.OrthographicCamera(-LATO_R / 2, LATO_R / 2, LATO_R / 2, -LATO_R / 2, 0, LATO_R); u.tRoO.value = rtR.depthTexture;
}
var rn = new V3(), rq = new THREE.Quaternion(), rq2 = new THREE.Quaternion(), SU0 = new V3(0, 1, 0), pl = new V3();
function cella(c, K, ki, i, j, k){
  var h = caso4(i, j, k, ki * 17 + 5), s = K.s; rn.set((i + h[0]) * s, (j + h[1]) * s, (k + h[2]) * s).normalize();
  if (h[3] >= leggi(c, c.terr.roc, rn.x, rn.y, rn.z) * K.q) return null;
  var cono = c.id === 'area' && gi.cono ? gi.cono(rn) : 0; if (cono > 0.0008) return null;
  var D = c.terr.D.roc, m = K.da + (K.a - K.da) * h[4] * h[4] * h[4], y = m * D.alta * (0.75 + 0.5 * h[5]);
  rq.setFromUnitVectors(SU0, rn); rq2.setFromAxisAngle(SU0, h[6] * PI2); rq.multiply(rq2); rq2.setFromAxisAngle(tv.set(Math.cos(h[7] * PI2), 0, Math.sin(h[7] * PI2)), 0.35 * h[8]); rq.multiply(rq2);
  var alt = altezza(c, rn.x, rn.y, rn.z);
  return { x: rn.x, y: rn.y, z: rn.z, h: alt, q: [rq.x, rq.y, rq.z, rq.w], m: m, a: y, n: h[7], R: K.R, f: Math.floor(h[8] * 2.999) + (ki === 2 ? FORME : 0), cima: y * 1.12, largo: m * 0.86 };
}
/* p = pilota rispetto al centro, nel riferimento del mondo. Si rifà l'elenco solo quando ci si è spostati un po' */
function aggiornaRocce(c, p){
  var cambia = false, l = p.length(), ki;
  if (mondoR !== c){ mondoR = c; CLASSI.forEach(function(K){ K.memo.clear(); K.da0.set(9, 9, 9); }); (c.m || api.NEMESI).sfera.parent.add(gruppoR); var D = c.terr.D.roc; uR.uRa.value.fromArray(D.a); uR.uRb.value.fromArray(D.b); uR.uSpig.value = D.spig; uR.uLuc.value = D.luc; uR.uDetR.value = c.r; uR.uCentro.value = c.c; }
  var mu = c.mat.uniforms; uR.uPil.value = mu.uPil.value; uR.uPilCol.value = mu.uPilCol.value; if (mu.uK) uR.uK.value = mu.uK.value;
  tv.copy(p).multiplyScalar(c.r / l);
  for (ki = 0; ki < 3; ki++){ var K = CLASSI[ki]; if (K.da0.distanceTo(tv) < K.R * 0.035) continue;
    K.da0.copy(tv); cambia = true; K.lista.length = 0; if (K.memo.size > 9000) K.memo.clear();
    var s = K.s, R2 = K.R * K.R, x0 = Math.floor((tv.x - K.R) / s), x1 = Math.floor((tv.x + K.R) / s), y0 = Math.floor((tv.y - K.R) / s), y1 = Math.floor((tv.y + K.R) / s), z0 = Math.floor((tv.z - K.R) / s), z1 = Math.floor((tv.z + K.R) / s), r0 = c.r - s / 2, r1 = c.r + s / 2;
    var px = tv.x, py = tv.y, pz = tv.z;
    for (var i = x0; i <= x1; i++) for (var j = y0; j <= y1; j++) for (var k = z0; k <= z1; k++){
      var x = (i + 0.5) * s, y = (j + 0.5) * s, z = (k + 0.5) * s, q = x * x + y * y + z * z; if (q < r0 * r0 || q > r1 * r1) continue;
      if ((x - px) * (x - px) + (y - py) * (y - py) + (z - pz) * (z - pz) > R2) continue;
      var id = ((i + 512) * 1024 + j + 512) * 1024 + k + 512, o = K.memo.get(id); if (o === undefined){ o = cella(c, K, ki, i, j, k); K.memo.set(id, o); } if (o) K.lista.push(o); }
    tv.set(px, py, pz);
  }
  uR.uPl.value.copy(p);
  if (!cambia) return;
  var n = [0, 0, 0, 0, 0, 0]; vicine.length = 0;
  for (ki = 0; ki < 3; ki++) CLASSI[ki].lista.forEach(function(o){
    var g = meshR[o.f].geometry.attributes, e = n[o.f]; if (e >= MAXR) return; n[o.f]++; e *= 4;
    var A = g.iA.array, Q = g.iQ.array, B = g.iB.array; A[e] = o.x; A[e + 1] = o.y; A[e + 2] = o.z; A[e + 3] = o.h; Q[e] = o.q[0]; Q[e + 1] = o.q[1]; Q[e + 2] = o.q[2]; Q[e + 3] = o.q[3]; B[e] = o.m; B[e + 1] = o.a; B[e + 2] = o.n; B[e + 3] = o.R;
    if (o.cima > 0.0012){ var dx = o.x * c.r - tv.x, dy = o.y * c.r - tv.y, dz = o.z * c.r - tv.z; if (dx * dx + dy * dy + dz * dz < 0.0064) vicine.push(o); }
  });
  meshR.forEach(function(m, i){ var g = m.geometry; g.instanceCount = n[i]; m.visible = n[i] > 0; ['iA', 'iQ', 'iB'].forEach(function(k){ var b = g.attributes[k]; b.updateRange.offset = 0; b.updateRange.count = n[i] * 4; b.needsUpdate = true; }); });
}
/* quanto una roccia alza il suolo nella direzione locale (x, y, z): serve ai piedi e al laser. Con largo = true la roccia è una cupola più
   grande di quella vera e senza bordo ripido: è per la camera, che così ci gira sopra in tempo e senza scatti */
function sasso(c, x, y, z, largo){
  if (mondoR !== c || !vicine.length) return 0; var h = 0;
  for (var i = 0; i < vicine.length; i++){ var o = vicine[i], dx = (x - o.x) * c.r, dy = (y - o.y) * c.r, dz = (z - o.z) * c.r, t = (dx * dx + dy * dy + dz * dz) / (o.largo * o.largo); if (largo){ t /= 3.6; if (t < 1) h = Math.max(h, o.cima * 1.3 * (1 - t)); } else if (t < 1) h = Math.max(h, o.cima * Math.sqrt(1 - t)); }
  return h;
}
/* i massi alti non si scavalcano camminando: n = direzione locale del pilota (si sposta di lato), alto = quanto stanno i piedi sopra il suolo */
function spingi(c, n, alto, passo){
  if (mondoR !== c) return false; var fatto = false;
  for (var i = 0; i < vicine.length; i++){ var o = vicine[i]; if (o.cima < 0.0030 || alto > o.cima * 0.75) continue;
    rn.set(n.x - o.x, n.y - o.y, n.z - o.z).multiplyScalar(c.r); var d = rn.length(), lim = o.largo + 0.0012; if (d >= lim || d < 1e-7) continue;
    n.addScaledVector(rn, Math.min(lim - d, passo) / (d * c.r)).normalize(); fatto = true; }
  return fatto;
}
var PX_R = 1280, coloreR = new THREE.Color(), oX = new V3(), oY = new V3();
function ombraRocce(p, F){
  if (F < 0.6 || !gruppoR.visible){ u.uRoO.value.w = 0; return; }
  camR.position.copy(p).addScaledVector(SOLE, LATO_R / 2); camR.up.set(0, 1, 0); camR.lookAt(p); camR.updateMatrixWorld(); oX.setFromMatrixColumn(camR.matrixWorld, 0); oY.setFromMatrixColumn(camR.matrixWorld, 1);
  /* si sposta di un punto intero della mappa: camminando il bordo delle ombre non trema */
  var px = LATO_R / PX_R, a = p.dot(oX), b = p.dot(oY); pl.copy(p).addScaledVector(oX, Math.round(a / px) * px - a).addScaledVector(oY, Math.round(b / px) * px - b);
  camR.position.copy(pl).addScaledVector(SOLE, LATO_R / 2); camR.updateMatrixWorld();
  var prima = R.getRenderTarget(), alfa = R.getClearAlpha(), m0 = meshR[0].material, par = gruppoR.parent; R.getClearColor(coloreR); u.tRoO.value = null; u.uRoO.value.w = 0;
  meshR.forEach(function(m){ m.material = matRO; }); par.updateWorldMatrix(true, false); gruppoR.updateMatrixWorld(true);
  R.setRenderTarget(rtR); R.clear(); R.render(gruppoR, camR); R.setRenderTarget(prima); R.setClearColor(coloreR, alfa); meshR.forEach(function(m){ m.material = m0; });
  u.tRoO.value = rtR.depthTexture; u.uRoO.value.set(pl.x, pl.y, pl.z, LATO_R); u.uRoX.value.copy(oX); u.uRoY.value.copy(oY);
}

/* ════════════════════════════ a ogni fotogramma ════════════════════════════ */
/* dal suolo lo sfondo dello spazio si disegna dopo il terreno, solo dove si vede: è il pezzo più pesante della scena.
   Le stelle guardano la profondità, così non passano davanti alle colline */
function sfondoDopo(si){ api.cielo.renderOrder = si ? 1000 : -10; api.cielo.material.depthTest = si; api.stelle.material.depthTest = si; }
function spegni(){
  if (!attivo) return; sfondoDopo(false); var c = attivo, M = c.m || api.NEMESI; attivo = null; mesh[c.id].visible = false; cupola.visible = false; gruppoR.visible = false; u.uRoO.value.w = 0;
  M.sfera.visible = !c.rotto && !(c.fr && c.fr.fase);
}
/* c = mondo vicino, F = quanto rilievo (come lo usa la fisica), cam = dove sarà la camera, suolo = distanza del suolo dal centro sotto la camera */
function disegna(c, F, cam, suolo, vista, sole, pil){
  if (!c || !c.terr || F <= 0.0005 && vista <= 0.0005 || c.rotto || c.fr && c.fr.fase){ spegni(); return; }
  if (attivo !== c){ spegni(); attivo = c; sfondoDopo(true); var D = c.terr.D; u.tAlt.value = c.terr.tAlt; u.tPend.value = c.terr.tPend; u.uCz.value.fromArray(D.z); u.uCo.value.fromArray(D.o); u.uCt.value.fromArray(D.t); }
  var M = c.m || api.NEMESI, D = c.terr.D, m = mesh[c.id]; M.sfera.visible = false; m.visible = true;
  M.sfera.getWorldQuaternion(q1); u.uSu.value.copy(cam).sub(c.c); var dist = u.uSu.value.length(); u.uSu.value.multiplyScalar(1 / dist);
  uC.uInv.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromQuaternion(q1.invert()));
  /* la griglia segue la camera senza girare con lo sguardo: la base si trasporta da un fotogramma all'altro */
  var g = u.uGc.value.copy(u.uSu.value).applyQuaternion(q1); base.addScaledVector(g, -base.dot(g)); if (base.lengthSq() < 1e-6) base.set(0, 0, 1).addScaledVector(g, -g.z); base.normalize();
  u.uGx.value.copy(base); u.uGy.value.crossVectors(g, base); u.uSoleL.value.copy(SOLE).applyQuaternion(q1);
  var hc = Math.max(dist - c.r, 0.001), hm = c.terr.max + (c.id === 'area' ? c.r * api.ALTO_VULC : 0);
  var arco = Math.min(Math.PI * 0.98, Math.acos(c.r / (c.r + hc)) + Math.acos(c.r / (c.r + hm)) * 1.05 + 0.03) * c.r, a = 0.5 * Math.max(dist - suolo, 0.006);
  u.uGs.value.set(a, Math.log(1 + arco / a));
  u.uTh.value = F; u.uTf.value = vista;
  var e = SOLE.dot(u.uSu.value); u.uTg.value = ss(-0.10, 0.22, e); u.uNeb.value.set(D.neb, D.forza, D.velo, hc);
  uC.uRag.value = 1.2 * (Math.sqrt(dist * dist - c.r * c.r > 0 ? dist * dist - c.r * c.r : 0) + Math.sqrt((c.r + hm) * (c.r + hm) - c.r * c.r)) + 0.02;
  uC.uNuv.value = c.id === 'studio' ? 1 : 0; uC.uRn.value = c.r + 0.075; uC.uQc.value.copy(cam).sub(c.c); uC.uDisco.value = sole; if (!uC.tNuv.value) uC.tNuv.value = T.terraN || api.MONDI.studio.mat.uniforms.tNuvole.value;
  cupola.visible = vista > 0.002;
  gruppoR.visible = F > 0.55; if (gruppoR.visible) aggiornaRocce(c, tv2.copy(pil).sub(c.c).applyQuaternion(q1)); ombraRocce(pil, F);
  /* il guscio dell'atmosfera visto dallo spazio lascia il posto al cielo visto da sotto */
  if (M.atmo) M.atmo.material.uniforms.uF.value *= 1 - vista;
}
return { canyon: CANYON, glsl: { alt: GLSL_ALT, cielo: GLSL_CIELO, aria: GLSL_ARIA, ombra: GLSL_OMBRA_ROCCE }, cuoci: function(){
    uC.tGrana.value = gi.GRANA; var k = cuoci();
    return { forme: k.forme, passi: CORPI.map(function(c){ return function(){ k.uno(c); crea(c); }; }).concat(function(){ k.fine(); creaRocce(); }) };
  }, sasso: sasso, spingi: spingi, rocceMesh: gruppoR, altezza: altezza, rocce: function(c, x, y, z){ return leggi(c, c.terr.roc, x, y, z); }, maschera: function(c, x, y, z){ return leggi(c, c.terr.mas, x, y, z); },
  fattore: function(alt){ return 1 - ss(QUOTA_BASSA, QUOTA_ALTA, alt); }, disegna: disegna, spegni: spegni, mesh: mesh, cupola: cupola, u: u, attivo: function(){ return attivo; } };
};
})();
