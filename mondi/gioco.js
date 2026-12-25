/* Game Mode di Nemesi (dalla 3.90): si carica solo quando si accende lo switch «Game» nella barra (mondi/mondi.js, caricaGioco()).
   Il pilota, personaggio originale di Nemesi (mondi/pilota.bin; dalla 4.51 l'androide femminile bianco di mondi/blender/androide.py, androide_forma.py e androide_mesh.py; prima pilota.py: dalla 4.39 tuta
   della foto di Mark: piastre bianco perla col filo d'oro su sottotuta blu notte, stella sul petto, luci azzurre, ugelli a campana
   con la fiamma rossa), vola fra i mondi con i
   propulsori nei palmi e sotto gli stivali; a terra cammina con i piedi piantati al suolo (cinematica inversa delle gambe).
   Comandi: Spazio propulsori (sale), W S (o frecce) avanti e indietro, A D (o frecce) gira, Maiuscole turbo, C scende, E interagisce, Esc esce, M audio;
   clic sulla scena e muovendo il mouse (o trascinando col dito) si gira la visuale, Esc libera il mouse, con la rotella la si avvicina. Sul telefono: leva a sinistra, tasti a destra.
   Fisica: gravità dei mondi (forte vicino alla superficie, sparisce lontano), atterraggio e camminata sulla superficie, i mondi che
   girano si portano dietro il pilota; nello spazio aperto si va dove guarda la camera.
   Interazioni: frammenti da raccogliere (tre per mondo, tre intorno a Nemesi: presi quelli di un mondo, la sua linea si accende),
   pannelli delle sezioni (E vicino al mondo), onda nelle crepe di Nemesi, anelli al neon di Nemesi (spinta), anelli del Portfolio
   (scintille), icone di Tool (si urtano e girano), geyser di Contatti (lanciano in alto), vulcani della lava (le eruzioni spingono
   via, il suolo scotta), Bologna sulla Terra, l'area riservata (E sul pianeta di lava).
   Usa la scena di mondi.js attraverso api (apiGioco() in mondi.js). Prove: window.__gioco. */
(function(){
'use strict';
window.GiocoNemesi = function(api){
var THREE = api.THREE, V3 = THREE.Vector3, Q4 = THREE.Quaternion, gsap = api.gsap;
var d = document.documentElement, canvas = api.canvas, camera = api.camera, scene = api.scene;
var MONDI = api.MONDI, NEMESI = api.NEMESI, R0 = api.R0, SOLE = api.SOLE, RIDOTTO = api.RIDOTTO, MOBILE = api.MOBILE;
var VERDE = api.VERDE, CAM = api.CAM, FX = api.FX;
var FUOCO = new V3(1.0, 0.075, 0.02);   // rosso dei propulsori (fiamme, aloni, luce sull'armatura e sul suolo; dalla 4.39)
var TOCCO = MOBILE;   // comandi a schermo (leva e tasti)

/* ════════════════════════════ misure e costanti ════════════════════════════ */
var HP0 = 0.07, HP = HP0;              // altezza del pilota nella scena (i mondi piccoli hanno raggio 0,36–0,5)
/* scala in discesa (dalla 4.97): vicino al suolo il pilota è KMIN volte quello dello spazio, e con lui la camera, le velocità, la gravità,
   le fiamme e la polvere: sullo schermo resta uguale e il mondo diventa grande. K = scala di adesso (1 nello spazio aperto), la
   aggiorna aggiornaK(). Le misure qui sotto (velocità, accelerazioni, distanze della camera) valgono per K = 1: nel codice si moltiplicano per K */
var KMIN = api.SUOLO ? 1 / 7 : 1, K_BASSO = 0.05, K_ALTO = 0.5, K = 1, uK = { value: 1 };
var A_ARIA = 1.25, A_SPAZIO = 1.5;     // accelerazione con le direzioni: vicino ai mondi, nello spazio aperto
var A_SU = 1.05, A_GIU = 0.95;         // propulsori: in su (oltre la gravità), in giù
var V_ARIA = 0.55, V_SPAZIO = 1.6, V_CAMMINA = 0.054, V_SU = 0.8, TURBO = 2.3;   // 4.51: camminata umana, circa 1,4 m/s (prima 0,075: passo da marcia)
var CORSA = 2.9;                       // a terra il turbo è la corsa: velocità della camminata × CORSA (dalla 3.92; 4.51: 2,9, corsa di circa 4 m/s)
var CARICA = 0.2, SPINTA = 0.15, GIU_CARICA = 0.25;                     // decollo: secondi piegato sulle gambe, propulsori accesi, prima di staccarsi (dalla 3.92; 5.00: 0,2 per piegarsi e 0,15 per distendere le gambe coi piedi a terra; il bacino scende di 0,25 m)
var EROE = 0.78;                       // atterraggio: oltre questa velocità d'urto atterra su un ginocchio col pugno a terra (dalla 3.92)
var GIRO = 2.1, GIRO_TERRA = 2.6;      // A D (frecce, leva): quanto si gira, in radianti al secondo (dalla 3.91)
var PRESA = 3.2;                       // in volo, quanto si frena lo scivolare di lato quando si va in una direzione (dalla 3.91)
var PIEDI = 0;                         // dal bacino alle suole (si calcola dal modello)
var OY = 0.05;                         // il pilota un poco sotto il centro dello schermo
var PITCH0 = -0.3;                     // inclinazione normale della camera (guarda un poco in giù sul pilota)
function fovGioco(){ var s = api.schermo(); return s.W / s.H < 0.85 ? 62 : 50; }
function distGioco(){ var s = api.schermo(); return s.W / s.H < 0.85 ? 0.38 : 0.33; }

function clamp(x, a, b){ return x < a ? a : x > b ? b : x; }
function clamp01(x){ return x < 0 ? 0 : x > 1 ? 1 : x; }
function mix(a, b, t){ return a + (b - a) * t; }
function ss(a, b, x){ var t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); }
function smorza(k, dt){ return 1 - Math.exp(-k * dt); }   // inseguimento che non dipende dai fotogrammi al secondo
function frac(x){ return x - Math.floor(x); }
function U(v){ return { value: v }; }
function seme(n){ var s = (n * 2654435761) % 4294967296; return function(){ s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; }; }
var tmp = new V3(), tmp2 = new V3(), tmp3 = new V3(), tmp4 = new V3(), tmp5 = new V3(), tmpQ = new Q4(), tmpQ2 = new Q4();
var ALTO = new V3(0, 1, 0);

/* ════════════════════════════ salvataggio (frammenti presi, audio) ════════════════════════════ */
var CHIAVE = 'nemesiweb-gioco';
var SALVA = (function(){ try { return JSON.parse(localStorage.getItem(CHIAVE)) || {}; } catch (e){ return {}; } })();
if (!Array.isArray(SALVA.f)) SALVA.f = [];
if (SALVA.audio === undefined) SALVA.audio = true;
if (!Array.isArray(SALVA.l)) SALVA.l = [];   // monumenti già scoperti (4.99)
function salva(){ try { localStorage.setItem(CHIAVE, JSON.stringify(SALVA)); } catch (e){} }

/* ════════════════════════════ i mondi come corpi del gioco ════════════════════════════ */
var NOMI = { centro: 'Nemesi', portfolio: 'Portfolio', studio: 'Studio', tool: 'Tool', contatti: 'Contatti', area: 'Area riservata', bio: 'Bio' };
var COLORI = { centro: '#CDFD67', portfolio: '#F0A070', studio: '#6CA4FF', tool: '#C9CED6', contatti: '#8FE6EE', area: '#FF6A1A', bio: '#B98CFF' };
/* luce che il suolo rimanda quando i propulsori gli spingono contro (il verde dei propulsori, tinto dal mondo) */
var RISPOSTA = { centro: '#CDFD67', portfolio: '#FFC08A', studio: '#D8FF9A', tool: '#CDFD67', contatti: '#7DF7EE', area: '#FF8A3A', bio: '#C49BFF' };
var CORPI = [{ id: 'centro', c: NEMESI.g.position, r: R0, g: 0.68, soi: R0 * 2.4, mat: NEMESI.mat, padre: NEMESI.g, gira: null, asse: null, vel: 0 }];
api.MONDI_ID.forEach(function(id){
  var m = MONDI[id];
  CORPI.push({ id: id, m: m, c: m.g.position, r: m.r, g: 0.55, soi: m.r * 3.2, mat: m.mat, padre: m.gira, gira: m.gira, asse: m.asse, vel: m.vel });
});
var PER_ID = {};
CORPI.forEach(function(c){
  c.nome = NOMI[c.id]; c.hex = COLORI[c.id];
  var l = api.lin(c.hex); c.col = l.clone().multiplyScalar(1 / Math.max(l.x, l.y, l.z));
  var rl = api.lin(RISPOSTA[c.id]); c.risp = rl.multiplyScalar(1 / Math.max(rl.x, rl.y, rl.z));
  PER_ID[c.id] = c;
});
/* pianeta di lava: i coni dei vulcani sporgono davvero (stesse misure di VULCANI in mondi.js): il pilota ci cammina sopra */
var LAVA = PER_ID.area, qLava = new Q4(), qLavaInv = new Q4();
var VULC = api.VULCANI.map(function(v){ return { b: new V3(v[0], v[1], v[2]).normalize(), rc: v[3], rk: v[4], h: v[6] * api.ALTO_VULC }; });
function altoLavaLocale(n){
  var h = 0;
  for (var i = 0; i < VULC.length; i++){
    var v = VULC[i], th = Math.acos(clamp(n.dot(v.b), -1, 1));
    if (th >= v.rk) continue;
    var hh = th < v.rc ? v.h * (1 - v.rc / v.rk) * (0.72 + 0.28 * th / v.rc) : v.h * (1 - th / v.rk);
    if (hh > h) h = hh;
  }
  return h * LAVA.r;
}
var nLoc = new V3();
LAVA.alto = function(nWorld){ return altoLavaLocale(nLoc.copy(nWorld).applyQuaternion(qLavaInv)); };
/* terreno vero (dalla 4.97, mondi/terreno.js, solo computer): c.F = quanto rilievo ha adesso il mondo (0 = sfera), c.qInv = dalla scena al mondo.
   Solo il mondo più vicino ha il terreno. tk: dopo una rottura del laser il rilievo rispunta piano */
var TERR = api.SUOLO && window.TerrenoNemesi ? window.TerrenoNemesi(api, { CORPI: CORPI, get GRANA(){ return GRANA; }, cono: function(n){ return altoLavaLocale(n); } }) : null, nT0 = new V3(), nT1 = new V3(), nT2 = new V3(), nT3 = new V3();
var LUOGHI = null;   // monumenti da scoprire (4.99, mondi/luoghi.js): per ora i quattro lavori nel canyon di Portfolio
CORPI.forEach(function(c){ c.F = 0; c.tk = 1; c.qInv = new Q4(); });
function suoloDi(c, n, largo){ var h = c.r + (c.alto ? c.alto(n) : 0); if (c.F > 0){ nLoc.copy(n).applyQuaternion(c.qInv); h += TERR.altezza(c, nLoc.x, nLoc.y, nLoc.z) * c.F; if (c.F > 0.6) h += TERR.sasso(c, nLoc.x, nLoc.y, nLoc.z, largo) * ss(0.6, 0.95, c.F); if (LUOGHI && c === LUOGHI.corpo) h += LUOGHI.pedana(nLoc.x, nLoc.y, nLoc.z); } return h; }   // largo: per la camera (vedi sasso)
/* normale del suolo nella direzione n (dal centro del mondo) e pendenza andando verso dir (1 = 45 gradi in salita) */
function normaleSuolo(c, n, out){
  if (!(c.F > 0) && !c.alto) return out.copy(n);
  var e = 0.0028, k = e / c.r; nT0.copy(n);
  nT1.set(0, 1, 0); if (Math.abs(n.y) > 0.9) nT1.set(1, 0, 0); nT1.cross(nT0).normalize(); nT2.crossVectors(nT0, nT1);
  var a = suoloDi(c, nT3.copy(nT0).addScaledVector(nT1, k).normalize()) - suoloDi(c, nT3.copy(nT0).addScaledVector(nT1, -k).normalize());
  var b = suoloDi(c, nT3.copy(nT0).addScaledVector(nT2, k).normalize()) - suoloDi(c, nT3.copy(nT0).addScaledVector(nT2, -k).normalize());
  return out.copy(nT0).addScaledVector(nT1, -a / (2 * e)).addScaledVector(nT2, -b / (2 * e)).normalize();
}
function pendenza(c, n, dir){
  if (!(c.F > 0) && !c.alto) return 0;
  nT0.copy(n); nT1.copy(dir).addScaledVector(nT0, -dir.dot(nT0)); if (nT1.lengthSq() < 1e-8) return 0; nT1.normalize(); var e = 0.0028, k = e / c.r;
  return (suoloDi(c, nT3.copy(nT0).addScaledVector(nT1, k).normalize()) - suoloDi(c, nT3.copy(nT0).addScaledVector(nT1, -k).normalize())) / (2 * e);
}
/* quanto è ripido il rilievo sotto n (senza rocce né gradini) e da che parte sale: serve a non camminare sulle pareti dei canyon (4.99) */
function ripido(c, n, su){
  if (!(c.F > 0.6)) return 0; nT0.copy(n); nT1.set(0, 1, 0); if (Math.abs(n.y) > 0.9) nT1.set(1, 0, 0); nT1.cross(nT0).normalize(); nT2.crossVectors(nT0, nT1); var e = 0.0024, k = e / c.r;
  function h(v, s){ nLoc.copy(nT0).addScaledVector(v, s).normalize().applyQuaternion(c.qInv); return TERR.altezza(c, nLoc.x, nLoc.y, nLoc.z) * c.F; }
  var a = (h(nT1, k) - h(nT1, -k)) / (2 * e), b = (h(nT2, k) - h(nT2, -k)) / (2 * e), l = Math.hypot(a, b); if (l > 1e-6) su.copy(nT1).multiplyScalar(a / l).addScaledVector(nT2, b / l); return l;
}
/* quanto sole arriva al punto p, con le colline davanti (lo stesso calcolo degli shader del terreno) */
function soleSuolo(c, p){
  if (!(c.F > 0)) return 1; var t = 0.004, v = 1;
  for (var i = 0; i < 9; i++){ nT0.copy(p).addScaledVector(SOLE, t).sub(c.c); var l = nT0.length(), w = t * 0.07 + 0.0003; v = Math.min(v, 1 - ss(-w, w, suoloDi(c, nT0.multiplyScalar(1 / l)) - l)); t *= 1.62; }
  return v;
}
function preparaTerreno(dt){
  if (!TERR) return; var vc = vicino(), a = vc.alt; if (stato === 'uscita') a = Math.max(a, camera.position.distanceTo(vc.c.c) - vc.c.r - 0.25);
  CORPI.forEach(function(c){
    if (c.rotto || c.fr && c.fr.fase) c.tk = 0; else c.tk = Math.min(1, c.tk + dt / 1.5);
    c.F = c === vc.c ? TERR.fattore(a) * ss(0, 1, c.tk) : 0; if (c.F < 0.0005) c.F = 0;
    if (c.F > 0) (c.m || NEMESI).sfera.getWorldQuaternion(c.qInv).invert();
  });
}
var nCam = new V3();
function disegnaTerreno(){
  if (!TERR) return; var vc = vicino(), c = vc.c, l = nCam.copy(CAM.pos).sub(c.c).length(); nCam.multiplyScalar(1 / l);
  TERR.disegna(c, c.F, CAM.pos, suoloDi(c, nCam), (1 - ss(0.07, 0.32, l - c.r)) * ss(0, 1, c.tk), 1, P);
  /* vicino al suolo il mondo gira piano: il sole non deve attraversare il cielo in mezzo minuto */
  CORPI.forEach(function(b){ if (b.m) b.m.lento = 1 - 0.88 * b.F; });
}

/* ════════════════════════════ rumore 3D (dalla 4.96) ════════════════════════════
   due texture 64 × 64 × 64 che si ripetono, fatte qui al caricamento (nessun file da scaricare): le usano il suolo dei mondi da vicino
   (FS_PIANETA in mondi.js), il fumo e le fiamme. GRANA: rumore a tre grane, rgb = pendenza, a = altezza. CELLE: sassi e placche,
   rgb = pendenza della cupola, a = distanza dalla crepa. Con le mipmap da lontano si spengono da sole, senza sfarfallare */
var LATO = 64, SUOLO = !!api.SUOLO;
function tex3D(dati){
  var t = new THREE.Data3DTexture(dati, LATO, LATO, LATO);
  t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
/* altezza (0..1) e pendenza per texel → colori; k = quanto si esagera la pendenza */
function daAltezza(h, k, alfa){
  var N = LATO, M = N - 1, d = new Uint8Array(N * N * N * 4);
  for (var z = 0, i = 0; z < N; z++) for (var y = 0; y < N; y++) for (var x = 0; x < N; x++, i++){
    var gx = h[(z * N + y) * N + ((x + 1) & M)] - h[(z * N + y) * N + ((x - 1) & M)], gy = h[(z * N + ((y + 1) & M)) * N + x] - h[(z * N + ((y - 1) & M)) * N + x],
      gz = h[(((z + 1) & M) * N + y) * N + x] - h[(((z - 1) & M) * N + y) * N + x];
    d[i * 4] = clamp(128 + gx * k * 127, 0, 255); d[i * 4 + 1] = clamp(128 + gy * k * 127, 0, 255); d[i * 4 + 2] = clamp(128 + gz * k * 127, 0, 255);
    d[i * 4 + 3] = clamp((alfa ? alfa[i] : h[i]) * 255, 0, 255);
  }
  return tex3D(d);
}
function faGrana(){
  var N = LATO, h = new Float32Array(N * N * N), caso = seme(41);
  [[4, 0.5], [8, 0.3], [16, 0.2]].forEach(function(o){
    var C = o[0], passo = N / C, g = new Float32Array(C * C * C * 3), i;
    for (i = 0; i < C * C * C; i++){ var a = caso() * 6.2832, b = caso() * 2 - 1, q = Math.sqrt(1 - b * b); g[i * 3] = Math.cos(a) * q; g[i * 3 + 1] = Math.sin(a) * q; g[i * 3 + 2] = b; }
    var n = 0;
    for (var z = 0; z < N; z++){ var cz = Math.floor(z / passo), fz = (z + 0.5) / passo - cz, wz = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
      for (var y = 0; y < N; y++){ var cy = Math.floor(y / passo), fy = (y + 0.5) / passo - cy, wy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
        for (var x = 0; x < N; x++, n++){ var cx = Math.floor(x / passo), fx = (x + 0.5) / passo - cx, wx = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = 0;
          for (var k = 0; k < 8; k++){
            var ix = k & 1, iy = k >> 1 & 1, iz = k >> 2, j = (((cz + iz) % C * C + (cy + iy) % C) * C + (cx + ix) % C) * 3;
            v += (g[j] * (fx - ix) + g[j + 1] * (fy - iy) + g[j + 2] * (fz - iz)) * (ix ? wx : 1 - wx) * (iy ? wy : 1 - wy) * (iz ? wz : 1 - wz);
          }
          h[n] += v * o[1]; } } }
  });
  for (var m = 0; m < h.length; m++) h[m] = 0.5 + h[m] * 1.05;
  return daAltezza(h, 9);
}
function faCelle(){
  var N = LATO, C = 8, passo = N / C, h = new Float32Array(N * N * N), cr = new Float32Array(N * N * N), caso = seme(97), p = new Float32Array(C * C * C * 3), i;
  for (i = 0; i < p.length; i++) p[i] = 0.12 + 0.76 * caso();
  for (var z = 0, n = 0; z < N; z++) for (var y = 0; y < N; y++) for (var x = 0; x < N; x++, n++){
    var px = (x + 0.5) / passo, py = (y + 0.5) / passo, pz = (z + 0.5) / passo, cx = Math.floor(px), cy = Math.floor(py), cz = Math.floor(pz), d1 = 9, d2 = 9;
    for (var a = -1; a < 2; a++) for (var b = -1; b < 2; b++) for (var c = -1; c < 2; c++){
      var j = (((cz + a + C) % C * C + (cy + b + C) % C) * C + (cx + c + C) % C) * 3;
      var dx = cx + c + p[j] - px, dy = cy + b + p[j + 1] - py, dz = cz + a + p[j + 2] - pz, d = dx * dx + dy * dy + dz * dz;
      if (d < d1){ d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    d1 = Math.sqrt(d1); d2 = Math.sqrt(d2);
    cr[n] = clamp01((d2 - d1) * 1.25); var t = clamp01((d2 - d1) * 1.6); h[n] = Math.sqrt(t * (2 - t));   // cupola: ripida alla crepa, piana in cima
  }
  return daAltezza(h, 2.2, cr);
}
var GRANA = SUOLO ? faGrana() : null, CELLE = SUOLO ? faCelle() : null;
/* rumore per fumo e fiamme: la texture 3D dove c'è, altrimenti un rumore calcolato */
var DEF_GRANA = SUOLO ? { GRANA3D: '' } : {};
var GLSL_GRANA = [
  '#ifdef GRANA3D',
  'uniform highp sampler3D tGrana; vec4 grana(vec3 p){ return texture(tGrana, p); }',
  '#else',
  'float hs(vec3 p){ return fract(sin(dot(mod(p, 8.0), vec3(127.1, 311.7, 74.7))) * 43758.5453); }',
  'float r3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
  '  return mix(mix(mix(hs(i), hs(i + vec3(1.0, 0.0, 0.0)), f.x), mix(hs(i + vec3(0.0, 1.0, 0.0)), hs(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),',
  '    mix(mix(hs(i + vec3(0.0, 0.0, 1.0)), hs(i + vec3(1.0, 0.0, 1.0)), f.x), mix(hs(i + vec3(0.0, 1.0, 1.0)), hs(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z); }',
  'vec4 grana(vec3 p){ float a = r3(p * 8.0); return vec4(a, r3(p * 8.0 + 3.7), 1.0 - a, 0.25 + 0.5 * a); }',
  '#endif'
].join('\n');
CORPI.forEach(function(c){ if (!SUOLO) return; var u = c.mat.uniforms; u.tGrana.value = GRANA; u.tCelle.value = CELLE; u.uDetR.value = c.r; });

/* colore del suolo in un punto (luce lineare): la polvere e il fumo che si alzano prendono il colore vero di dove si è.
   Per ogni mondo una copia piccola della sua texture, letta una volta sola */
function leggiMappa(tex){
  try {
    var cv = document.createElement('canvas'); cv.width = 128; cv.height = 64; var x = cv.getContext('2d', { willReadFrequently: true });
    x.drawImage(tex.image, 0, 0, 128, 64); return x.getImageData(0, 0, 128, 64).data;
  } catch (e){ return null; }
}
var qSuolo = new Q4(), nSuolo = new V3();
function coloreSuolo(c, n, out){
  if (c.mappa === undefined){ c.mappa = leggiMappa(c.mat.uniforms.tColore.value); c.mare = c.id === 'studio' ? leggiMappa(c.mat.uniforms.tMare.value) : null; }
  if (!c.mappa) return out.copy(c.risp).multiplyScalar(0.4);
  (c.m ? c.m.sfera : NEMESI.sfera).getWorldQuaternion(qSuolo); nSuolo.copy(n).applyQuaternion(qSuolo.invert());
  var u = frac(Math.atan2(nSuolo.z, -nSuolo.x) / (2 * Math.PI)), v = Math.acos(clamp(nSuolo.y, -1, 1)) / Math.PI;
  var i = (Math.min(63, Math.floor(v * 64)) * 128 + Math.min(127, Math.floor(u * 128))) * 4, d = c.mappa, k = c.mat.uniforms.uAlb.value;
  out.set(Math.pow(d[i] / 255, 2.2) * k, Math.pow(d[i + 1] / 255, 2.2) * k, Math.pow(d[i + 2] / 255, 2.2) * k);
  if (c.mare && c.mare[i] > 128) return out.set(0.62, 0.74, 0.84);   // sul mare: spruzzi
  if (c.id === 'contatti') return out.lerp(tmp5.set(0.8, 0.9, 0.95), 0.6);   // neve
  /* la polvere fine è più chiara e meno satura del suolo da cui viene */
  var l = out.x * 0.3 + out.y * 0.59 + out.z * 0.11;
  out.lerp(tmp5.set(l, l, l), 0.25).multiplyScalar(1.35); l *= 1.35;
  if (l < 0.11) out.addScalar(0.11 - l);
  return out;
}

/* ════════════════════════════ il modello (pilota.bin) ════════════════════════════ */
function leggiModello(buf){
  var dv = new DataView(buf), o = 24, i, k;
  if (String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3)) !== 'PILO') throw new Error('pilota: formato');
  var ver = dv.getUint32(4, true), nMat = dv.getUint32(8, true), nParti = dv.getUint32(12, true), nPunti = dv.getUint32(16, true), alt = dv.getFloat32(20, true);
  function testo(){ var l = dv.getUint8(o), s = ''; for (var j = 0; j < l; j++) s += String.fromCharCode(dv.getUint8(o + 1 + j)); o += 1 + l; o = (o + 3) & ~3; return s; }
  function f3(){ var v = [dv.getFloat32(o, true), dv.getFloat32(o + 4, true), dv.getFloat32(o + 8, true)]; o += 12; return v; }
  var mat = [];
  for (i = 0; i < nMat; i++){ var m = []; for (k = 0; k < 8; k++) m.push(dv.getFloat32(o + k * 4, true)); mat.push(m); o += 32; }
  var parti = [];
  for (i = 0; i < nParti; i++){
    var nome = testo(), gen = dv.getInt32(o, true); o += 4;
    var perno = f3(), mn = f3(), mx = f3();
    var nv = dv.getUint32(o, true), ni = dv.getUint32(o + 4, true); o += 8;
    var q = new Uint16Array(buf, o, nv * 3); o += nv * 6;
    var nn = new Int8Array(buf, o, nv * 3); o += nv * 3;
    var mm = new Uint8Array(buf, o, nv); o += nv;
    var oc = ver >= 2 ? new Uint8Array(buf, o, nv) : null; if (oc) o += nv;   // occlusione ambientale (dalla versione 2)
    o = (o + 3) & ~3;
    var grande = nv > 65535, idx = grande ? new Uint32Array(buf, o, ni) : new Uint16Array(buf, o, ni); o += ni * (grande ? 4 : 2); o = (o + 3) & ~3;
    var pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), pbr = new Float32Array(nv * 4), ao = new Float32Array(nv);
    for (var j = 0; j < nv; j++){
      for (var a = 0; a < 3; a++){ pos[j * 3 + a] = mn[a] + q[j * 3 + a] / 65535 * (mx[a] - mn[a]); nor[j * 3 + a] = nn[j * 3 + a] / 127; }
      var M = mat[mm[j]];
      col[j * 3] = M[0]; col[j * 3 + 1] = M[1]; col[j * 3 + 2] = M[2];
      pbr[j * 4] = M[3]; pbr[j * 4 + 1] = M[4]; pbr[j * 4 + 2] = M[5]; pbr[j * 4 + 3] = M[6];
      ao[j] = oc ? oc[j] / 255 : 1;
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); g.setAttribute('aPbr', new THREE.BufferAttribute(pbr, 4)); g.setAttribute('aAo', new THREE.BufferAttribute(ao, 1));
    g.setIndex(new THREE.BufferAttribute(grande ? new Uint32Array(idx) : new Uint16Array(idx), 1));
    g.computeBoundingSphere();
    parti.push({ nome: nome, gen: gen, perno: perno, geo: g });
  }
  var punti = [];
  for (i = 0; i < nPunti; i++){ var n2 = testo(), parte = dv.getInt32(o, true); o += 4; var p = f3(), dd = f3(); punti.push({ nome: n2, parte: parte, p: p, d: dd }); }
  return { alt: alt, parti: parti, punti: punti };
}

/* materiale del pilota: luce del sole (che i mondi possono coprire), riflessi del cielo vero (la stessa texture della sfera del cielo),
   verde di Nemesi dal centro, luce che rimanda il mondo vicino, luci dei propulsori sull'armatura, contorno; le luci verdi e i fondi
   degli ugelli sono accesi (gli ugelli con la spinta). Dalla 3.92: occlusione ambientale cotta nei vertici (fessure fra le piastre
   più scure), ceramica con la vernice trasparente (secondo riflesso, nitido), visiera fumé con riflessi verde oro, riflessi più
   larghi dove la superficie gira in fretta (niente scintillio sulle piastre piccole).
   uScan: il pilota compare e sparisce con una linea di luce che lo percorre */
var VS_PIL = [
  'attribute vec3 aCol; attribute vec4 aPbr; attribute float aAo;',
  'varying vec3 vPw; varying vec3 vN; varying vec3 vCol; varying vec4 vPbr; varying float vAo;',
  'void main(){ vec4 pw = modelMatrix * vec4(position, 1.0); vPw = pw.xyz; vN = normalize(mat3(modelMatrix) * normal); vCol = aCol; vPbr = aPbr; vAo = aAo;',
  '  gl_Position = projectionMatrix * viewMatrix * pw; }'
].join('\n');
var FS_PIL = [
  'uniform sampler2D tCielo; uniform vec3 uSole; uniform vec3 uSoleCol; uniform float uSoleVis; uniform vec3 uVerde;',
  'uniform vec4 uRimb; uniform vec3 uRimbCol; uniform vec4 uLuci[4]; uniform float uK; uniform float uLuceR; uniform float uSpinta; uniform float uLuce; uniform float uLampo; uniform vec3 uFuoco;',
  'uniform vec3 uScanO; uniform vec3 uScanU; uniform float uScanH; uniform float uScanOn;',
  'varying vec3 vPw; varying vec3 vN; varying vec3 vCol; varying vec4 vPbr; varying float vAo;',
  'vec3 cielo(vec3 R, float ruv){',
  '  vec2 uv = vec2(fract(atan(R.z, -R.x) / 6.2831853 - 0.3287), 1.0 - acos(clamp(R.y, -1.0, 1.0)) / 3.14159265);',
  '  vec3 c = pow(texture2D(tCielo, uv, ruv * 6.0).rgb, vec3(2.2)) * 1.6 + vec3(0.0075, 0.0095, 0.014);',
  '  c += vec3(0.1, 0.11, 0.13) * (0.45 + 0.55 * R.y);',
  '  float n = max(dot(R, normalize(-vPw)), 0.0);',
  '  c += uVerde * (pow(n, 10.0) * 0.3 + pow(n, 2.0) * 0.035);',
  '  float s = max(dot(R, uSole), 0.0);',
  '  c += uSoleCol * uSoleVis * (pow(s, mix(500.0, 10.0, ruv)) * mix(12.0, 0.6, ruv) + pow(s, 3.0) * 0.05);',
  '  return c;',
  '}',
  'float ggx(float ndh, float a){ float a2 = a * a; float dd = ndh * ndh * (a2 - 1.0) + 1.0; return a2 / (3.14159 * dd * dd); }',
  'float vis(float ndl, float ndv, float r){ float k = (r + 1.0) * (r + 1.0) / 8.0; return 1.0 / ((ndl * (1.0 - k) + k) * (ndv * (1.0 - k) + k)); }',
  'void main(){',
  '  float h = 0.0;',
  '  if (uScanOn > 0.5){ h = dot(vPw - uScanO, uScanU); if (h > uScanH) discard; }',
  '  vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vPw);',
  '  float met = clamp(vPbr.x, 0.0, 1.0), emi = max(vPbr.z, 0.0), tipo = vPbr.w;',
  /* riflessi più larghi dove la normale cambia in fretta sullo schermo (piastre piccole, bordi): niente puntini che sfarfallano */
  '  vec3 dn = fwidth(N); float largo = min(0.35, dot(dn, dn) * 1.5);',
  '  float ruv = clamp(sqrt(vPbr.y * vPbr.y + largo), 0.05, 1.0);',
  '  float ao = clamp(vAo, 0.0, 1.0), cav = mix(1.0, ao, 0.6);',
  '  float coat = tipo > 2.5 ? 1.0 : 0.0, rc = clamp(sqrt(0.0196 + largo), 0.14, 1.0);',
  '  vec3 base = max(vCol, vec3(0.0));',   // sui bordi dei triangoli (MSAA) i valori escono di poco dai limiti: sempre riportati dentro
  '  vec3 F0 = mix(vec3(0.04), base, met);',
  '  float ndv = clamp(dot(N, V), 0.001, 1.0);',
  '  float Fc = coat * (0.04 + 0.96 * pow(1.0 - ndv, 5.0));',
  '  vec3 col = vec3(0.0);',
  '  float ndl = max(dot(N, uSole), 0.0);',
  '  if (ndl > 0.0 && uSoleVis > 0.001){',
  '    vec3 Hh = normalize(uSole + V); float ndh = max(dot(N, Hh), 0.0); float hv = pow(1.0 - clamp(dot(Hh, V), 0.0, 1.0), 5.0);',
  '    vec3 F = F0 + (1.0 - F0) * hv;',
  '    vec3 L = uSoleCol * ndl * uSoleVis * cav;',
  '    col += (base * (1.0 - met) * (1.0 - F) + ggx(ndh, ruv * ruv) * vis(ndl, ndv, ruv) * F * 0.785) * L;',
  '    if (coat > 0.5){ float fh = 0.04 + 0.96 * hv; col = col * (1.0 - fh) + ggx(ndh, rc * rc) * vis(ndl, ndv, rc) * fh * 0.785 * L; }',
  '  }',
  '  vec3 R = reflect(-V, N);',
  '  vec3 Fa = F0 + (max(vec3(1.0 - ruv), F0) - F0) * pow(1.0 - ndv, 5.0);',
  '  vec3 amb = base * (1.0 - met) * cielo(N, 1.0) * 0.9 * ao;',
  '  amb += cielo(R, ruv) * Fa * (1.0 - 0.45 * ruv) * mix(ao * ao, ao, met);',
  '  col += amb * (1.0 - Fc) + cielo(R, rc) * Fc * ao;',
  '  vec3 dp = uRimb.xyz - vPw; float lp = length(dp) + 1e-5;',
  '  col += (base * (1.0 - met) + F0 * 0.5) * uRimbCol * uRimb.w * (max(dot(N, dp / lp), 0.0) * 0.85 + 0.15) * mix(1.0, ao, 0.7);',
  '  for (int i = 0; i < 4; i++){',
  '    vec3 dl = uLuci[i].xyz - vPw; float d2 = dot(dl, dl);',
  '    col += (base * (1.0 - met) + F0) * uFuoco * uLuci[i].w * max(dot(N, dl * inversesqrt(d2 + 1e-10)), 0.0) / (1.0 + d2 / (uLuceR * uK * uK)) * cav;',
  '  }',
  '  col += vec3(0.32, 0.4, 0.55) * pow(1.0 - ndv, 3.0) * 0.26 * ao;',
  '  float em = emi * (tipo > 1.5 && tipo < 2.5 ? (0.06 + uSpinta * 1.25) : 1.0);',
  '  col += base * em * (1.0 + uLampo * 1.5);',
  /* visiera: vetro fumé con il riflesso del cielo tinto oro e azzurro (oro dove la si guarda di sbieco, azzurro di fronte) */
  '  if (tipo > 0.5 && tipo < 1.5){',
  '    vec3 tinta = mix(vec3(1.0, 0.8, 0.45), vec3(0.62, 0.86, 1.0), smoothstep(0.2, 0.85, ndv));',
  '    col += cielo(R, 0.02) * tinta * (0.2 + 0.8 * pow(1.0 - ndv, 2.0)) * 0.6 + uVerde * 0.012;',
  '  }',
  '  col *= uLuce;',
  '  if (uScanOn > 0.5) col += uVerde * 7.0 * exp(-pow((uScanH - h) / (0.0022 * uK), 2.0));',
  '  gl_FragColor = vec4(max(col, vec3(0.0)), 1.0);',
  '}'
].join('\n');
var LUCI = [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()];
var uPil = {
  tCielo: U(api.T.cielo), uSole: U(SOLE), uSoleCol: U(api.SOLE_COL), uSoleVis: U(1), uVerde: U(VERDE),
  uRimb: U(new THREE.Vector4()), uRimbCol: U(new V3()), uLuci: U(LUCI), uLuceR: U(0.0045 * 0.0045), uSpinta: U(0), uLuce: U(1), uLampo: U(0), uFuoco: U(FUOCO),
  uScanO: U(new V3()), uScanU: U(new V3(0, 1, 0)), uScanH: U(1), uScanOn: U(0), uK: uK
};
var matPil = new THREE.ShaderMaterial({ uniforms: uPil, vertexShader: VS_PIL, fragmentShader: FS_PIL, extensions: { derivatives: true } });

/* fiamma dei propulsori (dalla 3.92; dalla 4.96 con un volume vero). Dentro un cilindro che parte dall'ugello lo shader segue lo sguardo a piccoli
   passi e somma il gas che incontra: gola stretta e chiara, pancia piena, coda che si sfrangia e si spegne. Resta rossa come un
   razzo al decollo (dalla 4.39), con i diamanti d'urto fermi lungo l'asse a piena spinta. All'accensione si gonfia (uAcc); la coda resta
   indietro quando il pilota si muove (uPiega, nel riferimento dell'ugello). uLen, uRad = lunghezza e raggio del cilindro, uOcc = la
   camera vista dall'ugello */
var GEO_FIAMMA = (function(){ var g = new THREE.CylinderGeometry(1, 1, 1, 20, 12, false); g.translate(0, 0.5, 0); return g; })();
var VS_FIAMMA = [
  'uniform float uLen; uniform float uRad; uniform vec3 uPiega; varying vec3 vQ;',
  'void main(){ vec3 p = position; vQ = p; float t = p.y; p.xz *= uRad; p.y *= uLen; p += uPiega * t * t;',
  '  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }'
].join('\n');
var FS_FIAMMA = [
  GLSL_GRANA,
  'uniform float uLen; uniform float uRad; uniform vec3 uPiega; uniform vec3 uOcc; uniform float uK; uniform float uTempo; uniform float uSeme; uniform float uAcc; uniform vec3 uCol; uniform vec3 uCoda; uniform vec3 uGola;',
  'varying vec3 vQ;',
  'void main(){',
  /* direzione dello sguardo nello spazio dritto del cilindro (tolta la piega della coda) */
  '  float t0 = vQ.y; vec3 p = vec3(vQ.x * uRad, t0 * uLen, vQ.z * uRad) + uPiega * t0 * t0; vec3 d = normalize(p - uOcc);',
  '  float dt = d.y / (uLen + uPiega.y * 2.0 * t0); vec3 g = vec3((d.xz - uPiega.xz * 2.0 * t0 * dt) / uRad, dt).xzy;',
  '  float a = max(dot(g.xz, g.xz), 1e-6), b = dot(vQ.xz, g.xz), c = dot(vQ.xz, vQ.xz) - 1.0;',
  '  float s = (-b + sqrt(max(b * b - a * c, 0.0))) / a;',
  '  s = min(s, ((g.y > 0.0 ? 1.0 : 0.0) - t0) / (abs(g.y) < 1e-5 ? 1e-5 : g.y)); if (s <= 0.0) discard;',
  '  float giro = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));',
  '  float ds = s / 14.0, passo = ds / uRad; vec3 somma = vec3(0.0);',
  '  for (int i = 0; i < 14; i++){',
  '    vec3 q = vQ + g * ds * (float(i) + giro); float t = clamp(q.y, 0.0, 1.0);',
  '    vec4 n = grana(vec3(q.x * 0.30 + uSeme, t * 0.55 - uTempo * 1.9, q.z * 0.30));',
  '    vec2 r2 = q.xz + (n.xz - 0.5) * 1.2 * t * (0.3 + t); float r = length(r2);',
  '    float w = mix(0.22, 0.44, smoothstep(0.0, 0.25, t)) * (1.0 - 0.62 * smoothstep(0.3, 1.0, t)) * (1.0 + uAcc * 0.5);',
  '    float corpo = exp(-r * r / (w * w)), alone = exp(-r * r / (w * w * 4.5)) * 0.10 * (1.0 - smoothstep(0.7, 1.0, length(q.xz)));',
  '    float lungo = pow(1.0 - t, 1.15) * smoothstep(0.0, 0.03, t);',
  '    float strappi = mix(1.0, smoothstep(0.24, 0.66, n.a + (0.5 - t) * 0.26) * 1.4, smoothstep(0.12, 0.65, t));',
  '    float cuore = exp(-r * r / (w * w * 0.16)) * (1.0 - smoothstep(0.15, 0.62, t));',
  '    float diam = 0.75 + 1.5 * pow(0.5 + 0.5 * cos(t * 40.0 + 0.8), 5.0) * uK;',
  '    vec3 col = mix(uCoda, uCol, smoothstep(0.02, 0.55, corpo * (1.15 - t)));',
  '    somma += (col * corpo * strappi + uCoda * alone * 2.0 + uGola * cuore * diam * 1.6) * lungo;',
  '  }',
  '  somma *= passo * uRad * 5.2 * (0.9 + 0.1 * sin(uTempo * 83.0 + uSeme * 30.0)) * uK * (1.0 + uAcc * 1.3);',
  '  gl_FragColor = vec4(somma, 1.0);',
  '}'
].join('\n');
var CODA_FIAMMA = new V3(0.62, 0.022, 0.010), GOLA_FIAMMA = new V3(1.0, 0.30, 0.07);
function fiamma(){
  var u = { uLen: U(0.5), uRad: U(0.04), uTempo: U(0), uSeme: U(Math.random()), uK: U(0), uCol: U(FUOCO.clone().multiplyScalar(1.9)), uGola: U(GOLA_FIAMMA.clone().multiplyScalar(3.2)),
    uCoda: U(CODA_FIAMMA.clone().multiplyScalar(1.1)), uPiega: U(new V3()), uAcc: U(0), uOcc: U(new V3()), tGrana: U(GRANA) };
  var m = new THREE.Mesh(GEO_FIAMMA, new THREE.ShaderMaterial({ defines: DEF_GRANA, uniforms: u, vertexShader: VS_FIAMMA, fragmentShader: FS_FIAMMA,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  var inv = new THREE.Matrix4();
  m.onBeforeRender = function(r, sc, cam){ u.uOcc.value.setFromMatrixPosition(cam.matrixWorld).applyMatrix4(inv.copy(m.matrixWorld).invert()); };
  m.renderOrder = 8; m.frustumCulled = false; m.u = u; return m;
}

/* il pilota: radice (posizione e orientamento del corpo) → scala (metri del modello → scena) → bacino → le altre parti nei loro giunti */
var PIL = { root: new THREE.Group(), scala: new THREE.Group(), parti: {}, prop: [], pronto: false };
PIL.root.add(PIL.scala); PIL.root.visible = false; scene.add(PIL.root);
var S = 1, S0 = 1, PIEDI0 = 0, STRATO_OMBRA = 3, CORPO_PIL = [];
function costruisci(mod){
  S0 = S = HP0 / mod.alt;
  PIL.scala.scale.setScalar(S);
  var gruppi = [];
  mod.parti.forEach(function(p, i){
    var g = new THREE.Group(); g.name = p.nome;
    var mesh = new THREE.Mesh(p.geo, matPil); mesh.frustumCulled = false; mesh.layers.enable(STRATO_OMBRA); g.add(mesh); CORPO_PIL.push(mesh);
    if (p.gen < 0) PIL.scala.add(g);
    else { var pg = mod.parti[p.gen]; g.position.set(p.perno[0] - pg.perno[0], p.perno[1] - pg.perno[1], p.perno[2] - pg.perno[2]); gruppi[p.gen].add(g); }
    gruppi[i] = g; PIL.parti[p.nome] = g;
  });
  PIEDI0 = PIEDI = mod.parti[0].perno[1] * S0;   // il bacino è la radice: dal bacino alle suole
  /* catene della cinematica inversa: le gambe (anca, ginocchio, caviglia) e il braccio destro (pugno a terra nell'atterraggio forte) */
  var per = {}; mod.parti.forEach(function(p){ per[p.nome] = new V3().fromArray(p.perno); });
  if (per['piede.L']){
    ALT_CAV = per['piede.L'].y;
    CATENE.L = catena(per, 'bacino', 'coscia.L', 'gamba.L', 'piede.L', new V3(1, 0, 0));
    CATENE.R = catena(per, 'bacino', 'coscia.R', 'gamba.R', 'piede.R', new V3(1, 0, 0));
    CATENE.bR = catena(per, 'busto', 'braccio.R', 'avambraccio.R', 'mano.R', new V3(-1, 0, 0));
    CATENE.bL = catena(per, 'busto', 'braccio.L', 'avambraccio.L', 'mano.L', new V3(-1, 0, 0));
  }
  mod.punti.forEach(function(pt){
    var nodo = new THREE.Object3D(); nodo.position.fromArray(pt.p);
    nodo.quaternion.setFromUnitVectors(ALTO, new V3().fromArray(pt.d).normalize());
    gruppi[pt.parte].add(nodo);
    var sole = pt.nome.indexOf('suola') === 0, est = fiamma();
    nodo.add(est);
    PIL.prop.push({ nome: pt.nome, nodo: nodo, est: est, sole: sole, len: sole ? 0.82 : 0.62, rad: sole ? 0.042 : 0.027, k: 0, lento: 0, acc: 0, w: new V3(), dir: new V3() });
  });
  PIL.pronto = true;
}

/* ════════════════════════════ particelle (scarico, polvere, scintille), aloni degli ugelli ════════════════════════════
   un solo disegno: quadratini sempre rivolti alla camera, sommati alla luce; i primi quattro sono gli aloni degli ugelli */
var NP = MOBILE ? 520 : 900, NA = 4;
var PT = { p: new Float32Array(NP * 3), v: new Float32Array(NP * 3), vita: new Float32Array(NP), max: new Float32Array(NP), s0: new Float32Array(NP), s1: new Float32Array(NP),
  c: new Float32Array(NP * 3), a: new Float32Array(NP), attr: new Float32Array(NP), corpo: new Int8Array(NP).fill(-1), prossima: NA };
var geoP = new THREE.InstancedBufferGeometry();
geoP.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
geoP.setIndex([0, 1, 2, 0, 2, 3]);
var aP = new THREE.InstancedBufferAttribute(new Float32Array(NP * 3), 3), aC = new THREE.InstancedBufferAttribute(new Float32Array(NP * 4), 4), aS = new THREE.InstancedBufferAttribute(new Float32Array(NP), 1), aV = new THREE.InstancedBufferAttribute(new Float32Array(NP * 3), 3);
[aP, aC, aS, aV].forEach(function(a){ a.setUsage(THREE.DynamicDrawUsage); });
geoP.setAttribute('aP', aP); geoP.setAttribute('aC', aC); geoP.setAttribute('aS', aS); geoP.setAttribute('aV', aV); geoP.instanceCount = NP;
var particelle = new THREE.Mesh(geoP, new THREE.ShaderMaterial({
  uniforms: { uK: uK },
  vertexShader: [
    'uniform float uK; attribute vec3 aP; attribute vec4 aC; attribute float aS; attribute vec3 aV; varying vec2 vQ; varying vec4 vC;',
    /* aV = strada fatta in un attimo (dalla 4.96): le scintille veloci si allungano lungo il loro moto invece di sembrare palline */
    'void main(){ vQ = position.xy; vC = aC; vec4 mv = viewMatrix * vec4(aP, 1.0); vC.a *= smoothstep(0.04 * uK, 0.2 * uK, -mv.z);',
    '  vec2 v = mat3(viewMatrix)[0].xy * aV.x + mat3(viewMatrix)[1].xy * aV.y + mat3(viewMatrix)[2].xy * aV.z; float l = length(v);',
    '  vec2 dir = l > 1e-6 ? v / l : vec2(0.0, 1.0); mv.xy += dir * position.y * (aS + l) + vec2(dir.y, -dir.x) * position.x * aS; gl_Position = projectionMatrix * mv;',
    '  if (aS < 1e-6) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }'
  ].join('\n'),
  /* gli aloni degli ugelli hanno la forza col segno meno: centro piccolo e acceso e sfumatura lunga, come una luce vista da vicino */
  fragmentShader: 'varying vec2 vQ; varying vec4 vC; void main(){ float r = dot(vQ, vQ); if (r > 1.0) discard; float b = 1.0 - r, a = vC.a < 0.0 ? b * b * b / (1.0 + 30.0 * r) : b * b * b * b; gl_FragColor = vec4(vC.rgb * abs(vC.a) * a, 1.0); }',
  blending: THREE.AdditiveBlending, depthWrite: false, transparent: true
}));
particelle.frustumCulled = false; particelle.renderOrder = 9; particelle.visible = false; scene.add(particelle);
/* le grandezze di scintille e sbuffi valgono per K = 1: qui diventano quelle della scala di adesso (le velocità le scala chi chiama) */
function emetti(px, py, pz, vx, vy, vz, vita, s0, s1, r, g, b, a, attr, corpo){
  var i = PT.prossima; PT.prossima = PT.prossima + 1 >= NP ? NA : PT.prossima + 1;
  PT.p[i * 3] = px; PT.p[i * 3 + 1] = py; PT.p[i * 3 + 2] = pz; PT.v[i * 3] = vx; PT.v[i * 3 + 1] = vy; PT.v[i * 3 + 2] = vz;
  PT.vita[i] = vita; PT.max[i] = vita; PT.s0[i] = s0 * K; PT.s1[i] = s1 * K; PT.c[i * 3] = r; PT.c[i * 3 + 1] = g; PT.c[i * 3 + 2] = b; PT.a[i] = a;
  PT.attr[i] = attr || 0; PT.corpo[i] = corpo === undefined ? -1 : corpo;
}
var rv = new V3();
function casuale(s){ do { rv.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1); } while (rv.lengthSq() > 1); return rv.multiplyScalar(s); }
/* scoppio di scintille (frammenti, anelli, urti) */
function scintille(p, col, n, vel, vita, grand, scala){
  var sk = scala || K; grand = (grand || 0.006) * sk / K;
  for (var i = 0; i < n; i++){
    casuale(1).normalize().multiplyScalar((vel || 0.35) * sk * (0.35 + Math.random() * 0.75));
    emetti(p.x, p.y, p.z, rv.x, rv.y, rv.z, (vita || 0.7) * (0.6 + Math.random() * 0.6), grand * 1.4, grand * 0.2, col.x * 2.2, col.y * 2.2, col.z * 2.2, 1, 2.2);
  }
}
function aggiornaParticelle(dt){
  var P_ = PT.p, V_ = PT.v, Pa = aP.array, Ca = aC.array, Sa = aS.array, Va = aV.array;
  for (var i = NA; i < NP; i++){
    if (PT.vita[i] <= 0){ Sa[i] = 0; continue; }
    PT.vita[i] -= dt;
    if (PT.vita[i] <= 0){ Sa[i] = 0; continue; }
    var k = 1 - PT.vita[i] / PT.max[i], at = Math.exp(-PT.attr[i] * dt), i3 = i * 3;
    V_[i3] *= at; V_[i3 + 1] *= at; V_[i3 + 2] *= at;
    P_[i3] += V_[i3] * dt; P_[i3 + 1] += V_[i3 + 1] * dt; P_[i3 + 2] += V_[i3 + 2] * dt;
    /* lo scarico che tocca il suolo si allarga sulla superficie */
    var ci = PT.corpo[i];
    if (ci >= 0 && CORPI[ci].rotto) PT.corpo[i] = ci = -1;
    if (ci >= 0){
      var c = CORPI[ci], cx = P_[i3] - c.c.x, cy = P_[i3 + 1] - c.c.y, cz = P_[i3 + 2] - c.c.z, l = Math.sqrt(cx * cx + cy * cy + cz * cz) || 1;
      tmp5.set(cx / l, cy / l, cz / l);
      var su = suoloDi(c, tmp5) + 0.002 * K;
      if (l < su){
        P_[i3] = c.c.x + tmp5.x * su; P_[i3 + 1] = c.c.y + tmp5.y * su; P_[i3 + 2] = c.c.z + tmp5.z * su;
        var vn = V_[i3] * tmp5.x + V_[i3 + 1] * tmp5.y + V_[i3 + 2] * tmp5.z;
        if (vn < 0){ V_[i3] -= vn * tmp5.x * 1.3; V_[i3 + 1] -= vn * tmp5.y * 1.3; V_[i3 + 2] -= vn * tmp5.z * 1.3; }
        V_[i3] *= 1.35; V_[i3 + 1] *= 1.35; V_[i3 + 2] *= 1.35;
        PT.corpo[i] = -1;
      }
    }
    Pa[i3] = P_[i3]; Pa[i3 + 1] = P_[i3 + 1]; Pa[i3 + 2] = P_[i3 + 2];
    /* moto visto dalla camera, che segue il pilota */
    Va[i3] = (V_[i3] - VEL.x) * 0.007; Va[i3 + 1] = (V_[i3 + 1] - VEL.y) * 0.007; Va[i3 + 2] = (V_[i3 + 2] - VEL.z) * 0.007;
    var f = (1 - k) * (1 - k) * PT.a[i];
    Ca[i * 4] = PT.c[i3]; Ca[i * 4 + 1] = PT.c[i3 + 1]; Ca[i * 4 + 2] = PT.c[i3 + 2]; Ca[i * 4 + 3] = f;
    Sa[i] = mix(PT.s0[i], PT.s1[i], k);
  }
  aP.needsUpdate = true; aC.needsUpdate = true; aS.needsUpdate = true; aV.needsUpdate = true;
}

/* ════════════════════════════ polvere e fumo (dalla 4.96) ════════════════════════════
   sbuffi irregolari che coprono quello che c'è dietro (prima erano dischi di luce): la forma viene dal rumore 3D e cambia mentre lo sbuffo si allarga,
   il sole ne illumina un lato, l'altro resta in ombra, i propulsori li accendono di rosso da vicino. Colore del suolo da
   coloreSuolo(). Vicino al suolo sfumano (niente taglio netto dove il quadratino entra nel terreno). Si disegnano dal più
   lontano al più vicino */
var NFU = MOBILE ? 90 : 240;
var FU = { n: 0, p: new Float32Array(NFU * 3), v: new Float32Array(NFU * 3), vita: new Float32Array(NFU), max: new Float32Array(NFU), s0: new Float32Array(NFU), s1: new Float32Array(NFU),
  c: new Float32Array(NFU * 3), a: new Float32Array(NFU), attr: new Float32Array(NFU), sem: new Float32Array(NFU), z: new Float32Array(NFU), prossima: 0, ordine: [] };
var geoF = new THREE.InstancedBufferGeometry();
geoF.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geoF.setIndex([0, 1, 2, 0, 2, 3]);
var fP = new THREE.InstancedBufferAttribute(new Float32Array(NFU * 4), 4), fC = new THREE.InstancedBufferAttribute(new Float32Array(NFU * 4), 4), fD = new THREE.InstancedBufferAttribute(new Float32Array(NFU * 2), 2);
[fP, fC, fD].forEach(function(a){ a.setUsage(THREE.DynamicDrawUsage); });
geoF.setAttribute('aP', fP); geoF.setAttribute('aC', fC); geoF.setAttribute('aD', fD); geoF.instanceCount = 0;
var uFumo = { tGrana: U(GRANA), uSole: U(SOLE), uSoleCol: U(api.SOLE_COL), uSoleVis: U(1), uAmb: U(new V3(0.05, 0.055, 0.065)), uSuolo: U(new THREE.Vector4(0, 0, 0, -1)), uFuoco: U(FUOCO), uGetto: U(new THREE.Vector4()), uK: uK,
  uBrace: U(new THREE.Vector4()), uBraceCol: U(new V3()), uBraceR: U(1) };   // 5.00: il nucleo del mondo rotto illumina la polvere (uBraceR = 1 / raggio²)
var fumo = new THREE.Mesh(geoF, new THREE.ShaderMaterial({
  defines: DEF_GRANA, uniforms: uFumo,
  vertexShader: [
    'uniform float uK; attribute vec4 aP; attribute vec4 aC; attribute vec2 aD; varying vec2 vQ; varying vec4 vC; varying vec3 vPw; varying vec3 vX; varying vec3 vY; varying vec3 vD;',
    'void main(){ vQ = position.xy; vC = aC; float g = aD.x * 40.0 + aD.y * (aD.x - 0.5) * 1.6, c = cos(g), s = sin(g);',
    '  vec3 rx = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), ry = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);',
    '  vX = rx * c + ry * s; vY = ry * c - rx * s; vPw = aP.xyz + (vX * position.x + vY * position.y) * aP.w; vD = vec3(aD, aP.w);',
    '  vec4 mv = viewMatrix * vec4(vPw, 1.0); vC.a *= smoothstep(0.03 * uK, 0.12 * uK, -mv.z); gl_Position = projectionMatrix * mv; }'
  ].join('\n'),
  fragmentShader: [
    GLSL_GRANA,
    'uniform vec3 uSole; uniform vec3 uSoleCol; uniform float uSoleVis; uniform vec3 uAmb; uniform vec4 uSuolo; uniform vec3 uFuoco; uniform vec4 uGetto; uniform float uK; uniform vec4 uBrace; uniform vec3 uBraceCol; uniform float uBraceR;',
    'varying vec2 vQ; varying vec4 vC; varying vec3 vPw; varying vec3 vX; varying vec3 vY; varying vec3 vD;',
    'void main(){',
    '  float r2 = dot(vQ, vQ); if (r2 > 1.0) discard;',
    '  vec4 n1 = grana(vec3(vQ * 0.17 + vD.x * 7.0, vD.x * 13.0 + vD.y * 0.10)), n2 = grana(vec3(vQ * 0.46 - vD.x * 5.0, vD.x * 3.0 - vD.y * 0.16));',
    '  float r = sqrt(r2), n = n1.a * 0.65 + n2.a * 0.35;',
    '  float den = smoothstep(0.02, 0.62, (1.0 - r) * 1.15 + (n - 0.5) * 2.3 - vD.y * 0.22) * (1.0 - smoothstep(0.72, 1.0, r));',
    '  float a = den * vC.a;',
    '  if (uSuolo.w > 0.0){ float h = length(vPw - uSuolo.xyz) - uSuolo.w; a *= smoothstep(0.0, vD.z * 0.55, h); }',
    '  if (a < 0.003) discard;',
    '  vec3 V = normalize(cameraPosition - vPw);',
    '  vec3 N = normalize(vX * (vQ.x + (n1.x - 0.5) * 1.5 + (n2.x - 0.5) * 0.8) + vY * (vQ.y + (n1.y - 0.5) * 1.5 + (n2.y - 0.5) * 0.8) + V * sqrt(max(1.0 - r2, 0.04)));',
    '  float l = clamp(dot(N, uSole) * 0.62 + 0.38, 0.0, 1.0); l = l * l * (1.0 - 0.35 * den);',
    '  float contro = pow(max(dot(-V, uSole), 0.0), 6.0) * (1.0 - den) * 1.6;',   // controluce: il bordo sottile si accende
    '  vec3 dg = uGetto.xyz - vPw; float g2 = dot(dg, dg);',
    '  vec3 luce = uSoleCol * uSoleVis * (l * 1.15 + contro) + uAmb + uFuoco * uGetto.w * (0.45 + 0.55 * max(dot(N, dg * inversesqrt(g2 + 1e-8)), 0.0)) / (1.0 + g2 * 1800.0 / (uK * uK));',
    '  if (uBrace.w > 0.0){ vec3 db = uBrace.xyz - vPw; float b2 = dot(db, db); luce += uBraceCol * uBrace.w * (0.35 + 0.65 * max(dot(N, db * inversesqrt(b2 + 1e-8)), 0.0)) / (0.3 + b2 * uBraceR); }',
    '  gl_FragColor = vec4(vC.rgb * luce * a, a);',
    '}'
  ].join('\n'),
  blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthWrite: false, transparent: true
}));
fumo.frustumCulled = false; fumo.renderOrder = 7; fumo.visible = false; scene.add(fumo);
function sbuffo(px, py, pz, vx, vy, vz, vita, s0, s1, col, chiaro, a, attr){
  var i = FU.prossima; FU.prossima = (i + 1) % NFU; var i3 = i * 3;
  FU.p[i3] = px; FU.p[i3 + 1] = py; FU.p[i3 + 2] = pz; FU.v[i3] = vx; FU.v[i3 + 1] = vy; FU.v[i3 + 2] = vz;
  FU.vita[i] = FU.max[i] = vita; FU.s0[i] = s0 * K; FU.s1[i] = s1 * K; FU.c[i3] = col.x * chiaro; FU.c[i3 + 1] = col.y * chiaro; FU.c[i3 + 2] = col.z * chiaro;
  FU.a[i] = a; FU.attr[i] = attr; FU.sem[i] = Math.random();
}
function piuLontano(a, b){ return FU.z[b] - FU.z[a]; }
function aggiornaFumo(dt, c){
  var O = FU.ordine, i, i3; O.length = 0;
  var suolo = c ? suoloDi(c, tmp.copy(P).sub(c.c).normalize()) : 0;
  if (c) uFumo.uSuolo.value.set(c.c.x, c.c.y, c.c.z, c.rotto ? -1 : suolo); else uFumo.uSuolo.value.w = -1;
  for (i = 0; i < NFU; i++){
    if (FU.vita[i] <= 0) continue;
    FU.vita[i] -= dt; if (FU.vita[i] <= 0) continue;
    i3 = i * 3; var at = Math.exp(-FU.attr[i] * dt);
    FU.v[i3] *= at; FU.v[i3 + 1] *= at; FU.v[i3 + 2] *= at;
    FU.p[i3] += FU.v[i3] * dt; FU.p[i3 + 1] += FU.v[i3 + 1] * dt; FU.p[i3 + 2] += FU.v[i3 + 2] * dt;
    /* resta sopra il suolo e segue la curva del mondo */
    if (c && !c.rotto){
      tmp.set(FU.p[i3] - c.c.x, FU.p[i3 + 1] - c.c.y, FU.p[i3 + 2] - c.c.z); var l = tmp.length() || 1;
      if (l < c.r * 1.5){ tmp.multiplyScalar(1 / l); var min = suoloDi(c, tmp) + mix(FU.s0[i], FU.s1[i], 1 - FU.vita[i] / FU.max[i]) * 0.3;
        if (l < min){ FU.p[i3] = c.c.x + tmp.x * min; FU.p[i3 + 1] = c.c.y + tmp.y * min; FU.p[i3 + 2] = c.c.z + tmp.z * min; } }
    }
    FU.z[i] = tmp.set(FU.p[i3], FU.p[i3 + 1], FU.p[i3 + 2]).distanceToSquared(camera.position); O.push(i);
  }
  O.sort(piuLontano);
  for (var j = 0; j < O.length; j++){
    i = O[j]; i3 = i * 3; var k = 1 - FU.vita[i] / FU.max[i], j4 = j * 4;
    fP.array[j4] = FU.p[i3]; fP.array[j4 + 1] = FU.p[i3 + 1]; fP.array[j4 + 2] = FU.p[i3 + 2]; fP.array[j4 + 3] = mix(FU.s0[i], FU.s1[i], 1 - (1 - k) * (1 - k));
    fC.array[j4] = FU.c[i3]; fC.array[j4 + 1] = FU.c[i3 + 1]; fC.array[j4 + 2] = FU.c[i3 + 2]; fC.array[j4 + 3] = FU.a[i] * ss(0, 0.08, k) * Math.pow(1 - k, 1.4) * uPil.uLuce.value;
    fD.array[j * 2] = FU.sem[i]; fD.array[j * 2 + 1] = k * 4;
  }
  geoF.instanceCount = O.length; fumo.visible = O.length > 0 && PIL.root.visible;
  if (O.length){ fP.needsUpdate = true; fC.needsUpdate = true; fD.needsUpdate = true; }
  uFumo.uSoleVis.value = uPil.uSoleVis.value;
}
function svuotaFumo(){ for (var i = 0; i < NFU; i++) FU.vita[i] = 0; geoF.instanceCount = 0; fumo.visible = false; }

/* ════════════════════════════ ombra con la forma del pilota (dalla 4.96) ════════════════════════════
   il pilota visto dal sole, disegnato in un quadratino di 512 pixel (profondità e sagoma): lo shader dei mondi ci guarda dentro
   e toglie il sole dove il corpo lo copre. Si rifà a ogni fotogramma, solo vicino a un mondo e col sole che arriva */
var OMB_LATO0 = 0.12, OMB_LATO = OMB_LATO0, rtOmb = null, camOmb = null, matOmb = null, coloreVia = new THREE.Color();
if (SUOLO){
  rtOmb = new THREE.WebGLRenderTarget(512, 512, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, format: THREE.RGBAFormat, type: THREE.UnsignedByteType, depthBuffer: true, stencilBuffer: false });
  camOmb = new THREE.OrthographicCamera(-OMB_LATO / 2, OMB_LATO / 2, OMB_LATO / 2, -OMB_LATO / 2, 0, OMB_LATO); camOmb.layers.set(STRATO_OMBRA);
  matOmb = new THREE.ShaderMaterial({ side: THREE.DoubleSide, vertexShader: 'varying float vZ; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); vZ = gl_Position.z * 0.5 + 0.5; }',
    fragmentShader: 'varying float vZ; void main(){ gl_FragColor = vec4(vZ, 0.0, 0.0, 1.0); }' });
}
var omX = new V3(), omY = new V3();
function ombraPilota(u, forza){
  u.uSagF.value = forza; if (forza <= 0.001) return;
  var R = api.renderer, i, alfa = R.getClearAlpha(), prima = R.getRenderTarget(); R.getClearColor(coloreVia);
  tmp3.copy(P).addScaledVector(SU, HP * 0.5 - PIEDI);
  camOmb.position.copy(tmp3).addScaledVector(SOLE, OMB_LATO / 2); camOmb.up.copy(Math.abs(SU.dot(SOLE)) > 0.95 ? H : SU); camOmb.lookAt(tmp3); camOmb.updateMatrixWorld();
  for (i = 0; i < CORPO_PIL.length; i++) CORPO_PIL[i].material = matOmb;
  R.setClearColor(0x000000, 0); R.setRenderTarget(rtOmb); R.clear(); R.render(PIL.root, camOmb); R.setRenderTarget(prima); R.setClearColor(coloreVia, alfa);
  for (i = 0; i < CORPO_PIL.length; i++) CORPO_PIL[i].material = matPil;
  omX.setFromMatrixColumn(camOmb.matrixWorld, 0); omY.setFromMatrixColumn(camOmb.matrixWorld, 1);
  u.tSag.value = rtOmb.texture; u.uSagO.value.copy(tmp3); u.uSagX.value.copy(omX).multiplyScalar(1 / OMB_LATO); u.uSagY.value.copy(omY).multiplyScalar(1 / OMB_LATO); u.uSagZ.value.copy(SOLE).multiplyScalar(-1 / OMB_LATO);
}
function svuotaParticelle(){ for (var i = 0; i < NP; i++){ PT.vita[i] = 0; aS.array[i] = 0; } aS.needsUpdate = true; }

/* ════════════════════════════ frammenti: tre per mondo, tre intorno a Nemesi ════════════════════════════ */
var FRAMMENTI = [];
CORPI.forEach(function(c, ci){
  var rnd = seme(ci * 31 + 7), dirs = [];
  if (c.id === 'studio') dirs.push(MONDI.studio.bologna.clone().normalize());   // uno proprio sopra Bologna
  if (c.id === 'centro') dirs.push(new V3(0.15, 0.97, 0.18).normalize());
  var tent = 0;
  while (dirs.length < 3 && tent++ < 400){
    var v = new V3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1); if (v.lengthSq() > 1 || v.lengthSq() < 0.05) continue; v.normalize();
    if (dirs.some(function(o){ return o.dot(v) > 0.2; })) continue;
    if (c.id === 'area' && VULC.some(function(vu){ return Math.acos(clamp(v.dot(vu.b), -1, 1)) < vu.rk + 0.1; })) continue;
    if (c.id === 'centro' && Math.abs(v.y) > 0.9) continue;
    dirs.push(v);
  }
  dirs.forEach(function(v, k){
    var quota = (c.id === 'centro' ? 0.3 : 0.15) * (KMIN < 1 ? 0.4 : 1), base = c.id === 'area' ? c.r + altoLavaLocale(v) : c.r;
    FRAMMENTI.push({ id: c.id + '-' + k, corpo: c, loc: v.clone().multiplyScalar(base + quota), su: v.clone(), w: new V3(), wu: new V3(),
      preso: SALVA.f.indexOf(c.id + '-' + k) >= 0, lampo: 0, fase: rnd() * 6.28 });
  });
});
/* con il terreno vero i frammenti stanno sopra le colline, non dentro (si rifà a ogni avvio: Nemesi prima del gioco può essere girata) */
function quotaFrammenti(){
  if (!TERR) return;
  FRAMMENTI.forEach(function(f){ var c = f.corpo; c.padre.updateMatrixWorld(true); nT0.copy(f.su).transformDirection(c.padre.matrixWorld);
    (c.m || NEMESI).sfera.getWorldQuaternion(tmpQ).invert(); nT0.applyQuaternion(tmpQ);
    f.loc.copy(f.su).multiplyScalar(c.r + (c === LAVA ? altoLavaLocale(nT0) : 0) + TERR.altezza(c, nT0.x, nT0.y, nT0.z) + (c.id === 'centro' ? 0.10 : 0.05)); });
}
var NF = FRAMMENTI.length;
/* cristalli (ottaedri allungati) e colonne di luce sopra di loro, per trovarli da lontano. Sul bordo di un triangolo le coordinate passano
   appena oltre 1: senza max() la potenza di un numero negativo dava una palla bianca in cima alla colonna (corretto nella 5.00) */
var geoCr = new THREE.InstancedBufferGeometry().copy(new THREE.OctahedronGeometry(1, 0));
var crP = new THREE.InstancedBufferAttribute(new Float32Array(NF * 3), 3), crU = new THREE.InstancedBufferAttribute(new Float32Array(NF * 3), 3),
  crC = new THREE.InstancedBufferAttribute(new Float32Array(NF * 3), 3), crK = new THREE.InstancedBufferAttribute(new Float32Array(NF * 4), 4);
[crP, crU, crK].forEach(function(a){ a.setUsage(THREE.DynamicDrawUsage); });
geoCr.setAttribute('aP', crP); geoCr.setAttribute('aU', crU); geoCr.setAttribute('aC', crC); geoCr.setAttribute('aK', crK); geoCr.instanceCount = NF;
FRAMMENTI.forEach(function(f, i){ var c = f.corpo.col; crC.array[i * 3] = c.x; crC.array[i * 3 + 1] = c.y; crC.array[i * 3 + 2] = c.z; });
var BASE_VS = [
  'vec3 ruota(vec3 p, vec3 u, float a){',   // p nel riferimento con l'alto u, girato di a intorno a u
  '  vec3 x = normalize(abs(u.y) < 0.95 ? cross(u, vec3(0.0, 1.0, 0.0)) : cross(u, vec3(1.0, 0.0, 0.0))); vec3 z = cross(x, u);',
  '  float c = cos(a), s = sin(a); vec3 xr = x * c + z * s; vec3 zr = z * c - x * s;',
  '  return xr * p.x + u * p.y + zr * p.z;',
  '}'
].join('\n');
var cristalli = new THREE.Mesh(geoCr, new THREE.ShaderMaterial({
  uniforms: { uSole: U(SOLE), uTempo: U(0) },
  vertexShader: [BASE_VS,
    'attribute vec3 aP; attribute vec3 aU; attribute vec3 aC; attribute vec4 aK; varying vec3 vN; varying vec3 vC; varying float vF; varying vec3 vPw;',
    'void main(){',
    '  vec3 p = ruota(position * vec3(1.0, 1.75, 1.0), aU, aK.y); vec3 n = ruota(normal * vec3(1.0, 0.57, 1.0), aU, aK.y);',
    '  vec3 pw = aP + p * aK.x; vPw = pw; vN = normalize(n); vC = aC; vF = aK.w;',
    '  gl_Position = projectionMatrix * viewMatrix * vec4(pw, 1.0);',
    '  if (aK.z < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);',
    '}'].join('\n'),
  fragmentShader: [
    'uniform vec3 uSole; varying vec3 vN; varying vec3 vC; varying float vF; varying vec3 vPw;',
    'void main(){ vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vPw);',
    '  float f = pow(max(1.0 - abs(dot(N, V)), 0.0), 2.0); float l = 0.35 + 0.65 * max(dot(N, uSole), 0.0);',
    '  vec3 c = vC * (0.55 + 1.3 * l) + vC * f * 2.4 + vec3(1.0) * vF * 4.0;',
    '  gl_FragColor = vec4(c, 1.0); }'].join('\n')
}));
cristalli.frustumCulled = false; cristalli.visible = false; scene.add(cristalli);
var geoCo = new THREE.InstancedBufferGeometry();
geoCo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); geoCo.setIndex([0, 1, 2, 0, 2, 3]);
geoCo.setAttribute('aP', crP); geoCo.setAttribute('aU', crU); geoCo.setAttribute('aC', crC); geoCo.setAttribute('aK', crK); geoCo.instanceCount = NF;
var colonne = new THREE.Mesh(geoCo, new THREE.ShaderMaterial({
  uniforms: { uLen: U(0.32), uLarg: U(0.009), uK: uK },
  vertexShader: [
    'uniform float uLen; uniform float uLarg; uniform float uK; attribute vec3 aP; attribute vec3 aU; attribute vec3 aC; attribute vec4 aK; varying vec2 vQ; varying vec3 vC; varying float vA; varying vec3 vPw;',
    'void main(){ vec3 lato = normalize(cross(aU, normalize(cameraPosition - aP)) + 1e-6);',
    '  vec3 pw = aP + aU * (position.y * uLen) + lato * (position.x * uLarg * clamp(distance(cameraPosition, aP) / 0.6, uK, 1.0) * (1.0 + position.y * 0.6));',
    '  vQ = position.xy; vC = aC; vA = aK.z; vPw = pw; gl_Position = projectionMatrix * viewMatrix * vec4(pw, 1.0);',
    '  if (aK.z < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }'].join('\n'),
  fragmentShader: 'uniform float uK; varying vec2 vQ; varying vec3 vC; varying float vA; varying vec3 vPw; void main(){ float o = max(1.0 - vQ.x * vQ.x, 0.0), a = pow(max(1.0 - vQ.y, 0.0), 2.2) * o * o * o * vA * smoothstep(0.03 * uK, 0.3 * uK, distance(cameraPosition, vPw)); gl_FragColor = vec4(vC * a * 0.55, 1.0); }',
  blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide
}));
colonne.frustumCulled = false; colonne.renderOrder = 6; colonne.visible = false; scene.add(colonne);
function presiDi(c){ return FRAMMENTI.filter(function(f){ return f.corpo === c && f.preso; }).length; }
function presiTutti(){ return FRAMMENTI.filter(function(f){ return f.preso; }).length; }

/* anelli al neon di Nemesi (il gioco li legge dalla scena: il sistema è fermo mentre si gioca) */
var ANELLI = [[NEMESI.neon, R0 * 1.52, 1], [NEMESI.neon2, R0 * 1.9, 0.75]].map(function(a){ return { g: a[0], R: a[1], base: a[2], n: new V3(), lampo: 0 }; });
function leggiAnelli(){ ANELLI.forEach(function(a){ var m = a.g.children[0]; m.updateMatrixWorld(true); a.n.set(0, 0, 1).applyQuaternion(m.getWorldQuaternion(tmpQ)).normalize(); }); }
/* geyser di Contatti: le bocche e le loro fasi (le stesse del disegno dei getti) */
var CT = PER_ID.contatti, qCt = new Q4();
var BOC = api.BOCCHE.map(function(b, i){
  var fa = MONDI.contatti.geyser.geometry.attributes.aFase.array[i];
  return { n: new V3(b[0], b[1], b[2]).normalize(), fase: fa, alto: (i < 4 ? 0.42 : 0.28) * 1.15, w: new V3() };
});

/* ════════════════════════════ stato del pilota ════════════════════════════ */
var stato = 'spento';   // spento, entrata, gioco, uscita
var pannello = null;    // sezione aperta sopra il gioco (il gioco è in pausa)
var P = new V3(), VEL = new V3(), SU = new V3(0, 1, 0), H = new V3(0, 0, -1), CU = api.su;   // CU: l'alto della camera (lo legge mondi.js)
var QB = new Q4(), QT = new Q4(), mB = new THREE.Matrix4(), axX = new V3();
var terra = false, terraC = null, terraN = new V3(0, 1, 0), terraK = 0, voloK = 0, rollK = 0, virata = 0;
var spintaK = 0, turboK = 0, energia = 1, sospeso = 0, caldo = 0, orologio = 0;
var corpo = CORPI[0], gVec = new V3(), gNuova = new V3(), wP = 1;
var IN = { su: 0, giu: 0, ava: 0, ind: 0, sx: 0, dx: 0, turbo: 0, levaX: 0, levaY: 0, padX: 0, padY: 0, tSu: 0, tGiu: 0, tTurbo: 0 };
var CF = new V3(0, 0, -1), PITCH = -0.32, DIST = 0.33, trascina = null, ultimoTrascina = -10, CAMP = new V3(), CAMT = new V3(), camPronta = false;
var giroK = 0;
var cool = {}, visto = {}, tlEntrata = null, tlUscita = null, ultimoPulv = 0;
/* movimenti (dalla 3.92): carica e stacco del decollo (secondi, -1 = no), peso della cinematica inversa delle gambe, atterraggio forte,
   gambe che si allungano verso il suolo, accelerazione e rotazione del verso (per gambe e braccia in ritardo e per i passetti) */
var giuTerr = 0, carica = -1, stacco = -1, caricaK = 0, ikW = 0, eroeK = 0, raggiungi = 0, accS = new V3(), velPrima = new V3(), Hprima = new V3(0, 0, -1), omH = 0;
/* 5.00: girV = velocità con cui gira il corpo; tCont = secondi al contatto col suolo; slitta = frenata coi piedi a terra; giuC = bacino sceso nella carica;
   avP = quanto si va avanti rispetto al verso (1 avanti, -1 indietro); suMon = monumento su cui si sta; gradino = salto del suolo da smaltire; quotaV = quanto in fretta sale o scende il suolo sotto di lui; MV = molle */
var girV = 0, girLato = 0, tCont = 9, slitta = 0, giuC = 0, avP = 1, suMon = null, dirV = new V3(), vuole = false, slitP = 0, gradino = 0, quotaS = 0, quotaV = 0, gradV = 0, omB = new V3();
function molla(){ return { x: 0, v: 0 }; }
var MV = { volo: molla(), sosp: molla(), sal: molla(), mira: molla(), tuf: molla(), roll: molla(), ax: molla(), ay: molla(), br: molla(), sp: molla() };
/* inseguimento che parte e si ferma piano, senza rimbalzi (w = prontezza) */
function segui(s, meta, w, dt){ var d = s.x - meta, q = (s.v + w * d) * dt, e = Math.exp(-w * dt); s.v = (s.v - w * q) * e; s.x = meta + (d + q) * e; return s.x; }
var ONDA = { c: null, p: new V3(), t: 0, dur: 0.5, F: 0, R: 0.1 };   // onda di luce sul suolo (decollo, atterraggio)
/* volo automatico (dalla 4.04): on = modalità scelta con lo switch «Manuale / Auto» (resta salvata), mira = il mondo che il pilota
   guarda dritto (si accende), volo = viaggio in corso verso un mondo (decolla, vola evitando gli altri mondi, atterra da solo) */
var AUTO = { on: !!SALVA.auto, mira: null, volo: null, luce: 0, spazio: 0 };
var FRENO = 0;                         // 4.51: 0..1, quanto frenano gli stivali vicino al suolo (atterraggio morbido)
var V_AUTO = 1.9;                      // velocità di crociera del volo automatico
/* visuale del volo automatico (dalla 4.32): sempre da dietro e dall'alto, ma lo sguardo va avanti lungo la rotta e il pilota scende in basso */
var AUTO_AVANTI = 0.2;                 // quanto più avanti del pilota guarda la camera
var AUTO_PITCH = 0.12;                 // quanto si inclina meno verso il basso (radianti)
var AUTO_DIST = 0.25;                  // quanto si allontana in più (frazione della distanza)
var autoK = 0, AVANTI = new V3();      // 0..1: quanto è attiva la visuale; direzione del moto, smorzata
var av1 = new V3(), av2 = new V3(), av3 = new V3(), av4 = new V3(), av5 = new V3(), av6 = new V3(), av7 = new V3(), av8 = new V3();

function comandi(){
  if (AUTO.volo) return { gira: 0, ix: 0, iz: 0, iy: 0, turbo: 0 };   // in volo automatico guida il pilota automatico
  /* dalla 3.91 A D, frecce e leva del telefono girano il pilota (e la visuale con lui); di lato si va solo con la levetta sinistra del gamepad */
  var gira = clamp(IN.dx - IN.sx + IN.levaX, -1, 1), ix = clamp(IN.padX, -1, 1), iz = clamp(IN.ava - IN.ind + IN.levaY + IN.padY, -1, 1);
  var iy = clamp(IN.su + IN.tSu - IN.giu - IN.tGiu, -1, 1);
  return { gira: gira, ix: ix, iz: iz, iy: iy, turbo: IN.turbo || IN.tTurbo };
}
/* scala del pilota (dalla 4.97): dipende solo da quanto è lontano il mondo più vicino. Velocità e distanza della camera cambiano insieme a lui,
   così per chi guida non cambia niente; scatto = si riparte da qui (avvio, prove), senza toccare la velocità */
function aggiornaK(scatto, fisso){
  var a = 1e9, i, piediPrima = PIEDI;
  for (i = 0; i < CORPI.length; i++) a = Math.min(a, P.distanceTo(CORPI[i].c) - CORPI[i].r);
  var nuovo = fisso || Math.pow(KMIN, 1 - ss(K_BASSO, K_ALTO, a)), q = nuovo / K;
  if (q === 1 && !scatto) return;
  K = nuovo; uK.value = K; HP = HP0 * K; S = S0 * K; PIEDI = PIEDI0 * K; OMB_LATO = OMB_LATO0 * K; PIL.scala.scale.setScalar(S);
  CORPI.forEach(function(c){ var u = c.mat.uniforms.uK; if (u) u.value = K; });
  if (camOmb){ camOmb.left = camOmb.bottom = -OMB_LATO / 2; camOmb.right = camOmb.top = OMB_LATO / 2; camOmb.far = OMB_LATO; camOmb.updateProjectionMatrix(); }
  if (stato !== 'spento') camera.near = 0.008 * K;
  if (scatto) return;
  VEL.multiplyScalar(q); CAMP.sub(P).multiplyScalar(q).add(P); CAMT.sub(P).multiplyScalar(q).add(P);
  if (terra) P.addScaledVector(terraN, PIEDI - piediPrima);
}
function gravita(p, out){
  out.set(0, 0, 0); var best = CORPI[0], bestG = -1;
  for (var i = 0; i < CORPI.length; i++){
    var c = CORPI[i]; tmp.copy(c.c).sub(p); var dist = tmp.length();
    if (dist > c.soi) continue;
    var gg = c.g * Math.pow(c.r / Math.max(dist, c.r), 2) * (1 - ss(c.soi * 0.7, c.soi, dist));
    out.addScaledVector(tmp, gg / Math.max(dist, 1e-5));
    if (gg > bestG){ bestG = gg; best = c; }
  }
  return bestG > 0 ? best : null;
}
/* il mondo più vicino alla superficie (per ombra, luce, nome e interazioni) */
function vicino(){
  var best = null, ba = 1e9;
  for (var i = 0; i < CORPI.length; i++){ var c = CORPI[i], a = P.distanceTo(c.c) - c.r; if (a < ba){ ba = a; best = c; } }
  return { c: best, alt: ba };
}

/* 5.00: davanti a un masso alto si piega di lato prima di toccarlo: camminando o correndo lo si aggira, invece di sbatterci contro */
var scA = new V3(), scB = new V3(), scC = new V3(), scLato = 1, scAng = 0;
function schiva(dir, dt){
  var meta = 0, v = Math.max(VEL.length(), 0.6 * V_CAMMINA * K);
  if (terraC && terraC.F > 0.6 && !suMon && dir.lengthSq() > 1e-4) for (var j = 1; j < 4 && !meta; j++){
    scA.copy(dir).addScaledVector(SU, -dir.dot(SU)).normalize();
    scB.copy(P).addScaledVector(scA, v * j * 0.14).sub(terraC.c).normalize().applyQuaternion(terraC.qInv); scC.copy(scB);
    if (!TERR.spingi(terraC, scB, 0, 1)) continue;
    scB.sub(scC).applyQuaternion(tmpQ.copy(terraC.qInv).invert()); scC.crossVectors(SU, scA);
    var la = scB.dot(scC); if (Math.abs(la) > 0.12 * scB.length()) scLato = la > 0 ? 1 : -1;
    meta = scLato * (1.6 - 0.35 * j);
  }
  scAng += (meta - scAng) * smorza(meta ? 11 : 5, dt);
  if (Math.abs(scAng) > 0.01) dir.applyAxisAngle(SU, scAng);
}
function fisica(dt){
  /* volo automatico: Spazio (o il tasto dei propulsori) con un mondo nel mirino parte; S, C, giù o la leva indietro lo annullano */
  var spazio = IN.su || IN.tSu ? 1 : 0;
  FRENO = 0;
  if (AUTO.on && !AUTO.volo && spazio && !AUTO.spazio && AUTO.mira) partiAuto(AUTO.mira);
  AUTO.spazio = spazio;
  if (AUTO.volo && (IN.ind || IN.giu || IN.tGiu || IN.levaY < -0.5 || IN.padY < -0.5)) annullaAuto();
  var k = comandi(), muove = Math.abs(k.ix) + Math.abs(k.iz) > 0.05;
  if (muove || k.iy !== 0) sospeso = 0;
  var c = gravita(P, gVec); if (c) corpo = c;
  var gl = gVec.length();
  wP = ss(0.03, 0.2, gl);   // 1 = vicino a un mondo (si vola sul piano locale), 0 = spazio aperto (si va dove guarda la camera)
  if (gl > 1e-4){ tmp.copy(gVec).multiplyScalar(-1 / gl); SU.lerp(tmp, smorza(0.4 + 4 * wP, dt)).normalize(); }
  /* girare: visuale e pilota insieme, con un attimo di avvio e di arresto (niente scatti) */
  giroK += (k.gira - giroK) * smorza(9, dt);
  if (Math.abs(giroK) > 1e-4){
    var ga = -giroK * (terra ? GIRO_TERRA : GIRO) * dt;
    CF.applyAxisAngle(SU, ga); H.applyAxisAngle(SU, ga);
    if (!terra){ var vs = VEL.dot(SU); tmp.copy(VEL).addScaledVector(SU, -vs).applyAxisAngle(SU, ga * 0.85); VEL.copy(tmp).addScaledVector(SU, vs); }   // in volo anche la velocità curva
  }
  /* direzione voluta: sul piano locale (relativa alla camera) o, nello spazio, lungo lo sguardo */
  CF.addScaledVector(SU, -CF.dot(SU)); if (CF.lengthSq() < 1e-8) CF.copy(H); CF.normalize();
  var dx = tmp2.crossVectors(CF, SU).normalize();
  var pa = clamp((PITCH - PITCH0) * 1.25, -1.35, 1.35);   // nello spazio si va dove si guarda: con la camera normale, dritti
  var guarda = tmp3.copy(CF).multiplyScalar(Math.cos(pa)).addScaledVector(SU, Math.sin(pa));
  var dir = tmp4.copy(CF).multiplyScalar(k.iz).addScaledVector(dx, k.ix);
  tmp.copy(guarda).multiplyScalar(k.iz).addScaledVector(dx, k.ix);
  dir.lerp(tmp, 1 - wP);
  var dl = dir.length(); if (dl > 1) dir.multiplyScalar(1 / dl);
  var tk = AUTO.volo ? (AUTO.volo.crociera && VEL.length() > 1.1 * K ? 1 : 0) : k.turbo && energia > 0.02 && muove ? 1 : 0;
  turboK += (tk - turboK) * smorza(tk ? 5 : 3, dt);
  if (AUTO.volo) energia = Math.min(1, energia + dt * 0.1);
  else energia = tk ? Math.max(0, energia - dt * (terra ? 0.08 : 0.2)) : Math.min(1, energia + dt * (terra ? 0.2 : 0.1));   // a terra la corsa consuma meno (dalla 3.92)
  if (terra && muove) schiva(dir, dt); else scAng = 0;
  dirV.copy(dir); vuole = muove;
  if (terra){
    /* a terra si cammina (col turbo si corre); Spazio: si piega sulle gambe con i propulsori accesi, le distende spingendo coi piedi, poi stacca da terra */
    var vn = VEL.dot(terraN);
    tmp.copy(VEL).addScaledVector(terraN, -vn);
    var vc = V_CAMMINA * (1 + tk * (CORSA - 1)) * (1 - 0.8 * eroeK) * (carica >= 0 ? 0.35 : 1) * K;
    /* 5.00: chi si gira rallenta e poi riparte; mirando, di lato e all'indietro si va più piano */
    if (muove){ var frn = dir.dot(H) / clamp(dl, 0.05, 1); vc *= LZ.t >= 0 ? mix(0.45, 0.85, ss(-0.2, 0.9, frn)) : mix(0.22, 1, ss(-0.35, 0.75, frn)); }
    if (muove && terraC && !suMon) vc *= clamp(1 - pendenza(terraC, terraN, dir) * 0.8, 0.3, 1.12);   // in salita si va più piano
    tmp5.copy(dir).addScaledVector(terraN, -dir.dot(terraN)).multiplyScalar(vc);
    /* contro una parete non si sale: si scivola di lato; se ci si finisce sopra si torna giù (4.99) */
    var rip = LUOGHI && terraC === LUOGHI.corpo && !suMon ? ripido(terraC, terraN, tmp3) : 0;   // solo su Portfolio: sugli altri mondi i pendii si salgono
    if (rip > 1.15){ var salgo = tmp5.dot(tmp3); if (salgo > 0) tmp5.addScaledVector(tmp3, -salgo * ss(1.15, 1.6, rip)); tmp5.addScaledVector(tmp3, -V_CAMMINA * K * 1.6 * ss(1.6, 2.6, rip)); }
    /* 5.00: si parte, si gira e si frena con una spinta umana (al massimo circa 25 m/s²): arrivando veloci si striscia invece di fermarsi di colpo */
    tmp2.copy(tmp5).sub(tmp); var dV = tmp2.length();
    if (dV > 1e-9) tmp.addScaledVector(tmp2, Math.min(smorza(muove ? (tk ? 4.2 : 6) : 8, dt), 1.05 * K * dt / dV));
    VEL.copy(tmp);
    if (k.iy > 0 && carica < 0) avviaCarica();
    if (carica >= 0){
      carica += dt;
      if (carica >= CARICA + SPINTA){ carica = -1; VEL.addScaledVector(terraN, 0.14 * K); terra = false; stacca(); suMon = null; }
    }
  } else if (AUTO.volo){
    pilotaAuto(dt);
  } else {
    var acc = tmp5.copy(gVec).multiplyScalar(K);
    if (sospeso > 0) acc.set(0, 0, 0);
    if (k.iy > 0) acc.addScaledVector(gVec, -0.95 * K).addScaledVector(SU, A_SU * K);   // la spinta vince la gravità
    if (k.iy < 0) acc.addScaledVector(SU, -A_GIU * K);
    if (stacco >= 0 && stacco < 0.28) acc.addScaledVector(SU, (k.iy > 0 ? 0.45 : 1.7) * K);   // 5.00: la spinta del decollo cresce, non parte di colpo
    /* 4.51: atterraggio morbido. Vicino al suolo, scendendo veloci senza premere giù, gli stivali frenano come un razzo che atterra:
       la discesa ammessa cala con l'altezza. Premendo giù (C) si arriva forte, anche in ginocchio */
    if (k.iy === 0 && wP > 0.5 && corpo && !corpo.rotto){
      tmp.copy(P).sub(corpo.c); var dC = tmp.length() || 1; tmp.multiplyScalar(1 / dC);
      var hS = (dC - sostegno(corpo, tmp, dC - PIEDI, 0.3 * HP) - PIEDI) / K, vS = VEL.dot(SU) / K, vOk = -(0.1 + Math.max(0, hS) * 1.5);
      if (hS < 0.3 && vS < vOk){ FRENO = clamp01((vOk - vS) * 5); acc.addScaledVector(SU, 3.4 * FRENO * K); }
      /* dalla 4.97 il mondo è grande: andando avanti il corpo disteso plana (la gravità pesa poco), e davanti a una collina si sale quanto basta */
      if (muove){
        tmp3.copy(VEL).addScaledVector(SU, -VEL.dot(SU)); var vh = tmp3.length();
        acc.addScaledVector(gVec, -0.88 * K * ss(0.25, 0.8, vh / (V_ARIA * K)) * (1 - ss(1.5, 4, hS)));
        if (vh > 0.05 * K && KMIN < 1) for (var av = 1; av < 4; av++){
          tmp2.copy(P).addScaledVector(tmp3, av * 0.22).sub(corpo.c).normalize();
          var serve = suoloDi(corpo, tmp2) + PIEDI + 0.03 * K - dC, su = (serve / (av * 0.22) - VEL.dot(SU)) / K;
          if (su > 0) acc.addScaledVector(SU, Math.min(3.4, su * 7) * K);
        }
      }
    }
    acc.addScaledVector(dir, mix(A_SPAZIO, A_ARIA, wP) * (1 + tk * 1.4) * K);
    VEL.addScaledVector(acc, dt);
    var vv = VEL.dot(SU), hv = tmp.copy(VEL).addScaledVector(SU, -vv);
    hv.multiplyScalar(Math.exp(-(muove ? 0.35 : mix(0.4, 1.0, wP)) * dt));
    /* presa: quando si va in una direzione, la parte di velocità di lato si spegne in fretta (le curve tengono) */
    if (muove && dl > 0.05){
      tmp2.copy(dir).addScaledVector(SU, -dir.dot(SU)); var l2 = tmp2.length();
      if (l2 > 1e-4){ tmp2.multiplyScalar(1 / l2); var avanti = hv.dot(tmp2); tmp3.copy(hv).addScaledVector(tmp2, -avanti);
        hv.addScaledVector(tmp3, -smorza(PRESA * mix(0.6, 1, wP), dt)); if (avanti < 0) hv.addScaledVector(tmp2, -avanti * smorza(PRESA * 0.6, dt)); }
    }
    vv *= Math.exp(-(sospeso > 0 ? 3 : k.iy !== 0 ? 0.5 : 0.12 + 0.3 * (1 - wP)) * dt);
    var vmaxH = mix(V_SPAZIO, V_ARIA, wP) * (1 + tk * (TURBO - 1)) * K;
    var lh = hv.length(); if (lh > vmaxH) hv.multiplyScalar(mix(1, vmaxH / lh, smorza(5, dt)));
    var vmaxV = mix(V_SPAZIO * 0.85, V_SU, wP) * (1 + tk * 0.9) * K;
    vv = clamp(vv, -mix(1.0, 2.4, clamp01((K - KMIN) / (1 - KMIN + 1e-6))) * K, vmaxV);   // più il pilota è piccolo, più la discesa dura
    /* 5.00: scendendo su un monumento senza toccare i tasti di direzione, il pilota si porta piano sopra il punto più comodo della cima */
    if (LUOGHI && !muove && k.iy <= 0 && corpo === LUOGHI.corpo && LUOGHI.attivi()){
      var tira = LUOGHI.posto(tmp5.copy(P).addScaledVector(SU, -PIEDI), postoV);
      if (tira > 0){ postoV.addScaledVector(SU, -postoV.dot(SU)).multiplyScalar(2.6); var lpo = postoV.length(); if (lpo > 0.45 * K) postoV.multiplyScalar(0.45 * K / lpo); hv.addScaledVector(postoV.sub(hv), tira * smorza(4, dt)); }
    }
    VEL.copy(hv).addScaledVector(SU, vv);
    if (sospeso > 0) sospeso -= dt;
  }
  if (terra && terraC && terraC.vel) trasporta(terraC, dt, 1);
  else if (!AUTO.volo && corpo.F > 0 && corpo.vel) trasporta(corpo, dt, corpo.F);   // anche l'aria gira col mondo: restando sospesi il suolo non scappa
  P.addScaledVector(VEL, dt);
  /* vicino a un mondo il moto segue la curva della superficie: velocità, verso e camera girano con l'alto locale
     (senza, sui mondi piccoli si andava dritti per la tangente e si scappava nello spazio) */
  if (!terra && !AUTO.volo && wP > 0.02 && gl > 1e-4){
    gravita(P, gNuova); var gl2 = gNuova.length();
    if (gl2 > 1e-4){
      tmp.copy(gVec).multiplyScalar(-1 / gl); tmp2.copy(gNuova).multiplyScalar(-1 / gl2);
      tmpQ.setFromUnitVectors(tmp, tmp2); tmpQ2.identity().slerp(tmpQ, wP);
      VEL.applyQuaternion(tmpQ2); H.applyQuaternion(tmpQ2); CF.applyQuaternion(tmpQ2); QB.premultiply(tmpQ2);
    }
  }
  collisioni(dt);
  if (AUTO.volo){
    AUTO.volo.t += dt;
    if (terra && carica < 0 && AUTO.volo.t > 0.3) fineAuto(terraC);
    else if (AUTO.volo.t > 45) annullaAuto();
  }
}
/* ════════════════════════════ volo automatico (dalla 4.04) ════════════════════════════
   Con lo switch su «Auto» il pilota cammina e vola come sempre, ma il mondo che guarda dritto davanti a sé (a terra conta il verso
   del pilota, nello spazio lo sguardo della camera) diventa il bersaglio: si accende e ha il segno sullo schermo. Spazio: decolla
   (la carica sulle gambe, se è a terra), sale, punta il mondo girando intorno a quelli in mezzo, rallenta e atterra in piedi. */
function cercaMira(){
  if (!AUTO.on || stato !== 'gioco' || pannello) return null;
  if (AUTO.volo) return AUTO.volo.c;
  /* dalla 4.31 basta che il mondo si veda sullo schermo (non coperto da un altro mondo): vince il più vicino al centro
     della visuale; quello già nel mirino ha un vantaggio, così girando non salta subito su un altro */
  var vc = vicino(), qui = terra ? terraC : vc.alt < vc.c.r * 0.6 ? vc.c : null;
  var cp = camera.position, asp = camera.aspect || 1, best = null, bv = Infinity;
  for (var i = 0; i < CORPI.length; i++){
    var c = CORPI[i]; if (c === qui || c.rotto) continue;
    var sc = av7.copy(c.c).project(camera);
    if (sc.z < -1 || sc.z > 1 || Math.abs(sc.x) > 0.96 || Math.abs(sc.y) > 0.94) continue;   // dietro o fuori dallo schermo
    if (coperto(c, cp)) continue;
    var v = Math.hypot(sc.x * asp, sc.y) * (c === AUTO.mira ? 0.6 : 1);
    if (v < bv){ bv = v; best = c; }
  }
  return best;
}
/* il mondo c si vede dalla camera o un altro mondo (anche quello sotto i piedi) ci sta davanti? */
function coperto(c, cp){
  var dir = av8.copy(c.c).sub(cp), dist = dir.length(); if (dist < 1e-4) return false; dir.multiplyScalar(1 / dist);
  for (var k = 0; k < CORPI.length; k++){
    var b = CORPI[k]; if (b === c) continue;
    var t = av6.copy(b.c).sub(cp).dot(dir); if (t <= 0 || t >= dist) continue;
    if (av6.copy(cp).addScaledVector(dir, t).distanceTo(b.c) < b.r * 0.97) return true;
  }
  return false;
}
function illumina(c){
  if (c.id === 'centro') api.impulso(av6.copy(P).sub(NEMESI.g.position));
  else api.accendi(c.id, true);
}
function aggiornaMira(dt){
  var m = cercaMira();
  if (m !== AUTO.mira){
    AUTO.mira = m; AUTO.luce = 0;
    if (m && !AUTO.volo){ illumina(m); suono('bip'); }
  } else if (m && !AUTO.volo){
    AUTO.luce += dt;
    if (AUTO.luce > 1.9 && m.id !== 'centro'){ AUTO.luce = 0; illumina(m); }   // finché resta nel mirino si riaccende
  }
}
function partiAuto(c){
  if (!c || AUTO.volo || stato !== 'gioco' || pannello) return false;
  AUTO.volo = { c: c, t: 0, da: terra ? terraC : null, crociera: false, giu: false, d0: Math.max(0.3, P.distanceTo(c.c) - c.r) };
  AUTO.mira = c; illumina(c);
  if (terra){ if (carica < 0) avviaCarica(); }
  else { suono('decollo'); sospeso = 0; }
  messaggio('Rotta su ' + c.nome, c.hex);
  return true;
}
function annullaAuto(){
  if (!AUTO.volo) return;
  AUTO.volo = null; AUTO.mira = null; sospeso = 1.2;   // resta sospeso un attimo dov'è
  messaggio('Volo annullato', '#A4A4AE', 1600);
}
function fineAuto(c){
  var v = AUTO.volo; AUTO.volo = null; AUTO.mira = null;
  if (v && c === v.c){ messaggio('Sei su ' + c.nome, c.hex, 2000); api.accendi(c.id, true); }
}
function pilotaAuto(dt){
  var A = AUTO.volo, T = A.c;
  var to = av1.copy(T.c).sub(P), dT = to.length(), nT = av2.copy(to).multiplyScalar(-1 / dT);   // nT: dal centro del bersaglio verso il pilota
  var alt = dT - suoloDi(T, nT) - PIEDI, des = av3, vel;
  A.crociera = false; A.giu = false;
  if (A.da && (A.t < 0.7 || A.t < 4 && P.distanceTo(A.da.c) - A.da.r < 0.16)){
    /* salita: si stacca dal mondo di partenza, già un poco verso il bersaglio */
    des.copy(SU).addScaledVector(to, 0.4 / dT).normalize(); vel = 0.62 * K;
  } else if (alt > T.r * 0.7 + 0.12){
    /* crociera: dritti verso il bersaglio, girando intorno ai mondi in mezzo. 4.51: la velocità massima dipende dalla distanza
       (fra mondi vicini si vola piano, il viaggio dura almeno 2-3 secondi), si accelera e si frena con dolcezza */
    des.copy(to).multiplyScalar(1 / dT); evita(des, T, dT);
    vel = Math.min(clamp(0.32 * A.d0, 0.7, V_AUTO), 0.32 + alt * 0.85, 0.45 + A.t * 0.95) * Math.max(K, 0.3);
    A.crociera = true;
  } else {
    /* discesa: in piedi, verso il suolo, sempre più piano; 4.51: tocca terra a circa 0,065 (prima 0,3: atterraggio brusco),
       gli stivali spingono per frenare */
    des.copy(nT).negate(); vel = clamp(0.065 + alt / K * 1.05, 0.065, 0.85) * K;
    A.giu = true;
  }
  VEL.lerp(av4.copy(des).multiplyScalar(vel), smorza(A.crociera ? 2.6 : 4, dt));
  /* in crociera nello spazio l'alto del pilota si mette di traverso al moto: la camera resta dietro e lui vola disteso */
  var vl = VEL.length();
  if (A.crociera && vl > 0.2 * K){
    av5.copy(VEL).multiplyScalar(1 / vl); av6.copy(SU).addScaledVector(av5, -SU.dot(av5));
    if (av6.lengthSq() > 1e-4) SU.lerp(av6.normalize(), smorza(2.5 * (1 - wP), dt)).normalize();
  }
}
/* gira intorno ai mondi che stanno sulla rotta (e si allontana da quelli troppo vicini) */
function evita(des, T, dT){
  for (var giro = 0; giro < 2; giro++){
    for (var i = 0; i < CORPI.length; i++){
      var c = CORPI[i]; if (c === T) continue;
      var lib = c.r * 1.35 + 0.12;
      var w = tmp.copy(c.c).sub(P), d = w.length(), s = w.dot(des);
      if (s > -c.r && s < dT){
        var off = tmp2.copy(P).addScaledVector(des, s).sub(c.c), od = off.length();
        if (od < lib){
          if (od < 1e-4){ off.copy(SU).addScaledVector(des, -SU.dot(des)); od = off.length() || 1; }
          des.addScaledVector(off, (lib - od) / lib * 1.6 / od);
        }
      }
      if (d < lib) des.addScaledVector(w, -(lib - d) / lib * 1.5 / d);
      des.normalize();
    }
  }
}
/* i monumenti non si attraversano: tre palle lungo il corpo; a terra si viene spinti solo di lato */
var luVia = new V3(), luPun = new V3();
/* 5.00: dove si può stare in piedi nella direzione n: il suolo del mondo o la cima di un monumento (mondi/luoghi.js). quota = distanza dei piedi dal centro
   del mondo; salto = quanto la cima può stare più in alto dei piedi. Dopo: soM = il monumento trovato (o null), soN = la normale della cima */
var soP = new V3(), soN = new V3(), soC = new V3(), postoV = new V3(), soM = null;
function sostegno(c, n, quota, salto, punto){   // punto: sotto un punto solo (un piede); senza, sotto tutto il corpo
  var h = suoloDi(c, n); soM = null;
  if (LUOGHI && LUOGHI.cima && c === LUOGHI.corpo && quota > h + 0.002 && LUOGHI.attivi()){
    var g = LUOGHI.cima(soP.copy(c.c).addScaledVector(n, quota), soN, salto, punto ? 0 : 0.1 * HP);
    if (g !== null && quota - g > h && soN.dot(n) > 0.68){ h = quota - g; soM = LUOGHI.sotto; }
  }
  return h;
}
/* cima: 0 = nessuna cima sotto i piedi, 1 = c'è, 2 = c'è ed è alta. Lì decide la superficie vera: le forme degli urti sono più grosse e facevano scivolare via */
function fuoriDaiLuoghi(aTerra, cima){
  var tocca = false;
  for (var i = 0; i < 3; i++){
    var s = LUOGHI.spinta(luPun.copy(P).addScaledVector(SU, HP * (i * 0.32 - 0.22)), HP * 0.21, luVia); if (!s) continue;
    var v = luVia.dot(SU); if (cima && v > 0.35 || cima === 2 && i === 0) continue;
    if (aTerra){ if (Math.abs(v) > 0.93) continue; luVia.addScaledVector(SU, -v).normalize(); }
    P.addScaledVector(luVia, Math.min(s, HP * 0.3)); var con = VEL.dot(luVia); if (con < 0) VEL.addScaledVector(luVia, -con); tocca = true;
  }
  return tocca;
}
function collisioni(dt){
  var era = terra, eraMon = suMon; terra = false; suMon = null; if (LUOGHI) LUOGHI.ferma = null;
  var piede = mix(PIEDI, PIEDI * 0.32, voloK);
  for (var i = 0; i < CORPI.length; i++){
    var c = CORPI[i]; if (c.rotto) continue;   // il mondo in pezzi (laser) non ha suolo finché non si ricompone
    tmp.copy(P).sub(c.c); var dist = tmp.length();
    if (dist > c.r * 1.4 + 0.3 || dist < 1e-6) continue;
    tmp.multiplyScalar(1 / dist);
    var salto = era ? 0.3 * HP : Math.max(0.15 * HP, -VEL.dot(tmp) * dt * 1.5);   // 5.00: scendendo veloci la cima di un monumento non si attraversa
    if (LUOGHI && c === LUOGHI.corpo && LUOGHI.attivi()){
      var hq = dist - piede - sostegno(c, tmp, dist - piede, salto), qc = soM && hq < 0.6 * HP ? (dist - piede - suoloDi(c, tmp) > 0.5 * HP ? 2 : 1) : 0;
      if (soM && hq < 1.5 * HP) LUOGHI.ferma = soM;   // il pezzo mobile si ferma prima che il pilota lo tocchi
      if (fuoriDaiLuoghi(era, qc)){ tmp.copy(P).sub(c.c); dist = tmp.length(); tmp.multiplyScalar(1 / dist); }
    }
    /* contro un masso: il pilota gli scivola intorno invece di salirci (atterrando dall'alto ci si sta sopra) */
    if (c.F > 0.6 && dist - c.r < 0.2 && !eraMon){
      nT0.copy(tmp).applyQuaternion(c.qInv); var liscio = c.r + (c.alto ? c.alto(tmp) : 0) + TERR.altezza(c, nT0.x, nT0.y, nT0.z) * c.F;
      if (TERR.spingi(c, nT0, dist - piede - liscio, 0.0008)){ nT0.applyQuaternion(tmpQ.copy(c.qInv).invert()); nT1.copy(nT0).sub(tmp); var lsp = nT1.length(); if (lsp > 1e-9){ nT1.multiplyScalar(1 / lsp); var con = VEL.dot(nT1); if (con < 0) VEL.addScaledVector(nT1, -con); } tmp.copy(nT0); P.copy(c.c).addScaledVector(tmp, dist); }
    }
    var n = tmp, suolo = sostegno(c, n, dist - piede, salto), mon = soM, pen = suolo + piede - dist;
    /* già a terra: in discesa i piedi restano sul suolo anche se scende sotto di loro */
    if (pen > (era ? -0.3 * HP : -0.0015 * K)){
      var urto = 0, vn;
      if (!era){ var nt = mon ? tmp3.copy(soN) : normaleSuolo(c, n, tmp3); urto = Math.max(0, -VEL.dot(nt)); VEL.addScaledVector(nt, urto); }   // urto contro la pendenza vera: di striscio si scivola lungo la collina
      vn = VEL.dot(n); if (vn < 0) VEL.addScaledVector(n, -vn);
      /* resta a terra se non si spinge in su (o durante la carica del decollo); appena staccati, la spinta verso l'alto non si annulla */
      var giu = (comandi().iy <= 0 && vn <= 0.05 * K) || carica >= 0;
      if (giu || era){
        if (giu){
          /* 5.00: un gradino si sale con le gambe, il corpo non salta. Su una discesa regolare invece il corpo segue il suolo: conta solo lo scarto da quello che ci si aspetta */
          if (era && quotaS){
            var dq = (suolo - quotaS) / S, inat = dq - quotaV * dt;
            if (Math.abs(inat) > 0.02 + dt) gradino = clamp(gradino - inat, -0.35, 1.6);
            quotaV += (clamp(dq / Math.max(dt, 1e-4), -6, 6) - quotaV) * smorza(14, dt);
          } else quotaV = 0;
          quotaS = suolo; terra = true; terraC = c; suMon = mon; terraN.copy(n); P.copy(c.c).addScaledVector(n, suolo + piede);
        }
        else if (pen > 0) P.addScaledVector(n, pen);
      } else if (pen > 0) P.addScaledVector(n, pen);
      if (!era && terra) atterrato(c, n, urto / K);
    }
  }
}
/* sul mondo che gira il pilota a terra si muove con la superficie (anche verso e camera) */
var asseW = new V3();
function trasporta(c, dt, quanto){
  var a = c.vel * dt * (RIDOTTO ? 0.2 : 1) * c.m.lento * quanto;
  asseW.set(0, 1, 0).applyQuaternion(c.asse.getWorldQuaternion(tmpQ)).normalize();
  tmpQ2.setFromAxisAngle(asseW, a);
  [P, CAMP, CAMT].forEach(function(v){ v.sub(c.c).applyQuaternion(tmpQ2).add(c.c); }); VEL.applyQuaternion(tmpQ2);
  H.applyQuaternion(tmpQ2); CF.applyQuaternion(tmpQ2); QB.premultiply(tmpQ2); SU.applyQuaternion(tmpQ2); terraN.applyQuaternion(tmpQ2);
  Hprima.applyQuaternion(tmpQ2);
  GAMBE.forEach(function(g){
    [g.anc, g.da, g.a, g.pos].forEach(function(v){ v.sub(c.c).applyQuaternion(tmpQ2).add(c.c); });
    [g.dir, g.daDir, g.aDir, g.fdir].forEach(function(v){ v.applyQuaternion(tmpQ2); });
  });
}
/* decollo (dalla 3.92): prima la carica sulle gambe con i propulsori che si accendono, poi lo stacco con l'onda e la polvere */
function avviaCarica(){ carica = 0; suono('carica'); }
function stacca(){
  stacco = 0; suono('decollo');
  var c = terraC || vicino().c;
  if (c){ tmp4.copy(P).addScaledVector(terraN, -PIEDI); aSuolo(c, tmp4, tmp4); if (!suMon) onda(c, tmp4, 0.55, 0.075 * K); polvere(c, terraN, tmp4, suMon ? 8 : 26, 0.5); }
}
/* atterraggio: il bacino scende e risale (più forte l'urto, più giù); oltre EROE su un ginocchio col pugno a terra */
function atterrato(c, n, v){
  var eroe = v > EROE && stato === 'gioco';
  ATT.t = 0; ATT.eroe = eroe;
  ATT.A = eroe ? 0.5 : clamp(0.03 + v * 0.24, 0.035, 0.3);
  ATT.tp = eroe ? 0.17 : 0.08 + ATT.A * 0.35; ATT.hold = eroe ? 0.6 : 0.02; ATT.tr = eroe ? 0.85 : 0.22 + ATT.A * 1.3;
  piantaPiedi(c, n, eroe);
  if (v > 0.26) impatto(v, c, n, eroe);
  else if (PIL.root.visible && stato === 'gioco') suono('passo', 0.4);
}
function impatto(v, c, n, eroe){
  if (!RIDOTTO) FX.scossa = Math.min(eroe ? 0.006 : 0.004, 0.0012 + v * 0.002);
  tmp4.copy(c.c).addScaledVector(n, (suMon ? P.distanceTo(c.c) - PIEDI : suoloDi(c, n)) + 0.002 * K);
  polvere(c, n, tmp4, Math.round(((eroe ? 30 : 14) + v * 26) * (suMon ? 0.35 : 1)), v);
  if (!suMon) onda(c, tmp4, Math.min(eroe ? 0.75 : 1.3, 0.35 + v * 0.7), (eroe ? 0.13 : 0.06 + v * 0.06) * K);
  suono('impatto', Math.min(1, v));
}
/* polvere che si allarga a corona sul suolo (dalla 4.96 sbuffi veri, del colore del suolo); sulla lava anche qualche brace */
var colP = new V3();
function polvere(c, n, p, quanti, v){
  coloreSuolo(c, n, colP); quanti = Math.round(quanti * (RIDOTTO ? 0.5 : 1));
  for (var i = 0; i < quanti; i++){
    var alto = Math.random() < 0.3 ? 1 : 0;
    casuale(1); rv.addScaledVector(n, -rv.dot(n)).normalize();
    var gx = p.x + rv.x * 0.012 * K, gy = p.y + rv.y * 0.012 * K, gz = p.z + rv.z * 0.012 * K;
    rv.multiplyScalar((0.10 + Math.random() * 0.26 * (0.6 + v)) * (alto ? 0.45 : 1)).addScaledVector(n, (0.015 + Math.random() * 0.05) * (alto ? 2 : 1)).multiplyScalar(K);
    sbuffo(gx, gy, gz, rv.x, rv.y, rv.z, 0.8 + Math.random() * 0.9, 0.005 + Math.random() * 0.003, 0.02 + Math.random() * 0.022, colP, 1.25 + Math.random() * 0.5, 0.55 + 0.25 * Math.random(), 3.2);
  }
  if (c === LAVA) for (i = 0; i < quanti; i++){
    casuale(1); rv.addScaledVector(n, -rv.dot(n)).normalize().multiplyScalar(0.08 + Math.random() * 0.2).addScaledVector(n, 0.08 + Math.random() * 0.16).multiplyScalar(K);
    emetti(p.x, p.y, p.z, rv.x, rv.y, rv.z, 0.4 + Math.random() * 0.6, 0.0011, 0.0004, 2.6, 0.7, 0.12, 1, 1.6, -1);
  }
}
/* piccolo sbuffo sotto il piede che si posa: appena un velo camminando, di più correndo */
function sbuffoPasso(c, p, n, cr){
  coloreSuolo(c, n, colP);
  for (var i = 0, q = cr > 0.5 ? 3 : 1; i < q; i++){
    casuale(1); rv.addScaledVector(n, -rv.dot(n)).multiplyScalar((0.02 + 0.03 * cr) * K).addScaledVector(VEL, 0.25).addScaledVector(n, (0.006 + 0.014 * cr) * K);
    sbuffo(p.x, p.y, p.z, rv.x, rv.y, rv.z, 0.45 + 0.4 * Math.random(), 0.0016, 0.005 + 0.006 * cr, colP, 1.4, 0.2 + 0.24 * cr, 3);
  }
}
/* onda di luce sul suolo (la disegna lo shader dei mondi): parte dal punto p e si allarga fino al raggio R */
function onda(c, p, F, R){ ONDA.c = c; ONDA.p.copy(p); ONDA.t = 0; ONDA.F = RIDOTTO ? F * 0.5 : F; ONDA.R = R; ONDA.dur = 0.42 + R / K * 1.6; }

/* ════════════════════════════ orientamento e posa ════════════════════════════ */
function orienta(dt){
  var hv = tmp.copy(VEL).addScaledVector(SU, -VEL.dot(SU)), lh = hv.length(), mira = stato === 'gioco' && LZ.t >= 0, verso = null, a = 0;
  var mirK = segui(MV.mira, mira ? 1 : 0, mira ? 17 : 7, dt), inAlto = 1 - terraK;
  /* 5.00: mirando si guarda il bersaglio, a terra ci si volta dove si vuole andare, in volo dove si sta andando. Il giro ha velocità e accelerazione
     massime (prima partiva di scatto) e, per tornare indietro, sceglie un lato e lo tiene */
  if (mira) verso = tmp5.copy(LZ.mira).sub(P);
  else if (stato === 'gioco' && terra && vuole && !pannello) verso = tmp5.copy(dirV);
  else if (stato === 'gioco' && lh > 0.03 * K) verso = tmp5.copy(hv);
  if (verso){ verso.addScaledVector(SU, -verso.dot(SU)); if (verso.lengthSq() < 1e-10) verso = null; else verso.normalize(); }
  var vd = 0, vM = terra ? 7 : 4.5, aM = (terra ? 45 : 22) * (mira ? 1.6 : 1);
  if (verso){
    a = Math.atan2(tmp2.crossVectors(H, verso).dot(SU), H.dot(verso));
    if (Math.abs(a) > 2.5){ if (!girLato) girLato = a < 0 ? -1 : 1; if (a * girLato < 0) a += girLato * 2 * Math.PI; } else girLato = 0;
    vd = (a < 0 ? -1 : 1) * Math.min(vM, Math.abs(a) * (terra ? 9 : 6), Math.sqrt(1.4 * aM * Math.abs(a)));
  } else girLato = 0;
  LZ.storto = mira ? Math.abs(a) : 0;   // quanto manca per guardare il bersaglio: il colpo aspetta
  girV += clamp(vd * (1 - eroeK) - girV, -aM * dt, aM * dt);
  H.applyAxisAngle(SU, girV * dt); virata = girV - giroK * (terra ? GIRO_TERRA : GIRO);   // con A e D il giro lo fa fisica()
  H.addScaledVector(SU, -H.dot(SU)); if (H.lengthSq() < 1e-8) H.copy(CF); H.normalize();
  if (Math.abs(virata) > 1e-5) QB.premultiply(tmpQ.setFromAxisAngle(SU, virata * dt));   // il corpo gira insieme al verso; la molla qui sotto smorza solo le inclinazioni
  /* fra quanti secondi si tocca il suolo (9 = non si scende): il corpo si raddrizza e le gambe cercano terra in tempo */
  tCont = 9;
  if (!terra && stato === 'gioco' && corpo && !corpo.rotto && wP > 0.3){
    tmp3.copy(P).sub(corpo.c); var dK = tmp3.length() || 1, sce = -VEL.dot(tmp3.multiplyScalar(1 / dK));
    if (sce > 0.03 * K) tCont = Math.max(0, dK - PIEDI - sostegno(corpo, tmp3, dK - PIEDI, 0.3 * HP)) / sce;
  }
  var v = VEL.length() / K, giuP = comandi().iy < 0, plana = vuole && !giuP;
  var vt = terra || stato !== 'gioco' || AUTO.volo && AUTO.volo.giu ? 0 : ss(0.2, 0.62, v) * ss(plana ? 0.12 : 0.3, plana ? 0.5 : 0.95, tCont);   // in discesa del volo automatico resta in piedi
  voloK = clamp01(segui(MV.volo, vt, vt > MV.volo.x ? 5.2 : tCont < 1 ? 13 : 7, dt));
  /* chi cade senza premere niente resta coi piedi verso il suolo: a testa in giù va solo chi si tuffa o avanza */
  var tuffo = clamp01(segui(MV.tuf, vuole || giuP || AUTO.volo ? 1 : 0, 6, dt));
  axX.crossVectors(SU, H);
  mB.makeBasis(axX, SU, H); QT.setFromRotationMatrix(mB);
  /* in volo il corpo si stende verso dove va (in su resta dritto, in picchiata va a testa in giù); all'indietro si inclina soltanto (prima, mirando
     all'indietro, si capovolgeva). Da sospeso si inclina dalla parte in cui accelera e all'indietro quando frena */
  var ang = 0, lat = 0;
  if (voloK > 0.001 && v > 0.02){
    tmp3.copy(VEL).multiplyScalar(1 / (v * K)); var vF = tmp3.dot(H);
    ang = mix(-0.4 * Math.max(0, -vF), Math.min(Math.atan2(Math.max(0, vF), tmp3.dot(SU)) * 0.86, Math.PI * 0.8) * tuffo, ss(-0.25, 0.1, vF)) * (1 - 0.4 * mirK) * voloK;
    lat = 0.4 * tmp3.dot(axX) * voloK;
  }
  ang += clamp(accS.dot(H) * 0.16, -0.28, 0.22) * inAlto * (1 - voloK); lat += clamp(accS.dot(axX) * 0.16, -0.22, 0.22) * inAlto * (1 - voloK);
  if (Math.abs(ang) > 1e-4) QT.premultiply(tmpQ.setFromAxisAngle(axX, ang));
  if (Math.abs(lat) > 1e-4) QT.premultiply(tmpQ.setFromAxisAngle(H, -lat));
  /* nelle curve si piega verso l'interno (5.00: seguendo la velocità si piegava verso l'esterno, con A e D quasi niente) */
  rollK = segui(MV.roll, clamp(-virata * 0.34, -0.8, 0.8) * voloK, 8, dt);
  if (Math.abs(rollK) > 1e-4){ tmp4.set(0, 1, 0).applyQuaternion(QT); QT.premultiply(tmpQ.setFromAxisAngle(tmp4, rollK)); }
  /* il corpo segue con una molla: parte e si ferma piano */
  tmpQ.copy(QT).invert().premultiply(QB); if (tmpQ.w < 0) tmpQ.set(-tmpQ.x, -tmpQ.y, -tmpQ.z, -tmpQ.w);
  var sB = Math.sqrt(Math.max(0, 1 - tmpQ.w * tmpQ.w)), aB = 2 * Math.acos(Math.min(1, tmpQ.w)), wB = terra ? 30 : 15, eB = Math.exp(-wB * dt);
  tmp3.set(tmpQ.x, tmpQ.y, tmpQ.z).multiplyScalar(sB > 1e-6 ? aB / sB : 2);
  tmp4.copy(omB).addScaledVector(tmp3, wB).multiplyScalar(dt);
  omB.addScaledVector(tmp4, -wB).multiplyScalar(eB); var oM = terra ? 12 : 6.4; if (omB.lengthSq() > oM * oM) omB.setLength(oM);
  tmp3.add(tmp4).multiplyScalar(eB); var aN = tmp3.length();
  QB.copy(QT); if (aN > 1e-6) QB.premultiply(tmpQ.setFromAxisAngle(tmp3.multiplyScalar(1 / aN), aN)); QB.normalize();
}
/* ════════════════════════════ pose, passi e cinematica inversa (dalla 3.92) ════════════════════════════
   In aria le pose (riposo, sospeso, volo, caduta) si mescolano e si muovono con l'accelerazione: gambe e braccia restano indietro
   quando si accelera, vanno avanti quando si frena, le ginocchia si piegano quando i propulsori spingono in su.
   A terra le gambe si calcolano con la cinematica inversa: ogni piede resta piantato in un punto del suolo (che gira col mondo) e
   fa un passo quando serve, con un ritmo che dipende dalla velocità: camminata, corsa col turbo (con la fase in volo), passetti
   quando si gira sul posto; fermandosi, un ultimo passo riporta i piedi sotto il corpo. Il bacino sale e scende, ondeggia e gira con
   i passi, il busto gira al contrario, le braccia oscillano, la testa resta sull'orizzonte. Il tallone si alza prima dello stacco
   (il piede ruota sulla punta), la punta si alza prima di appoggiare.
   Atterraggio: scendendo vicino al suolo le gambe si allungano verso terra; al contatto il bacino scende e risale (più forte
   l'urto, più giù); oltre EROE atterra su un ginocchio con il pugno destro a terra e si rialza (subito, se ci si muove).
   Decollo: si piega sulle gambe per CARICA secondi con i propulsori già accesi, poi si stacca e le gambe si distendono spingendo
   prima di lasciare il suolo.
   Angoli delle pose: lato sinistro (il destro è lo specchio: y e z cambiano segno). X: avanti è negativo per braccia e cosce,
   positivo piega il ginocchio e abbassa la punta del piede; Z: positivo apre il braccio sinistro; mano Z 1,4 = palmo in giù. */
var POSE = {
  riposo:  { busto: [0.03, 0, 0], testa: [-0.04, 0, 0], braccio: [0.04, 0, 0.12], avambraccio: [-0.22, 0, 0], mano: [0, 0, 0.12], coscia: [-0.03, 0, 0.03], gamba: [0.06, 0, 0], piede: [0, 0, 0] },
  sospeso: { busto: [0.06, 0, 0], testa: [-0.08, 0, 0], braccio: [0.08, 0, 0.42], avambraccio: [-0.2, 0, 0], mano: [0, 0, 1.38], coscia: [-0.2, 0, 0.06], gamba: [0.42, 0, 0], piede: [0.42, 0, 0] },
  volo:    { busto: [-0.16, 0, 0], testa: [-0.95, 0, 0], braccio: [0.28, 0, 0.15], avambraccio: [-0.04, 0, 0], mano: [0, 0, 1.42], coscia: [0.04, 0, 0.03], gamba: [0.1, 0, 0], piede: [0.68, 0, 0] },
  salita:  { busto: [-0.05, 0, 0], testa: [-0.25, 0, 0], braccio: [0.3, 0, 0.32], avambraccio: [-0.3, 0, 0], mano: [0, 0, 1.3], coscia: [-0.12, 0, 0.04], gamba: [0.28, 0, 0], piede: [0.6, 0, 0] },   // 5.00: in piedi, sale veloce
  caduta:  { busto: [0.1, 0, 0], testa: [-0.3, 0, 0], braccio: [-0.25, 0, 0.9], avambraccio: [-0.6, 0, 0], mano: [0, 0, 0.6], coscia: [-0.5, 0, 0.1], gamba: [0.85, 0, 0], piede: [0.25, 0, 0] }
};
var GIUNTI = ['busto', 'testa', 'braccio', 'avambraccio', 'mano', 'coscia', 'gamba', 'piede'];
var EU = {};
GIUNTI.forEach(function(g){ EU[g] = [0, 0, 0]; });
/* piede (metri del modello): caviglia sopra la suola (dal modello), perni della punta e del tallone, mezza distanza fra i piedi */
var ALT_CAV = 0.105, PUNTA = 0.13, TALLONE = 0.05, LARGO = 0.085, LARGO_PASSO = 0.05;   // 4.51: camminando i piedi vanno quasi sulla linea del corpo
var CATENE = {};
var GAMBE = ['L', 'R'].map(function(lato, i){
  return { lato: lato, s: i ? -1 : 1, f0: i ? 0.5 : 0, giu: true, u: 1, dur: 0.4, alza: 0.06, pitch: 0, lontano: false,
    anc: new V3(), dir: new V3(0, 0, 1), da: new V3(), daDir: new V3(0, 0, 1), a: new V3(), aDir: new V3(0, 0, 1), pos: new V3(), fdir: new V3(0, 0, 1) };
});
GAMBE.validi = false;   // i punti dei piedi sul suolo valgono (si mettono all'atterraggio)
var PASSO = { fase: 0, c: 0, fermo: true, gk: 0, vm: 0, beta: 0.62, f: 1 };
var ATT = { t: 9, A: 0, eroe: false, tp: 0.1, hold: 0, tr: 0.3 };
var GE = new THREE.Euler(), qA = new Q4(), qB = new Q4(), qC = new Q4(), qD = new Q4(), mI = new THREE.Matrix4(), mF = new THREE.Matrix4();
var vA = new V3(), vB = new V3(), vC = new V3(), vD = new V3(), vE = new V3(), gG = new V3(), gL = new V3(), gV = new V3(), gT = new V3(), gHp = new V3();
function qEu(out, x, y, z){ GE.set(x, y, z, 'XYZ'); return out.setFromEuler(GE); }

/* catena di due ossa (radice, mezzo, punta) nel riferimento del genitore della radice; cerniera = asse della piega a riposo */
var IKt = { d: new V3(), pp: new V3(), t1: new V3(), t2: new V3(), k: new V3(), e: new V3(), x: new V3(), y: new V3(), z: new V3(), c: new V3(), m: new THREE.Matrix4() };
function baseOsso(out, cern, dir){   // X = cerniera, Y = verso la radice dell'osso, Z = X × Y
  IKt.y.copy(dir).negate(); IKt.x.copy(cern).addScaledVector(IKt.y, -cern.dot(IKt.y)).normalize(); IKt.z.crossVectors(IKt.x, IKt.y);
  IKt.m.makeBasis(IKt.x, IKt.y, IKt.z); return out.setFromRotationMatrix(IKt.m);
}
function catena(per, gen, a, b, c, cern){
  var r1 = per[b].clone().sub(per[a]), r2 = per[c].clone().sub(per[b]);
  var C = { h: per[a].clone().sub(per[gen]), l1: r1.length(), l2: r2.length(), q1rI: new Q4(), q2rI: new Q4() };
  baseOsso(C.q1rI, cern, r1.normalize()).invert(); baseOsso(C.q2rI, cern, r2.normalize()).invert();
  return C;
}
/* risolve la catena verso il bersaglio t (polo = da che parte va la piega): q1 = rotazione del primo osso nel genitore, q2 = rotazione
   del secondo osso nel genitore (non relativa al primo). Oltre (1 - morbido) della lunghezza la punta resta un poco corta invece di
   scattare dritta. Restituisce la distanza chiesta rispetto alla lunghezza della catena (oltre 1 non ci arriva). */
function ik2(C, t, polo, q1, q2, morbido){
  var d = IKt.d.copy(t).sub(C.h), dist = d.length();
  if (dist < 1e-6){ d.set(0, -1, 0); dist = 1e-6; } else d.multiplyScalar(1 / dist);
  var L = C.l1 + C.l2, vera = dist / L, sm = L * (morbido || 0.035);
  if (dist > L - sm) dist = L - sm * Math.exp(-(dist - (L - sm)) / sm);
  dist = Math.max(dist, Math.abs(C.l1 - C.l2) + 0.03);
  var al = Math.acos(clamp((C.l1 * C.l1 + dist * dist - C.l2 * C.l2) / (2 * C.l1 * dist), -1, 1));
  var pp = IKt.pp.copy(polo).addScaledVector(d, -polo.dot(d));
  if (pp.lengthSq() < 1e-8) pp.set(0, 0, 1).addScaledVector(d, -d.z);
  pp.normalize();
  IKt.t1.copy(d).multiplyScalar(Math.cos(al)).addScaledVector(pp, Math.sin(al));
  IKt.k.copy(C.h).addScaledVector(IKt.t1, C.l1);
  IKt.e.copy(C.h).addScaledVector(d, dist);
  IKt.t2.copy(IKt.e).sub(IKt.k).normalize();
  IKt.c.crossVectors(pp, d).normalize();
  baseOsso(q1, IKt.c, IKt.t1).multiply(C.q1rI);
  baseOsso(q2, IKt.c, IKt.t2).multiply(C.q2rI);
  return vera;
}

/* il suolo: punto della superficie del mondo c sotto (o sopra) il punto p. In cima a un monumento (5.00) il piede sta sulla cima; dove sotto non c'è niente
   torna verso il centro del corpo */
function aSuolo(c, p, out){
  tmp5.copy(p).sub(c.c); var l = tmp5.length() || 1; tmp5.multiplyScalar(1 / l);
  if (suMon && LUOGHI && c === LUOGHI.corpo){
    soC.copy(P).sub(c.c); var q0 = soC.length() - PIEDI, h = q0; soC.normalize();
    for (var i = 0; i < 4; i++){ h = sostegno(c, tmp5, q0, 0.3 * HP, true); if (h > q0 - 0.18 * HP) break; h = q0; if (i < 3) tmp5.lerp(soC, 0.4).normalize(); }
    return out.copy(c.c).addScaledVector(tmp5, h);
  }
  return out.copy(c.c).addScaledVector(tmp5, suoloDi(c, tmp5));
}
/* dove sta un piede da fermo (gG = suolo sotto il bacino, gL = sinistra): sotto l'anca, la punta un poco in fuori. Mirando da fermi (5.00) il sinistro va
   avanti e il destro indietro, girato in fuori, per reggere il colpo */
function postura(){ return MV.mira.x * (1 - PASSO.gk) * terraK * (1 - eroeK); }
function postoPiede(g, out){ var st = postura(); return out.copy(gG).addScaledVector(gL, (LARGO + 0.02 * st) * g.s * S).addScaledVector(H, (g.s > 0 ? 0.15 : -0.14) * st * S); }
function versoPiede(g, n, out){ return out.copy(H).applyAxisAngle(n, g.s * 0.09 - (g.s < 0 ? 0.42 * postura() : 0)); }
/* dove arriva un piede toccando terra: un poco avanti lungo la velocità gV; più veloci della corsa, uno davanti all'altro per frenare */
function piedeArrivo(g, out){ var vm = gV.length() / S; postoPiede(g, out); if (vm > 0.05) out.addScaledVector(gV, (Math.min(0.12, vm * 0.04) + (g.s > 0 ? 0.26 : -0.1) * clamp01((vm - 4.5) / 1.6)) / vm); return out; }
/* mette i piedi a terra (atterraggio); nell'atterraggio forte uno avanti e uno dietro */
function piantaPiedi(c, n, eroe){
  gG.copy(P).addScaledVector(n, -PIEDI); aSuolo(c, gG, gG); gL.crossVectors(n, H).normalize();
  gV.copy(VEL).addScaledVector(n, -VEL.dot(n));
  GAMBE.forEach(function(g){
    piedeArrivo(g, gT);
    if (eroe) gT.addScaledVector(H, (g.s > 0 ? 0.2 : -0.31) * S).addScaledVector(gL, g.s * 0.025 * S);
    aSuolo(c, gT, g.anc); versoPiede(g, n, g.dir);
    g.giu = true; g.u = 1; g.pitch = 0.3 * raggiungi; g.pos.copy(g.anc); g.fdir.copy(g.dir);
  });
  GAMBE.validi = true; PASSO.fermo = true; PASSO.nuovo = true;
}

/* passi: in movimento il ritmo (fase) dice quando alzare un piede; il passo dura quanto deve e finisce dove il piede servirà quando
   appoggia (dove sarà il bacino, avanti di mezzo appoggio, girato come sarà girato il corpo). Da fermi un piede fuori posto fa un passo
   per tornare sotto l'anca (uno alla volta). */
/* 5.00, corsa: la gamba che va avanti segue gli angoli della corsa vera: dopo lo stacco il tallone sale verso il bacino, il ginocchio passa davanti piegato
   e la gamba si distende (prima il piede restava basso e indietro). Ogni riga: quanto del passo è fatto, coscia in avanti, ginocchio piegato, punta in giù (gradi) */
var CORSA_A = [[0, -22, 22, 5], [0.13, -24, 54, 14], [0.28, -5, 90, 16], [0.42, 16, 104, 12], [0.56, 34, 90, 8], [0.7, 45, 58, 4], [0.85, 41, 25, 0], [1, 30, 16, 4]];
function curvaCorsa(u, i){
  var j = 0; while (j < CORSA_A.length - 2 && u > CORSA_A[j + 1][0]) j++;
  var a = CORSA_A[j], b = CORSA_A[j + 1], q = CORSA_A[j - 1] || a, z = CORSA_A[j + 2] || b, h = b[0] - a[0], x = (u - a[0]) / h, x2 = x * x, x3 = x2 * x;
  return (2 * x3 - 3 * x2 + 1) * a[i] + (x3 - 2 * x2 + x) * (b[i] - q[i]) / (b[0] - q[0]) * h + (3 * x2 - 2 * x3) * b[i] + (x3 - x2) * (z[i] - a[i]) / (z[0] - a[0]) * h;
}
/* la caviglia rispetto al bacino in quel momento del passo di corsa: x = avanti, y = sopra il suolo (metri del modello), z = inclinazione del piede */
var ALT_ANCA = 0.89, CORSA_FINE = null, gFw = new V3(), gLat = new V3();
function passoCorsa(u, out){
  var g = Math.PI / 180, h = curvaCorsa(u, 1) * g, k = curvaCorsa(u, 2) * g, a = CATENE.L.l1, b = CATENE.L.l2;
  return out.set(a * Math.sin(h) + b * Math.sin(h - k), ALT_ANCA - a * Math.cos(h) - b * Math.cos(h - k), k - h + curvaCorsa(u, 3) * g);
}
/* la caviglia di un piede appoggiato in pos: il piede ruota intorno alla punta (tallone su) o al tallone (punta su) */
function caviglia(pos, fd, su, pitch, out){
  vB.crossVectors(su, fd); vC.copy(pos).addScaledVector(fd, (pitch > 0 ? PUNTA : -TALLONE) * S);
  return out.copy(pos).addScaledVector(su, ALT_CAV * S).sub(vC).applyAxisAngle(vB, pitch).add(vC);
}
function passi(dt, c, n){
  gG.copy(P).addScaledVector(n, -PIEDI); aSuolo(c, gG, gG);
  gL.crossVectors(n, H).normalize();
  gV.copy(VEL).addScaledVector(n, -VEL.dot(n));
  var vm = gV.length() / S;
  PASSO.vm = vm;
  vm = PASSO.vs = PASSO.fermo ? vm : PASSO.vs + (vm - PASSO.vs) * smorza(18, dt);
  var om = omH, veff = Math.max(vm, Math.abs(om) * 0.24);
  PASSO.c += ((slitta > 0.25 ? 0 : ss(2.3, 3.8, vm)) - PASSO.c) * smorza(9, dt);
  var cr = PASSO.c, f = Math.max(0.85, mix(0.62 + 0.24 * Math.min(vm, 2.4), 1.25 + 0.04 * vm, cr)), beta = mix(0.62, 0.34, cr);
  f = Math.max(f, Math.min(vm, 4.4) / mix(1.55, 2.9, cr));   // 5.00: niente falcate più lunghe delle gambe
  if (Math.abs(om) > 0.5) f = Math.max(f, Math.min(2.7, vm < 0.6 ? Math.max(1.3, Math.abs(om) * 0.42) : Math.abs(om) * 0.36));
  PASSO.f = f; PASSO.beta = beta;
  /* 5.00: arrivando più veloci della corsa si frena strisciando i piedi, poi si riprende a camminare */
  var sl0 = clamp01((vm - 4.5) / 1.6); slitta = sl0 > slitta ? sl0 : slitta + (sl0 - slitta) * smorza(9, dt);
  /* direzione e velocità dei passi cambiano senza scatti, anche urtando un sasso */
  vA.copy(vm > 0.05 ? gV : H); vA.addScaledVector(n, -vA.dot(n)).normalize();
  if (PASSO.fermo || gFw.dot(vA) < -0.5) gFw.copy(vA); else gFw.lerp(vA, smorza(12, dt)); gFw.addScaledVector(n, -gFw.dot(n)).normalize(); gLat.crossVectors(n, gFw);
  var corsaK = CATENE.L ? ss(0.12, 0.65, cr) * ss(0.2, 0.75, avP) : 0;
  var L = vm / f, blocco = eroeK > 0.25 || carica >= 0 || slitta > 0.25;
  GAMBE.forEach(function(g){
    if (!g.giu){ g.lontano = false; g.daTerra = 0; return; }
    g.daTerra = (g.daTerra || 0) + dt;
    if (slitta > 0.02){ if (!PASSO.nuovo) g.anc.addScaledVector(gV, dt * Math.min(1, slitta * 2)); aSuolo(c, g.anc, g.anc); if (slitta > 0.3 && Math.random() < 30 * dt) sbuffoPasso(c, g.anc, n, 1); }
    postoPiede(g, gT); versoPiede(g, n, vA);
    /* il piede a terra non si torce: oltre 0,65 radianti gira sulla punta (5.00) */
    var dd = Math.atan2(vB.crossVectors(g.dir, vA).dot(n), g.dir.dot(vA)); if (Math.abs(dd) > 0.65) g.dir.applyAxisAngle(n, (dd > 0 ? 1 : -1) * Math.min(Math.abs(dd) - 0.65, 9 * dt));
    g.lontano = g.anc.distanceTo(gT) / S > 0.085 || g.dir.dot(vA) < 0.93;
  });
  PASSO.nuovo = false;
  var moto = veff > 0.15 && !blocco, f0 = PASSO.fase, df = 0;
  if (moto){
    if (PASSO.fermo){
      /* si riparte: il primo passo lo fa il piede più indietro rispetto a dove si va (o, girandosi, quello dalla parte giusta) */
      vB.copy(vm > 0.05 ? gV : H).normalize();
      var bL = -vA.copy(GAMBE[0].anc).sub(gG).dot(vB), bR = -vA.copy(GAMBE[1].anc).sub(gG).dot(vB);
      if (vm < 0.05){ bL = om > 0 ? 1 : 0; bR = om > 0 ? 0 : 1; }
      f0 = frac((bL >= bR ? beta : beta - 0.5) - 0.01);
      PASSO.fermo = false;
    }
    df = f * dt;
  } else PASSO.fermo = true;
  PASSO.fase = frac(f0 + df);
  var thOff = mix(0.58, 0.85, cr) * Math.min(1, vm / 1.2 + 0.15) * (0.35 + 0.65 * Math.max(0, avP));
  GAMBE.forEach(function(g, i){
    var altro = GAMBE[1 - i], stacca = false;
    if (g.giu && !blocco){
      /* 5.00: se il ritmo cambia mentre il piede è a terra (dalla camminata alla corsa) si stacca lo stesso, e mai quando è troppo indietro */
      if (moto){ var p0 = frac(f0 + g.f0), q = p0 + df; stacca = q >= 1 + beta || g.daTerra > 0.09 && (q >= beta && p0 < 0.97 || vm > 0.5 && vA.copy(gG).sub(g.anc).dot(gFw) / S > mix(0.56, 0.7, cr) && altro.giu); }
      else stacca = g.lontano && altro.giu && (!altro.lontano || g.anc.distanceTo(gG) >= altro.anc.distanceTo(gG) || i === 0);
    }
    if (stacca){
      g.giu = false; g.u = 0; g.da.copy(g.anc); g.daDir.copy(g.dir);
      if (CATENE.L){ if (!CORSA_FINE) CORSA_FINE = passoCorsa(1, new V3()); if (!g.cav){ g.cav = new V3(); g.scarto = new V3(); }   // scarto = da dove parte davvero la caviglia rispetto alla corsa ideale
        caviglia(g.anc, g.dir, n, g.pitch, vD).sub(gG).multiplyScalar(1 / S); passoCorsa(0, vA); g.scarto.set(vD.dot(gFw) - vA.x, vD.dot(n) - vA.y, vD.dot(gLat)); }
      g.p0 = moto ? frac(PASSO.fase + g.f0) : -1;   // 5.00: il volo del piede segue il ritmo del passo, così le gambe restano alternate anche se la velocità cambia
      g.dur = moto ? Math.max(0.17, (1 - g.p0) / f) : LZ.t >= 0 ? 0.22 : 0.3;
      g.alza = moto ? mix(0.045, 0.14, cr) * clamp(0.35 + L * beta * 1.1, 0.4, 1) : 0.04;
    }
    if (!g.giu){
      if (moto && g.p0 >= 0) g.dur = Math.max(0.17, (1 - g.p0) / f);
      g.u = Math.min(1, g.u + dt / g.dur);
      var rem = (1 - g.u) * g.dur;
      gHp.copy(H).applyAxisAngle(n, om * rem);
      gT.copy(gG).addScaledVector(gV, rem);
      if (vm > 0.05) gT.addScaledVector(gV, (L * beta * mix(0.36, 0.38, cr) + 0.02) / vm);
      vA.crossVectors(n, gHp).normalize();
      var st = postura();
      gT.addScaledVector(vA, (mix(LARGO, LARGO_PASSO, ss(0.1, 0.8, vm)) + 0.02 * st) * g.s * S).addScaledVector(gHp, (g.s > 0 ? 0.15 : -0.14) * st * S);
      aSuolo(c, gT, g.a);
      g.aDir.copy(gHp).applyAxisAngle(n, g.s * 0.09 - (g.s < 0 ? 0.42 * st : 0));
      var e = g.u - Math.sin(2 * Math.PI * g.u) / (2 * Math.PI);
      g.pos.lerpVectors(g.da, g.a, e); aSuolo(c, g.pos, g.pos);
      g.pos.addScaledVector(n, g.alza * Math.sin(Math.PI * Math.pow(g.u, 0.78)) * S);   // 4.51: il piede sale subito dopo lo stacco, poi scivola basso in avanti
      g.fdir.copy(g.daDir).lerp(g.aDir, ss(0.05, 0.85, g.u)); g.fdir.addScaledVector(n, -g.fdir.dot(n)).normalize();
      var pt = thOff * (1 - ss(0.0, 0.5, g.u)) - mix(0.24, 0.06, cr) * Math.min(1, vm) * Math.max(0, avP) * ss(0.5, 0.85, g.u) * (1 - ss(0.88, 1.0, g.u));
      g.cavK = g.cav ? corsaK : 0;
      if (g.cavK > 0){
        passoCorsa(g.u, vD); var s1 = ss(0, 1, g.u), qa = (g.a.distanceTo(c.c) - gG.distanceTo(c.c)) / S;
        g.cav.copy(gG).addScaledVector(gFw, (vD.x + mix(g.scarto.x, L * beta * 0.38 + 0.02 - CORSA_FINE.x, s1)) * S)
          .addScaledVector(n, (vD.y + mix(g.scarto.y, ALT_CAV + qa - CORSA_FINE.y, s1)) * S).addScaledVector(gLat, mix(g.scarto.z, LARGO_PASSO * g.s, s1) * S);
        aSuolo(c, g.cav, vC); var alto = vA.copy(g.cav).sub(vC).dot(n) / S; if (alto < ALT_CAV) g.cav.addScaledVector(n, Math.min(0.28, ALT_CAV - alto) * S);   // il suolo può salire: il piede ci passa sopra
        pt = mix(pt, vD.z, g.cavK);
      }
      g.pitch += (pt - g.pitch) * smorza(mix(30, 55, g.cavK), dt);
      if (g.u >= 1){
        g.giu = true; g.cavK = 0; g.anc.copy(g.a); g.dir.copy(g.aDir); g.pos.copy(g.anc); g.fdir.copy(g.dir);
        if (PIL.root.visible && stato === 'gioco'){ suono('passo', cr); sbuffoPasso(c, g.anc, n, cr); }
      }
    } else {
      g.pos.copy(g.anc); g.fdir.copy(g.dir);
      var pp = frac(PASSO.fase + g.f0), pt2 = 0;
      if (moto && pp < beta) pt2 = thOff * ss(mix(0.62, 0.42, cr), 1.0, pp / beta);
      if (carica >= CARICA) pt2 = 0.7 * ss(0.35, 1, (carica - CARICA) / SPINTA);   // 5.00: spingendo per staccarsi i talloni si alzano
      g.pitch += (pt2 - g.pitch) * smorza(moto || carica >= 0 ? 30 : 10, dt);
    }
  });
}

/* gambe con la cinematica inversa, mescolate con la posa (peso w). A terra i piedi vanno dove dicono i passi; scendendo verso il
   suolo (raggiungi) cercano il suolo sotto le anche, punte un poco giù. */
function gambeIK(c, n, w, cerca){
  var ba = PIL.parti.bacino;
  mI.copy(ba.matrixWorld).invert();
  if (cerca){ gG.copy(P).addScaledVector(n, -PIEDI); aSuolo(c, gG, gG); gL.crossVectors(n, H).normalize(); gV.copy(VEL).addScaledVector(n, -VEL.dot(n)); }
  GAMBE.forEach(function(g){
    var C = CATENE[g.lato], pos = vE, fd = vD, pitch;
    if (cerca){ piedeArrivo(g, pos); aSuolo(c, pos, pos); versoPiede(g, n, fd); pitch = 0.3; }
    else { pos.copy(g.pos); fd.copy(g.fdir); pitch = g.pitch + (g.s < 0 ? eroeK * 0.62 : 0); }
    vA.copy(pos).sub(c.c); var qp = vA.length(); vA.multiplyScalar(1 / qp);
    if (suMon){ sostegno(c, vA, qp, 0.1 * HP, true); if (soM) vA.lerp(soN, 0.85).normalize(); } else if (c.F > 0){ normaleSuolo(c, vA, vC); vA.lerp(vC, 0.85).normalize(); }   // su (normale del suolo)
    fd.addScaledVector(vA, -fd.dot(vA)).normalize();       // avanti, sul piano
    vB.crossVectors(vA, fd);                               // sinistra del piede
    /* caviglia: il piede ruota intorno alla punta (tallone su) o al tallone (punta su) */
    caviglia(pos, fd, vA, pitch, tmp); if (!cerca && !g.giu && g.cavK > 0) tmp.lerp(g.cav, g.cavK);
    tmp2.copy(vA).applyAxisAngle(vB, pitch); tmp3.copy(fd).applyAxisAngle(vB, pitch);
    tmp.applyMatrix4(mI); tmp2.transformDirection(mI); tmp3.transformDirection(mI);
    /* il ginocchio va avanti, verso la punta del piede, un poco in fuori */
    tmp4.copy(tmp3); tmp4.y = 0; tmp4.multiplyScalar(0.8); tmp4.z += 1; tmp4.x += 0.12 * g.s;
    ik2(C, tmp, tmp4, qA, qB, 0.035);
    tmp3.addScaledVector(tmp2, -tmp3.dot(tmp2)).normalize(); vC.crossVectors(tmp2, tmp3);
    mF.makeBasis(vC, tmp2, tmp3); qC.setFromRotationMatrix(mF);
    qD.copy(qA).invert().multiply(qB);                     // gamba rispetto alla coscia
    qC.premultiply(qB.invert());                           // piede rispetto alla gamba
    PIL.parti['coscia.' + g.lato].quaternion.slerp(qA, w);
    PIL.parti['gamba.' + g.lato].quaternion.slerp(qD, w);
    PIL.parti['piede.' + g.lato].quaternion.slerp(qC, w);
  });
}
/* atterraggio forte: il pugno destro a terra, davanti e a destra */
function pugnoIK(c, n, w){
  mI.copy(PIL.parti.busto.matrixWorld).invert();
  gG.copy(P).addScaledVector(n, -PIEDI); aSuolo(c, gG, gG); gL.crossVectors(n, H).normalize();
  tmp.copy(gG).addScaledVector(H, 0.3 * S).addScaledVector(gL, -0.17 * S); aSuolo(c, tmp, tmp); tmp.addScaledVector(n, 0.11 * S);
  tmp.applyMatrix4(mI);
  tmp4.set(-0.6, 0, -1);
  ik2(CATENE.bR, tmp, tmp4, qA, qB, 0.02);
  qD.copy(qA).invert().multiply(qB);
  PIL.parti['braccio.R'].quaternion.slerp(qA, w);
  PIL.parti['avambraccio.R'].quaternion.slerp(qD, w);
}

function posa(dt){
  if (!PIL.pronto) return;
  var t = orologio, k = comandi(), muove = Math.abs(k.ix) + Math.abs(k.iz) > 0.05, mirK = MV.mira.x;
  var aTerra = terra || carica >= 0;
  terraK += ((aTerra ? 1 : 0) - terraK) * smorza(aTerra ? 14 : 8, dt);
  /* pesi delle pose. 5.00: un tocco ai propulsori non cambia più posa di colpo; «salita» = in piedi, sale veloce */
  var aria = 1 - terraK, sp0 = clamp01(spintaK * 1.6), sospK = clamp01(segui(MV.sosp, sp0, sp0 > MV.sosp.x ? 9 : 3.6, dt));
  var vTot = VEL.length() / K, sal0 = aTerra ? 0 : ss(0.5, 0.88, VEL.dot(SU) / K / Math.max(vTot, 1e-3)) * ss(0.06, 0.3, vTot), salK = clamp01(segui(MV.sal, sal0, sal0 > MV.sal.x ? 16 : 6, dt));
  var inP = aria * (1 - salK), w = { riposo: terraK, salita: aria * salK, volo: inP * voloK, sospeso: inP * (1 - voloK) * sospK, caduta: inP * (1 - voloK) * (1 - sospK) };
  GIUNTI.forEach(function(g){ var e = EU[g]; e[0] = e[1] = e[2] = 0; for (var p in w){ var a = POSE[p][g]; e[0] += a[0] * w[p]; e[1] += a[1] * w[p]; e[2] += a[2] * w[p]; } });
  /* accelerazione (gambe e braccia in ritardo) e rotazione del verso (passetti girandosi) */
  if (dt > 1e-5){
    tmp2.copy(VEL).multiplyScalar(1 / K); tmp.copy(tmp2).sub(velPrima).multiplyScalar(1 / dt); velPrima.copy(tmp2);
    if (tmp.lengthSq() > 64) tmp.setLength(8);
    accS.lerp(tmp, smorza(6, dt));
    var an = Math.atan2(tmp2.crossVectors(Hprima, H).dot(SU), clamp(Hprima.dot(H), -1, 1));
    omH += (an / dt - omH) * smorza(8, dt); Hprima.copy(H);
  }
  var aZ = accS.dot(H), aX = accS.dot(axX), aY = accS.dot(SU);
  tmp.copy(VEL).addScaledVector(SU, -VEL.dot(SU)); var lvh = tmp.length();
  avP += ((lvh > 0.008 * K ? tmp.dot(H) / lvh : 1) - avP) * smorza(8, dt);
  /* atterraggio: il bacino scende (drop, metri del modello) e risale; eroeK = quanto si è nella posa su un ginocchio */
  ATT.t += dt;
  if (ATT.eroe && muove && ATT.t > ATT.tp + 0.18 && ATT.t < ATT.tp + ATT.hold) ATT.t = ATT.tp + ATT.hold;
  if (!aTerra) ATT.A *= Math.exp(-dt * 12);   // 5.00: chi risalta subito si distende, senza scatto
  var drop = 0, eT = 0;
  if (ATT.A > 0){
    var ta = ATT.t;
    if (ta < ATT.tp){ drop = ATT.A * Math.sin(ta / ATT.tp * Math.PI * 0.5); eT = ss(0, ATT.tp, ta); }
    else if (ta < ATT.tp + ATT.hold){ drop = ATT.A; eT = 1; }
    else { var ur = (ta - ATT.tp - ATT.hold) / ATT.tr; if (ur >= 1) ATT.A = 0; else { drop = ATT.A * (1 - ss(0, 1, ur)); eT = 1 - ss(0, 0.8, ur); } }
  }
  eroeK = ATT.eroe && aTerra ? eT : 0;
  /* decollo (5.00): si piega, poi distende le gambe spingendo coi piedi a terra (uS); solo allora stacca */
  if (carica >= 0){ var uS = clamp01((carica - CARICA) / SPINTA); caricaK = ss(0, CARICA, carica) * (1 - ss(0.1, 1, uS)); giuC = GIU_CARICA * (ss(0, CARICA, carica) - uS * uS); }
  else { caricaK *= Math.exp(-dt * 14); giuC *= Math.exp(-dt * 20); }
  if (stacco >= 0){ stacco += dt; if (stacco > 0.45){ stacco = -1; GAMBE.validi = false; } }
  if (!aTerra && stacco < 0) GAMBE.validi = false;
  /* passi */
  var cT = terra && terraC ? terraC : (corpo || vicino().c), nT = terra && terraC ? terraN : SU;
  if (aTerra && !GAMBE.validi) piantaPiedi(cT, nT, false);
  if (aTerra) passi(dt, cT, nT);
  else { PASSO.vm = 0; slitta *= Math.exp(-dt * 8); omH *= Math.exp(-dt * 8); }
  var gk = PASSO.gk += ((aTerra ? ss(0.12, 0.9, PASSO.vm) * (1 - slitta) : 0) - PASSO.gk) * smorza(6, dt);
  slitP += (slitta - slitP) * smorza(slitta > slitP ? 13 : 8, dt);   // la posa della frenata entra in un attimo, non di scatto
  var cr = PASSO.c, ph = PASSO.fase, be = PASSO.beta;
  var mid = 2 * Math.PI * (ph - be / 2), sw = Math.cos(2 * Math.PI * ph) * avP;
  var fermo = terraK * (1 - gk) * (1 - eroeK), quieto = fermo * (1 - mirK), turbo = turboK * voloK, post = postura();
  /* scendendo le gambe cercano terra: per altezza e, arrivando veloci, per tempo al contatto */
  var raggT = 0;
  if (!aTerra && stacco < 0 && stato === 'gioco' && cT){
    tmp.copy(P).sub(cT.c); var dc = tmp.length(); tmp.multiplyScalar(1 / dc);
    var hm = (dc - sostegno(cT, tmp, dc - PIEDI, 0.3 * HP) - PIEDI) / S, vnn = VEL.dot(tmp) / K;
    raggT = Math.max((1 - ss(0.3, 1.6, hm)) * ss(-0.02, -0.16, vnn) * 0.9, (1 - ss(0.1, 0.42, tCont)) * 0.95) * (1 - voloK);
  }
  if (aTerra && raggiungi > ikW) ikW = raggiungi;   // 5.00: al contatto le gambe restano dove sono
  raggiungi += (raggT - raggiungi) * smorza(12, dt);
  /* sui pendii il bacino scende finché il piede più in basso arriva a terra */
  var gT0 = 0; if (aTerra && cT.F > 0 && GAMBE.validi){ var b0 = P.distanceTo(cT.c) - PIEDI; GAMBE.forEach(function(g){ if (g.giu) gT0 = Math.max(gT0, (b0 - g.anc.distanceTo(cT.c)) / S); }); }
  giuTerr += (Math.min(gT0, 0.3) * 0.9 - giuTerr) * smorza(10, dt);
  if (gradino > 0){ gradV = Math.min(gradV + 14 * dt, gradino * 10); gradino = Math.max(0, gradino - gradV * dt); } else { gradV = 0; gradino *= Math.exp(-dt * 10); }   // giù da un salto si cade col proprio peso, poi si ammortizza
  /* il bacino (metri del modello, nel riferimento del pilota); da fermi il peso passa piano da una gamba all'altra */
  var pesoL = Math.sin(t * 0.41) + 0.45 * Math.sin(t * 0.73 + 1.3), bob = gk * mix(0.02, -0.034, cr) * Math.cos(2 * mid);
  var by = terraK * (-0.008 - 0.012 * gk - 0.045 * cr * gk) + bob - drop - giuTerr - giuC + gradino - 0.2 * slitP - post * (0.05 + 0.03 * LZ.rinc)
    + aria * (0.018 * Math.sin(t * 2.1) + 0.008 * Math.sin(t * 3.7 + 0.8)) * (1 - voloK) * (1 - raggiungi);
  var bx = gk * mix(0.024, 0.008, cr) * Math.cos(mid) + quieto * 0.018 * pesoL, bz = -0.035 * LZ.rinc * terraK - 0.12 * slitP;
  var byaw = -gk * mix(0.09, 0.12, cr) * sw - eroeK * 0.2 - post * (0.24 * LZ.arma + 0.05 * LZ.sl);
  var broll = gk * 0.06 * (1 - cr * 0.55) * Math.cos(mid) + quieto * 0.03 * pesoL;
  var bpitch = 0.05 * cr * gk + eroeK * 0.15 + caricaK * 0.2 - 0.2 * slitP;
  /* busto (rispetto al bacino); la testa la muove sguardo() */
  var lean = EU.busto[0] + 0.02 * Math.sin(t * 1.55) * (1 - gk) + mix(0.03, 0.24, cr) * gk * Math.max(-0.4, avP) + Math.min(0.5, drop * 1.3) * (1 - eroeK) + caricaK * 0.42
    + eroeK * 0.45 + clamp(aZ * 0.05, -0.12, 0.14) * terraK * (1 - slitP) + 0.16 * slitP + 0.05 * post;
  var tyaw = -byaw * 1.3 + eroeK * 0.25 + clamp(omH * 0.05, -0.2, 0.2) * terraK, troll = -broll * 0.8 - eroeK * 0.06;
  var ba = PIL.parti.bacino, bu = PIL.parti.busto;
  ba.position.set(bx, by, bz); qEu(ba.quaternion, bpitch, byaw, broll);
  if (bu) qEu(bu.quaternion, lean, tyaw, troll);
  /* braccia e gambe (pose; a terra le gambe le rifà la cinematica inversa) */
  var ampB = gk * mix(0.36, 0.72, cr) * (0.35 + 0.65 * Math.abs(avP)), swA = Math.cos(2 * Math.PI * (ph - 0.035)) * avP / (Math.abs(avP) + 0.12);   // le braccia seguono le gambe con un attimo di ritardo
  var lagB = clamp(aZ * 0.045, -0.35, 0.35) * aria, lagG = clamp(aZ * 0.06, -0.45, 0.45) * aria;
  var latG = clamp(-aX * 0.04, -0.3, 0.3) * aria, suG = clamp(aY * 0.035, 0, 0.35) * aria;
  var lati = { L: 1, R: -1 };
  Object.keys(lati).forEach(function(lato){
    var s = lati[lato], sin = s > 0 ? 1 : 0, swing = ampB * swA * s, eL = sin * eroeK, avB = ampB > 1e-3 ? Math.max(0, -swing) / ampB : 0;
    var vivo = 0.035 * Math.sin(t * 1.13 + s * 1.9) + 0.02 * Math.sin(t * 2.57 + s * 0.7);   // 5.00: i due lati non sono mai uguali né fermi
    function metti(g, ex, ey, ez){ var p = PIL.parti[g + '.' + lato]; if (p) p.rotation.set(ex, ey * s, ez * s); }
    metti('braccio', mix(EU.braccio[0] + swing - turbo * 0.1 + drop * 0.35 + caricaK * 0.9 + lagB + vivo * aria - (sin ? 0.35 : 0.14) * slitP, 0.62, eL), EU.braccio[1],
      mix(EU.braccio[2] - turbo * 0.09 - 0.07 * gk * avB + vivo * aria + drop * 0.5 + caricaK * 0.1 + 0.55 * slitP, 0.55, eL));
    metti('avambraccio', mix(EU.avambraccio[0] - gk * (mix(0.22, 1.3, cr) + 0.28 * Math.max(0, -swing)) - caricaK * 0.35 - 0.4 * slitP + vivo * quieto, -0.35, eL), EU.avambraccio[1], EU.avambraccio[2]);
    metti('mano', EU.mano[0], EU.mano[1], mix(EU.mano[2], 1.25, caricaK));
    metti('coscia', EU.coscia[0] + lagG + vivo * 1.3 * aria - 0.2 * sin * w.salita - 0.1 * sin * w.sospeso - 0.05 * (1 - sin) * w.volo, EU.coscia[1], EU.coscia[2] + latG * s);
    metti('gamba', EU.gamba[0] + suG + vivo * aria + 0.32 * sin * w.salita + 0.2 * sin * w.sospeso + 0.16 * (1 - sin) * w.volo, EU.gamba[1], EU.gamba[2]);
    metti('piede', EU.piede[0], EU.piede[1], EU.piede[2]);
  });
  PIL.root.position.copy(P); PIL.root.quaternion.copy(QB); PIL.root.updateMatrixWorld(true);
  /* cinematica inversa: a terra e nello stacco i piedi stanno ai loro punti; scendendo cercano il suolo */
  var ikT = aTerra ? 1 : stacco >= 0 ? 1 - ss(0, 0.1, stacco) : 0;
  ikW += (ikT - ikW) * smorza(ikT > ikW ? 25 : stacco >= 0 ? 24 : 10, dt);
  if (CATENE.L && cT){
    if (ikW > 0.002 && GAMBE.validi) gambeIK(cT, nT, ikW, false);
    else if (raggiungi > 0.002) gambeIK(cT, nT, raggiungi, true);
    if (eroeK > 0.002) pugnoIK(cT, nT, eroeK);
  }
}
/* sguardo (5.00): la testa guarda il bersaglio, dove si va o dove si atterra, entro i limiti del collo e senza torcerlo; da fermi guarda altrove per un
   attimo, poi sta ferma qualche secondo */
var OCCHI = { y: 0, p: 0, fino: 0 };
function sguardo(dt){
  var te = PIL.parti.testa, bu = PIL.parti.busto; if (!te || !bu) return;
  var mirK = MV.mira.x, aria = 1 - terraK, fermo = terraK * (1 - PASSO.gk) * (1 - eroeK) * (1 - mirK), v = VEL.length();
  if (orologio > OCCHI.fino){ var dritto = Math.random() < 0.35; OCCHI.fino = orologio + 1.6 + Math.random() * 3.4; OCCHI.y = dritto ? 0 : (Math.random() - 0.5) * 1.3; OCCHI.p = dritto ? 0 : (Math.random() - 0.4) * 0.3; }
  vA.copy(H); if (v > 0.05 * K) vA.addScaledVector(VEL, aria * Math.max(voloK, MV.sal.x * 0.7) * 1.6 / v);
  vA.normalize().applyAxisAngle(SU, clamp(virata * 0.14, -0.6, 0.6) + OCCHI.y * fermo);
  vA.addScaledVector(SU, -0.9 * aria * (1 - ss(0.25, 1.3, tCont)) - OCCHI.p * fermo - 0.05 * PASSO.gk + 0.25 * caricaK - 0.35 * eroeK).normalize();
  if (mirK > 0.002){ te.getWorldPosition(vC); vB.copy(LZ.mira).sub(vC).normalize(); vA.lerp(vB, mirK).normalize(); }
  vA.transformDirection(mI.copy(bu.matrixWorld).invert());
  var th = Math.acos(clamp(vA.z, -1, 1)), sh = Math.hypot(vA.x, vA.y), rx = sh > 1e-5 ? -vA.y / sh * th : 0, ry = sh > 1e-5 ? vA.x / sh * th : 0, el = Math.hypot(rx / (rx < 0 ? 1.1 : 0.6), ry / 1.1);
  if (el > 1){ rx /= el; ry /= el; }
  rx = segui(MV.ax, rx, 13, dt); ry = segui(MV.ay, ry, 13, dt); th = Math.hypot(rx, ry);
  if (th > 1e-5) te.quaternion.setFromAxisAngle(vB.set(rx / th, ry / th, 0), th); else te.quaternion.set(0, 0, 0, 1);
}
/* ultimo controllo (5.00): nessun giunto gira più in fretta di quanto può un corpo (radianti al secondo) */
var GPR = { ok: false, q: {} }, V_GIUNTI = { busto: 14, testa: 12, braccio: 20, avambraccio: 24, mano: 20, coscia: 26, gamba: 32, piede: 32 };
function limita(dt){
  for (var nome in PIL.parti){
    var p = PIL.parti[nome], vm = V_GIUNTI[nome.split('.')[0]]; if (!vm || !p || !p.quaternion) continue;
    var q = GPR.q[nome] || (GPR.q[nome] = new Q4().copy(p.quaternion));
    if (GPR.ok && dt > 1e-5){ var an = 2 * Math.acos(Math.min(1, Math.abs(q.dot(p.quaternion)))); if (an > vm * dt) p.quaternion.copy(tmpQ.copy(q).slerp(p.quaternion, vm * dt / an)); }
    q.copy(p.quaternion);
  }
  GPR.ok = true; PIL.root.updateMatrixWorld(true);
}

/* ════════════════════════════ propulsori ════════════════════════════ */
var FUMO_COL = new V3(0.30, 0.28, 0.27);
function propulsori(dt){
  var k = comandi(), muove = Math.abs(k.ix) + Math.abs(k.iz) > 0.05, kt = 0;
  if (stato === 'entrata') kt = PROP_ENTRATA.k;
  else if (stato === 'uscita') kt = 0;
  else if (pannello) kt = terra ? 0 : 0.55;
  else if (carica >= 0) kt = 1;
  else if (terra) kt = ATT.A > 0.12 && ATT.t < 0.16 ? 0.7 : 0;   // atterraggio forte: un colpo dagli stivali che attutisce
  else kt = Math.max(k.iy > 0 ? 1 : 0, muove ? 0.72 : 0, sospeso > 0 ? 0.6 : 0, k.iy < 0 ? 0.4 : 0, AUTO.volo ? (AUTO.volo.giu ? 0.88 : 0.9) : 0, FRENO * 0.95, 0.08);
  spintaK += (kt - spintaK) * smorza(kt > spintaK ? 16 : 6, dt);
  var v = VEL.length() / K, lung = 1 + turboK * 0.85 + Math.min(1, v / 1.5) * 0.35, t = orologio;
  uPil.uSpinta.value = spintaK;
  var aria = 1 - ss(0.12, 0.45, vicino().alt);   // fumo solo vicino ai mondi: nello spazio aperto resta la fiamma pulita
  var ci = CORPI.indexOf(vicino().c), nEm = (MOBILE ? 34 : 60) * dt;
  PIL.prop.forEach(function(p, i){
    var frena = FRENO > 0.3 || (AUTO.volo && AUTO.volo.giu);
    var kk = spintaK * (p === LZ.palmo ? 1 - MV.mira.x : 1) * (p.sole ? 1 : (carica >= 0 || ATT.t < 0.16 && terra ? 0.3 : frena ? 0.5 : 0.88)) * (0.92 + 0.08 * Math.sin(t * 31 + i * 2));
    p.k = kk;
    /* accensione: la fiamma si gonfia e si accende di colpo, poi si assesta */
    p.lento += (kk - p.lento) * smorza(4, dt);
    if (kk - p.lento > 0.3 && p.acc < 0.25) p.acc = RIDOTTO ? 0.4 : 1;
    p.acc *= Math.exp(-dt * 9);
    p.nodo.getWorldPosition(p.w);
    p.dir.set(0, 1, 0).applyQuaternion(p.nodo.getWorldQuaternion(tmpQ));
    /* la coda resta indietro quando il pilota si muove (vettore nel riferimento dell'ugello, metri del modello) */
    tmp.copy(VEL).multiplyScalar(-0.03 * (1 + turboK * 0.5)); if (tmp.lengthSq() > 0.000625 * K * K) tmp.setLength(0.025 * K);
    tmp.applyQuaternion(tmpQ2.copy(tmpQ).invert()).multiplyScalar(1 / S); tmp.y *= 0.3;
    var f = p.est; f.visible = kk > 0.01 && PIL.root.visible;
    f.u.uK.value = kk; f.u.uTempo.value = t % 1000; f.u.uLen.value = p.len * lung * (0.3 + 0.7 * kk) * (1 + p.acc * 0.35); f.u.uRad.value = p.rad * 2.7 * (0.6 + 0.4 * kk);
    f.u.uAcc.value = p.acc; f.u.uPiega.value.copy(tmp);
    /* alone dell'ugello (fra le particelle, i primi quattro) */
    var i3 = i * 3, a = aP.array, c = aC.array;
    a[i3] = p.w.x + p.dir.x * 0.004 * K; a[i3 + 1] = p.w.y + p.dir.y * 0.004 * K; a[i3 + 2] = p.w.z + p.dir.z * 0.004 * K;
    c[i * 4] = 2.0; c[i * 4 + 1] = 0.24; c[i * 4 + 2] = 0.07; c[i * 4 + 3] = PIL.root.visible ? -kk * 0.26 : 0;
    aS.array[i] = K * (0.0060 + 0.0150 * kk) * (p.sole ? 1.15 : 1) * (1 + p.acc * 0.8);
    var lum = p === LZ.palmo && LZ.t >= 0 ? (LZ.t < LASER_CARICA ? 0.9 * LZ.t / LASER_CARICA : 0) + LZ.k * (2.6 + 0.5 * Math.sin(t * 53) * Math.sin(t * 31)) : 0;   // 5.00: il raggio illumina di rosso mano, braccio e petto
    LUCI[i].set(p.w.x + p.dir.x * 0.01 * K, p.w.y + p.dir.y * 0.01 * K, p.w.z + p.dir.z * 0.01 * K, kk * 1.4 + lum);
    /* scarico: scintille rosse sottili che escono dall'ugello e, vicino ai mondi, il fumo che resta dietro la fiamma */
    if (PIL.root.visible && kk > 0.05){
      var quanti = nEm * kk * (p.sole ? 0.55 : 0.35); quanti = Math.floor(quanti) + (Math.random() < quanti % 1 ? 1 : 0);
      for (var q = 0; q < quanti; q++){
        var vel = (0.35 + 0.55 * kk) * (1 + turboK * 0.6) * K;
        casuale((0.05 + 0.06 * kk) * K);
        rv.addScaledVector(p.dir, vel).addScaledVector(VEL, 0.55);
        var f0 = (0.006 + Math.random() * 0.016) * K;
        emetti(p.w.x + p.dir.x * f0, p.w.y + p.dir.y * f0, p.w.z + p.dir.z * f0, rv.x, rv.y, rv.z, 0.14 + Math.random() * 0.22,
          0.0004 + 0.0004 * Math.random(), 0.0002, 2.8, 0.5 + 0.5 * Math.random(), 0.09, 1.1 * kk, 1.8, ci);
      }
      if (p.sole && kk > 0.3 && Math.random() < 34 * dt * kk * aria){
        casuale(0.03 * K); rv.addScaledVector(p.dir, 0.22 * kk * K).addScaledVector(VEL, 0.35); var f1 = p.len * S * lung * (0.55 + 0.3 * Math.random());
        sbuffo(p.w.x + p.dir.x * f1, p.w.y + p.dir.y * f1, p.w.z + p.dir.z * f1, rv.x, rv.y, rv.z, 0.7 + Math.random() * 0.7, 0.0035, 0.014 + 0.01 * Math.random(), FUMO_COL, 0.8 + Math.random() * 0.3, 0.13 * aria, 1.6);
      }
    }
  });
  aP.needsUpdate = true; aC.needsUpdate = true; aS.needsUpdate = true; aV.needsUpdate = true;
}

/* ════════════════════════════ camera ════════════════════════════ */
/* quanta strada libera c'è dietro al pilota, da 0,3 a 1: suolo e monumenti lungo la linea testa-camera */
var camK = 1, luCam = new V3(), luDir = new V3();
function spazioCamera(c, da, look, dist){
  var libero = 1, mon = LUOGHI.presso(da, dist), i, t, l;
  for (i = 2; i <= 10; i++){
    t = i / 10; luCam.copy(da).addScaledVector(look, -dist * t); luDir.copy(luCam).sub(c.c); l = luDir.length(); luDir.multiplyScalar(1 / l);
    nLoc.copy(luDir).applyQuaternion(c.qInv); var su = l - c.r - TERR.altezza(c, nLoc.x, nLoc.y, nLoc.z) * c.F;
    if (su < 0.008 * K){ libero = t - 0.13; break; }
  }
  /* monumento: si avanza lungo la linea di quanto è lontana la forma più vicina, così non si salta neanche un'asta sottile */
  if (mon) for (i = 0, t = 0.3; i < 24 && t < libero; i++){
    var s = LUOGHI.distanza(mon, luCam.copy(da).addScaledVector(look, -dist * t), 0.02); if (s < 0.0022){ libero = t - 0.04; break; } t += Math.max(s * 0.9, 0.0008) / dist;
  }
  return Math.max(0.3, libero);
}
function posaCamera(out){
  /* in volo la camera sale un poco: si vede la schiena del pilota, non solo le suole */
  var pc = clamp(PITCH - 0.32 * voloK + AUTO_PITCH * autoK, -1.4, 0.8);
  var look = tmp3.copy(CF).multiplyScalar(Math.cos(pc)).addScaledVector(SU, Math.sin(pc));
  if (ORBITA) look.applyAxisAngle(SU, ORBITA);   // solo per le prove: la camera gira intorno al pilota senza cambiare i comandi
  var dist = DIST * K * (1 + 0.12 * turboK + 0.12 * voloK) * (1 + AUTO_DIST * autoK);
  out.tgt.copy(P).addScaledVector(SU, HP * 0.42);
  /* nel canyon e vicino ai monumenti la camera si avvicina al pilota invece di passare dentro le pareti (4.99) */
  if (LUOGHI && LUOGHI.attivi()) camK = Math.min(camK, spazioCamera(LUOGHI.corpo, out.tgt, look, dist)); else camK = 1;
  out.pos.copy(out.tgt).addScaledVector(look, -dist * camK);
  /* 5.00: quando si spara la camera passa sopra la spalla destra. Il pilota va un poco a sinistra: non copre più il mirino e si vedono la mano, il raggio e il bersaglio */
  if (MV.sp.x > 1e-3){ tmp5.crossVectors(look, SU).normalize().multiplyScalar(0.6 * HP * MV.sp.x * Math.min(1, camera.aspect / 1.3)).addScaledVector(SU, 0.1 * HP * MV.sp.x); out.pos.add(tmp5); out.tgt.add(tmp5); }
  /* volo automatico: la camera resta dietro e sopra, ma guarda un punto davanti, dove va il pilota */
  if (autoK > 1e-3) out.tgt.addScaledVector(AVANTI, AUTO_AVANTI * K * autoK);
  for (var i = 0; i < CORPI.length; i++){
    var c = CORPI[i]; tmp.copy(out.pos).sub(c.c); var l = tmp.length(); if (l > c.r * 1.5 + 0.2) continue;
    tmp.multiplyScalar(1 / l); var min = suoloDi(c, tmp, true) + 0.022 * K;
    if (l < min) out.pos.copy(c.c).addScaledVector(tmp, min);
    /* una collina o un masso fra la camera e il pilota: la camera sale quanto basta per vederlo */
    if (c.F > 0){
      var su = 0; for (var q = 1; q < 6; q++){ var tq = q * 0.15; tmp.copy(out.pos).lerp(tmp3.copy(P).addScaledVector(SU, HP * 0.42), tq).sub(c.c); var lq = tmp.length(); su = Math.max(su, (suoloDi(c, tmp.multiplyScalar(1 / lq), true) + 0.010 * K - lq) / (1 - tq)); }
      if (su > 0) out.pos.addScaledVector(SU, Math.min(su, 0.3 * K));
    }
  }
  /* volo automatico: se il suolo ha alzato la camera, lo sguardo torna verso il pilota quanto basta per tenerlo nel quadro */
  if (autoK > 1e-3){
    tmp.copy(P).addScaledVector(SU, HP * 0.42).sub(out.pos); tmp2.copy(out.tgt).sub(out.pos); var lt = tmp2.length(), an = tmp.angleTo(tmp2);
    if (an > 0.13 && lt > 1e-6){ tmp5.crossVectors(tmp, tmp2).normalize(); out.tgt.copy(tmp).normalize().applyAxisAngle(tmp5, 0.13).multiplyScalar(lt).add(out.pos); }
  }
  return out;
}
var POSA = { pos: new V3(), tgt: new V3() }, ORBITA = 0, spallaT = -9;
function telecamera(dt){
  CF.addScaledVector(SU, -CF.dot(SU)); if (CF.lengthSq() < 1e-8) CF.copy(H); CF.normalize();
  /* la camera torna piano dietro al pilota quando va di lato con la levetta del gamepad (con A D gira già con lui: dalla 3.91
     niente più inseguimento, che si metteva contro le curve) */
  var hv = tmp.copy(VEL).addScaledVector(SU, -VEL.dot(SU)), lh = hv.length();
  if (Math.abs(IN.padX) > 0.05 && !trascina && orologio - ultimoTrascina > 1.2 && lh > 0.06 * K && wP > 0.3 && !pannello){
    hv.multiplyScalar(1 / lh);
    var ang = Math.atan2(tmp2.crossVectors(CF, hv).dot(SU), CF.dot(hv));
    if (Math.abs(ang) < 2.3) CF.applyAxisAngle(SU, ang * smorza(1.3 * Math.min(1, lh / (0.35 * K)), dt));
  }
  /* volo automatico: la camera si mette piano dietro al moto, finché non la si gira col mouse (allora resta dove la si lascia) */
  var hA = tmp4.copy(VEL).addScaledVector(SU, -VEL.dot(SU)), lA = hA.length();
  if (AUTO.volo && !AUTO.volo.libera && lA > 0.15 * K && !trascina && orologio - ultimoTrascina > 1.2){
    hA.multiplyScalar(1 / lA);
    var angA = Math.atan2(tmp2.crossVectors(CF, hA).dot(SU), CF.dot(hA));
    CF.applyAxisAngle(SU, angA * smorza(2.2, dt));
  }
  var vA = VEL.length();
  autoK += ((AUTO.volo && !AUTO.volo.giu && vA > 0.15 * K ? 1 : 0) - autoK) * smorza(1.8, dt);   // in discesa torna la visuale normale, per vedere dove atterra
  if (vA > 0.05 * K){ tmp5.copy(VEL).multiplyScalar(1 / vA); if (AVANTI.lengthSq() < 1e-6) AVANTI.copy(tmp5); else AVANTI.lerp(tmp5, smorza(3, dt)).normalize(); }
  if (LZ.t >= 0) spallaT = orologio;
  var mirando = !RIDOTTO && orologio - spallaT < 0.9; segui(MV.sp, mirando ? 1 : 0, mirando ? 9 : 3.2, dt);   // fra un colpo e l'altro resta lì, poi torna piano
  camK += (1 - camK) * smorza(1.8, dt); posaCamera(POSA);
  if (!camPronta){ CAMP.copy(POSA.pos); CAMT.copy(POSA.tgt); camPronta = true; }
  var vk = VEL.length() / K;
  CAMP.lerp(POSA.pos, smorza(13 + vk * 5, dt)); CAMT.lerp(POSA.tgt, smorza(24 + vk * 6, dt));   // più veloce si va, più stretta la segue
  /* inseguendo il pilota la camera può toccare un monumento: viene spinta fuori (4.99) */
  if (LUOGHI && LUOGHI.attivi()) for (var gi = 0; gi < 2; gi++){ var fu = LUOGHI.spinta(CAMP, 0.0022, luDir); if (!fu) break; CAMP.addScaledVector(luDir, fu); }
  CU.copy(SU);
  CAM.pos.copy(CAMP); CAM.tgt.copy(CAMT); CAM.ox = 0; CAM.oy = OY;
  var v = vk;
  CAM.fov += ((fovGioco() - 3.5 * MV.sp.x + (RIDOTTO ? 0 : turboK * 9 + Math.min(1, v / 2) * 4)) - CAM.fov) * smorza(4, dt);
  if (!RIDOTTO){
    FX.sfoca = 0.012 * turboK * Math.min(1, v / 2); FX.aberr = 0.0011 + 0.0018 * turboK; FX.vign = 0.42 + 0.1 * turboK;
    FX.scossa = Math.max(FX.scossa * Math.exp(-dt * 6), 0.0004 * turboK * Math.min(1, v / 2.5));
    FX.roll = 0;
    /* col turbo nello spazio il pulviscolo del viaggio sfila intorno */
    FX.pulv += ((turboK > 0.3 && wP < 0.6 ? Math.min(1, v / 2.4) : 0) - FX.pulv) * smorza(3, dt);
    if (FX.pulv > 0.05 && orologio - ultimoPulv > 0.9){ ultimoPulv = orologio; tmp.copy(VEL).normalize(); api.pulviscolo(P.clone().addScaledVector(tmp, -0.5), P.clone().addScaledVector(tmp, 4.5)); }
  }
}

/* ════════════════════════════ luce, ombra, sole ════════════════════════════ */
function superficie(){
  CORPI.forEach(function(c){ c.mat.uniforms.uPil.value.w = 0; c.mat.uniforms.uOmbF.value = 0; c.mat.uniforms.uOndaF.value = 0; });
  if (SUOLO) CORPI.forEach(function(c){
    /* il suolo si riempie di dettagli scendendo (conta la camera, non il pilota) */
    var u = c.mat.uniforms; u.uSagF.value = 0; u.uDett.value = c.rotto ? 0 : 1 - ss(0.12, 0.75, camera.position.distanceTo(c.c) - c.r);
  });
  uFumo.uGetto.value.w = 0;
  if (!PIL.root.visible) return;
  if (ONDA.c && ONDA.t < ONDA.dur){
    var ko = ONDA.t / ONDA.dur, uo = ONDA.c.mat.uniforms;
    uo.uOnda.value.set(ONDA.p.x, ONDA.p.y, ONDA.p.z, ONDA.R * (1 - Math.pow(1 - ko, 2.2)));
    uo.uOndaF.value = ONDA.F * Math.pow(1 - ko, 1.6) * uPil.uLuce.value;
    uo.uPilCol.value.copy(ONDA.c.risp);
  }
  var vc = vicino(), c = vc.c;
  /* sole: coperto se un mondo sta fra il pilota e il sole */
  var vis = 1;
  CORPI.forEach(function(b){ tmp.copy(b.c).sub(P); var t = tmp.dot(SOLE); if (t <= 0) return; var cl = tmp.addScaledVector(SOLE, -t).length(); vis = Math.min(vis, ss(b.r * 0.96, b.r * 1.05, cl)); });
  vis = Math.min(vis, soleSuolo(c, tmp3.copy(P).addScaledVector(SU, HP * 0.3)));
  if (LUOGHI && c === LUOGHI.corpo) vis = Math.min(vis, LUOGHI.sole(tmp3.copy(P).addScaledVector(SU, HP * 0.3)));
  uPil.uSoleVis.value += (vis - uPil.uSoleVis.value) * 0.25;
  /* luce rimandata dal mondo vicino */
  uPil.uRimb.value.set(c.c.x, c.c.y, c.c.z, 0.11 * (1 - ss(0.0, c.r * 1.6, vc.alt)));
  uPil.uRimbCol.value.copy(c.risp);
  if (vc.alt > 0.7) return;
  var n = tmp.copy(P).sub(c.c).normalize(), suolo = suoloDi(c, n);
  var h = Math.max(0, P.distanceTo(c.c) - suolo - PIEDI);
  var g = tmp2.copy(c.c).addScaledVector(n, suolo);
  var u = c.mat.uniforms;
  var hk = h / K;   // altezza nella scala del pilota
  u.uOmb.value.set(g.x, g.y, g.z, 0.028 * K + h * 0.14); u.uOmbF.value = (SUOLO ? 0.34 : 0.62) * (1 - ss(0.0, SUOLO ? 0.12 : 0.5, hk)) * uPil.uLuce.value;
  if (SUOLO){ u.uOmb.value.w = 0.02 * K + h * 0.2; ombraPilota(u, 0.92 * (1 - ss(0.4, 1.0, hk)) * ss(-0.12, 0.05, n.dot(SOLE)) * uPil.uLuce.value); }   // sotto i piedi resta un velo scuro, l'ombra vera ha la forma del corpo
  /* la luce dei propulsori sul suolo: dalle suole, un poco sotto */
  tmp3.copy(P).addScaledVector(n, -PIEDI - 0.02 * K);
  u.uPil.value.set(tmp3.x, tmp3.y, tmp3.z, spintaK * 1.5 * (1 - ss(0.04, 0.55, hk)) * uPil.uLuce.value);
  if (LASER && LZ.suolo && LZ.arrivato && LZ.k > u.uPil.value.w) u.uPil.value.set(LZ.a.x + n.x * 0.012 * K, LZ.a.y + n.y * 0.012 * K, LZ.a.z + n.z * 0.012 * K, LZ.k * 1.3);   // 5.00: il punto colpito illumina il suolo
  u.uPilCol.value.copy(FUOCO);   // dalla 4.39 il suolo prende il rosso dei propulsori
  uFumo.uGetto.value.set(tmp3.x, tmp3.y, tmp3.z, spintaK * 1.6 * uPil.uLuce.value);
  /* polvere sollevata dal getto vicino al suolo: corre via lungo il terreno e si gonfia */
  if (spintaK > 0.3 && hk < 0.2 && !terra && Math.random() < spintaK * (1 - hk / 0.2) * (RIDOTTO ? 0.5 : 1)){
    coloreSuolo(c, n, colP); casuale(1); rv.addScaledVector(n, -rv.dot(n)).normalize();
    var gr = 0.010 * K + h * 0.12, gx = g.x + rv.x * gr, gy = g.y + rv.y * gr, gz = g.z + rv.z * gr;
    rv.multiplyScalar((0.18 + Math.random() * 0.22) * K).addScaledVector(n, (0.012 + Math.random() * 0.05) * K);
    sbuffo(gx, gy, gz, rv.x, rv.y, rv.z, 0.9 + Math.random() * 0.8, 0.005, 0.022 + Math.random() * 0.02, colP, 0.85 + Math.random() * 0.3, 0.36 * (1 - hk / 0.2), 2.4);
  }
}

/* ════════════════════════════ frammenti e interazioni ════════════════════════════ */
function aggiornaFrammenti(dt){
  var t = orologio;
  FRAMMENTI.forEach(function(f, i){
    f.corpo.padre.updateMatrixWorld(true);
    f.w.copy(f.loc).applyMatrix4(f.corpo.padre.matrixWorld);
    f.wu.copy(f.su).transformDirection(f.corpo.padre.matrixWorld);
    var bob = Math.sin(t * 1.6 + f.fase) * 0.006 * K;
    var i3 = i * 3;
    crP.array[i3] = f.w.x + f.wu.x * bob; crP.array[i3 + 1] = f.w.y + f.wu.y * bob; crP.array[i3 + 2] = f.w.z + f.wu.z * bob;
    crU.array[i3] = f.wu.x; crU.array[i3 + 1] = f.wu.y; crU.array[i3 + 2] = f.wu.z;
    f.lampo = Math.max(0, f.lampo - dt * 2.2);
    var vis = f.preso ? (f.lampo > 0 ? f.lampo : 0) : 1;
    crK.array[i * 4] = 0.0115 * clamp(camera.position.distanceTo(f.w) / 0.35, K, 1) * (f.preso ? 1 + (1 - f.lampo) * 1.5 : 1 + 0.08 * Math.sin(t * 3 + f.fase));
    crK.array[i * 4 + 1] = t * 1.3 + f.fase; crK.array[i * 4 + 2] = vis; crK.array[i * 4 + 3] = f.preso ? 1 : 0.15 + 0.15 * Math.sin(t * 2.4 + f.fase);
    if (!f.preso && stato === 'gioco' && !pannello && P.distanceTo(f.w) < 0.06 * K) prendi(f);
  });
  crP.needsUpdate = true; crU.needsUpdate = true; crK.needsUpdate = true;
}
function prendi(f){
  f.preso = true; f.lampo = 1;
  if (SALVA.f.indexOf(f.id) < 0){ SALVA.f.push(f.id); salva(); }
  scintille(f.w, f.corpo.col, 36, 0.42, 0.8, 0.007);
  energia = Math.min(1, energia + 0.35);
  var n = presiDi(f.corpo), tot = presiTutti();
  hud.conta();
  if (n >= 3){
    api.accendi(f.corpo.id === 'centro' ? null : f.corpo.id, false);
    if (f.corpo.id === 'centro') api.impulso(tmp.copy(P).sub(NEMESI.g.position));
    suono('mondo');
    messaggio((f.corpo.id === 'area' ? 'Area riservata accesa' : f.corpo.nome + ' acceso'), f.corpo.hex);
    if (tot >= NF) setTimeout(finale, 1400);
  } else { suono('frammento', n); messaggio('Frammento ' + n + ' di 3 · ' + f.corpo.nome, f.corpo.hex); }
}
function finale(){
  messaggio('Tutti i mondi accesi', '#CDFD67', 4200);
  api.riaccendiLinee(); suono('finale');
  CORPI.forEach(function(c, i){ setTimeout(function(){ tmp.copy(c.c); scintille(tmp, c.col, 50, 0.6, 1.2, 0.01, 1); }, i * 140); });
  hud.ricomincia(true);
}
function ricomincia(){
  SALVA.f = []; salva(); FRAMMENTI.forEach(function(f){ f.preso = false; f.lampo = 0; });
  hud.conta(); hud.ricomincia(false); messaggio('Frammenti di nuovo al loro posto', '#CDFD67');
}
var latoAnelli = 0, nAnelli = new V3();
function interazioni(dt){
  var t = orologio;
  /* anelli al neon di Nemesi: passandoci vicino danno una spinta */
  ANELLI.forEach(function(a, i){
    a.lampo = Math.max(0, a.lampo - dt * 1.4);
    a.g.u.uLuce.value = a.base * (1 + a.lampo * 3.2);
    tmp.copy(P).sub(NEMESI.g.position); var h = tmp.dot(a.n), pr = tmp.addScaledVector(a.n, -h).length(), dd = Math.hypot(pr - a.R, h);
    if (dd < 0.075 && (cool['an' + i] || 0) < t){
      cool['an' + i] = t + 0.9; a.lampo = 1;
      var v = VEL.length(); tmp2.copy(v > 0.05 * K ? VEL : H).normalize();
      VEL.addScaledVector(tmp2, 0.85 * K); energia = Math.min(1, energia + 0.25);
      scintille(P, VERDE, 30, 0.4, 0.6, 0.006); suono('anello');
      if (!visto.anello){ visto.anello = 1; messaggio('Spinta dell’anello', '#CDFD67'); }
    }
  });
  /* anelli del Portfolio: attraversarli fa scintille di rame e rallenta un poco */
  var pf = MONDI.portfolio; nAnelli.set(0, 0, 1).applyQuaternion(pf.anelli.getWorldQuaternion(tmpQ));
  tmp.copy(P).sub(pf.g.position); var hA = tmp.dot(nAnelli), lato = hA > 0 ? 1 : -1;
  if (latoAnelli && lato !== latoAnelli){
    var prA = tmp.addScaledVector(nAnelli, -hA).length();
    if (prA > pf.r * 1.26 && prA < pf.r * 2.38){
      scintille(P, PER_ID.portfolio.col, 46, 0.32, 0.9, 0.006); VEL.multiplyScalar(0.82); energia = Math.min(1, energia + 0.15); suono('anelli');
      if (!visto.rame){ visto.rame = 1; messaggio('Polvere degli anelli', PER_ID.portfolio.hex); }
    }
  }
  latoAnelli = P.distanceTo(pf.g.position) < pf.r * 3 ? lato : 0;
  /* icone di Tool: si urtano, girano e si accendono, col nome sopra */
  api.ICONE.forEach(function(ic){
    ic.lampo = (ic.lampo || 0) * Math.exp(-dt * 2.4);
    ic.giroV = (ic.giroV || 0) * Math.exp(-dt * 0.8);
    var g0 = ic.giro || 0; g0 += ic.giroV * dt;
    if (Math.abs(ic.giroV) < 0.6){ var meta = Math.round(g0 / (Math.PI * 2)) * Math.PI * 2; g0 += (meta - g0) * smorza(2.5, dt); }
    ic.giro = g0;
    if (stato === 'gioco' && !pannello && P.distanceTo(ic.o.position) < 0.085 && (cool[ic.id] || 0) < t){
      cool[ic.id] = t + 0.7; ic.lampo = 1; ic.giroV += (Math.random() < 0.5 ? -1 : 1) * (8 + VEL.length() / K * 6);
      tmp.copy(P).sub(ic.o.position).normalize(); VEL.addScaledVector(tmp, 0.42 * K);
      scintille(ic.o.position, PER_ID.tool.col, 24, 0.3, 0.6, 0.006); suono('tocco');
      var s = (window.STRUMENTI || []).filter(function(x){ return x.id === ic.id; })[0];
      if (s) hud.nome(ic, s.nome);
    }
  });
  /* geyser di Contatti: sopra una bocca attiva si viene lanciati in alto */
  if (P.distanceTo(CT.c) < CT.r * 2.2 && !CT.rotto){
    var tg = api.tempo() * (RIDOTTO ? 0.2 : 1);
    CT.gira.getWorldQuaternion(qCt);
    BOC.forEach(function(b, i){
      var f = frac(tg * 0.055 + b.fase), att = ss(0.0, 0.08, f) * (1 - ss(0.42, 0.55, f));
      if (att < 0.25) return;
      b.w.copy(b.n).applyQuaternion(qCt);
      tmp.copy(P).sub(CT.c).addScaledVector(b.w, -CT.r);
      var h = tmp.dot(b.w); if (h < -0.03 || h > b.alto * CT.r) return;
      var lat = tmp.addScaledVector(b.w, -h).length(); if (lat > 0.035 + h * 0.3) return;
      VEL.addScaledVector(b.w, 3.4 * att * dt * K); if (terra){ terra = false; VEL.addScaledVector(b.w, 0.2 * K); }
      if ((cool['gey' + i] || 0) < t){ cool['gey' + i] = t + 1.2; suono('geyser'); if (!visto.geyser){ visto.geyser = 1; messaggio('Geyser', PER_ID.contatti.hex); } }
      if (Math.random() < 0.5){ casuale(0.06 * K); rv.addScaledVector(b.w, 0.3 * K); emetti(P.x, P.y, P.z, rv.x, rv.y, rv.z, 0.6, 0.006, 0.018, 0.5, 0.85, 0.9, 0.6, 1.2, -1); }
    });
  }
  /* vulcani della lava: le eruzioni spingono via; il suolo scotta */
  if (P.distanceTo(LAVA.c) < LAVA.r * 2.4 && !LAVA.rotto){
    var tv = api.tempo() * (RIDOTTO ? 0.2 : 1);
    VULC.forEach(function(v, i){
      var st = api.attivitaBocca(tv, MONDI.area.bocche[i]); if (st.a < 0.3) return;
      tmp4.copy(v.b).applyQuaternion(qLava);
      tmp.copy(P).sub(LAVA.c).addScaledVector(tmp4, -LAVA.r * (1 + v.h));
      var h = tmp.dot(tmp4); if (h < -0.04 || h > LAVA.r * 0.75) return;
      var lat = tmp.addScaledVector(tmp4, -h).length(); if (lat > LAVA.r * (0.09 + 0.3 * h / LAVA.r)) return;
      if ((cool['v' + i] || 0) < t){
        cool['v' + i] = t + 1.0; terra = false;
        VEL.addScaledVector(tmp4, (0.9 + 0.5 * st.a) * K).add(casuale(0.35 * K));
        if (!RIDOTTO){ FX.scossa = 0.0035; FX.flash = 0.05; }
        brace(P, 40); suono('eruzione');
        if (!visto.eruz){ visto.eruz = 1; messaggio('Eruzione', PER_ID.area.hex); }
      }
    });
    if (terra && terraC === LAVA && rovente(terraN)){
      caldo += dt;
      if (caldo > 1.4){ caldo = 0; VEL.addScaledVector(terraN, 0.6 * K); terra = false; brace(tmp.copy(P).addScaledVector(terraN, -PIEDI), 22); suono('scotta');
        if (!visto.scotta){ visto.scotta = 1; messaggio('Il suolo scotta', PER_ID.area.hex); } }
    } else caldo = 0;
  }
  /* monumenti dei lavori, nel canyon di Portfolio: avvicinandosi si accendono; la prima volta contano come scoperti */
  if (LUOGHI) LUOGHI.lista.forEach(function(o){
    var qui = o.dist < (o.qui ? 0.095 : 0.080); if (qui === !!o.qui) return; o.qui = qui; if (!qui) return;
    suono('luogo', o.i);
    if (o.vista) return; o.vista = true; SALVA.l.push(o.lavoro.slot); salva();
    var n = LUOGHI.lista.filter(function(x){ return x.vista; }).length, tot = LUOGHI.lista.length;
    messaggio(o.nome + ' · ' + n + ' di ' + tot, o.hex, 3600); scintille(tmp.copy(o.w).addScaledVector(o.su, 0.02), o.col, RIDOTTO ? 12 : 60, 0.25, 1.1, 0.004);
    if (n === tot) setTimeout(function(){ if (stato === 'gioco'){ messaggio('Tutti i lavori scoperti', o.hex, 3600); suono('mondo'); } }, 3800);
  });
  /* Bologna, sulla Terra */
  if (P.distanceTo(api.bologna) < 0.075 && !visto.bologna){ visto.bologna = 1; messaggio('Bologna: qui c’è lo studio', '#CDFD67'); suono('bip'); }
  if (P.distanceTo(api.bologna) > 0.25) visto.bologna = 0;
}
function rovente(n){ if (!TERR) return true; nLoc.copy(n).applyQuaternion(qLavaInv); return TERR.maschera(LAVA, nLoc.x, nLoc.y, nLoc.z) > 0.5; }
function brace(p, n){
  for (var i = 0; i < n; i++){
    casuale(0.4 * K);
    emetti(p.x, p.y, p.z, rv.x, rv.y, rv.z, 0.5 + Math.random() * 0.6, 0.006, 0.0015, 1.6, 0.45 + Math.random() * 0.3, 0.06, 1, 1.4, -1);
  }
}
/* E: interagisci con il mondo vicino */
var azione = null;
function cercaAzione(){
  var best = null, ba = 1e9;
  if (LUOGHI && LUOGHI.attivi()){ LUOGHI.lista.forEach(function(o){ if (o.lavoro.url && o.dist < 0.066 && o.dist < ba){ ba = o.dist; best = o.azione || (o.azione = { id: o.lavoro.slot, nome: o.nome, luogo: o }); } }); if (best) return best; }
  CORPI.forEach(function(c){ var a = P.distanceTo(c.c) - c.r, lim = c.id === 'centro' ? 0.5 : c.r * 1.05 + 0.1; if (a < lim && a < ba){ ba = a; best = c; } });
  return best;
}
function testoAzione(c){ return c.id === 'centro' ? 'Accendi Nemesi' : c.id === 'area' ? 'Entra nell’area riservata' : 'Apri ' + c.nome; }
function interagisci(){
  if (stato !== 'gioco' || pannello || !azione) return;
  var c = azione;
  if (c.luogo){ rilascia(); suono('apri'); window.open(c.luogo.lavoro.url, '_blank', 'noopener'); return; }   // il sito del lavoro, in una scheda nuova
  if (c.id === 'centro'){ api.impulso(tmp.copy(P).sub(NEMESI.g.position)); suono('onda'); return; }
  if (c.id === 'area'){ esciVerso('area'); return; }
  apriPannello(c.id);
}
function apriPannello(id){
  if (pannello === id) return;
  if (pannello) api.chiudiPannello(pannello);
  pannello = id; rilascia(); hud.pausa(true); suono('apri');
  if (terra) VEL.set(0, 0, 0);   // a terra si ferma (altrimenti i piedi continuerebbero a fare i passi sul posto)
  api.apriPannello(id);
  setTimeout(function(){ if (pannello === id) api.fuocoPannello(id); }, 420);
}
function chiudiPannello(){
  if (!pannello) return;
  api.chiudiPannello(pannello); pannello = null; hud.pausa(false); suono('chiudi');
  try { document.activeElement && document.activeElement.blur && document.activeElement.blur(); } catch (e){}
}

/* ════════════════════════════ HUD ════════════════════════════ */
var CSS = [
  /* mirino del laser (4.41, solo computer): al centro dello schermo, in volo; si accende col colore del mondo a portata */
  '.gm-laser{ position:absolute; left:50%; top:50%; width:34px; height:34px; margin:-17px 0 0 -17px; border-radius:50%; border:1px solid rgba(255,255,255,.28); opacity:0; transform:scale(.7);',
  '  transition:opacity .25s var(--ease), transform .25s var(--ease), border-color .2s, box-shadow .2s; --c:#CDFD67; }',
  '.gm-laser::before, .gm-laser::after{ content:""; position:absolute; left:50%; top:-7px; width:1px; height:48px; margin-left:-.5px;',
  '  background:linear-gradient(180deg, rgba(255,255,255,.5) 0 9px, transparent 9px 39px, rgba(255,255,255,.5) 39px); }',
  '.gm-laser::after{ transform:rotate(90deg); }',
  '.gm-laser i{ position:absolute; left:50%; top:50%; width:3px; height:3px; margin:-1.5px 0 0 -1.5px; border-radius:50%; background:#fff; }',
  '.gm-laser.su{ opacity:.6; transform:scale(1); } .gm-laser.on{ opacity:1; border-color:var(--c); box-shadow:0 0 14px var(--c), inset 0 0 8px var(--c); }',
  '.gm-laser.spara{ transform:scale(.82); }',
  '.gm{ position:fixed; inset:0; z-index:24; pointer-events:none; color:var(--bianco); font-family:var(--sans); opacity:0; transition:opacity .5s var(--ease); --hb:82px;',
  '  --lb:calc((100% - min(960px, 100% - 2 * var(--m) + 24px)) / 2); }',
  '.gm.su{ opacity:1; } .gm.pausa{ opacity:0; }',
  '.gm .mono{ font-family:var(--mono); font-size:10.5px; font-weight:500; letter-spacing:.14em; text-transform:uppercase; }',
  '.gm-chip{ display:flex; align-items:center; gap:9px; height:36px; padding:0 13px; border-radius:11px; background:rgba(9,10,13,.55); border:1px solid rgba(255,255,255,.12);',
  '  -webkit-backdrop-filter:blur(10px) saturate(1.2); backdrop-filter:blur(10px) saturate(1.2); box-shadow:0 1px 0 rgba(255,255,255,.08) inset; }',
  '.gm-sx{ position:absolute; top:var(--hb); left:var(--lb); display:flex; gap:8px; }',
  '.gm-dx{ position:absolute; top:var(--hb); right:var(--lb); display:flex; gap:8px; }',
  '.gm-dove b{ color:var(--c, var(--arancio-chiaro)); font-weight:600; transition:color .4s; }',
  '.gm-en{ width:84px; height:4px; border-radius:2px; background:rgba(255,255,255,.1); overflow:hidden; }',
  '.gm-en i{ display:block; height:100%; border-radius:2px; background:linear-gradient(90deg, #8ECE05, #CDFD67); box-shadow:0 0 10px rgba(205,253,103,.7);',
  '  transform-origin:left; transform:scaleX(var(--e, 1)); }',
  '.gm-en.basso i{ background:linear-gradient(90deg, #FF6A1A, #FFB27A); box-shadow:0 0 10px rgba(255,106,26,.7); }',
  '.gm-fr svg{ width:13px; height:16px; color:var(--arancio-chiaro); filter:drop-shadow(0 0 5px rgba(205,253,103,.7)); }',
  '.gm-fr b{ font-family:var(--titoli); font-size:15px; font-weight:800; letter-spacing:-.01em; color:var(--bianco); }',
  '.gm-fr .di{ color:var(--fumo); }',
  '.gm-fr.pop b{ animation:gmPop .5s var(--ease); }',
  '@keyframes gmPop{ 0%{ transform:scale(1.6); color:var(--arancio-chiaro); } 100%{ transform:none; } }',
  '.gm button{ font:inherit; color:inherit; pointer-events:auto; cursor:pointer; }',
  '.gm-audio{ width:36px; padding:0; justify-content:center; } .gm-audio svg{ width:17px; height:17px; }',
  '.gm-audio[aria-pressed="false"] .on, .gm-audio[aria-pressed="true"] .off{ display:none; }',
  '.gm-audio:hover, .gm-audio:focus-visible, .gm-rico:hover, .gm-rico:focus-visible{ outline:none; border-color:rgba(205,253,103,.5); box-shadow:0 0 14px rgba(205,253,103,.25); }',
  '.gm-rico{ display:none; } .gm-rico.su{ display:flex; }',
  '.gm kbd{ display:inline-grid; place-items:center; min-width:24px; height:24px; padding:0 7px; border-radius:7px; font-family:var(--mono); font-size:10.5px; font-weight:600;',
  '  letter-spacing:.04em; color:#F4F3F1; background:rgba(255,255,255,.08); border:1px solid rgba(255,255,255,.2); box-shadow:0 2px 0 rgba(0,0,0,.45); }',
  '.gm-azione{ position:absolute; left:50%; bottom:clamp(64px, 11vh, 110px); display:flex; align-items:center; gap:11px; padding:8px 18px 8px 8px; border-radius:13px;',
  '  background:rgba(9,10,13,.62); border:1px solid rgba(205,253,103,.45); box-shadow:0 0 24px rgba(205,253,103,.16), 0 1px 0 rgba(255,255,255,.08) inset;',
  '  -webkit-backdrop-filter:blur(12px); backdrop-filter:blur(12px); font-size:14.5px; font-weight:500; white-space:nowrap;',
  '  opacity:0; transform:translate(-50%, 10px); transition:opacity .25s, transform .3s var(--ease); pointer-events:none; }',
  '.gm-azione.su{ opacity:1; transform:translate(-50%, 0); pointer-events:auto; }',
  '.gm.tocco .gm-azione kbd{ display:none; } .gm.tocco .gm-azione{ padding:11px 20px; }',
  '.gm-azione kbd{ color:#030B1F; background:linear-gradient(180deg, #DCFF8E 0%, #CDFD67 48%, #B4EA4A 100%); border:0; box-shadow:0 2px 0 #537903; min-width:28px; height:28px; font-size:12px; }',
  /* volo automatico (dalla 4.04): switch «Manuale / Auto» sotto il nome del mondo, invito a volare sul mondo nel mirino */
  '.gm-modo{ position:absolute; top:calc(var(--hb) + 46px); left:var(--lb); gap:10px; padding:0 12px; }',
  '.gm-modo .mt{ color:var(--fumo); transition:color .3s; } .gm-modo[aria-checked="false"] .mt.ma, .gm-modo[aria-checked="true"] .mt.au{ color:var(--arancio-chiaro); }',
  '.gm-modo .mp{ position:relative; width:30px; height:18px; border-radius:9px; background:rgba(255,255,255,.1); border:1px solid rgba(255,255,255,.22); transition:background .3s, box-shadow .3s; }',
  '.gm-modo .mp::after{ content:""; position:absolute; top:2px; left:2px; width:12px; height:12px; border-radius:50%; background:#EFECE6; transition:transform .35s var(--ease), background .3s; }',
  '.gm-modo[aria-checked="true"] .mp{ background:linear-gradient(180deg, #DCFF8E 0%, #CDFD67 48%, #B4EA4A 100%); border-color:transparent; box-shadow:0 0 12px rgba(205,253,103,.6); }',
  '.gm-modo[aria-checked="true"] .mp::after{ transform:translateX(12px); background:#0B1A02; }',
  '.gm-modo:hover, .gm-modo:focus-visible{ outline:none; border-color:rgba(205,253,103,.5); box-shadow:0 0 14px rgba(205,253,103,.25); }',
  '.gm-mira{ position:absolute; left:50%; bottom:calc(clamp(64px, 11vh, 110px) + 58px); display:flex; align-items:center; gap:11px; padding:8px 18px 8px 8px; border-radius:13px;',
  '  background:rgba(9,10,13,.62); border:1px solid var(--c, rgba(205,253,103,.45)); box-shadow:0 0 26px -4px var(--c, rgba(205,253,103,.4)), 0 1px 0 rgba(255,255,255,.08) inset;',
  '  -webkit-backdrop-filter:blur(12px); backdrop-filter:blur(12px); font-size:14.5px; font-weight:500; white-space:nowrap;',
  '  opacity:0; transform:translate(-50%, 10px); transition:opacity .25s, transform .3s var(--ease); pointer-events:none; }',
  '.gm-mira.su{ opacity:1; transform:translate(-50%, 0); pointer-events:auto; } .gm-mira b{ color:var(--c); font-weight:700; }',
  '.gm-mira kbd{ min-width:28px; height:28px; font-size:11px; } .gm.tocco .gm-mira kbd{ display:none; } .gm.tocco .gm-mira{ padding:11px 20px; }',
  '.gm-segno.mira i{ width:13px; height:13px; border-width:2px; animation:gmMira .9s ease-in-out infinite alternate; }',
  '.gm-segno.mira b{ color:var(--c); }',
  '@keyframes gmMira{ from{ box-shadow:0 0 6px var(--c); } to{ box-shadow:0 0 18px var(--c), 0 0 0 5px rgba(255,255,255,.08); } }',
  '.gm-tasti{ position:absolute; right:var(--lb); bottom:24px; display:flex; flex-direction:column; align-items:flex-end; gap:7px; font-size:12.5px; color:#DEDEE4;',
  '  transition:opacity .6s var(--ease), transform .6s var(--ease); }',
  '.gm-tasti span{ display:flex; align-items:center; gap:6px; } .gm-tasti span em{ font-style:normal; margin-left:4px; }',
  '.gm-tasti.mini{ opacity:.0; transform:translateY(8px); }',
  '.gm-aiuto{ position:absolute; right:var(--lb); bottom:24px; opacity:0; transition:opacity .5s; } .gm-tasti.mini + .gm-aiuto{ opacity:.85; }',
  '.gm-msg{ position:absolute; left:50%; top:calc(var(--hb) + 52px); padding:10px 18px; border-radius:12px; font-family:var(--titoli); font-size:16px; font-weight:800;',
  '  letter-spacing:-.01em; white-space:nowrap; background:rgba(9,10,13,.6); border:1px solid rgba(255,255,255,.14); -webkit-backdrop-filter:blur(10px); backdrop-filter:blur(10px);',
  '  box-shadow:0 0 26px -4px var(--c, rgba(205,253,103,.4)); opacity:0; transform:translate(-50%, -8px); }',
  '.gm-msg b{ color:var(--c); font-weight:800; }',
  '.gm-msg.su{ animation:gmMsg var(--dur, 2.6s) var(--ease) both; }',
  '@keyframes gmMsg{ 0%{ opacity:0; transform:translate(-50%, -8px) scale(.96); } 10%{ opacity:1; transform:translate(-50%, 0); } 82%{ opacity:1; transform:translate(-50%, 0); } 100%{ opacity:0; transform:translate(-50%, -6px); } }',
  '.gm-segni{ position:absolute; inset:0; overflow:hidden; }',
  '.gm-segno{ position:absolute; left:0; top:0; display:flex; flex-direction:column; align-items:center; gap:4px; will-change:transform; transition:opacity .35s; opacity:0; }',
  '.gm-segno.su{ opacity:1; }',
  '.gm-segno b{ font-family:var(--titoli); font-size:11.5px; font-weight:700; letter-spacing:.14em; text-transform:uppercase; color:#F4F3F1; white-space:nowrap;',
  '  text-shadow:0 1px 2px rgba(0,0,0,.9), 0 0 12px rgba(0,0,0,.8); }',
  '.gm-segno i{ display:block; width:8px; height:8px; transform:rotate(45deg); border:1.5px solid var(--c); box-shadow:0 0 8px var(--c); }',
  '.gm-segno .pt{ display:flex; gap:4px; } .gm-segno .pt span{ width:5px; height:5px; border-radius:50%; border:1px solid var(--c); opacity:.8; }',
  '.gm-segno .pt span.on{ background:var(--c); box-shadow:0 0 6px var(--c); opacity:1; }',
  '.gm-segno.fuori i{ width:0; height:0; border:0; border-left:6px solid transparent; border-right:6px solid transparent; border-bottom:11px solid var(--c);',
  '  box-shadow:none; filter:drop-shadow(0 0 5px var(--c)); transform:rotate(var(--a, 0deg)); }',
  '.gm-nome{ position:absolute; left:0; top:0; padding:5px 10px; border-radius:8px; font-family:var(--mono); font-size:11px; letter-spacing:.1em; text-transform:uppercase;',
  '  white-space:nowrap; background:rgba(9,10,13,.7); border:1px solid rgba(255,255,255,.2); opacity:0; transition:opacity .3s; }',
  '.gm-nome.su{ opacity:1; }',
  '.gm-tocco{ display:none; } .gm.tocco .gm-tocco{ display:block; } .gm.tocco .gm-tasti, .gm.tocco .gm-aiuto{ display:none; }',
  '.gm-leva{ position:absolute; left:max(18px, env(safe-area-inset-left)); bottom:calc(24px + env(safe-area-inset-bottom)); width:128px; height:128px; border-radius:50%;',
  '  background:radial-gradient(circle, rgba(255,255,255,.03), rgba(255,255,255,.07)); border:1px solid rgba(255,255,255,.16); -webkit-backdrop-filter:blur(8px); backdrop-filter:blur(8px);',
  '  pointer-events:auto; touch-action:none; }',
  '.gm-leva i{ position:absolute; left:50%; top:50%; width:54px; height:54px; margin:-27px 0 0 -27px; border-radius:50%;',
  '  background:radial-gradient(circle at 40% 35%, rgba(255,255,255,.4), rgba(255,255,255,.1)); border:1px solid rgba(255,255,255,.35); box-shadow:0 4px 14px rgba(0,0,0,.4);',
  '  transform:translate(var(--x, 0px), var(--y, 0px)); }',
  '.gm-pul{ position:absolute; right:max(16px, env(safe-area-inset-right)); bottom:calc(24px + env(safe-area-inset-bottom)); display:grid; grid-template-columns:auto auto;',
  '  grid-template-rows:auto auto; gap:12px; align-items:end; justify-items:center; }',
  '.gm-b{ display:grid; place-items:center; width:58px; height:58px; border-radius:50%; background:rgba(255,255,255,.07); border:1px solid rgba(255,255,255,.2);',
  '  -webkit-backdrop-filter:blur(8px); backdrop-filter:blur(8px); touch-action:none; -webkit-user-select:none; user-select:none; color:#F4F3F1; }',
  '.gm-b svg{ width:22px; height:22px; } .gm-b span{ font-family:var(--mono); font-size:9px; letter-spacing:.12em; text-transform:uppercase; margin-top:-6px; }',
  '.gm-b.grande{ width:82px; height:82px; grid-row:span 2; } .gm-b.grande svg{ width:30px; height:30px; }',
  '.gm-b.on{ background:linear-gradient(180deg, #DCFF8E 0%, #CDFD67 48%, #B4EA4A 100%); color:#030B1F; border-color:transparent; box-shadow:0 0 22px rgba(205,253,103,.55); }',
  '@media (max-width:760px){ .gm{ --hb:66px; --lb:8px; } .gm-msg{ font-size:14px; top:calc(var(--hb) + 48px); } .gm-chip{ height:32px; padding:0 10px; }',
  '  .gm-en{ width:58px; } .gm-azione{ bottom:calc(176px + env(safe-area-inset-bottom)); } .gm-mira{ bottom:calc(238px + env(safe-area-inset-bottom)); }',
  '  .gm-modo{ top:calc(var(--hb) + 40px); padding:0 10px; gap:8px; } .gm-msg{ top:calc(var(--hb) + 84px); } }',
  '@media (max-height:520px) and (orientation:landscape){ .gm{ --hb:72px; } .gm-azione{ bottom:24px; } .gm-mira{ bottom:78px; } .gm-leva{ width:108px; height:108px; } }',
  '@media (prefers-reduced-motion: reduce){ .gm-msg.su{ animation-duration:.01s; opacity:1; transform:translate(-50%, 0); } .gm-fr.pop b{ animation:none; } .gm-segno.mira i{ animation:none; } }'
].join('\n');
var hud = (function(){
  var st = document.createElement('style'); st.id = 'gioco-css'; st.textContent = CSS; document.head.appendChild(st);
  var el = document.createElement('div'); el.className = 'gm' + (TOCCO ? ' tocco' : ''); el.setAttribute('aria-hidden', 'false');
  var CR = '<svg viewBox="0 0 12 16" aria-hidden="true"><path fill="currentColor" d="M6 0 12 8 6 16 0 8Z"/></svg>';
  var SU_ = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">';
  el.innerHTML =
    '<div class="gm-segni"></div>' +
    '<div class="gm-sx"><div class="gm-chip gm-dove mono"><b>Nemesi</b></div><div class="gm-chip mono">Turbo <span class="gm-en"><i></i></span></div></div>' +
    '<div class="gm-dx"><div class="gm-chip gm-fr" title="Frammenti">' + CR + '<b>0</b><span class="di mono">/ ' + NF + '</span></div>' +
      '<button class="gm-chip gm-rico mono" type="button">Ricomincia</button>' +
      '<button class="gm-chip gm-audio" type="button" aria-pressed="true" aria-label="Audio">' +
        SU_ + '<path d="M11 5 6 9H3v6h3l5 4V5Z"/><path class="on" d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5.5a9 9 0 0 1 0 13"/><path class="off" d="m16 9 6 6M22 9l-6 6"/></svg></button></div>' +
    '<button class="gm-chip gm-modo mono" type="button" role="switch" aria-checked="false" aria-label="Volo automatico" title="Volo automatico (V)">' +
      '<span class="mt ma">Manuale</span><span class="mp" aria-hidden="true"></span><span class="mt au">Auto</span></button>' +
    '<button class="gm-azione" type="button"><kbd>E</kbd><span></span></button>' +
    '<button class="gm-mira" type="button"><kbd>Spazio</kbd><span></span></button>' +
    '<div class="gm-msg" role="status" aria-live="polite"></div>' +
    '<div class="gm-tasti"><span><kbd>Spazio</kbd><em>Propulsori</em></span><span><kbd>W</kbd><kbd>S</kbd><em>Avanti, indietro</em></span><span><kbd>A</kbd><kbd>D</kbd><em>Gira</em></span>' +
      '<span><kbd>⇧</kbd><em>Turbo</em></span><span><kbd>C</kbd><em>Scendi</em></span><span><kbd>E</kbd><em>Interagisci</em></span><span><kbd>V</kbd><em>Volo manuale o automatico</em></span>' +
      '<span><kbd>Clic</kbd><em>Visuale col mouse</em></span>' + (MOBILE ? '' : '<span><kbd>F</kbd><em>Laser, tieni premuto (anche col clic)</em></span>') + '<span><kbd>Esc</kbd><em>Esci</em></span></div>' +
    '<div class="gm-aiuto"><kbd>H</kbd></div>' +
    '<div class="gm-tocco"><div class="gm-leva" aria-label="Direzioni"><i></i></div>' +
      '<div class="gm-pul"><button class="gm-b grande" type="button" data-t="su" aria-label="Propulsori">' + SU_ + '<path d="M12 19V5M5 12l7-7 7 7"/></svg></button>' +
      '<button class="gm-b" type="button" data-t="turbo" aria-label="Turbo">' + SU_ + '<path d="m6 17 5-5-5-5M13 17l5-5-5-5"/></svg></button>' +
      '<button class="gm-b" type="button" data-t="giu" aria-label="Scendi">' + SU_ + '<path d="M12 5v14M5 12l7 7 7-7"/></svg></button></div></div>' +
    '<div class="gm-nome"></div>' + (MOBILE ? '' : '<div class="gm-laser" aria-hidden="true"><i></i></div>');
  document.body.appendChild(el);
  var q = function(s){ return el.querySelector(s); };
  var dove = q('.gm-dove'), doveB = dove.querySelector('b'), en = q('.gm-en'), fr = q('.gm-fr'), frB = fr.querySelector('b'), az = q('.gm-azione'), azT = az.querySelector('span');
  var modo = q('.gm-modo'), mira = q('.gm-mira'), miraT = mira.querySelector('span'), miraK = mira.querySelector('kbd');
  modo.setAttribute('aria-checked', String(AUTO.on)); mira.tabIndex = -1; mira.setAttribute('aria-hidden', 'true');
  modo.addEventListener('click', function(){ modoAuto(!AUTO.on); });
  mira.addEventListener('click', function(){ if (AUTO.volo) annullaAuto(); else partiAuto(AUTO.mira); });
  var msg = q('.gm-msg'), tasti = q('.gm-tasti'), audio = q('.gm-audio'), rico = q('.gm-rico'), segniEl = q('.gm-segni'), nomeEl = q('.gm-nome');
  audio.setAttribute('aria-pressed', String(!!SALVA.audio)); az.tabIndex = -1; az.setAttribute('aria-hidden', 'true');
  /* dopo un clic col mouse i pulsanti dell'HUD lasciano il fuoco: Spazio deve restare ai propulsori */
  el.addEventListener('pointerup', function(e){ var b = e.target.closest && e.target.closest('button'); if (b && e.pointerType === 'mouse') setTimeout(function(){ b.blur(); }, 0); });
  audio.addEventListener('click', function(){ attivaAudio(!SALVA.audio); });
  rico.addEventListener('click', ricomincia);
  az.addEventListener('click', function(){ interagisci(); });
  /* segni dei mondi: nome, punti dei frammenti presi, freccia quando il mondo è fuori schermo */
  var segni = CORPI.map(function(c){
    var s = document.createElement('div'); s.className = 'gm-segno'; s.style.setProperty('--c', c.hex);
    s.innerHTML = '<i></i><b>' + c.nome + '</b><span class="pt"><span></span><span></span><span></span></span>';
    segniEl.appendChild(s); return { el: s, c: c, pt: s.querySelectorAll('.pt span'), x: -1, y: -1, fuori: null, su: null };
  });
  /* segni dei monumenti: si vedono solo vicino al loro mondo (4.99) */
  function segniLuoghi(lista){ lista.forEach(function(o){ var s = document.createElement('div'); s.className = 'gm-segno'; s.style.setProperty('--c', o.hex); s.appendChild(document.createElement('i')); var b = document.createElement('b'); b.textContent = o.nome; s.appendChild(b);
    segniEl.appendChild(s); segni.push({ el: s, c: { c: o.cima, r: 0, id: o.lavoro.slot }, l: o, pt: [], x: -1, y: -1, fuori: null, su: null }); }); }
  var laserEl = q('.gm-laser'), ultimoLaser = null, ultimoSpara = null;
  var miniT = null, ultimoDove = '', ultimoE = -1, ultimoAz = null, nomeT = null, nomeIc = null, ultimaMira = '';
  return {
    el: el,
    su: function(on){ el.classList.toggle('su', on); if (on){ clearTimeout(miniT); tasti.classList.remove('mini'); miniT = setTimeout(function(){ tasti.classList.add('mini'); }, 14000); } },
    pausa: function(on){ el.classList.toggle('pausa', on); },
    tasti: function(){ tasti.classList.toggle('mini'); clearTimeout(miniT); },
    /* mirino del laser: undefined = nascosto, false o null = senza bersaglio, un corpo = mondo a portata (col suo colore) */
    laser: function(c, spara){
      if (!laserEl) return;
      var st = c === undefined ? '' : c ? c.id : '-', sp = !!spara;
      if (st === ultimoLaser && sp === ultimoSpara) return; ultimoLaser = st; ultimoSpara = sp;
      laserEl.classList.toggle('su', st !== ''); laserEl.classList.toggle('on', !!c); laserEl.classList.toggle('spara', sp && st !== '');
      if (c) laserEl.style.setProperty('--c', c.hex);
    },
    conta: function(){
      var n = presiTutti(); frB.textContent = n; fr.classList.remove('pop'); void fr.offsetWidth; fr.classList.add('pop');
      segni.forEach(function(s){ if (s.l) return; var k = presiDi(s.c); s.pt.forEach(function(p, i){ p.classList.toggle('on', i < k); }); });
      rico.classList.toggle('su', n >= NF);
    },
    ricomincia: function(on){ rico.classList.toggle('su', on); },
    audio: function(on){ audio.setAttribute('aria-pressed', String(on)); },
    modo: function(on){ modo.setAttribute('aria-checked', String(on)); },
    nome: function(ic, t){ nomeIc = ic; nomeEl.textContent = t; nomeEl.classList.add('su'); clearTimeout(nomeT); nomeT = setTimeout(function(){ nomeEl.classList.remove('su'); nomeIc = null; }, 1700); },
    messaggio: function(t, col, dur){
      msg.textContent = t; msg.style.setProperty('--c', col || '#CDFD67'); msg.style.setProperty('--dur', ((dur || 2600) / 1000) + 's');
      msg.classList.remove('su'); void msg.offsetWidth; msg.classList.add('su');
    },
    aggiorna: function(){
      var s = api.schermo(), W = s.W, H = s.H;
      var vc = vicino(), dentro = vc.alt < vc.c.r * 2.2 ? vc.c : null;
      var t = dentro ? dentro.nome : 'Spazio';
      if (t !== ultimoDove){ ultimoDove = t; doveB.textContent = t; dove.style.setProperty('--c', dentro ? dentro.hex : '#A4A4AE'); }
      var e = Math.round(energia * 50) / 50;
      if (e !== ultimoE){ ultimoE = e; en.style.setProperty('--e', String(e)); en.classList.toggle('basso', e < 0.25); }
      var a = stato === 'gioco' && !pannello ? azione : null;
      if (a !== ultimoAz){ ultimoAz = a; if (a) azT.textContent = testoAzione(a); az.classList.toggle('su', !!a); az.tabIndex = a ? 0 : -1; az.setAttribute('aria-hidden', String(!a)); }
      /* volo automatico: invito a partire verso il mondo nel mirino (o ad annullare il volo) */
      var gioca = stato === 'gioco' && !pannello, mc = gioca && AUTO.on ? AUTO.mira : null;
      var chiave = mc ? (AUTO.volo ? 'v' : 'm') + mc.id : '';
      if (chiave !== ultimaMira){
        ultimaMira = chiave;
        if (mc){
          miraK.textContent = AUTO.volo ? 'S' : 'Spazio';
          miraT.innerHTML = (AUTO.volo ? (TOCCO ? 'Annulla il volo su ' : 'Annulla · verso ') : 'Vola su ') + '<b>' + mc.nome + '</b>';
          mira.style.setProperty('--c', mc.hex);
        }
        mira.classList.toggle('su', !!mc); mira.tabIndex = mc ? 0 : -1; mira.setAttribute('aria-hidden', String(!mc));
      }
      /* segni dei mondi */
      var fpx = (H / 2) / Math.tan(camera.fov * Math.PI / 360), m = 46, top = TOCCO ? 112 : 128, bot = TOCCO ? 190 : 70;
      var messi = [];
      segni.forEach(function(sg){
        var c = sg.c, vis = stato === 'gioco' && !pannello;
        tmp.copy(c.c).applyMatrix4(camera.matrixWorldInverse);
        var dist = tmp.length(), dietro = tmp.z > 0, rpx = c.r * fpx / Math.max(dist, 0.01);
        var sc = api.proietta(c.c, {}), x = sc.x, y = sc.y - rpx - 22, fuori = false, ang = 0;
        if (sg.l) vis = vis && LUOGHI.attivi() && vc.alt < 0.35 && sg.l.dist > 0.085;
        else if (vis && (rpx > H * 0.3 || P.distanceTo(c.c) - c.r < c.r * 0.9)) vis = false;   // ci si è sopra: il nome è già in alto a sinistra
        if (dietro || x < m || x > W - m || y < top || y > H - bot){
          fuori = true;
          var dx = tmp.x, dy = -tmp.y; if (dietro && Math.abs(dx) + Math.abs(dy) < 1e-3) dy = 1;
          var l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
          var hx = W / 2 - m, hy = (H - top - bot) / 2, cy = top + hy, k = Math.min(hx / Math.max(Math.abs(dx), 1e-4), hy / Math.max(Math.abs(dy), 1e-4));
          x = W / 2 + dx * k; y = cy + dy * k; ang = Math.atan2(dy, dx) * 180 / Math.PI + 90;
        }
        if (sg.su !== vis){ sg.su = vis; sg.el.classList.toggle('su', vis); }
        var mi = c === mc; if (sg.mira !== mi){ sg.mira = mi; sg.el.classList.toggle('mira', mi); }
        if (!vis) return;
        for (var it = 0; it < 6; it++){
          var urta = messi.some(function(o){ return Math.abs(o.x - x) < 96 && Math.abs(o.y - y) < 34; });
          if (!urta) break;
          y += (y > H / 2 ? -36 : 36);
        }
        messi.push({ x: x, y: y });
        if (sg.fuori !== fuori){ sg.fuori = fuori; sg.el.classList.toggle('fuori', fuori); }
        if (fuori) sg.el.style.setProperty('--a', ang.toFixed(0) + 'deg');
        if (Math.abs(x - sg.x) > 0.3 || Math.abs(y - sg.y) > 0.3){ sg.x = x; sg.y = y; sg.el.style.transform = 'translate3d(' + (x - sg.el.offsetWidth / 2).toFixed(1) + 'px,' + (y - (fuori ? 18 : 30)).toFixed(1) + 'px,0)'; }
      });
      if (nomeIc){ var sp = api.proietta(nomeIc.o.position, {}); nomeEl.style.transform = 'translate3d(' + (sp.x - nomeEl.offsetWidth / 2).toFixed(1) + 'px,' + (sp.y - 46).toFixed(1) + 'px,0)'; }
    },
    luoghi: segniLuoghi,
    segniVia: function(){ segni.forEach(function(sg){ sg.su = false; sg.el.classList.remove('su'); }); }
  };
})();
function messaggio(t, col, dur){ hud.messaggio(t, col, dur); }
function modoAuto(on){
  AUTO.on = !!on; SALVA.auto = AUTO.on; salva(); hud.modo(AUTO.on); suono('bip');
  if (!AUTO.on){ if (AUTO.volo) annullaAuto(); AUTO.mira = null; }
  messaggio(AUTO.on ? 'Volo automatico: punta un mondo' : 'Volo manuale', '#CDFD67', AUTO.on ? 3200 : 1600);
}

/* ════════════════════════════ comandi: tastiera, mouse, tocco ════════════════════════════ */
var TASTI = { KeyW: 'ava', ArrowUp: 'ava', KeyS: 'ind', ArrowDown: 'ind', KeyA: 'sx', ArrowLeft: 'sx', KeyD: 'dx', ArrowRight: 'dx',
  Space: 'su', KeyC: 'giu', ControlLeft: 'giu', ShiftLeft: 'turbo', ShiftRight: 'turbo' };
function inCampo(e){ var t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); }
function tastoGiu(e){
  if (stato === 'spento') return;
  if (e.key === 'Escape'){ e.preventDefault(); if (agganciato() || performance.now() - sganciato < 400){ sgancia(); return; } if (pannello) chiudiPannello(); else ferma(); return; }
  if (pannello || stato !== 'gioco' || inCampo(e) || e.metaKey || e.ctrlKey && e.code !== 'ControlLeft') return;
  var k = TASTI[e.code];
  if (k){ IN[k] = 1; e.preventDefault(); return; }
  var suTasto = e.target && e.target !== document.body && (e.target.tagName === 'BUTTON' || e.target.tagName === 'A');
  if (e.code === 'Enter' && suTasto) return;   // Invio su un pulsante (switch, audio…) fa il suo lavoro
  if (e.code === 'KeyE' || e.code === 'Enter'){ e.preventDefault(); if (!e.repeat) interagisci(); }
  else if (e.code === 'KeyM'){ attivaAudio(!SALVA.audio); }
  else if (e.code === 'KeyV'){ if (!e.repeat) modoAuto(!AUTO.on); }
  else if (e.code === 'KeyF'){ if (!e.repeat) spara(); }
  else if (e.code === 'KeyH'){ hud.tasti(); }
}
function tastoSu(e){ if (e.code === 'KeyF') smetti(); var k = TASTI[e.code]; if (k){ IN[k] = 0; if (stato === 'gioco') e.preventDefault(); } }
function rilascia(){ smetti(); Object.keys(IN).forEach(function(k){ IN[k] = 0; }); trascina = null; levaFine(); hud.el.querySelectorAll('.gm-b.on').forEach(function(b){ b.classList.remove('on'); }); }
addEventListener('keydown', tastoGiu, true);
addEventListener('keyup', tastoSu, true);
addEventListener('blur', function(){ rilascia(); });
document.addEventListener('visibilitychange', function(){ if (document.hidden){ rilascia(); if (SUONI) SUONI.pausa(); } else if (SUONI && stato !== 'spento') SUONI.riprendi(); });
/* visuale (dalla 4.37): col mouse un clic sulla scena lo aggancia (Pointer Lock, freccia nascosta) e muovendolo si gira la visuale,
   che resta dove la si lascia; Esc lo sgancia (senza uscire dal gioco) e la freccia torna libera per i pulsanti.
   Col dito si trascina come prima. Nel volo automatico, girata la visuale, la camera non torna più da sola dietro al pilota
   fino alla fine di quel volo. Rotella per avvicinarla. */
var sganciato = -1e9;   // quando il mouse è stato sganciato (performance.now): l'Esc che sgancia non fa uscire dal gioco
function agganciato(){ return document.pointerLockElement === canvas; }
function aggancia(){ if (!agganciato() && canvas.requestPointerLock) try { var r = canvas.requestPointerLock(); if (r && r.catch) r.catch(function(){}); } catch (er){} }
function sgancia(){ if (agganciato()) document.exitPointerLock(); }
document.addEventListener('pointerlockchange', function(){
  if (!agganciato()){ sganciato = performance.now(); canvas.style.cursor = stato === 'gioco' ? 'grab' : ''; }
  else canvas.style.cursor = 'none';
});
function giraVisuale(dx, dy){
  var k = TOCCO ? 0.0075 : 0.0055;
  CF.applyAxisAngle(SU, -dx * k); PITCH = clamp(PITCH - dy * k * 0.8, -1.3, 0.75); ultimoTrascina = orologio;
  if (AUTO.volo) AUTO.volo.libera = true;   // da qui la camera non torna più da sola dietro al pilota
}
canvas.addEventListener('pointerdown', function(e){
  if (stato !== 'gioco' || pannello || trascina) return;
  if (e.pointerType === 'mouse'){ if (!agganciato()) aggancia(); else if (e.button === 0) spara(); return; }   // agganciato, il clic spara il laser (4.41)
  trascina = { id: e.pointerId, x: e.clientX, y: e.clientY };
  try { canvas.setPointerCapture(e.pointerId); } catch (er){}
  canvas.style.cursor = 'grabbing';
});
document.addEventListener('mousemove', function(e){
  if (!agganciato() || stato !== 'gioco' || pannello) return;
  var dx = e.movementX || 0, dy = e.movementY || 0;
  if (Math.abs(dx) > 300 || Math.abs(dy) > 300) return;   // salti spuri di alcuni browser all'aggancio
  giraVisuale(dx, dy);
});
canvas.addEventListener('pointermove', function(e){
  if (!trascina || e.pointerId !== trascina.id) return;
  var dx = e.clientX - trascina.x, dy = e.clientY - trascina.y; trascina.x = e.clientX; trascina.y = e.clientY;
  giraVisuale(dx, dy);
});
function fineTrascina(e){ if (trascina && (!e || e.pointerId === trascina.id)){ trascina = null; ultimoTrascina = orologio; canvas.style.cursor = stato === 'gioco' ? 'grab' : ''; } }
canvas.addEventListener('pointerup', function(e){ if (e.pointerType === 'mouse' && e.button === 0) smetti(); });   // 4.47: lasciando il clic il raggio si spegne
canvas.addEventListener('pointerup', fineTrascina); canvas.addEventListener('pointercancel', fineTrascina); canvas.addEventListener('lostpointercapture', fineTrascina);
canvas.addEventListener('wheel', function(e){ if (stato !== 'gioco' || pannello) return; e.preventDefault(); DIST = clamp(DIST * Math.exp(e.deltaY * 0.0012), 0.17, 1.1); }, { passive: false });
/* leva e tasti del telefono */
var leva = hud.el.querySelector('.gm-leva'), levaI = leva.querySelector('i'), levaId = null;
function levaMuovi(e){
  var r = leva.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, max = r.width * 0.36;
  var dx = e.clientX - cx, dy = e.clientY - cy, l = Math.hypot(dx, dy); if (l > max){ dx *= max / l; dy *= max / l; }
  levaI.style.setProperty('--x', dx.toFixed(1) + 'px'); levaI.style.setProperty('--y', dy.toFixed(1) + 'px');
  IN.levaX = dx / max; IN.levaY = -dy / max;
}
function levaFine(){ levaId = null; IN.levaX = 0; IN.levaY = 0; levaI.style.setProperty('--x', '0px'); levaI.style.setProperty('--y', '0px'); }
leva.addEventListener('pointerdown', function(e){ if (stato !== 'gioco') return; e.preventDefault(); levaId = e.pointerId; try { leva.setPointerCapture(e.pointerId); } catch (er){} levaMuovi(e); });
leva.addEventListener('pointermove', function(e){ if (e.pointerId === levaId) levaMuovi(e); });
['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function(ev){ leva.addEventListener(ev, function(e){ if (e.pointerId === levaId) levaFine(); }); });
hud.el.querySelectorAll('.gm-b').forEach(function(b){
  var k = { su: 'tSu', giu: 'tGiu', turbo: 'tTurbo' }[b.getAttribute('data-t')];
  b.addEventListener('pointerdown', function(e){ e.preventDefault(); if (stato !== 'gioco') return; IN[k] = 1; b.classList.add('on'); try { b.setPointerCapture(e.pointerId); } catch (er){} });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function(ev){ b.addEventListener(ev, function(){ IN[k] = 0; b.classList.remove('on'); }); });
  b.addEventListener('contextmenu', function(e){ e.preventDefault(); });
});

/* gamepad (mappatura standard): levetta sinistra direzioni, destra visuale, A propulsori, B scende, dorsali turbo, X o Y interagisce, Start esce */
var PAD = { attivo: false, x: 0, s: 0 };
function leggiPad(dt){
  var pads = null; try { pads = navigator.getGamepads ? navigator.getGamepads() : null; } catch (e){}
  var gp = null; if (pads) for (var i = 0; i < pads.length; i++) if (pads[i] && pads[i].connected){ gp = pads[i]; break; }
  if (!gp){ if (PAD.attivo){ PAD.attivo = false; IN.levaX = IN.levaY = IN.padX = IN.padY = IN.tSu = IN.tGiu = IN.tTurbo = 0; } return; }
  function z(v){ v = v || 0; return Math.abs(v) < 0.16 ? 0 : (v - (v > 0 ? 0.16 : -0.16)) / 0.84; }
  function b(k){ return gp.buttons[k] && gp.buttons[k].pressed ? 1 : 0; }
  var lx = z(gp.axes[0]), ly = z(gp.axes[1]), rx = z(gp.axes[2]), ry = z(gp.axes[3]);
  var usa = lx || ly || rx || ry || b(0) || b(1) || b(2) || b(3) || b(4) || b(5) || b(6) || b(7) || b(9);
  if (!usa && !PAD.attivo) return;
  PAD.attivo = true;
  if (stato !== 'gioco' || pannello){ if (b(9) && !PAD.s && stato === 'gioco') chiudiPannello(); PAD.s = b(9); return; }
  IN.padX = lx; IN.padY = -ly;
  IN.tSu = Math.max(b(0), b(7)); IN.tGiu = Math.max(b(1), b(6)); IN.tTurbo = Math.max(b(4), b(5));
  if (rx || ry){ CF.applyAxisAngle(SU, -rx * 2.4 * dt); PITCH = clamp(PITCH - ry * 1.7 * dt, -1.3, 0.75); ultimoTrascina = orologio; }
  var x = Math.max(b(2), b(3)); if (x && !PAD.x) interagisci(); PAD.x = x;
  if (b(9) && !PAD.s) ferma(); PAD.s = b(9);
}

/* ════════════════════════════ suoni (5.00: li fa mondi/suoni.js; qui il gioco gli dice solo che cosa succede) ════════════════════════════ */
var SUONI = window.SuoniNemesi ? window.SuoniNemesi({ camera: camera }) : null;   // se il file non si carica si gioca lo stesso, in silenzio
var QS = { dt: 0, gioca: false, pannello: false, forza: 1, spinta: 0, turbo: 0, vel: 0, suolo: 0, mondo: 'centro', terra: false, duro: false, slitta: 0, raggio: false, tocca: false, crepa: 0, colpito: null, vic: 1, nucleo: 0 };
function avviaAudio(){ if (SUONI && SALVA.audio) SUONI.avvia(); }
if (navigator.userActivation && navigator.userActivation.hasBeenActive) avviaAudio();   // il clic sullo switch c'è già stato: i suoni si preparano mentre si carica il pilota
function attivaAudio(on){ SALVA.audio = on; salva(); hud.audio(on); if (SUONI) SUONI.attiva(on); }
/* n = nome, x = forza o vicinanza (0..1), dove = punto o mondo da cui viene, rit = fra quanti secondi */
function suono(n, x, dove, rit){ if (SUONI) SUONI.suona(n, x, dove, rit); }
function vicinoA(c){ return clamp(1.6 / Math.max(P.distanceTo(c.c), 0.3), 0.25, 1); }
/* a ogni fotogramma: propulsori, aria, mondo sotto i piedi, raggio, crepe e nuclei scoperti */
function suoniContinui(dt){
  if (!SUONI) return;
  var v = vicino(), nu = 0;
  QS.dt = dt; QS.gioca = stato === 'gioco'; QS.pannello = !!pannello; QS.forza = QS.gioca ? pannello ? 0.35 : 1 : stato === 'entrata' ? 0.85 : 0.6;
  QS.spinta = PIL.root.visible ? spintaK : 0; QS.turbo = turboK; QS.vel = VEL.length() / K; QS.mondo = v.c.id; QS.terra = terra; QS.duro = !!suMon; QS.slitta = slitP;
  QS.suolo = KMIN < 1 ? clamp01((1 - K) / (1 - KMIN)) : 1 - ss(0.05, 0.5, v.alt);
  QS.raggio = LZ.t >= LASER_CARICA && LZ.t < LASER_DUR - 0.28; QS.tocca = QS.raggio && LZ.arrivato && !!LZ.colpo; QS.colpito = LZ.colpo; QS.crepa = LZ.colpo ? LZ.colpo.fr.fase === 'crepe' ? LZ.colpo.fr.k : 1 : 0;
  QS.vic = LZ.colpo ? clamp(2.2 / Math.max(camera.position.distanceTo(LZ.colpo.c), 0.3), 0.3, 1) : 1;
  for (var i = 0; i < ROTTE.length; i++) if (ROTTE[i].rotto) nu = Math.max(nu, ROTTE[i].fr.u.uNucF.value * vicinoA(ROTTE[i]));
  QS.nucleo = nu; SUONI.passo(QS);
}

/* ════════════════════════════ laser del pilota (dalla 4.41, solo sul computer) ════════════════════════════
   In volo, F o clic sinistro (col mouse agganciato): dal palmo destro parte un raggio verso il mirino al centro dello schermo; il pilota
   si gira e tende il braccio. Se il raggio prende un mondo entro LASER_PORTATA la superficie si arroventa nel punto colpito, le crepe
   corrono da lì su tutto il mondo e il mondo si frantuma, a partire da quel punto (lampo, onda d'urto, sassi, schegge accese): i pezzi si
   allontanano e restano sospesi intorno al nucleo acceso, poi il nucleo li richiama e il mondo si ricompone: il punto colpito si chiude per
   ultimo, poi le crepe si spengono piano. Vale per tutti i mondi.
   I pezzi si fanno al caricamento (pezziGeo) dalla sfera di ogni mondo, divisa in FR_PEZZI celle sulla sfera (Voronoi con i bordi mossi):
   dalla 5.00 ogni pezzo è un blocco spesso, con la superficie del mondo sopra, le pareti ruvide e il fondo irregolare di roccia. Si muovono
   nello shader dei pianeti (VS_PIANETA e FS_PIANETA di mondi.js con FRANTUMA), con gli stessi uniform del mondo intero più i loro.
   Dalla 4.43 il raggio arriva a qualunque distanza: aiuto alla mira per i mondi piccoli e lontani (punta), punta del raggio che corre
   dal palmo al bersaglio (il colpo arriva con lei), raggio misurato anche in pixel (da lontano resta nitido e non sfarfalla), lampi
   disegnati in pixel (palmo, punta e punto colpito, mondo che si frantuma), scintille che non spariscono da lontano. */
var LASER = !MOBILE;
var LASER_PORTATA = 400;        // fin dove arriva il raggio (dal pilota): dalla 4.43 in pratica tutto il cielo (prima 6: i mondi lontani non si prendevano)
var LASER_VUOTO = 60;           // senza un mondo nel mirino il raggio corre nello spazio fin qui e sfuma
var LASER_AIUTO = 18;           // aiuto alla mira (pixel): se il centro dello schermo non tocca un mondo, vale quello col bordo dentro il cerchio del mirino
var LASER_VEL = 90;             // velocità della punta del raggio (al secondo): parte dal palmo e il colpo arriva con lei...
var LASER_VIAGGIO = 0.3;        // ...ma mai in più di questi secondi, anche verso i mondi lontanissimi
var LASER_PX = 5;               // da lontano il raggio non è mai più sottile di questi pixel (metà larghezza); l'anima bianca mai sotto un pixel
var LASER_ARMA = 0.2;          // 4.51: il braccio sale verso il mirino piegato, la spalla va avanti (prima 0,55 col gomito indietro e la mano sulla spalla)...
var LASER_SLANCIO = 0.16;        // ...poi distende il braccio di scatto: il raggio parte a braccio teso
var LASER_MIN = 0.3;            // 4.47: il raggio resta acceso finché si tiene premuto F o il tasto del mouse; con un colpo secco dura almeno questo
var FR_RAFFREDDA_CREPE = 1.6;   // 4.47: se si smette prima che il mondo ceda, le crepe si richiudono in questi secondi
var LASER_CARICA = LASER_ARMA + LASER_SLANCIO;   // il palmo si accende mentre carica; il raggio parte dopo lo slancio
var LASER_DUR = 1.15 + LASER_CARICA - 0.12;      // durata di un colpo (secondi): carica, raggio pieno, spegnimento (raggio lungo come prima)
var LASER_PAUSA = 0.3;          // fra un colpo e l'altro
var FR_PEZZI = 92;              // semi dei pezzi di un mondo (5.00: più piccoli e di grandezze diverse; i semi più deboli spariscono, restano circa 80 pezzi)
var FR_T = { crepe: 3.0, sospesi: 4.6, ritorno: 3.6, raffredda: 2.2 };   // tempi della rottura: crepe (il raggio resta acceso finché il mondo non cede, 4.42), pezzi sospesi, ritorno, crepe che si spengono
/* roccia dentro i mondi (5.00) */
var ROCCIA = { centro: '#8E9488', portfolio: '#A8684A', studio: '#7C6656', tool: '#4A5048', contatti: '#8FB9C6', area: '#4A3831', bio: '#6E5C8C' };
var LASER_COL = '#FF1E14';      // colore del raggio (4.42: rosso)
var NUCLEO = { centro: '#CDFD67', portfolio: '#FF9A50', studio: '#FF6A1E', tool: '#B8FF5A', contatti: '#4FF0E4', area: '#FF5A10', bio: '#B98CFF' };
var LZ = { arma: 0, sl: 0, rinc: 0, storto: 0, attesa: 0, colLin: api.lin(LASER_COL).multiplyScalar(2.4), t: -1, pausa: -1, k: 0, braccio: 0, scossa: 0, mira: new V3(), da: new V3(), a: new V3(), dir: new V3(), corpo: null, suolo: null, punto: new V3(), colpo: null, flash: 0, palmo: null, rc: new THREE.Raycaster(), c0: new THREE.Vector2(),
  /* 4.43: punta che corre (fronte = distanza dal palmo, lungo = lunghezza del raggio), mondo preso con l'aiuto alla mira, raggio nel vuoto (0..1), botta del primo contatto */
  fronte: 0, lungo: 1, arrivato: false, aiuto: false, vuotoK: 1, botto: 0 };
var lv1 = new V3(), lv2 = new V3(), lv3 = new V3();   // vettori di lavoro del laser
/* dalla 4.97 il mondo su cui si sta o su cui si vola basso non si rompe (si cadrebbe dentro): il raggio si ferma sul terreno e fa scintille */
var LASER_BASSO = 0.3;
function protetto(c){ return !c.rotto && (terra && c === terraC || KMIN < 1 && P.distanceTo(c.c) - c.r < LASER_BASSO); }
/* dove la linea o + d·t tocca il terreno del mondo c, da t0 a t1 (-1 = non lo tocca) */
function toccaSuolo(c, o, d, t0, t1){
  var t = t0, prima = t0, alt, i;
  for (i = 0; i < 90 && t < t1; i++){
    lv1.copy(o).addScaledVector(d, t).sub(c.c); var l = lv1.length(); lv1.multiplyScalar(1 / l); alt = l - suoloDi(c, lv1);
    if (alt < 0) break;
    prima = t; t += Math.max(0.0006, alt * 0.55);
  }
  if (!(alt < 0)) return -1;
  for (i = 0; i < 12; i++){
    var m = (prima + t) / 2; lv1.copy(o).addScaledVector(d, m).sub(c.c); l = lv1.length(); lv1.multiplyScalar(1 / l);
    if (l < suoloDi(c, lv1)) t = m; else prima = m;
  }
  return t;
}
/* radianti per pixel CSS al centro dello schermo (per misurare in pixel il raggio, i lampi e l'aiuto alla mira) */
function pxA(){ return 2 * Math.tan(camera.fov * Math.PI / 360) / Math.max(1, api.schermo().H); }
var ROTTE = [];

/* geometria dei pezzi di una sfera (SphereGeometry di Three: stesse UV, così le texture restano al loro posto) */
function pezziGeo(geo, nSemi, semeN){
  var P0 = geo.attributes.position.array, N0 = geo.attributes.normal.array, T0 = geo.attributes.uv.array, I0 = geo.index.array;
  var nv = P0.length / 3, can = new Int32Array(nv), chiavi = new Map(), i, j, t;
  /* vertici uguali (cucitura delle UV, poli): un indice solo, per trovare i triangoli vicini */
  for (i = 0; i < nv; i++){
    var ch = Math.round(P0[i * 3] * 2e4) + ',' + Math.round(P0[i * 3 + 1] * 2e4) + ',' + Math.round(P0[i * 3 + 2] * 2e4);
    j = chiavi.get(ch); if (j === undefined){ chiavi.set(ch, i); j = i; } can[i] = j;
  }
  /* semi delle celle: spirale sulla sfera, molto disordinata. 5.00: ogni seme ha un peso: chi pesa di più prende più spazio, così i pezzi sono
     grandi e piccoli come in una rottura vera */
  var rnd = seme(semeN), S = [], peso = [], prof = [], sem = [];
  for (i = 0; i < nSemi; i++){
    var y = 1 - 2 * (i + 0.5) / nSemi, rr = Math.sqrt(1 - y * y), a = i * 2.39996323 + rnd() * 0.8, pr = rnd();
    var v = new V3(Math.cos(a) * rr + (rnd() - 0.5) * 0.46, y + (rnd() - 0.5) * 0.46, Math.sin(a) * rr + (rnd() - 0.5) * 0.46).normalize();
    S.push(v); peso.push(pr * pr * 0.075); prof.push(rnd()); sem.push(rnd());
  }
  /* ogni triangolo va nella cella del seme più vicino al suo baricentro, mosso con un rumore (bordi spezzati, non dritti) */
  var nt = I0.length / 3, cella = new Int16Array(nt), area = new Float32Array(nSemi), centro = S.map(function(){ return new V3(); });
  for (t = 0; t < nt; t++){
    var a0 = I0[t * 3], b0 = I0[t * 3 + 1], c0 = I0[t * 3 + 2];
    if (can[a0] === can[b0] || can[b0] === can[c0] || can[a0] === can[c0]){ cella[t] = -1; continue; }
    var x = (P0[a0 * 3] + P0[b0 * 3] + P0[c0 * 3]) / 3, yy = (P0[a0 * 3 + 1] + P0[b0 * 3 + 1] + P0[c0 * 3 + 1]) / 3, z = (P0[a0 * 3 + 2] + P0[b0 * 3 + 2] + P0[c0 * 3 + 2]) / 3;
    var wx = x + 0.06 * Math.sin(yy * 9.1 + z * 4.3) + 0.034 * Math.sin(z * 21.7 + 1.3) + 0.016 * Math.sin(yy * 47 + x * 31),
        wy = yy + 0.06 * Math.sin(z * 8.3 + x * 5.1 + 2.1) + 0.034 * Math.sin(x * 19.3 + 0.4) + 0.016 * Math.sin(z * 43 + yy * 29 + 1.1),
        wz = z + 0.06 * Math.sin(x * 7.7 + yy * 3.9 + 4.2) + 0.034 * Math.sin(yy * 23.1 + 2.6) + 0.016 * Math.sin(x * 51 + z * 27 + 2.3);
    var best = 0, bd = -9;
    for (j = 0; j < nSemi; j++){ var d = wx * S[j].x + wy * S[j].y + wz * S[j].z + peso[j]; if (d > bd){ bd = d; best = j; } }
    cella[t] = best;
    var ux0 = P0[b0 * 3] - P0[a0 * 3], uy0 = P0[b0 * 3 + 1] - P0[a0 * 3 + 1], uz0 = P0[b0 * 3 + 2] - P0[a0 * 3 + 2], vx0 = P0[c0 * 3] - P0[a0 * 3], vy0 = P0[c0 * 3 + 1] - P0[a0 * 3 + 1], vz0 = P0[c0 * 3 + 2] - P0[a0 * 3 + 2];
    var ar = Math.sqrt(Math.pow(uy0 * vz0 - uz0 * vy0, 2) + Math.pow(uz0 * vx0 - ux0 * vz0, 2) + Math.pow(ux0 * vy0 - uy0 * vx0, 2)) / 2;
    area[best] += ar; centro[best].x += x * ar; centro[best].y += yy * ar; centro[best].z += z * ar;
  }
  /* centro vero di ogni pezzo e profondità del suo fondo: i pezzi grandi sono anche più spessi */
  for (i = 0; i < nSemi; i++){ if (area[i] > 0) S[i].copy(centro[i]).normalize(); prof[i] = 1 - clamp(Math.sqrt(area[i] / Math.PI) * (1.05 + 0.85 * prof[i]), 0.13, 0.5); }
  /* vicini: per ogni lato di un triangolo, il triangolo dall'altra parte */
  var spig = new Map(), vic = new Int32Array(nt * 3).fill(-1);
  for (t = 0; t < nt; t++){
    if (cella[t] < 0) continue;
    for (var e = 0; e < 3; e++){
      var u = can[I0[t * 3 + e]], w = can[I0[t * 3 + (e + 1) % 3]], k = u < w ? u * nv + w : w * nv + u, o = spig.get(k);
      if (o === undefined) spig.set(k, t * 3 + e); else { vic[t * 3 + e] = Math.floor(o / 3); vic[o] = t; }
    }
  }
  /* vertici di bordo (per cella): stanno su un lato fra due celle */
  var bordo = new Set();
  for (t = 0; t < nt; t++){
    if (cella[t] < 0) continue;
    for (e = 0; e < 3; e++){ var nb = vic[t * 3 + e]; if (nb < 0 || cella[nb] !== cella[t]){
      bordo.add(cella[t] * nv + can[I0[t * 3 + e]]); bordo.add(cella[t] * nv + can[I0[t * 3 + (e + 1) % 3]]); } }
  }
  /* bordi meno a scalini: i vertici che stanno fra due sole celle si spostano verso la media dei loro vicini di bordo
     (tre passi, sulla sfera); i vertici dove si toccano tre celle restano fermi. Lo stesso vertice si sposta uguale in tutti i pezzi */
  var celle = new Map(), lis = new Map();
  for (t = 0; t < nt; t++){ if (cella[t] < 0) continue; for (e = 0; e < 3; e++){ var cv = can[I0[t * 3 + e]], cs = celle.get(cv); if (!cs) celle.set(cv, cs = []); if (cs.indexOf(cella[t]) < 0) cs.push(cella[t]); } }
  for (t = 0; t < nt; t++){
    if (cella[t] < 0) continue;
    for (e = 0; e < 3; e++){ var nb2 = vic[t * 3 + e]; if (nb2 >= 0 && cella[nb2] === cella[t]) continue;
      var u2 = can[I0[t * 3 + e]], w2 = can[I0[t * 3 + (e + 1) % 3]];
      if (celle.get(u2).length !== 2 || celle.get(w2).length !== 2) continue;
      if (!lis.has(u2)) lis.set(u2, new Set()); if (!lis.has(w2)) lis.set(w2, new Set()); lis.get(u2).add(w2); lis.get(w2).add(u2); }
  }
  /* un passo si tiene solo se nessun triangolo intorno al vertice si capovolge */
  var SM = new Float32Array(P0), intorno = new Map();
  for (t = 0; t < nt; t++){ if (cella[t] < 0) continue; for (e = 0; e < 3; e++){ var cv2 = can[I0[t * 3 + e]]; if (lis.has(cv2)){ var l2 = intorno.get(cv2); if (!l2) intorno.set(cv2, l2 = []); l2.push(t); } } }
  function dritto(t){
    var a = can[I0[t * 3]] * 3, b = can[I0[t * 3 + 1]] * 3, c = can[I0[t * 3 + 2]] * 3;
    var ux = SM[b] - SM[a], uy = SM[b + 1] - SM[a + 1], uz = SM[b + 2] - SM[a + 2], vx = SM[c] - SM[a], vy = SM[c + 1] - SM[a + 1], vz = SM[c + 2] - SM[a + 2];
    return (uy * vz - uz * vy) * SM[a] + (uz * vx - ux * vz) * SM[a + 1] + (ux * vy - uy * vx) * SM[a + 2] > 1e-9;
  }
  for (var it = 0; it < 3; it++){
    lis.forEach(function(vs, v){
      if (vs.size !== 2) return;
      var x = SM[v * 3] * 0.5, y = SM[v * 3 + 1] * 0.5, z = SM[v * 3 + 2] * 0.5;
      vs.forEach(function(o){ x += SM[o * 3] * 0.25; y += SM[o * 3 + 1] * 0.25; z += SM[o * 3 + 2] * 0.25; });
      var l = Math.sqrt(x * x + y * y + z * z) || 1, ox = SM[v * 3], oy = SM[v * 3 + 1], oz = SM[v * 3 + 2];
      SM[v * 3] = x / l; SM[v * 3 + 1] = y / l; SM[v * 3 + 2] = z / l;
      if (!intorno.get(v).every(dritto)){ SM[v * 3] = ox; SM[v * 3 + 1] = oy; SM[v * 3 + 2] = oz; }
    });
  }
  /* costruzione: per ogni cella la superficie (vertici propri) e le pareti verso la punta */
  var pos = [], nor = [], uv = [], pez = [], par = [], bo = [], idx = [];
  var perCella = []; for (i = 0; i < nSemi; i++) perCella.push([]);
  for (t = 0; t < nt; t++) if (cella[t] >= 0) perCella[cella[t]].push(t);
  var pa = new V3(), pb = new V3(), pc = new V3(), fn = new V3();
  function vert(vi, ci, nx, ny, nz, tipo, b, px, py, pz){
    var n = pos.length / 3;
    if (px === undefined){ var cv = can[vi], mx = SM[cv * 3], my = SM[cv * 3 + 1], mz = SM[cv * 3 + 2];
      if (lis.has(cv)){ pos.push(mx, my, mz); nor.push(mx, my, mz); } else { pos.push(P0[vi * 3], P0[vi * 3 + 1], P0[vi * 3 + 2]); nor.push(N0[vi * 3], N0[vi * 3 + 1], N0[vi * 3 + 2]); } }
    else { pos.push(px, py, pz); nor.push(0, 0, 0); }
    uv.push(T0[vi * 2], T0[vi * 2 + 1]);
    pez.push(S[ci].x, S[ci].y, S[ci].z, sem[ci]); par.push(nx, ny, nz, tipo); bo.push(b);
    return n;
  }
  /* 5.00: ogni pezzo è un blocco spesso: superficie, pareti ruvide (tre file di punti), fondo irregolare (due file e un centro). Le normali
     delle pareti sono la media dei lati vicini: niente strisce verticali; il ruvido della roccia lo fa lo shader (mondi.js, FRANTUMA) */
  function fondo(ci, x, y, z){ return 1 - (1 - prof[ci]) * (1 + 0.24 * Math.sin(x * 11.3 + y * 5.1 + ci) + 0.16 * Math.sin(y * 17.9 + z * 7.7 + ci * 1.7) + 0.09 * Math.sin(z * 31 + x * 13)); }
  for (var ci = 0; ci < nSemi; ci++){
    if (!perCella[ci].length) continue;
    var mappa = new Map(), lati = [], nP = new Map(), fila = new Map();
    perCella[ci].forEach(function(t){
      var id3 = [];
      for (var e = 0; e < 3; e++){
        var vi = I0[t * 3 + e], q = mappa.get(vi);
        if (q === undefined){ q = vert(vi, ci, 0, 0, 0, 0, bordo.has(ci * nv + can[vi]) ? 1 : 0); mappa.set(vi, q); }
        id3.push(q);
        var nb = vic[t * 3 + e]; if (nb < 0 || cella[nb] !== ci) lati.push(vi, I0[t * 3 + (e + 1) % 3]);
      }
      idx.push(id3[0], id3[1], id3[2]);
    });
    /* normale di ogni lato (verso fuori dal pezzo), sommata sui suoi due punti */
    for (var l = 0; l < lati.length; l += 2){
      var ca = can[lati[l]], cb = can[lati[l + 1]];
      pa.fromArray(SM, ca * 3); pb.fromArray(SM, cb * 3); fn.subVectors(pb, pa).cross(pc.addVectors(pa, pb));
      if (!nP.has(ca)) nP.set(ca, new V3()); if (!nP.has(cb)) nP.set(cb, new V3()); nP.get(ca).add(fn); nP.get(cb).add(fn);
    }
    var cen = S[ci], pz = 1 - (1 - prof[ci]) * (0.9 + 0.35 * sem[ci]), alCentro = vert(lati[0], ci, -cen.x, -cen.y, -cen.z, 2, 0, cen.x * pz, cen.y * pz, cen.z * pz);
    function colonna(vi){
      var cv = can[vi], q = fila.get(cv); if (q) return q;
      var n = nP.get(cv).normalize(), x = SM[cv * 3], y = SM[cv * 3 + 1], z = SM[cv * 3 + 2], f = fondo(ci, x, y, z), m = 1 - (1 - f) * (0.4 + 0.12 * Math.sin(x * 27 + z * 19));
      var sp = 0.018 * Math.sin(x * 33 + y * 17 + 1.7) + 0.012 * Math.sin(z * 61 + x * 23);   // la parete non è piatta: a metà sporge o rientra
      var g = 0.52 + 0.1 * Math.sin(y * 21 + z * 13), h = 1 + (1 - prof[ci]) * (0.2 * Math.sin(x * 19 + y * 23 + ci * 2.1) + 0.11 * Math.sin(z * 37 + ci));   // fila a metà del fondo
      q = [vert(vi, ci, n.x, n.y, n.z, 1, 1), vert(vi, ci, n.x, n.y, n.z, 1, 0, x * m + n.x * sp, y * m + n.y * sp, z * m + n.z * sp), vert(vi, ci, n.x, n.y, n.z, 1, 0, x * f, y * f, z * f),
        vert(vi, ci, n.x * 0.5 - x, n.y * 0.5 - y, n.z * 0.5 - z, 2, 0, x * f, y * f, z * f),
        vert(vi, ci, -x, -y, -z, 2, 0, mix(x * f, cen.x * pz, g) * h, mix(y * f, cen.y * pz, g) * h, mix(z * f, cen.z * pz, g) * h)];
      fila.set(cv, q); return q;
    }
    for (l = 0; l < lati.length; l += 2){
      var A = colonna(lati[l]), B = colonna(lati[l + 1]);
      for (var fi = 0; fi < 4; fi++) if (fi !== 2) idx.push(B[fi], A[fi], A[fi + 1], B[fi], A[fi + 1], B[fi + 1]);
      idx.push(B[4], A[4], alCentro);
    }
  }
  /* dove la roccia si ripiega qualche faccia guarda dentro: si gira verso fuori (come dice la sua normale), così il pezzo non ha fessure */
  for (i = 0; i < idx.length; i += 3){
    var i0 = idx[i], i1 = idx[i + 1], i2 = idx[i + 2]; if (!par[i0 * 4 + 3]) continue;
    pa.fromArray(pos, i0 * 3); pb.fromArray(pos, i1 * 3).sub(pa); pc.fromArray(pos, i2 * 3).sub(pa); fn.copy(pb).cross(pc);
    if (fn.x * (par[i0 * 4] + par[i1 * 4] + par[i2 * 4]) + fn.y * (par[i0 * 4 + 1] + par[i1 * 4 + 1] + par[i2 * 4 + 1]) + fn.z * (par[i0 * 4 + 2] + par[i1 * 4 + 2] + par[i2 * 4 + 2]) < 0){ idx[i + 1] = i2; idx[i + 2] = i1; }
  }
  var g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aPezzo', new THREE.Float32BufferAttribute(pez, 4));
  g.setAttribute('aParete', new THREE.Float32BufferAttribute(par, 4)); g.setAttribute('aBordo', new THREE.Float32BufferAttribute(bo, 1));
  g.setIndex(pos.length / 3 > 65535 ? new THREE.Uint32BufferAttribute(idx, 1) : new THREE.Uint16BufferAttribute(idx, 1));
  return g;
}

/* 5.00: quello che si vede quando un mondo si apre.
   Nucleo = palla di roccia fusa che si muove davvero (crosta scura e rivoli accesi, rumore 3D), non più un disco di luce; intorno una corona
   irregolare. Sassi = NSASSI pietre piccole, un solo disegno: escono dalle crepe con la stessa legge dei pezzi (mondi.js, FRANTUMA), girano,
   si raffreddano e tornano dentro prima che i pezzi si chiudano. La «bolla» perfetta che si allargava (onda) non c'è più */
var GEO_BB = new THREE.PlaneGeometry(2, 2), GEO_NUCLEO = new THREE.SphereGeometry(1, 72, 36), NSASSI = 260;
var VS_BB = 'uniform vec3 uPos; uniform float uR; varying vec2 vQ; void main(){ vQ = position.xy; vec4 mv = viewMatrix * vec4(uPos, 1.0); mv.xy += position.xy * uR; gl_Position = projectionMatrix * mv; }';
var GLSL_CALDO = 'vec3 caldo(vec3 c, float h){ return pow(max(c, vec3(0.015)), vec3(mix(2.4, 0.75, clamp(h, 0.0, 1.0)))) * h * h * 2.2 + vec3(1.0, 0.93, 0.82) * pow(max(h - 0.8, 0.0), 2.0) * 2.0; }';
var GEO_SASSI = (function(){
  var b = new THREE.IcosahedronGeometry(1, 1), p = b.attributes.position, rnd = seme(431), i, g = new THREE.InstancedBufferGeometry();
  if (b.index) b = b.toNonIndexed(), p = b.attributes.position;
  /* pietra: la palla schiacciata da qualche taglio piatto e un poco mossa (uguale per i punti uguali) */
  var tagli = []; for (i = 0; i < 7; i++) tagli.push(new V3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(0.62 + 0.25 * rnd()));
  var v = new V3(), n = new V3();
  for (i = 0; i < p.count; i++){
    v.fromBufferAttribute(p, i); v.multiplyScalar(1 + 0.14 * Math.sin(v.x * 7.1 + v.y * 3.3) + 0.1 * Math.sin(v.z * 9.7 + v.x * 4.1));
    tagli.forEach(function(q){ var l = q.length(); n.copy(q).multiplyScalar(1 / l); var d = v.dot(n) - l; if (d > 0) v.addScaledVector(n, -d); });
    p.setXYZ(i, v.x, v.y, v.z);
  }
  b.computeVertexNormals(); g.setAttribute('position', p); g.setAttribute('normal', b.attributes.normal);
  var dir = new Float32Array(NSASSI * 3), cas = new Float32Array(NSASSI * 4);
  for (i = 0; i < NSASSI; i++){
    var y = 1 - 2 * (i + 0.5) / NSASSI, rr = Math.sqrt(1 - y * y), a = i * 2.39996323 + rnd() * 1.5;
    v.set(Math.cos(a) * rr + (rnd() - 0.5) * 0.2, y + (rnd() - 0.5) * 0.2, Math.sin(a) * rr + (rnd() - 0.5) * 0.2).normalize(); v.toArray(dir, i * 3);
    for (var k = 0; k < 4; k++) cas[i * 4 + k] = rnd();
  }
  g.setAttribute('aDir', new THREE.InstancedBufferAttribute(dir, 3)); g.setAttribute('aCaso', new THREE.InstancedBufferAttribute(cas, 4)); g.instanceCount = NSASSI;
  return g;
})();
function creaRottura(c){
  var M = c.m || NEMESI, sfera = M.sfera, mat0 = M.mat;
  var geo = pezziGeo(sfera.geometry, FR_PEZZI, CORPI.indexOf(c) * 13 + 5);
  var col = api.lin(NUCLEO[c.id]); col.multiplyScalar(1 / Math.max(col.x, col.y, col.z));
  /* uniform in comune fra i pezzi e i sassi */
  var com = { uRotta: U(new THREE.Vector4()), uTrema: U(0), uColpoO: U(new V3(0, 1, 0)), uFrCol: U(col.clone()), uNucF: U(0), uFrR: U(c.r), uRoccia: U(api.lin(ROCCIA[c.id])) };
  var u = Object.assign({}, mat0.uniforms, com, { uCalore: U(0), uOrlo: U(0), uCrepa: U(new THREE.Vector4(0, 1, 0, 0)), uColpo: U(new THREE.Vector4()), uColpoF: U(0) });
  var mat = new THREE.ShaderMaterial({ defines: Object.assign({}, mat0.defines, { FRANTUMA: '' }), uniforms: u, vertexShader: mat0.vertexShader, fragmentShader: mat0.fragmentShader });
  var mesh = new THREE.Mesh(geo, mat); mesh.scale.copy(sfera.scale); mesh.frustumCulled = false; mesh.visible = false; sfera.parent.add(mesh);
  var sassi = new THREE.Mesh(GEO_SASSI, new THREE.ShaderMaterial({ defines: DEF_GRANA,
    uniforms: Object.assign({ tGrana: U(GRANA), uSole: mat0.uniforms.uSole, uSoleCol: mat0.uniforms.uSoleCol, uSoleF: mat0.uniforms.uSoleF, uAmb: mat0.uniforms.uAmb, uCentro: mat0.uniforms.uCentro }, com),
    vertexShader: [
      'attribute vec3 aDir; attribute vec4 aCaso; uniform vec4 uRotta; uniform vec3 uColpoO; varying vec3 vPw; varying vec3 vNw; varying vec3 vO; varying float vCaldo; varying float vC;',
      'vec3 ruotaAA(vec3 v, vec3 a, float t){ float c = cos(t), s = sin(t); return v * c + cross(a, v) * s + a * dot(a, v) * (1.0 - c); }',
      'void main(){ float lonta = acos(clamp(dot(aDir, uColpoO), -1.0, 1.0)) / 3.14159265;',
      '  float t = max(0.0, uRotta.x - lonta * 0.42 - aCaso.x * 0.12), r3 = aCaso.y * aCaso.y * aCaso.y;',
      /* le pietre piccole vanno più lontano; crescono da niente uscendo e spariscono dentro il mondo quando torna intero */
      '  float gr = mix(0.008, 0.05, r3), via = (0.55 + 2.4 * aCaso.z * aCaso.z * (1.0 - 0.6 * r3)) * mix(1.5, 0.6, smoothstep(0.0, 0.75, lonta)) * (1.0 - exp(-t * 2.3)) + 0.07 * t * (0.3 + aCaso.w);',
      '  float p = clamp((uRotta.y - (1.0 - lonta) * 0.34 - 0.1 * aCaso.x) / 0.46, 0.0, 1.0), e = mix(p * p * p * (p * (p * 6.0 - 15.0) + 10.0), pow(p, 2.4), 0.5), arco = 16.0 * p * p * (1.0 - p) * (1.0 - p);',
      '  vec3 ax = normalize(vec3(sin(aCaso.x * 91.0), cos(aCaso.y * 73.0), sin(aCaso.z * 57.0 + 1.0)) + 0.001), dir = normalize(aDir + uColpoO * 0.4 * (1.0 - lonta) + (aCaso.xyz - 0.5) * 0.9);',
      '  float ang = (aCaso.w * 2.0 - 1.0) * (9.0 * (1.0 - exp(-t * 0.7)) + 0.9 * t), viva = smoothstep(0.0, 0.03, t) * (1.0 - smoothstep(0.86, 1.0, p));',
      '  vO = position * vec3(1.0, 0.65 + 0.5 * aCaso.x, 0.7 + 0.5 * aCaso.z); vec3 q = ruotaAA(vO * gr * viva, ax, ang);',
      '  vec3 pos = aDir * 0.76 + dir * via * (1.0 - e) + cross(ax, dir) * via * 0.3 * arco + q;',
      '  vec4 pw = modelMatrix * vec4(pos, 1.0); vPw = pw.xyz; vNw = normalize(mat3(modelMatrix) * ruotaAA(normal, ax, ang)); vCaldo = exp(-t * (0.7 + aCaso.x)) ; vC = aCaso.x;',
      '  gl_Position = projectionMatrix * viewMatrix * pw; }'
    ].join('\n'),
    fragmentShader: [
      GLSL_GRANA, GLSL_CALDO,
      'uniform vec3 uSole; uniform vec3 uSoleCol; uniform float uSoleF; uniform vec3 uAmb; uniform vec3 uCentro; uniform vec3 uFrCol; uniform float uNucF; uniform float uFrR; uniform vec3 uRoccia;',
      'varying vec3 vPw; varying vec3 vNw; varying vec3 vO; varying float vCaldo; varying float vC;',
      'void main(){ vec4 g = grana(vO * 0.21 + vC * 7.0), g2 = grana(vO * 0.6 + vC * 3.0); vec3 N = normalize(normalize(vNw) + (g.xyz - 0.5) * 1.1 + (g2.xyz - 0.5) * 0.7);',
      '  vec3 dN = uCentro - vPw; float lN = length(dN); dN /= max(lN, 1e-5); lN /= uFrR; float h = g.a * 0.6 + g2.a * 0.4;',
      '  vec3 ro = uRoccia * (0.25 + 1.1 * h) * (0.7 + 0.6 * vC);',
      '  vec3 col = ro * (uSoleCol * max(dot(N, uSole), 0.0) * uSoleF + uAmb * 2.0 + uFrCol * uNucF / (0.25 + lN * lN) * (0.1 + 0.9 * max(dot(N, dN), 0.0)));',
      '  col += caldo(uFrCol, vCaldo * 1.5 * smoothstep(0.62, 0.3, h * (1.35 - vCaldo * 0.5))); gl_FragColor = vec4(col, 1.0); }'
    ].join('\n') }));
  sassi.scale.copy(sfera.scale); sassi.frustumCulled = false; sassi.visible = false; sfera.parent.add(sassi);
  var nu = { uCentro: mat0.uniforms.uCentro, uR: U(0), uCol: U(col.clone()), uF: U(0), uTempo: U(0), tGrana: U(GRANA) };
  var nuc = new THREE.Mesh(GEO_NUCLEO, new THREE.ShaderMaterial({ defines: DEF_GRANA, uniforms: nu,
    vertexShader: 'uniform vec3 uCentro; uniform float uR; uniform float uTempo; varying vec3 vD; varying vec3 vPw; void main(){ vD = position; vec3 p = position;' +
      ' float d = 0.05 * sin(p.x * 5.0 + uTempo * 1.3 + 2.0 * sin(p.y * 4.0 - uTempo * 0.7)) + 0.035 * sin(p.z * 9.0 - uTempo * 1.9 + p.x * 6.0) + 0.02 * sin(p.y * 17.0 + uTempo * 2.7 + p.z * 11.0);' +
      ' vPw = uCentro + p * uR * (1.0 + d); gl_Position = projectionMatrix * viewMatrix * vec4(vPw, 1.0); }',
    fragmentShader: [GLSL_GRANA, GLSL_CALDO,
      'uniform vec3 uCol; uniform float uF; uniform float uTempo; uniform float uR; varying vec3 vD; varying vec3 vPw;',
      'void main(){ vec3 N = normalize(vD); float f = max(dot(N, normalize(cameraPosition - vPw)), 0.0);',
      '  vec4 a = grana(N * 0.42 + vec3(0.0, uTempo * 0.011, uTempo * 0.007)), b = grana(N * 1.15 + (a.xyz - 0.5) * 0.2 - vec3(uTempo * 0.017, 0.0, 0.0)), c = grana(N * 3.1 + (b.xyz - 0.5) * 0.12 + 0.3), e = grana(N * 8.7 + (c.xyz - 0.5) * 0.1 + 0.6);',
      '  float n = a.a * 0.44 + b.a * 0.31 + c.a * 0.15 + e.a * 0.1, da = length(cameraPosition - vPw) / uR, rivo = pow(1.0 - abs(2.0 * n - 1.0), 7.0), crosta = smoothstep(0.5, 0.6, n);',
      '  float h = (0.62 + 0.75 * rivo + 0.35 * smoothstep(0.47, 0.36, n)) * mix(1.0, 0.42, crosta);',
      '  vec3 col = caldo(uCol, h * min(uF, 1.6)) * (0.6 + 0.4 * f) + uCol * pow(max(1.0 - f, 0.0), 3.0) * 1.4 * uF; gl_FragColor = vec4(col * mix(0.42, 1.0, smoothstep(0.3, 4.0, da)), 1.0); }'
    ].join('\n') }));
  nuc.frustumCulled = false; nuc.visible = false; scene.add(nuc);
  var cor = new THREE.Mesh(GEO_BB, new THREE.ShaderMaterial({ defines: DEF_GRANA,
    uniforms: { uPos: mat0.uniforms.uCentro, uR: U(c.r * 2.6), uCol: U(col.clone()), uF: U(0), uTempo: nu.uTempo, tGrana: U(GRANA) }, vertexShader: VS_BB,
    fragmentShader: [GLSL_GRANA,
      'uniform vec3 uCol; uniform float uF; uniform float uTempo; varying vec2 vQ; void main(){ float r = length(vQ); if (r > 1.0) discard; vec2 d = vQ / max(r, 1e-4);',
      '  float raggi = smoothstep(0.3, 0.8, grana(vec3(d * 0.21, uTempo * 0.021 + r * 0.04)).a * 0.6 + grana(vec3(d * 0.57, uTempo * 0.03 - r * 0.07)).a * 0.4);',
      '  float a = exp(-r * r * 26.0) * 0.8 + exp(-r * mix(7.0, 3.8, raggi)) * 0.36; gl_FragColor = vec4(uCol * a * uF * (1.0 - smoothstep(0.55, 1.0, r)), 1.0); }'
    ].join('\n'),
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }));
  cor.frustumCulled = false; cor.visible = false; cor.renderOrder = 4; scene.add(cor);
  c.fr = { mesh: mesh, u: u, nuc: nuc, cor: cor, sassi: sassi, col: col, roccia: com.uRoccia.value, M: M, fase: '', t: 0, k: 0, aria: 1, nucF: 0, resto: 0, colpoO: new V3() };
}

/* il raggio: nastro rivolto alla camera fra il palmo e la punta; anima bianca e rosa, alone rosso largo che pulsa (4.42); uFor cresce
   mentre il mondo si crepa. Dalla 4.43, come nei giochi fatti bene, il raggio è misurato anche in pixel (uPxA = radianti per pixel):
   vicino al pilota è largo uLarg (mondo), lontano mai sotto LASER_PX pixel e l'anima mai sotto un pixel; onde, spirale e impulsi che
   scorrono verso il bersaglio si spengono dove diventerebbero più fitti di qualche pixel (fwidth), così da lontano non sfarfallano.
   uFronte = fin dove è arrivata la punta (0..1), con la sua testa accesa finché non arriva (uArr); uVuoto = senza bersaglio sfuma nello spazio */
var geoRaggio = new THREE.PlaneGeometry(2, 1, 1, 48); geoRaggio.translate(0, 0.5, 0);
var raggio = new THREE.Mesh(geoRaggio, new THREE.ShaderMaterial({
  uniforms: { uDa: U(new V3()), uA: U(new V3()), uLarg: U(0.023), uPxA: U(0.001), uMinPx: U(LASER_PX), uK: U(0), uTempo: U(0), uCol: U(api.lin(LASER_COL)), uFor: U(0),
    uFronte: U(1), uArr: U(1), uVuoto: U(0), uParte: U(0), uKs: uK },
  vertexShader: [
    'uniform vec3 uDa; uniform vec3 uA; uniform float uLarg; uniform float uPxA; uniform float uMinPx; uniform float uK; uniform float uTempo; uniform float uFor; uniform float uFronte; uniform float uKs; uniform float uParte;',
    'varying vec2 vQ; varying float vS; varying float vPx; varying float vL;',
    'void main(){ vec3 ax = uA - uDa; float L = length(ax); ax /= max(L, 1e-5);',
    '  float s = position.y * position.y * uFronte * L; vec3 p = uDa + ax * s;',   // s = distanza dal palmo lungo il raggio (tratti più fitti vicino al palmo, dove il raggio è grande sullo schermo)
    '  vec3 vc = cameraPosition - p; float d = max(length(vc), 1e-4);',
    '  vec3 lato = cross(ax, vc / d); float ll = length(lato); lato = ll > 1e-6 ? lato / ll : vec3(0.0, 1.0, 0.0);',
    '  float wpp = d * uPxA;',   // quanto mondo sta in un pixel a questa distanza
    /* visto di punta (il raggio va verso il mirino, quasi lungo lo sguardo) l'alone largo diventerebbe un disco che copre il bersaglio:
       la larghezza del mondo scende fino al 45 %; ll = seno dell'angolo fra raggio e sguardo */
    '  float punta = mix(0.45, 1.0, smoothstep(0.15, 0.7, ll));',
    /* 5.00: appena parte il raggio è più grosso (uParte), poi si assesta; spegnendosi si assottiglia fino a un filo */
    '  float larg = max(uLarg * uKs * punta * (0.2 + 0.8 * uK) * (1.0 + 0.3 * uFor) * (1.0 + 0.6 * uParte) * (1.0 + 0.03 * sin(uTempo * 37.0) + 0.02 * sin(uTempo * 61.3)), uMinPx * (0.35 + 0.65 * uK) * wpp);',
    '  larg *= mix(0.6, 1.0, smoothstep(0.0, 0.02 * uKs, s));',   // esce stretto dal palmo e si apre subito
    '  vQ = position.xy; vS = s / uKs; vPx = larg / wpp; vL = L / uKs;',
    '  gl_Position = projectionMatrix * viewMatrix * vec4(p + lato * position.x * larg, 1.0); }'].join('\n'),
  fragmentShader: [
    'uniform float uK; uniform float uTempo; uniform vec3 uCol; uniform float uFor; uniform float uFronte; uniform float uArr; uniform float uVuoto; uniform float uParte;',
    'varying vec2 vQ; varying float vS; varying float vPx; varying float vL;',
    /* 1 se l'onda (w radianti per unità del mondo) è larga almeno 7 pixel sullo schermo, 0 sotto i 2,5 pixel */
    'float lod(float w, float spp){ return smoothstep(2.5, 7.0, 6.2832 / max(w * spp, 1e-6)); }',
    'float h1(vec2 p){ p = mod(p, 289.0); return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }',
    'float rum(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1.0, 0.0)), f.x), mix(h1(i + vec2(0.0, 1.0)), h1(i + vec2(1.0, 1.0)), f.x), f.y); }',
    /* 5.00, il raggio come plasma: anima bianca sottile e netta che serpeggia appena, guaina rossa con dentro un rumore che scorre, due filamenti che le girano
       intorno, alone stretto. Il rumore corre meno di un quarto d'onda a fotogramma: niente sfarfallio */
    'void main(){ float x = vQ.x, ax = abs(x), spp = max(fwidth(vS), 1e-6), g1 = lod(40.0, spp), g2 = lod(120.0, spp);',
    '  float n1 = rum(vec2(vS * 7.0 - uTempo * 11.0, 3.7)) - 0.5, n2 = rum(vec2(vS * 22.0 - uTempo * 15.0, x * 2.6 + 9.1)) - 0.5, n3 = rum(vec2(vS * 48.0 - uTempo * 14.0, x * 5.0 - 4.3)) - 0.5;',
    '  float xw = abs(x - (n1 * 0.12 * g1 + n2 * 0.05 * g2) * smoothstep(0.0, 0.25, vS));',
    '  float cA = max(0.07, 0.8 / vPx) * (1.0 + 0.5 * uParte), cG = max(0.2, 2.1 / vPx);',   // l'anima non scende mai sotto un pixel, la guaina sotto due
    '  float anima = smoothstep(cA * 1.6, cA * 0.55, xw), guaina = exp(-xw * xw / (cG * cG)) * (0.85 + (1.1 * n2 + 0.7 * n3) * g2 + 0.6 * n1 * g1);',
    '  float f1 = vS * 34.0 - uTempo * 33.0, f2 = vS * 27.0 - uTempo * 27.0 + 2.1, gf = lod(34.0, spp) * smoothstep(12.0, 34.0, vPx);',
    '  float a1 = (x - (0.33 + 0.12 * n1) * sin(f1)) / 0.036, a2 = (x + (0.29 - 0.1 * n1) * sin(f2)) / 0.03;',
    '  float fil = gf * (exp(-a1 * a1) * (0.55 + 0.45 * cos(f1)) + exp(-a2 * a2) * (0.55 - 0.45 * cos(f2)));',
    '  float alone = (exp(-ax * 4.2) - 0.015) * mix(1.0, 0.45, smoothstep(25.0, 90.0, vPx)) * (1.0 - smoothstep(0.7, 1.0, ax));',   // vicino alla camera l'alone è più tenue
    '  float imp = lod(9.0, spp) * pow(max(0.5 + 0.5 * sin(vS * 9.0 - uTempo * 40.0), 0.0), 10.0), forte = 1.0 + 0.7 * uParte;',   // impulsi di energia che corrono verso il bersaglio
    '  vec3 c = vec3(1.0, 0.93, 0.89) * anima * (4.6 + 2.6 * uFor + 3.0 * imp) * forte + uCol * (guaina * (3.4 + 1.8 * uFor + 1.6 * imp) * forte + alone * (0.9 + 0.7 * uFor) + fil * 3.6) + vec3(1.0, 0.2, 0.08) * guaina * guaina * 0.35;',
    '  float testa = (1.0 - uArr) * exp(-max(uFronte * vL - vS, 0.0) / (12.0 * spp));',    // la testa della punta che corre (12 pixel di scia)
    '  c += (vec3(1.0, 0.85, 0.8) * anima * 5.0 + uCol * (guaina * 3.5 + alone * 1.2)) * testa;',
    '  float sfuma = smoothstep(0.0, 0.006, vS) * mix(1.0, 1.0 - smoothstep(0.08, 1.0, vS / max(vL, 1e-3)), uVuoto);',
    '  gl_FragColor = vec4(c * min(uK * 1.6, 1.0) * sfuma, 1.0); }'].join('\n'),
  blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide, extensions: { derivatives: true }
}));
raggio.frustumCulled = false; raggio.visible = false; raggio.renderOrder = 9; scene.add(raggio);

/* lampi del laser (4.43): bagliori misurati in pixel dello schermo (da lontano si vedono come da vicino) con la striscia orizzontale delle
   lenti anamorfiche dei film; si disegnano sopra la scena e si spengono quando un mondo li copre (copertoPunto).
   0 = palmo, 1 = punta del raggio e poi punto colpito, 2 = mondo che si frantuma. aS = raggio del bagliore e mezza striscia (pixel), forza della striscia */
var NLM = 3, LM = { vis: [1, 0, 0], lampo: 0, lampoC: null };
var geoLm = new THREE.InstancedBufferGeometry();
geoLm.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geoLm.setIndex([0, 1, 2, 0, 2, 3]);
var lmP = new THREE.InstancedBufferAttribute(new Float32Array(NLM * 3), 3), lmC = new THREE.InstancedBufferAttribute(new Float32Array(NLM * 4), 4), lmS = new THREE.InstancedBufferAttribute(new Float32Array(NLM * 3), 3);
[lmP, lmC, lmS].forEach(function(a){ a.setUsage(THREE.DynamicDrawUsage); });
geoLm.setAttribute('aP', lmP); geoLm.setAttribute('aC', lmC); geoLm.setAttribute('aS', lmS); geoLm.instanceCount = NLM;
var lampi = new THREE.Mesh(geoLm, new THREE.ShaderMaterial({
  uniforms: { uRis: U(new THREE.Vector2(1440, 900)) },
  vertexShader: [
    'attribute vec3 aP; attribute vec4 aC; attribute vec3 aS; uniform vec2 uRis; varying vec2 vPx; varying vec4 vC; varying vec3 vS;',
    'void main(){ vec4 c = projectionMatrix * viewMatrix * vec4(aP, 1.0); vec2 ext = vec2(aS.x * 3.0);',
    '  vPx = position.xy * ext; vC = aC; vS = aS; c.xy += position.xy * ext * 2.0 / uRis * c.w;',
    '  gl_Position = aC.a < 1e-4 || c.w < 1e-4 ? vec4(2.0, 2.0, 2.0, 1.0) : c; }'].join('\n'),
  fragmentShader: [
    'varying vec2 vPx; varying vec4 vC; varying vec3 vS;',
    'void main(){ float r = length(vPx) / max(vS.x, 1e-3);',
    '  float alone = exp(-r * r * 1.6) * 0.9 + exp(-r * 1.3) * 0.22, nucleo = exp(-r * r * 7.0) * 2.0;',
    /* 4.44: tolta la striscia orizzontale anamorfica (la linea rossa che attraversava lo schermo), resta il lampo tondo */
    '  vec2 e = abs(vPx) / vec2(vS.x * 3.0); float bordo = 1.0 - smoothstep(0.85, 1.0, max(e.x, e.y));',
    '  vec3 col = vC.rgb * alone + vec3(1.0, 0.92, 0.88) * nucleo;',
    '  gl_FragColor = vec4(col * vC.a * bordo, 1.0); }'].join('\n'),
  blending: THREE.AdditiveBlending, depthTest: false, depthWrite: false, transparent: true
}));
lampi.frustumCulled = false; lampi.renderOrder = 10; lampi.visible = false; scene.add(lampi);
function lampo(i, p, col, a, rPx, lPx, str){
  lmP.array[i * 3] = p.x; lmP.array[i * 3 + 1] = p.y; lmP.array[i * 3 + 2] = p.z;
  lmC.array[i * 4] = col.x; lmC.array[i * 4 + 1] = col.y; lmC.array[i * 4 + 2] = col.z; lmC.array[i * 4 + 3] = a;
  lmS.array[i * 3] = rPx; lmS.array[i * 3 + 1] = lPx; lmS.array[i * 3 + 2] = str;
}
/* il segmento da o a p passa dentro un mondo intero (tranne escluso)? Per spegnere i lampi coperti e per l'aiuto alla mira */
function copertoPunto(p, o, escluso){
  var dir = lv3.copy(p).sub(o), dist = dir.length(); if (dist < 1e-4) return false; dir.multiplyScalar(1 / dist);
  for (var k = 0; k < CORPI.length; k++){
    var b = CORPI[k]; if (b === escluso || b.rotto) continue;
    var t = av6.copy(b.c).sub(o).dot(dir); if (t <= 0 || t >= dist) continue;
    if (av6.copy(o).addScaledVector(dir, t).distanceTo(b.c) < b.r) return true;
  }
  return false;
}

/* schegge, scintille e bagliori del laser: come le particelle del pilota, con un disegno proprio (non tolgono posto allo scarico) */
var NL = LASER ? 1400 : 4, NLA = 2;   // i primi due: bagliore del palmo, bagliore del colpo
var PL = { p: new Float32Array(NL * 3), v: new Float32Array(NL * 3), vita: new Float32Array(NL), max: new Float32Array(NL), s0: new Float32Array(NL), s1: new Float32Array(NL),
  c: new Float32Array(NL * 3), a: new Float32Array(NL), attr: new Float32Array(NL), g: new Float32Array(NL * 3), tipo: new Uint8Array(NL), prossima: NLA };
var geoL = new THREE.InstancedBufferGeometry();
geoL.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); geoL.setIndex([0, 1, 2, 0, 2, 3]);
var lP = new THREE.InstancedBufferAttribute(new Float32Array(NL * 3), 3), lC = new THREE.InstancedBufferAttribute(new Float32Array(NL * 4), 4), lS = new THREE.InstancedBufferAttribute(new Float32Array(NL), 1), aVL = new THREE.InstancedBufferAttribute(new Float32Array(NL * 3), 3);
[lP, lC, lS, aVL].forEach(function(a){ a.setUsage(THREE.DynamicDrawUsage); });
geoL.setAttribute('aP', lP); geoL.setAttribute('aC', lC); geoL.setAttribute('aS', lS); geoL.setAttribute('aV', aVL); geoL.instanceCount = NL;
var scheggeL = new THREE.Mesh(geoL, particelle.material); scheggeL.frustumCulled = false; scheggeL.renderOrder = 9; scheggeL.visible = false; scene.add(scheggeL);
/* tipo (5.00): 0 = dal bianco al colore; 1 = roccia incandescente, si raffredda dal giallo al rosso scuro; 2 = energia che si raccoglie, cresce arrivando.
   g = accelerazione (di solito il peso verso il mondo colpito) */
function emettiL(p, v, vita, s0, s1, col, a, attr, tipo, g){
  var i = PL.prossima; PL.prossima = PL.prossima + 1 >= NL ? NLA : PL.prossima + 1;
  PL.p[i * 3] = p.x; PL.p[i * 3 + 1] = p.y; PL.p[i * 3 + 2] = p.z; PL.v[i * 3] = v.x; PL.v[i * 3 + 1] = v.y; PL.v[i * 3 + 2] = v.z;
  PL.vita[i] = vita; PL.max[i] = vita; PL.s0[i] = s0; PL.s1[i] = s1; PL.c[i * 3] = col.x; PL.c[i * 3 + 1] = col.y; PL.c[i * 3 + 2] = col.z; PL.a[i] = a; PL.attr[i] = attr || 0;
  PL.tipo[i] = tipo || 0; PL.g[i * 3] = g ? g.x : 0; PL.g[i * 3 + 1] = g ? g.y : 0; PL.g[i * 3 + 2] = g ? g.z : 0;
}
function aggiornaL(dt){
  var Pa = lP.array, Ca = lC.array, Sa = lS.array, Vl = aVL.array, vivi = 0;
  for (var i = NLA; i < NL; i++){
    if (PL.vita[i] <= 0){ Sa[i] = 0; continue; }
    PL.vita[i] -= dt; if (PL.vita[i] <= 0){ Sa[i] = 0; continue; }
    vivi++;
    var k = 1 - PL.vita[i] / PL.max[i], at = Math.exp(-PL.attr[i] * dt), i3 = i * 3;
    PL.v[i3] = PL.v[i3] * at + PL.g[i3] * dt; PL.v[i3 + 1] = PL.v[i3 + 1] * at + PL.g[i3 + 1] * dt; PL.v[i3 + 2] = PL.v[i3 + 2] * at + PL.g[i3 + 2] * dt;
    Vl[i3] = PL.v[i3] * 0.017; Vl[i3 + 1] = PL.v[i3 + 1] * 0.017; Vl[i3 + 2] = PL.v[i3 + 2] * 0.017;   // scia di un fotogramma: le scintille veloci sono strisce
    PL.p[i3] += PL.v[i3] * dt; PL.p[i3 + 1] += PL.v[i3 + 1] * dt; PL.p[i3 + 2] += PL.v[i3 + 2] * dt;
    Pa[i3] = PL.p[i3]; Pa[i3 + 1] = PL.p[i3 + 1]; Pa[i3 + 2] = PL.p[i3 + 2];
    var f = (1 - k) * (1 - k) * PL.a[i], cal = 1 - k, ti = PL.tipo[i];
    if (ti){
      f = ti === 2 ? PL.a[i] * k * Math.min(1, 6 * cal) : PL.a[i] * Math.min(1, cal * 1.8);
      Ca[i * 4] = PL.c[i3] * (ti === 2 ? 1 : 0.25 + 0.75 * cal); Ca[i * 4 + 1] = PL.c[i3 + 1] * (ti === 2 ? 1 : cal * Math.sqrt(cal)); Ca[i * 4 + 2] = PL.c[i3 + 2] * (ti === 2 ? 1 : cal * cal * cal);
      Ca[i * 4 + 3] = f; Sa[i] = mix(PL.s0[i], PL.s1[i], k); continue;
    }
    // si raffreddano: dal bianco al colore
    Ca[i * 4] = mix(PL.c[i3], PL.c[i3] * 0.5 + 1.5, cal * cal * 0.6); Ca[i * 4 + 1] = mix(PL.c[i3 + 1], PL.c[i3 + 1] * 0.5 + 1.3, cal * cal * 0.6);
    Ca[i * 4 + 2] = mix(PL.c[i3 + 2], PL.c[i3 + 2] * 0.5 + 1.1, cal * cal * 0.6); Ca[i * 4 + 3] = f;
    Sa[i] = mix(PL.s0[i], PL.s1[i], k);
  }
  scheggeL.visible = vivi > 0 || Sa[0] > 0 || Sa[1] > 0;
  lP.needsUpdate = true; lC.needsUpdate = true; lS.needsUpdate = true; aVL.needsUpdate = true;
}
function bagliore(i, p, col, s, a){
  lP.array[i * 3] = p.x; lP.array[i * 3 + 1] = p.y; lP.array[i * 3 + 2] = p.z;
  lC.array[i * 4] = col.x; lC.array[i * 4 + 1] = col.y; lC.array[i * 4 + 2] = col.z; lC.array[i * 4 + 3] = a; lS.array[i] = a > 0.001 ? s : 0;
}

/* sparare: a gioco attivo, senza pannelli; dalla 4.53 anche a terra (non mentre carica il decollo né nella posa su un ginocchio) */
function puoSparare(){ return LASER && stato === 'gioco' && !pannello && carica < 0 && eroeK < 0.25 && PIL.pronto; }
function spara(){
  if (!puoSparare() || LZ.t >= 0 || orologio < LZ.pausa) return false;
  LZ.t = 0; LZ.attesa = 0; LZ.colpo = null; LZ.fronte = 0; LZ.arrivato = false; LZ.botto = 0; LZ.vuotoK = LZ.corpo ? 0 : 1; LZ.tiene = true; LZ.basta = false; suono('arma'); hud.laser(null, true);
  return true;
}
/* 4.47: si lascia F o il tasto del mouse: il raggio si spegne (dopo LASER_MIN) e il mondo colpito, se non ha ancora ceduto, si raffredda */
function smetti(){ LZ.tiene = false; }
/* dove punta il mirino: il primo mondo intero lungo la linea dal centro dello schermo, a qualunque distanza (entro LASER_PORTATA dal
   pilota). Dalla 4.43, se la linea non tocca nessun mondo, aiuto alla mira: vale il mondo il cui bordo sta entro LASER_AIUTO pixel
   dal centro (da lontano i mondi sono piccoli), preso nel punto del lato visibile più vicino al mirino, se nessun altro mondo lo copre */
var colpoTmp = new V3();
function punta(){
  LZ.rc.setFromCamera(LZ.c0, camera);
  var o = LZ.rc.ray.origin, d = LZ.rc.ray.direction, oltre = o.distanceTo(P), best = null, bt = Infinity, quasi = null, bg = LASER_AIUTO * pxA();
  for (var i = 0; i < CORPI.length; i++){
    var c = CORPI[i]; if (c.rotto) continue;
    if (protetto(c)){
      var ts = toccaSuolo(c, o, d, oltre * 0.6, c.r * 2 + 0.6);
      if (LUOGHI && c === LUOGHI.corpo){ var tl = LUOGHI.raggio(o, d, oltre * 0.6, ts > 0 ? ts : c.r * 2 + 0.6); if (tl > 0) ts = tl; }
      if (ts > 0 && ts < bt){ best = c; bt = ts; }
      continue;
    }
    lv1.copy(c.c).sub(o); var b = lv1.dot(d), q = lv1.lengthSq() - b * b, r = c.r * 1.01;
    if (b < oltre * 0.6) continue;   // dietro la camera o fra la camera e il pilota
    if (q > r * r){
      var gap = (Math.sqrt(q) - r) / b;   // radianti fra il centro dello schermo e il bordo del mondo
      if (gap < bg){ bg = gap; quasi = c; }
      continue;
    }
    var tt = b - Math.sqrt(r * r - q); if (tt < oltre * 0.6 || tt >= bt) continue;
    colpoTmp.copy(o).addScaledVector(d, tt); if (colpoTmp.distanceTo(P) > LASER_PORTATA) continue;
    best = c; bt = tt;
  }
  LZ.aiuto = false; LZ.suolo = null;
  if (best && protetto(best)){ LZ.mira.copy(o).addScaledVector(d, bt); LZ.corpo = null; LZ.suolo = best; return null; }
  if (best){ LZ.mira.copy(o).addScaledVector(d, bt); LZ.corpo = best; return best; }
  if (quasi){
    /* il punto della sfera più vicino alla linea del mirino, girato un poco verso la camera: si vede e il raggio non lo prende di taglio */
    var b2 = lv1.copy(quasi.c).sub(o).dot(d);
    lv1.copy(o).addScaledVector(d, b2).sub(quasi.c).normalize();
    lv2.copy(o).sub(quasi.c).normalize();
    lv1.addScaledVector(lv2, 0.45).normalize();
    colpoTmp.copy(quasi.c).addScaledVector(lv1, quasi.r);
    if (colpoTmp.distanceTo(P) <= LASER_PORTATA && !copertoPunto(colpoTmp, o, quasi)){ LZ.mira.copy(colpoTmp); LZ.corpo = quasi; LZ.aiuto = true; return quasi; }
  }
  LZ.mira.copy(o).addScaledVector(d, LASER_VUOTO); LZ.corpo = null;
  return null;
}
function laser(dt){
  if (!LASER) return;
  var su = puoSparare() || LZ.t >= 0;
  var c = su ? punta() : null;
  /* 4.49: il raggio segue sempre il mirino, anche sul mondo colpito (prima restava fermo sul primo punto). Se il mirino lascia il mondo,
     il mondo si raffredda e il raggio va dove punta il mirino: nel vuoto o su un altro mondo, che comincia a creparsi */
  if (LZ.t >= 0 && LZ.colpo && LZ.arrivato && LZ.corpo !== LZ.colpo) LZ.colpo = null;
  hud.laser(su && stato === 'gioco' && !pannello ? c || false : undefined, LZ.t >= 0);
  /* il braccio si alza mentre si spara; il pilota si gira verso il mirino */
  LZ.braccio = clamp01(segui(MV.br, LZ.t >= 0 ? 1 : 0, LZ.t >= 0 ? 22 : 7.5, dt));   // 5.00: il corpo lo gira orienta()
  /* se il bersaglio è alle spalle il braccio aspetta carico finché il corpo si è girato */
  if (LZ.t >= 0 && LZ.t < LASER_ARMA && LZ.t + dt >= LASER_ARMA && LZ.storto > 0.7 && LZ.attesa < 0.7){ LZ.attesa += dt; LZ.t = LASER_ARMA - dt - 1e-4; }
  var tg = LZ.t < 0 ? 9 : LZ.t + dt, xs = clamp01((tg - LASER_ARMA) / LASER_SLANCIO), dopoC = tg - LASER_CARICA;
  LZ.sl = xs * xs * xs * (xs * (6 * xs - 15) + 10); LZ.arma = LZ.t < 0 ? 0 : ss(0, LASER_ARMA, tg) * (1 - LZ.sl);
  LZ.rinc = LZ.t < 0 || dopoC <= 0 ? LZ.rinc * Math.exp(-dt * 10) : ss(0, 0.06, dopoC) * Math.exp(-dopoC * 6.5) * (0.6 + 0.4 * Math.cos(dopoC * 11));
  if (LZ.t < 0) return;
  LZ.t += dt;
  var t = LZ.t, fine = LASER_DUR;
  /* 4.47: il raggio resta acceso finché si tiene premuto (anche sul mondo che si crepa: dopo FR_T.crepe secondi cede); lasciando, o
     quando il mondo cede, si spegne (prima almeno LASER_MIN secondi di raggio) */
  if (LZ.colpo && LZ.colpo.rotto) LZ.basta = true;
  if (LZ.tiene && !LZ.basta){ if (t > fine - 0.3) LZ.t = t = fine - 0.3; }
  else if (t >= LASER_CARICA + LASER_MIN && t < fine - 0.28) LZ.t = t = fine - 0.28;
  LZ.k = t < LASER_CARICA ? 0 : t < LASER_CARICA + 0.07 ? ss(LASER_CARICA, LASER_CARICA + 0.07, t) : 1 - ss(fine - 0.28, fine, t);
  if (t >= fine){ LZ.t = -1; LZ.k = 0; LZ.pausa = orologio + LASER_PAUSA; return; }
  if (t - dt < LASER_CARICA && t >= LASER_CARICA){ suono('laser'); if (!terra) VEL.addScaledVector(tmp.copy(LZ.mira).sub(P).normalize(), -0.05 * K); }   // 4.46: il colpo suona quando il braccio si distende
  /* 4.43: dopo la carica la punta corre dal palmo al bersaglio (LASER_VEL, mai più di LASER_VIAGGIO secondi): il colpo arriva con lei */
  LZ.lungo = Math.max(LZ.mira.distanceTo(P), 1e-3);
  if (t >= LASER_CARICA && !LZ.arrivato){ LZ.fronte += Math.max(LASER_VEL * K, LZ.lungo / LASER_VIAGGIO) * dt; if (LZ.fronte >= LZ.lungo) LZ.arrivato = true; }
  /* colpo: il primo mondo preso comincia a rompersi; il raggio resta sul punto colpito (anche se il raggio arriva girando sul mondo) */
  if (LZ.arrivato && !LZ.colpo && LZ.corpo && LZ.corpo.fr && !LZ.corpo.rotto){
    var fa = LZ.corpo.fr.fase;
    if (!fa || fa === 'raffredda') colpisci(LZ.corpo, LZ.mira); else if (fa === 'crepe') LZ.colpo = LZ.corpo;   // già colpito: le crepe riprendono da dove erano
  }
}
/* dopo la posa: braccio destro teso verso il mirino, palmo rivolto al bersaglio; poi raggio, bagliori e scintille */
var lG = new V3(), palmV = new V3(), qW = new Q4(), qP = new Q4(), qA2 = new Q4(), qD2 = new Q4(), qBu = new Q4(), dirB = new V3(), poloA = new V3();
/* forza del raggio: cresce mentre il mondo colpito si crepa (4.42) */
function forza(){ return LZ.colpo && LZ.colpo.fr.fase === 'crepe' ? clamp01(LZ.colpo.fr.k || 0) : LZ.colpo ? 1 : 0; }
/* scintille rosse e bianche dal punto p del mondo cc (q quante, vel = quanto veloci); dalla 4.43 da lontano sono più grandi, così sullo
   schermo restano di un pixel o due invece di sparire */
function scalaL(dist){ return clamp(dist / 0.6, K, 1); }   // scala dei bagliori e delle scintille: vicino al pilota la sua, lontano quella dei mondi
function scintilleColpo(cc, p, q, fo, vel, fini){   // fini: sul terreno sotto i piedi sono piccole e basse (4.97)
  var n = lv2.copy(p).sub(cc.c).normalize(), dc = camera.position.distanceTo(p), kv = scalaL(dc), kd = clamp(dc / 2.5, 1, 14), ka = Math.pow(kd, -0.3);
  kd *= kv * (fini ? 0.45 : 1); vel *= kv;
  lG.copy(n).multiplyScalar(-1.5 * vel);
  for (var i = 0; i < q; i++){
    var sorte = Math.random(), lente = sorte < 0.22;
    casuale(1); rv.addScaledVector(n, -0.75 * Math.min(0, rv.dot(n))).multiplyScalar((lente ? 0.35 : 0.95) * vel).addScaledVector(n, (lente ? 0.25 + 0.35 * Math.random() : 0.35 + Math.random() * (0.9 + 0.6 * fo)) * vel);
    lv3.copy(p).addScaledVector(n, 0.004 * kv);
    if (sorte > 0.9) emettiL(lv3, rv, 0.15 + Math.random() * 0.25, 0.0028 * kd, 0.0008 * kd, LZ.colLin, 1.6 * ka, 2.2);
    else emettiL(lv3, rv, lente ? 0.7 + Math.random() * 0.8 : 0.25 + Math.random() * 0.5, (lente ? 0.0026 : 0.0016) * kd, 0.0006 * kd, tmp5.set(3.4, 1.75, 0.75), 1.5 * ka, lente ? 0.9 : 1.6, 1, lG);
  }
}
function miraBraccio(dt){
  if (!LASER) return;
  if (!LZ.palmo) LZ.palmo = PIL.prop.filter(function(p){ return p.nome === 'palmo.R'; })[0] || null;
  var w = LZ.braccio, pr = LZ.palmo, bu = PIL.parti.busto, C = CATENE.bR; if (!(w > 0.002 && C && pr && bu)) return;
  /* 5.00, il gesto intero: il busto porta indietro la spalla mentre la mano sale davanti al petto (arma); poi spalla e braccio vanno avanti insieme e il
     palmo si apre verso il bersaglio (sl); al colpo il rinculo piega il gomito, alza il braccio e spinge indietro il busto (rinc). A terra la mano sinistra
     regge l'avambraccio destro; in volo il braccio sinistro va indietro e fa da contrappeso */
  var L = C.l1 + C.l2, lato = C.h.x < 0 ? -1 : 1, sl = LZ.sl, arma = LZ.arma, rinc = LZ.rinc, o = orologio;
  var su = Math.asin(clamp(tmp.copy(LZ.mira).sub(P).normalize().dot(SU), -1, 1));   // bersaglio in alto: il busto si inarca
  bu.quaternion.multiply(qBu.setFromAxisAngle(tmp3.set(0, 1, 0), lato * (0.28 * arma - 0.24 * sl) * w));
  bu.quaternion.multiply(qBu.setFromAxisAngle(tmp3.set(1, 0, 0), (0.05 * arma - 0.1 * rinc - 0.28 * su * terraK) * w));
  PIL.root.updateMatrixWorld(true); mI.copy(bu.matrixWorld).invert();
  dirB.copy(LZ.mira).applyMatrix4(mI).sub(C.h).normalize(); if (dirB.z < -0.35){ dirB.z = -0.35; dirB.normalize(); }   // mai dietro la schiena
  /* il braccio che regge il raggio trema appena, senza un ritmo regolare */
  var tr = LZ.k * 0.0024 * (0.5 + forza()), ty = tr * (Math.sin(o * 41.3) + 0.7 * Math.sin(o * 67.9 + 1.7) + 0.5 * Math.sin(o * 97.1 + 0.6)), tx = tr * (Math.sin(o * 37.7 + 2.1) + 0.6 * Math.sin(o * 73.3 + 0.4));
  tmp3.set(0, 1, 0).addScaledVector(dirB, -dirB.y); if (tmp3.lengthSq() > 1e-6) dirB.addScaledVector(tmp3.normalize(), 0.15 * rinc + ty);
  tmp3.set(1, 0, 0).addScaledVector(dirB, -dirB.x); if (tmp3.lengthSq() > 1e-6) dirB.addScaledVector(tmp3.normalize(), tx);
  dirB.normalize();
  /* braccio teso verso il mirino */
  tmp.copy(dirB).multiplyScalar(L * (1.01 - 0.1 * rinc)).add(C.h);   // 5.00: al colpo il gomito cede di circa 45 gradi (prima 77 in due fotogrammi)
  ik2(C, tmp, poloA.set(lato * 0.3, -1, -0.25), qA, qB, 0.05); qD.copy(qA).invert().multiply(qB);
  /* braccio carico: mano davanti alla spalla, un poco in basso; gomito in basso e in fuori */
  if (sl < 1){
    tmp.copy(C.h).addScaledVector(dirB, L * 0.56); tmp.y -= L * 0.08; tmp.x -= lato * L * 0.06;
    ik2(C, tmp, poloA.set(lato * 0.55, -1, -0.3), qA2, qB, 0.02); qD2.copy(qA2).invert().multiply(qB);
    qA.copy(qA2.slerp(qA, sl)); qD.copy(qD2.slerp(qD, sl));   // 5.00: prima la posa tesa andava persa e il braccio scattava in un fotogramma
  }
  PIL.parti['braccio.R'].quaternion.slerp(qA, w); PIL.parti['avambraccio.R'].quaternion.slerp(qD, w);
  PIL.root.updateMatrixWorld(true);
  /* il palmo verso il bersaglio (polso piegato indietro) */
  var mano = PIL.parti['mano.R'];
  pr.nodo.getWorldPosition(tmp2); tmp3.set(0, 1, 0).applyQuaternion(pr.nodo.getWorldQuaternion(qP));
  tmp5.copy(LZ.mira).sub(tmp2).normalize();
  qW.setFromUnitVectors(tmp3, tmp5); qP.identity().slerp(qW, w * mix(0.55, 1, sl));
  mano.parent.getWorldQuaternion(qW); mano.quaternion.premultiply(qC.copy(qW).invert().multiply(qP).multiply(qW));
  /* braccio sinistro */
  var CL = CATENE.bL, bl = PIL.parti['braccio.L'], al = PIL.parti['avambraccio.L'], wT = w * terraK * (1 - 0.6 * PASSO.gk) * (1 - eroeK), wV = w * (1 - terraK) * 0.85;
  if (CL && bl && al){
    if (wV > 0.002){ bl.quaternion.slerp(qEu(qA2, 0.5 - 0.15 * rinc, 0, 0.6), wV); al.quaternion.slerp(qEu(qA2, -0.35, 0, 0), wV); }
    if (wT > 0.002){
      PIL.root.updateMatrixWorld(true); PIL.parti['avambraccio.R'].getWorldPosition(tmp); mano.getWorldPosition(tmp2);
      tmp.lerp(tmp2, 0.38).applyMatrix4(mI); tmp.x -= lato * 0.045; tmp.y -= 0.055;
      ik2(CL, tmp, poloA.set(-lato * 0.5, -1, 0), qA, qB, 0.04); qD.copy(qA).invert().multiply(qB); bl.quaternion.slerp(qA, wT); al.quaternion.slerp(qD, wT);
    }
  }
  PIL.root.updateMatrixWorld(true);
}
/* il raggio e le sue luci, dopo che il corpo ha preso la posa finale */
function mostraRaggio(dt){
  if (!LASER) return;
  var pr = LZ.palmo;
  /* raggio, bagliore del palmo e del colpo */
  var vede = LZ.t >= 0 && pr && PIL.root.visible;
  if (vede){
    pr.nodo.getWorldPosition(LZ.da); tmp3.set(0, 1, 0).applyQuaternion(pr.nodo.getWorldQuaternion(qP));
    LZ.da.addScaledVector(tmp3, 0.003 * K);
    LZ.a.copy(LZ.mira);   // 4.49: la punta del raggio sta sempre sul mirino
    /* 4.43: fin dove è arrivata la punta; senza bersaglio il raggio sfuma nello spazio (si passa piano da un caso all'altro) */
    var lung = Math.max(LZ.a.distanceTo(LZ.da), 1e-3);
    LZ.vuotoK += ((LZ.colpo || LZ.corpo || LZ.suolo ? 0 : 1) - LZ.vuotoK) * smorza(12, dt);
    var ru = raggio.material.uniforms; ru.uDa.value.copy(LZ.da); ru.uA.value.copy(LZ.a); ru.uK.value = LZ.k; ru.uTempo.value = orologio;
    ru.uPxA.value = pxA(); ru.uFronte.value = LZ.arrivato ? 1 : clamp01(LZ.fronte / lung); ru.uArr.value = LZ.arrivato ? 1 : 0; ru.uVuoto.value = LZ.vuotoK;
    var fo = forza();
    ru.uFor.value = fo;
    /* bagliore del palmo: 4.43 molto più piccolo (prima fino a 0,05, un disco rosa largo quanto mezzo schermo che copriva il bersaglio);
       cresce nella carica, fa un lampo quando parte il raggio e poi resta piccolo; il resto lo fa il lampo in pixel del palmo */
    var car = LZ.t < LASER_CARICA ? LZ.t / LASER_CARICA : 1, parte = LZ.t >= LASER_CARICA ? Math.exp(-(LZ.t - LASER_CARICA) * 14) : 0;
    ru.uParte.value = parte; raggio.visible = LZ.k > 0.003;
    /* 5.00: nella carica il palmo è un punto acceso che cresce, non una palla che copre la mano */
    bagliore(0, LZ.da, tmp4.set(1.0, 0.1, 0.05), (0.0045 + 0.006 * car * car + 0.008 * parte + 0.0005 * Math.sin(orologio * 45) * LZ.k) * K, Math.max(car * car, 0.8 * LZ.k) * (1.1 + 0.9 * parte));
    /* fili di energia che si raccolgono sul palmo; quando il colpo parte, un ventaglio di scintille in avanti */
    if (LZ.t < LASER_CARICA){
      LZ.uscito = false;
      for (var q = Math.floor((25 + 130 * car) * dt + Math.random()); q > 0; q--){
        casuale(1).normalize(); if (rv.dot(tmp3) < -0.2) rv.addScaledVector(tmp3, -2 * rv.dot(tmp3));
        var vi = 0.1 + Math.random() * 0.09, rq = (0.22 + Math.random() * 0.5) * S;
        lv1.copy(LZ.da).addScaledVector(rv, rq); lv2.copy(VEL).addScaledVector(rv, -0.93 * rq / vi);
        emettiL(lv1, lv2, vi, 0.0045 * S, 0.011 * S, tmp5.set(3.2, 0.5, 0.3), 1.5, 0, 2);
      }
    } else if (!LZ.uscito){
      LZ.uscito = true; palmV.copy(LZ.a).sub(LZ.da).normalize();
      for (var b = 0; b < 26; b++){
        casuale(1).addScaledVector(palmV, 0.55 + Math.random()).normalize().multiplyScalar((3 + Math.random() * 9) * S);
        emettiL(LZ.da, lv2.copy(VEL).add(rv), 0.1 + Math.random() * 0.25, 0.009 * S, 0.003 * S, b % 3 ? LZ.colLin : tmp5.set(3, 1.9, 1.3), 1.4, 3.5);
      }
    }
    /* bagliore del punto colpito (misura del mondo; da lontano ci pensano i lampi): un poco verso la camera, così il mondo non lo taglia a metà */
    var suoloL = !LZ.colpo && LZ.arrivato && LZ.suolo, tocca = LZ.colpo && LZ.arrivato || suoloL, dC = Math.max(camera.position.distanceTo(LZ.a), 1e-4);
    var sb = (suoloL ? 0.014 : 0.05 + 0.07 * fo) * scalaL(dC) * (1 + 0.1 * Math.sin(orologio * 40) + 0.06 * Math.sin(orologio * 67.3));
    lv1.copy(camera.position).sub(LZ.a).multiplyScalar(Math.min(sb * 0.8, dC * 0.3) / dC).add(LZ.a);
    bagliore(1, lv1, tmp4.set(3.4, 1.05, 0.5), sb, tocca ? LZ.k : 0);
    /* scintille dal punto colpito, sempre di più finché il mondo cede */
    if (tocca && LZ.k > 0.3){
      scintilleColpo(LZ.colpo || suoloL, LZ.a, Math.floor((140 + 260 * fo) * 0.016 * LZ.k + Math.random()), fo, suoloL ? 0.26 : 1, !!suoloL);
      if (suoloL && Math.random() < 0.35){   // sul terreno il raggio alza anche un filo di polvere
        lv1.copy(LZ.a).sub(suoloL.c).normalize(); coloreSuolo(suoloL, lv1, colP); casuale(0.05 * K); rv.addScaledVector(lv1, 0.1 * K);
        sbuffo(LZ.a.x, LZ.a.y, LZ.a.z, rv.x, rv.y, rv.z, 0.7 + Math.random() * 0.6, 0.004, 0.02 + Math.random() * 0.02, colP, 1.2, 0.45, 2);
      }
      else if (!suoloL && Math.random() < 15 * dt){   // 5.00: dal cratere sale un filo di fumo, rosso vicino al punto colpito
        lv1.copy(LZ.a).sub(LZ.colpo.c).normalize(); var ks = scalaL(dC); casuale(0.03 * ks); rv.addScaledVector(lv1, (0.07 + 0.07 * Math.random()) * ks);
        sbuffo(LZ.a.x + lv1.x * 0.01 * ks, LZ.a.y + lv1.y * 0.01 * ks, LZ.a.z + lv1.z * 0.01 * ks, rv.x, rv.y, rv.z, 1.1 + Math.random() * 1.1, 0.012 * ks / K, (0.05 + 0.06 * Math.random()) * ks / K, tmp5.set(0.36, 0.2, 0.17), 1, 0.42, 0.8);
      }
      if (!RIDOTTO) LZ.scossa = Math.max(LZ.scossa, 0.0007 + 0.0015 * fo);   // la camera vibra col raggio
    }
  } else { raggio.visible = false; bagliore(0, LZ.da, tmp4, 0, 0); bagliore(1, LZ.a, tmp4, 0, 0); }
  lS.needsUpdate = true;
}
/* lampi (4.43): palmo, punta del raggio e punto colpito, mondo che si frantuma; misure in pixel, un poco più grandi sugli schermi alti */
function aggiornaLampi(dt){
  if (!LASER) return;
  var sc = api.schermo(), esc = clamp(sc.H / 900, 0.75, 1.5), cp = camera.position, vede = LZ.t >= 0 && LZ.palmo && PIL.root.visible;
  lampi.material.uniforms.uRis.value.set(sc.W, sc.H);
  LZ.botto *= Math.exp(-dt * 6);
  /* 0: palmo, si accende nella carica e resta più tenue sotto il raggio */
  var car = LZ.t < 0 ? 0 : LZ.t < LASER_CARICA ? LZ.t / LASER_CARICA : 1, a0 = vede ? Math.max(car * (1 - 0.45 * LZ.k), 0.55 * LZ.k) : 0;
  var pt = LZ.t >= LASER_CARICA ? Math.exp(-(LZ.t - LASER_CARICA) * 14) : 0;
  lampo(0, LZ.da, LZ.colLin, a0 * (0.6 + 0.4 * car), (2.2 + 1.6 * car * car + 0.8 * LZ.k + 6 * pt) * esc, (40 + 50 * LZ.k) * esc, 0.35);
  /* 1: la punta che corre, poi il punto colpito (più forte mentre il mondo si crepa, con la botta del primo contatto); spento se un mondo
     lo copre o se il punto è passato dietro al suo mondo */
  var a1 = 0, r1 = 8, l1 = 60, s1 = 0.6;
  if (vede && LZ.k > 0.003){
    var lung = Math.max(LZ.a.distanceTo(LZ.da), 1e-3), arr = LZ.arrivato ? 1 : clamp01(LZ.fronte / lung), bers = LZ.colpo;
    lv1.copy(LZ.da).lerp(LZ.a, arr);
    var vis = !copertoPunto(lv1, cp, bers) && !(bers && lv2.copy(lv1).sub(bers.c).dot(tmp.copy(cp).sub(lv1)) < 0);
    LM.vis[1] += ((vis ? 1 : 0) - LM.vis[1]) * smorza(20, dt);
    if (!LZ.arrivato){ a1 = LZ.k * 0.8 * (1 - 0.7 * LZ.vuotoK * arr); r1 = 7; }   // nel vuoto la punta si spegne mentre si allontana
    else if (LZ.suolo){ a1 = LZ.k * 0.6; r1 = 9; }
    else if (bers){ var fo = forza(); a1 = LZ.k * (0.8 + 0.12 * Math.sin(orologio * 40)) * (1 + 1.3 * LZ.botto); r1 = (8 + 6 * fo) * (1 + 0.7 * LZ.botto); l1 = (140 + 120 * fo) * (1 + 0.4 * LZ.botto); s1 = 0.9; }
    lampo(1, lv1, LZ.colLin, a1 * LM.vis[1], r1 * esc, l1 * esc, s1);
  } else lampo(1, cp, LZ.colLin, 0, 1, 1, 0);
  /* 2: lampo del mondo che si frantuma, col colore del suo nucleo; grande almeno quanto il mondo sullo schermo */
  var a2 = 0;
  if (LM.lampo > 0.002 && LM.lampoC){
    LM.lampo *= Math.exp(-dt * 2.6);
    var c2 = LM.lampoC, rpx = c2.r / (Math.max(cp.distanceTo(c2.c), 1e-3) * pxA());
    LM.vis[2] += ((copertoPunto(c2.c, cp, c2) ? 0 : 1) - LM.vis[2]) * smorza(20, dt);
    a2 = LM.lampo * LM.vis[2] * (RIDOTTO ? 0.35 : 1);
    lampo(2, c2.c, lv2.copy(c2.fr.col).multiplyScalar(2), a2, Math.max(26 * esc, rpx * 0.7), Math.max(380 * esc, rpx * 4), 1.2);
  } else { LM.lampo = 0; lampo(2, cp, LZ.colLin, 0, 1, 1, 0); }
  lmP.needsUpdate = true; lmC.needsUpdate = true; lmS.needsUpdate = true;
  lampi.visible = a0 > 0.001 || a1 > 0.001 || a2 > 0.001;
}
function colpisci(c, punto){
  if (!c.fr) return;
  var f = c.fr; LZ.colpo = c;
  f.mesh.updateMatrixWorld(true);
  f.colpoO.copy(punto); f.mesh.worldToLocal(f.colpoO);
  tmp.copy(f.colpoO).normalize(); f.u.uColpoO.value.copy(tmp); f.u.uCrepa.value.set(tmp.x, tmp.y, tmp.z, 0);
  f.colpoO.copy(tmp).multiplyScalar(1.0);   // il punto colpito sulla sfera di raggio 1 (ruota col mondo)
  f.fase = 'crepe'; f.t = 0; f.k = 0; f.prova = false; c.rotto = false; f.u.uRotta.value.set(0, 0, 0, 0);
  f.M.sfera.visible = false; f.mesh.visible = true;
  ROTTE.indexOf(c) < 0 && ROTTE.push(c);
  /* 4.43: botta del primo contatto (lampo più forte, getto di scintille veloci); il suono del colpo cala con la distanza.
     Il punto si rifà da colpoO: «punto» può essere un vettore di lavoro già cambiato qui sopra (rompi() delle prove passa tmp) */
  var pw = lv1.copy(f.colpoO).applyMatrix4(f.mesh.matrixWorld);
  LZ.botto = 1; scintilleColpo(c, pw, 60, 0.4, 1.7);
  suono('colpo', clamp(2.2 / Math.max(camera.position.distanceTo(pw), 0.3), 0.3, 1), pw);
}
function frantuma(c){
  var f = c.fr; f.fase = 'sospesi'; f.t = 0; f.resto = f.restoP = 0; c.rotto = true;
  f.nuc.visible = f.cor.visible = f.sassi.visible = true;
  var dist = P.distanceTo(c.c), vicinanza = clamp(1.6 / Math.max(dist, 0.3), 0.25, 1);
  if (!RIDOTTO){ LZ.scossa = Math.max(LZ.scossa, 0.0085 * vicinanza); LZ.flash = Math.max(LZ.flash, 0.045 * vicinanza); }
  LM.lampo = 1; LM.lampoC = c; LM.vis[2] = copertoPunto(c.c, camera.position, c) ? 0 : 1;
  suono('frantuma', vicinanza, c);
  /* l'onda d'urto arriva con lo stesso ritardo della spinta (aggiornaRotture) */
  var dq = dist / c.r; if (dq < 7) suono('urto', Math.exp(-0.32 * Math.max(0, dq - 1)), c, Math.max(0, dq - 1) / 8);
}
/* 5.00: direzione a caso sul cerchio a «lonta» dal punto colpito (h; 0 = il punto, 1 = la parte opposta): lì passa adesso la rottura */
function sulFronte(h, lonta){
  casuale(1); rv.addScaledVector(h, -rv.dot(h)); if (rv.lengthSq() < 1e-6) rv.set(h.y, h.z, h.x);
  return rv.normalize().multiplyScalar(Math.sin(lonta * Math.PI)).addScaledVector(h, Math.cos(lonta * Math.PI));
}
/* aria, geyser ed eruzioni del mondo: k = quanto se ne vede (mondi.js rimette i valori interi a ogni fotogramma) */
function ariaMondo(f, k){
  var M = f.M, vede = k > 0.003;
  if (M.atmo){ M.atmo.visible = vede; M.atmo.material.uniforms.uF.value *= k; }
  if (M.geyser){ M.geyser.visible = vede; M.geyser.material.uniforms.uLuce.value *= k; }
  if (M.eruz){ M.eruz.visible = vede; M.eruz.material.uniforms.uLuce.value *= k; }
}
function vediRottura(f, si){ f.mesh.visible = f.nuc.visible = f.cor.visible = f.sassi.visible = si; }
function aggiornaRotture(dt){
  if (LZ.flash > 0){ LZ.flash *= Math.exp(-dt * 7); FX.flash = LZ.flash; if (LZ.flash < 0.002){ LZ.flash = 0; FX.flash = 0; } }
  if (LZ.scossa > 0){ LZ.scossa *= Math.exp(-dt * 2.2); FX.scossa = Math.max(FX.scossa, LZ.scossa); if (LZ.scossa < 1e-4) LZ.scossa = 0; }   // dura più di quella degli urti
  var vicino = 1e9; uFumo.uBrace.value.w = 0;   // la polvere prende luce dal nucleo più vicino
  for (var i = ROTTE.length - 1; i >= 0; i--){
    var c = ROTTE[i], f = c.fr, u = f.u, R = u.uRotta.value, raggioM = c.r, t, n, lo, vk; f.t += dt; t = f.t;
    var colpito = LZ.colpo === c && LZ.k > 0.05;
    u.uColpo.value.w = c.r * (0.07 + 0.06 * (colpito ? LZ.k : 0) + (f.fase === 'crepe' ? 0.11 * clamp01(f.k) : 0));   // la macchia rovente si allarga (4.42)
    if (colpito){ u.uColpo.value.x = LZ.mira.x; u.uColpo.value.y = LZ.mira.y; u.uColpo.value.z = LZ.mira.z; }   // 4.49: la macchia rovente segue il raggio
    u.uColpoF.value += ((colpito ? 1 : 0) - u.uColpoF.value) * smorza(colpito ? 12 : 1.5, dt);
    /* da lontano scintille più grandi (4.43), così non spariscono; h = direzione del colpo, nel mondo */
    var kd = clamp(camera.position.distanceTo(c.c) / 3, 1, 10), ka = Math.pow(kd, -0.3), h = tmp5.copy(f.colpoO).applyMatrix4(f.mesh.matrixWorld).sub(c.c).normalize(), nucF = 0, corF = 0;
    if (f.fase === 'crepe'){
      /* 4.47: le crepe crescono solo mentre il raggio è sul mondo; senza raggio si richiudono e il mondo torna intero */
      var cresce = colpito || f.prova;   // f.prova: rompi() delle prove, si rompe senza raggio
      f.k = clamp01((f.k || 0) + (cresce ? dt / FR_T.crepe : -dt / FR_RAFFREDDA_CREPE));
      if (!cresce && f.k <= 0 && !(LZ.t >= 0 && LZ.colpo === c)){ rimetti(c); continue; }   // 5.00: non nel fotogramma del contatto, col raggio ancora quasi spento (da vicino il colpo partiva due volte)
      /* 5.00: i pezzi si sollevano piano e tremano, ognuno per conto suo; un attimo prima di cedere tutto si stringe e la luce sale: la botta si
         sente arrivare */
      var k = f.k, stretta = ss(0.93, 1, k);
      u.uCrepa.value.w = 3.6 * Math.pow(ss(0, 1, k), 0.8);
      u.uCalore.value = u.uOrlo.value = 0.35 + 0.9 * k * k + 1.1 * stretta;
      nucF = 0.6 * k * k;
      if (!RIDOTTO){ R.z = 0.022 * Math.pow(k, 2.4) * (1 - stretta) - 0.006 * stretta; R.w = 0.0042 * k * k * (0.6 + 0.25 * Math.sin(t * 7.3) + 0.15 * Math.sin(t * 17.1)); u.uTrema.value = t; }
      if (f.k >= 1) frantuma(c);
    } else if (f.fase === 'sospesi'){
      R.x = t; R.z = RIDOTTO ? 0 : -0.006 * Math.exp(-t * 18); R.w *= Math.exp(-dt * 6);
      u.uCrepa.value.w = 4; u.uCalore.value = 0.25 + 1.9 * Math.exp(-t * 1.1); u.uOrlo.value = 0.04 + 2 * Math.exp(-t * 2);
      nucF = (1 - Math.exp(-t * 16)) * (0.85 + 2.3 * Math.exp(-t * 2.4)) * (1 + 0.05 * Math.sin(t * 5.1) + 0.035 * Math.sin(t * 8.7 + 1));
      f.nuc.material.uniforms.uR.value = c.r * (0.46 - 0.18 * Math.exp(-t * 4) + 0.007 * Math.sin(t * 2.3)); corF = nucF * ss(0.03, 0.5, t);
      ariaMondo(f, 1 - ss(0, 0.3, t));
      /* l'onda d'urto arriva al pilota in volo e lo spinge via (8 raggi al secondo; a sei raggi di distanza non si sente più) */
      var dq = P.distanceTo(c.c) / raggioM, arriva = Math.max(0, dq - 1) / 8;
      if (!terra && !RIDOTTO && dq < 7 && t >= arriva && t - dt < arriva + 0.12) VEL.addScaledVector(tmp.copy(P).sub(c.c).normalize(), 1.5 * Math.exp(-0.5 * Math.max(0, dq - 1)) * Math.min(dt, 0.12) / 0.12);
      if (t < 0.6){
        /* la rottura gira intorno al mondo: schegge roventi col loro peso e polvere escono dove passa, prima e più forti vicino al colpo */
        for (n = f.resto += 1500 * dt; n >= 1; n--){
          lo = clamp01(t / 0.42 + (Math.random() - 0.6) * 0.3); sulFronte(h, lo); vk = mix(1.5, 0.6, ss(0, 0.75, lo)) * raggioM * (0.35 + 3.4 * Math.pow(Math.random(), 2.4));
          tmp3.copy(c.c).addScaledVector(rv, raggioM * (0.82 + 0.16 * Math.random())); tmp4.copy(rv).multiplyScalar(-0.22 * raggioM);
          tmp2.copy(rv).multiplyScalar(vk); casuale(0.3 * vk); tmp2.add(rv);
          var roccia = Math.random() < 0.65;
          emettiL(tmp3, tmp2, 0.9 + Math.random() * Math.random() * 3, (0.0035 + 0.007 * Math.random() * Math.random()) * kd, 0.0012 * kd, f.col, (roccia ? 1.5 : 1.2) * ka, 0.5 + Math.random() * 0.7, roccia ? 1 : 0, tmp4);
        }
        f.resto = n;
        for (n = f.restoP += 150 * dt; n >= 1; n--){
          lo = clamp01(t / 0.42 + (Math.random() - 0.7) * 0.4); sulFronte(h, lo); vk = mix(1.4, 0.55, ss(0, 0.75, lo)) * raggioM * (0.25 + 0.95 * Math.random());
          tmp3.copy(c.c).addScaledVector(rv, raggioM * (0.75 + 0.2 * Math.random())); tmp2.copy(f.roccia).multiplyScalar(0.8).addScaledVector(f.col, 0.1);
          sbuffo(tmp3.x, tmp3.y, tmp3.z, rv.x * vk, rv.y * vk, rv.z * vk, 2.6 + Math.random() * 3.4, 0.12 * raggioM / K, (0.5 + 0.7 * Math.random()) * raggioM / K, tmp2, 0.8 + 0.4 * Math.random(), 0.5, 0.8);
        }
        f.restoP = n;
      }
      /* braci che si staccano dal nucleo */
      if (Math.random() < 0.4){ casuale(1).normalize(); tmp2.copy(rv).multiplyScalar(c.r * (0.1 + Math.random() * 0.2)); emettiL(tmp3.copy(c.c).addScaledVector(rv, c.r * 0.44), tmp2, 1 + Math.random(), 0.005, 0.001, f.col, 0.9, 0.3); }
      if (t >= FR_T.sospesi){ f.fase = 'ritorno'; f.t = 0; f.resto = f.restoP = 0; suono('ricompone', vicinoA(c), c); }
    } else if (f.fase === 'ritorno'){
      /* 5.00: il nucleo richiama i pezzi: si muove prima la parte opposta al colpo, il punto colpito si chiude per ultimo (mondi.js, FRANTUMA) */
      var y = clamp01(t / FR_T.ritorno); R.x = FR_T.sospesi + t; R.y = y; R.w = 0;
      u.uCalore.value = 0.25 + 0.95 * ss(0.4, 1, y); u.uOrlo.value = 1.37;
      nucF = 0.85 + 0.75 * ss(0.05, 0.7, y) + 0.06 * Math.sin(t * 9); f.nuc.material.uniforms.uR.value = c.r * (0.46 - 0.07 * ss(0, 0.8, y)); corF = nucF * (1 - ss(0.45, 0.9, y));
      ariaMondo(f, ss(0.78, 1, y));
      if (y < 0.62) for (n = f.resto += 120 * dt; n >= 1; n--){
        casuale(1).normalize(); vk = 1.1 + Math.random() * 1.7; var dura = 0.7 + 0.6 * Math.random();
        tmp3.copy(c.c).addScaledVector(rv, raggioM * vk); tmp2.copy(rv).multiplyScalar(-raggioM * (vk - 0.45) / dura * 0.5); tmp4.copy(rv).multiplyScalar(-raggioM * (vk - 0.45) / (dura * dura));
        casuale(0.12 * raggioM); tmp2.add(rv); emettiL(tmp3, tmp2, dura, 0.002 * kd, 0.0045 * kd, f.col, 0.9 * ka, 0, 2, tmp4);
      } else for (n = f.resto += 420 * dt; n >= 1; n--){
        /* dove i pezzi si incastrano: scintille che ricadono e un poco di polvere */
        lo = clamp01(1 - (y - 0.5 + (Math.random() - 0.7) * 0.16) / 0.42); sulFronte(h, lo);
        tmp3.copy(c.c).addScaledVector(rv, raggioM * 1.004); tmp4.copy(rv).multiplyScalar(-1.1 * raggioM); vk = raggioM * (0.12 + 0.75 * Math.pow(Math.random(), 2)); tmp2.copy(rv).multiplyScalar(vk);
        if (Math.random() < 0.05) sbuffo(tmp3.x, tmp3.y, tmp3.z, rv.x * vk * 0.3, rv.y * vk * 0.3, rv.z * vk * 0.3, 0.9 + Math.random(), 0.04 * raggioM / K, (0.15 + 0.14 * Math.random()) * raggioM / K, f.roccia, 1, 0.24, 1.4);
        casuale(0.3 * raggioM); tmp2.add(rv); emettiL(tmp3, tmp2, 0.45 + 0.6 * Math.random(), (0.0028 + 0.003 * Math.random()) * kd, 0.001 * kd, f.col, 1.2 * ka, 0.4, Math.random() < 0.5 ? 1 : 0, tmp4);
      }
      f.resto = Math.max(0, n);
      if (!RIDOTTO && y > 0.5) LZ.scossa = Math.max(LZ.scossa, 0.0009 * ss(0.5, 0.95, y) * (0.5 + 0.5 * Math.sin(t * 23)) * clamp(1.6 / Math.max(P.distanceTo(c.c), 0.3), 0.2, 1));
      if (y >= 1){
        f.fase = 'raffredda'; f.t = 0; c.rotto = false; f.nuc.visible = f.cor.visible = f.sassi.visible = false;
        if (!RIDOTTO){ LZ.flash = Math.max(LZ.flash, 0.02); LZ.scossa = Math.max(LZ.scossa, 0.0034 * clamp(1.6 / Math.max(P.distanceTo(c.c), 0.3), 0.25, 1)); }
        fuori(c);
      }
    } else if (f.fase === 'raffredda'){
      /* il ritorno (R.y) continua oltre 1: i lampi degli ultimi bordi si spengono da soli */
      var rf = clamp01(t / FR_T.raffredda); R.y = 1 + t / FR_T.ritorno;
      u.uCalore.value = u.uOrlo.value = 1.37 * Math.pow(1 - rf, 2);
      if (rf >= 1){ rimetti(c); continue; }
    }
    u.uNucF.value = nucF; f.nuc.material.uniforms.uF.value = nucF; f.nuc.material.uniforms.uTempo.value = orologio; f.cor.material.uniforms.uF.value = corF;
    if (c.rotto && camera.position.distanceToSquared(c.c) < vicino){ vicino = camera.position.distanceToSquared(c.c); uFumo.uBrace.value.set(c.c.x, c.c.y, c.c.z, nucF * 0.7); uFumo.uBraceCol.value.copy(f.col); uFumo.uBraceR.value = 1 / (c.r * c.r); }
  }
  aggiornaLampi(dt);
  aggiornaL(dt);
}
/* ricomposto: se il pilota è rimasto dentro il mondo, esce sulla superficie */
function fuori(c){
  tmp.copy(P).sub(c.c); var d = tmp.length(); if (d < 1e-6) tmp.set(0, 1, 0), d = 1;
  tmp.multiplyScalar(1 / d); var min = suoloDi(c, tmp) + PIEDI + 0.004 * K;
  if (d < min){ P.copy(c.c).addScaledVector(tmp, min); var vn = VEL.dot(tmp); if (vn < 0) VEL.addScaledVector(tmp, -vn); }
}
function rimetti(c){
  var f = c.fr; f.fase = ''; c.rotto = false;
  vediRottura(f, false); f.M.sfera.visible = true;
  if (f.M.atmo) f.M.atmo.visible = true; if (f.M.geyser) f.M.geyser.visible = true; if (f.M.eruz) f.M.eruz.visible = true;
  f.u.uRotta.value.set(0, 0, 0, 0); f.u.uNucF.value = 0; f.u.uCalore.value = f.u.uOrlo.value = 0; f.u.uColpoF.value = 0; f.u.uCrepa.value.w = 0;
  var i = ROTTE.indexOf(c); if (i >= 0) ROTTE.splice(i, 1);
  if (LZ.colpo === c) LZ.colpo = null;
}
/* uscendo dal gioco: tutti i mondi interi, raggio spento */
function laserVia(){
  ROTTE.slice().forEach(rimetti); LZ.t = -1; LZ.k = 0; LZ.braccio = 0; MV.br.x = MV.br.v = 0; LZ.arma = LZ.rinc = 0; LZ.colpo = null; LZ.tiene = false; raggio.visible = false; if (SUONI) SUONI.basta();
  LZ.fronte = 0; LZ.arrivato = false; LZ.botto = 0; LM.lampo = 0; LM.lampoC = null; lampi.visible = false;
  for (var j = 0; j < NLM; j++) lmC.array[j * 4 + 3] = 0; lmC.needsUpdate = true;
  for (var i = 0; i < NL; i++){ PL.vita[i] = 0; lS.array[i] = 0; } lS.needsUpdate = true; scheggeL.visible = false;
  if (LZ.flash){ LZ.flash = 0; FX.flash = 0; } LZ.scossa = 0;
  if (hud.laser) hud.laser(undefined, false);
}

/* ════════════════════════════ entrata e uscita ════════════════════════════ */
var PROP_ENTRATA = { k: 0 }, SU0 = new V3(0, 1, 0);
function mostraPilota(on){
  PIL.root.visible = on; particelle.visible = on; cristalli.visible = on; colonne.visible = on;
  if (!on){ svuotaParticelle(); svuotaFumo(); PIL.prop.forEach(function(p){ p.est.visible = false; }); }
}
function scan(da, a, dur, poi){
  uPil.uScanOn.value = 1;
  var T = { h: da };
  return gsap.to(T, { h: a, duration: dur, ease: 'power1.inOut', onUpdate: function(){ uPil.uScanH.value = T.h; },
    onComplete: function(){ if (a > HP) uPil.uScanOn.value = 0; if (poi) poi(); } });
}
function aggiornaScan(){ uPil.uScanO.value.copy(P).addScaledVector(tmp.set(0, 1, 0).applyQuaternion(QB), -PIEDI - 0.002 * K); uPil.uScanU.value.set(0, 1, 0).applyQuaternion(QB); }
/* 4.48: un clic sullo switch mentre il gioco si sta spegnendo lo riaccende appena la camera è tornata (prima il clic andava perso) */
var riavvio = false;
function avvia(){
  if (stato !== 'spento' || !api.pronto() || !PIL.pronto) return false;
  riavvio = false;
  api.modoGioco(true);
  stato = 'entrata'; pannello = null; rilascia(); visto = {}; cool = {}; camPronta = false; AUTO.volo = null; AUTO.mira = null; autoK = 0; AVANTI.set(0, 0, 0);
  avviaAudio();
  try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e){}
  leggiAnelli(); quotaFrammenti();
  /* il pilota compare sopra Nemesi, dalla parte della camera, e guarda oltre il mondo */
  var dirCam = tmp.copy(CAM.pos).sub(NEMESI.g.position).normalize();
  SU.set(0, 1, 0).addScaledVector(dirCam, 0.55).normalize();
  P.copy(NEMESI.g.position).addScaledVector(SU, R0 + 0.16); aggiornaK(true); preparaTerreno(9);
  VEL.set(0, 0, 0); terra = false; voloK = 0; turboK = 0; spintaK = 0; energia = 1; sospeso = 4; rollK = 0;
  azzeraMovimenti();
  H.copy(dirCam).negate().addScaledVector(SU, -tmp2.copy(dirCam).negate().dot(SU)).normalize();
  CF.copy(H); PITCH = -0.3; DIST = distGioco(); Hprima.copy(H);
  axX.crossVectors(SU, H); mB.makeBasis(axX, SU, H); QB.setFromRotationMatrix(mB);
  PIL.root.position.copy(P); PIL.root.quaternion.copy(QB); PIL.root.updateMatrixWorld(true);
  posa(0.016); mostraPilota(true); aggiornaScan(); uPil.uScanOn.value = 1; uPil.uScanH.value = -0.004 * K; uPil.uLuce.value = 1;
  hud.conta(); hud.segniVia();
  var da = { pos: CAM.pos.clone(), tgt: CAM.tgt.clone(), fov: CAM.fov, ox: CAM.ox, oy: CAM.oy };
  posaCamera(POSA); var fin = { pos: POSA.pos.clone(), tgt: POSA.tgt.clone(), fov: fovGioco() };
  var fine = function(){
    stato = 'gioco'; tlEntrata = null; CAMP.copy(fin.pos); CAMT.copy(fin.tgt); camPronta = true; CU.copy(SU);
    uPil.uScanOn.value = 0; PROP_ENTRATA.k = 0.6;
    hud.su(true); canvas.style.cursor = 'grab';
    messaggio(presiTutti() >= NF ? 'Tutti i mondi sono accesi' : 'Raccogli i frammenti e accendi i mondi', '#CDFD67', 3400);
  };
  if (RIDOTTO){ CAM.pos.copy(fin.pos); CAM.tgt.copy(fin.tgt); CAM.fov = fin.fov; CAM.ox = 0; CAM.oy = OY; uPil.uScanH.value = HP * 1.2; PROP_ENTRATA.k = 0.6; fine(); return true; }
  var T = { k: 0 };
  tlEntrata = gsap.timeline({ onComplete: fine });
  tlEntrata.to(T, { k: 1, duration: 2.1, ease: 'power3.inOut', onUpdate: function(){
    var k = T.k;
    CAM.pos.lerpVectors(da.pos, fin.pos, k); CAM.tgt.lerpVectors(da.tgt, fin.tgt, k);
    CAM.fov = mix(da.fov, fin.fov, k); CAM.ox = mix(da.ox, 0, k); CAM.oy = mix(da.oy, OY, k);
    CU.copy(SU0).lerp(SU, k).normalize();
  } }, 0);
  tlEntrata.call(function(){ suono('accendi'); FX.flash = 0.04; }, null, 0.5);
  tlEntrata.add(scan(-0.004 * K, HP * 1.15, 1.0), 0.55);
  tlEntrata.to(PROP_ENTRATA, { k: 0.75, duration: 0.35, ease: 'power2.out' }, 1.35);
  tlEntrata.to(FX, { flash: 0, duration: 0.6, ease: 'power2.in' }, 0.62);
  return true;
}
function viaTerreno(){ if (LUOGHI) LUOGHI.spegni(); if (TERR){ TERR.spegni(); CORPI.forEach(function(c){ c.F = 0; }); } }
function azzeraMovimenti(){
  GAMBE.validi = false; ATT.A = 0; ATT.eroe = false; ATT.t = 9; carica = -1; stacco = -1; caricaK = 0; ikW = 0; eroeK = 0; raggiungi = 0;
  accS.set(0, 0, 0); velPrima.copy(VEL).multiplyScalar(1 / K); omH = 0; PASSO.fermo = true; PASSO.gk = 0; PASSO.c = 0; ONDA.c = null;
  voloK = 0; girV = 0; girLato = 0; tCont = 9; slitta = slitP = 0; giuC = 0; avP = 1; suMon = null; gradino = 0; quotaS = 0; quotaV = 0; gradV = 0; vuole = false; omB.set(0, 0, 0); GPR.ok = false; for (var m in MV) MV[m].x = MV[m].v = 0;
}
/* uscita: il pilota si spegne (la linea di luce lo percorre dall'alto) e la camera torna a vedere tutto il sistema */
function ferma(poi){
  if (stato === 'spento' || stato === 'uscita') return;
  if (tlEntrata){ tlEntrata.kill(); tlEntrata = null; }
  if (pannello){ api.chiudiPannello(pannello); pannello = null; }
  stato = 'uscita'; rilascia(); hud.su(false); hud.pausa(false); hud.segniVia(); canvas.style.cursor = ''; AUTO.volo = null; AUTO.mira = null;
  suono('spegni'); FX.sfoca = 0; FX.pulv = 0;
  var da = { pos: CAM.pos.clone(), tgt: CAM.tgt.clone(), fov: CAM.fov, oy: CAM.oy, cu: CU.clone() }, fin = api.posaCentro();
  aggiornaScan();
  var finisci = function(){
    tlUscita = null; mostraPilota(false); stato = 'spento'; laserVia(); aggiornaK(true, 1); viaTerreno();
    ANELLI.forEach(function(a){ a.g.u.uLuce.value = a.base; });
    api.ICONE.forEach(function(ic){ ic.giro = 0; ic.giroV = 0; ic.lampo = 0; });
    api.modoGioco(false);
    CAM.pos.copy(fin.pos); CAM.tgt.copy(fin.tgt); CAM.fov = fin.fov; CAM.ox = 0; CAM.oy = 0;
    if (SUONI) setTimeout(function(){ if (stato === 'spento') SUONI.pausa(); }, 1200);
    if (poi){ riavvio = false; poi(); } else api.riaccendiLinee();
    if (riavvio && !avvia()){ riavvio = false; api.modoGioco(false); }
  };
  if (RIDOTTO){ finisci(); return; }
  var T = { k: 0 };
  tlUscita = gsap.timeline({ onComplete: finisci });
  tlUscita.add(scan(HP * 1.15, -0.004 * K, 0.55), 0);
  tlUscita.to(T, { k: 1, duration: 1.8, ease: 'power3.inOut', onUpdate: function(){
    var k = T.k;
    CAM.pos.lerpVectors(da.pos, fin.pos, k); CAM.tgt.lerpVectors(da.tgt, fin.tgt, k); CAM.fov = mix(da.fov, fin.fov, k); CAM.ox = 0; CAM.oy = mix(da.oy, 0, k);
    CU.copy(da.cu).lerp(SU0, k).normalize();
  } }, 0.15);
}
/* uscita verso un'altra pagina (l'area riservata): il pilota si spegne, la camera si raddrizza dov'è, poi il viaggio di mondi.js */
function esciVerso(id){
  if (stato !== 'gioco') return;
  stato = 'uscita'; rilascia(); hud.su(false); hud.segniVia(); canvas.style.cursor = ''; AUTO.volo = null; AUTO.mira = null; suono('spegni');
  aggiornaScan();
  var cu = CU.clone(), T = { k: 0 };
  tlUscita = gsap.timeline({ onComplete: function(){
    tlUscita = null; mostraPilota(false); stato = 'spento'; laserVia(); aggiornaK(true, 1); viaTerreno(); riavvio = false; api.modoGioco(false); api.vai(id);
  } });
  tlUscita.add(scan(HP * 1.15, -0.004 * K, 0.45), 0);
  tlUscita.to(T, { k: 1, duration: 0.6, ease: 'power2.inOut', onUpdate: function(){ CU.copy(cu).lerp(SU0, T.k).normalize(); } }, 0);
}

/* ════════════════════════════ il ciclo ════════════════════════════ */
function passo(dt){
  if (stato === 'spento' || !PIL.pronto) return;
  orologio += dt;
  if (ONDA.c){ ONDA.t += dt; if (ONDA.t > ONDA.dur) ONDA.c = null; }
  if (LAVA.gira){ LAVA.gira.getWorldQuaternion(qLava); qLavaInv.copy(qLava).invert(); }
  preparaTerreno(dt);
  leggiPad(dt);
  if (agganciato() && (stato !== 'gioco' || pannello)) sgancia();   // pannello aperto o gioco spento: la freccia torna
  if (stato === 'gioco' && !pannello){ fisica(dt); aggiornaK(); }
  if (stato === 'gioco' && !pannello) azione = cercaAzione(); else azione = null;
  if (stato === 'gioco') aggiornaMira(dt);
  laser(dt);
  orienta(dt);
  posa(dt);
  PIL.root.position.copy(P); PIL.root.quaternion.copy(QB); PIL.root.updateMatrixWorld(true);
  miraBraccio(dt); sguardo(dt); limita(dt); mostraRaggio(dt);
  aggiornaRotture(dt);
  if (uPil.uScanOn.value > 0.5) aggiornaScan();
  if (stato === 'gioco') telecamera(dt);
  propulsori(dt);
  aggiornaParticelle(dt);
  aggiornaFrammenti(dt);
  if (stato === 'gioco') interazioni(dt);
  if (LUOGHI) LUOGHI.aggiorna(dt, LUOGHI.corpo.F * ss(0, 1, LUOGHI.corpo.tk), P, P.distanceTo(LUOGHI.corpo.c) - LUOGHI.corpo.r);
  superficie(); disegnaTerreno();
  aggiornaFumo(dt, vicino().alt < 0.7 ? vicino().c : null);
  suoniContinui(dt);
}
function dopo(){
  if (stato === 'spento') return;
  hud.aggiorna();
}

/* ════════════════════════════ caricamento ════════════════════════════ */
/* dalla 4.40 due piloti: sul telefono quello leggero (pilota.bin, come nella 4.39), sul computer quello fedele alla foto
   (pilota-pc.bin, molti più triangoli); se il file del computer non arriva si usa quello leggero */
function scarica(url){ return fetch(url).then(function(r){ if (!r.ok) throw new Error(url + ' ' + r.status); return r.arrayBuffer(); }); }
var PILOTA_LEGGERO = 'mondi/pilota.bin?v=6', PILOTA_PC = 'mondi/pilota-pc.bin?v=3';
/* 5.00: un lavoro per fotogramma, così la pagina resta viva mentre il gioco si prepara. Prima era un lavoro solo: alla prima visita la pagina
   restava ferma più di 5 secondi */
function aPassi(lavori){
  return new Promise(function(ok, no){
    (function avanti(){
      try { if (lavori.length) lavori.shift()(); } catch (e){ no(e); return; }
      if (!lavori.length) ok(); else if (document.hidden) setTimeout(avanti, 30); else requestAnimationFrame(avanti);
    })();
  });
}
function avviso(che, e){ try { console.warn(che + ': ' + (e && e.message)); } catch (er){} }
var pronto = (MOBILE ? scarica(PILOTA_LEGGERO) : scarica(PILOTA_PC).catch(function(){ return scarica(PILOTA_LEGGERO); }))
  .then(function(buf){
    /* tutto quello che il gioco disegna: ogni gruppo chiede i suoi shader appena esiste, e intanto si va avanti con il resto */
    var forme = [], attese = [], insieme = false, cotto = null;
    function chiedi(radici){
      var nuove = []; radici.forEach(function(r){ r.traverse(function(o){ if (o.material && !forme.some(function(f){ return f.material === o.material; })){ forme.push(o); nuove.push(o); } }); });
      attese.push(api.preparaShader(nuove).then(function(si){ insieme = si; }));
    }
    costruisci(leggiModello(buf));
    chiedi([PIL.root, particelle, cristalli, colonne, fumo].concat(LASER ? [raggio, scheggeL, lampi] : []));
    /* sul computer il terreno e i pezzi dei mondi per il laser (4.41) si fanno qui, una volta */
    if (TERR) try { cotto = TERR.cuoci(); } catch (e){ TERR = null; avviso('Terreno', e); }
    return (cotto ? api.preparaShader(cotto.forme).then(function(){ return aPassi(cotto.passi); }).then(function(){
      if (!TERR.rocceMesh.parent) scene.add(TERR.rocceMesh);
      chiedi([TERR.cupola, TERR.rocceMesh].concat(CORPI.map(function(c){ return TERR.mesh[c.id]; })));
    }).catch(function(e){ TERR = null; avviso('Terreno', e); }) : Promise.resolve()).then(function(){
      var lavori = [];
      if (TERR && window.LuoghiNemesi) lavori.push(function(){
        try {
          LUOGHI = window.LuoghiNemesi(api, { TERR: TERR, corpo: PER_ID.portfolio, GRANA: GRANA });
          if (LUOGHI){ LUOGHI.crea(); LUOGHI.lista.forEach(function(o){ o.vista = SALVA.l.indexOf(o.lavoro.slot) >= 0; }); hud.luoghi(LUOGHI.lista); chiedi(LUOGHI.radici()); }
        } catch (e){ LUOGHI = null; avviso('Luoghi', e); }
      });
      if (LASER) CORPI.forEach(function(c){ lavori.push(function(){
        if (LASER) try { creaRottura(c); chiedi([c.fr.mesh, c.fr.nuc, c.fr.cor, c.fr.sassi]); } catch (e){ LASER = false; avviso('Laser', e); }
      }); });
      return aPassi(lavori);
    }).then(function(){ return Promise.all(attese); }).then(function(){
      /* gli shader sono pronti: un disegno di prova per ognuno, pochi per fotogramma (niente scatto alla prima accensione) */
      var lavori = [], n = insieme ? 3 : 1;
      for (var i = 0; i < forme.length; i += n) (function(l){ lavori.push(function(){ try { api.scalda(l); } catch (e){ avviso('Shader', e); } }); })(forme.slice(i, i + n));
      if (SUOLO) lavori.push(function(){
        try { PIL.root.updateMatrixWorld(true); ombraPilota(NEMESI.mat.uniforms, 1); NEMESI.mat.uniforms.uSagF.value = 0; api.renderer.initTexture(GRANA); api.renderer.initTexture(CELLE); } catch (e){ avviso('Shader', e); }
        CORPI.forEach(function(c){ coloreSuolo(c, ALTO, colP); });
      });
      return aPassi(lavori);
    });
  }).then(function(){ mostraPilota(false); });

/* prove: window.__gioco */
window.__gioco = {
  stato: function(){ return { stato: stato, pannello: pannello, pos: P.toArray().map(function(x){ return +x.toFixed(3); }), vel: +VEL.length().toFixed(3), terra: terra,
    corpo: corpo && corpo.id, vicino: vicino().c.id, quota: +vicino().alt.toFixed(3), energia: +energia.toFixed(2), frammenti: presiTutti() + '/' + NF, azione: azione && azione.id }; },
  /* porta il pilota vicino a un mondo (quota sopra la superficie), con la camera dietro */
  scala: function(){ return +K.toFixed(4); },
  terreno: function(){ return TERR; }, luoghi: function(){ return LUOGHI; },
  linea: function(){ var c = corpo, r = [], a = CAM.pos.clone(), b = P.clone().addScaledVector(SU, HP * 0.42); for (var i = 0; i <= 10; i++){ var v = a.clone().lerp(b, i / 10).sub(c.c), l = v.length(); r.push(+(l - suoloDi(c, v.multiplyScalar(1 / l))).toFixed(4)); } return { d: +a.distanceTo(b).toFixed(4), r: r }; },
  /* quanto un punto sta sopra il suolo vero del mondo id (rilievo, coni e rocce; vale per il mondo vicino al pilota) */
  sopra: function(id, p){ var c = PER_ID[id], v = new V3().fromArray(p).sub(c.c), l = v.length(); return +(l - suoloDi(c, v.multiplyScalar(1 / l))).toFixed(5); },
  /* quota e velocità di queste prove sono misure della scena, non del pilota */
  vai: function(id, quota, alto){
    var c = PER_ID[id]; if (!c) return false;
    P.copy(c.c).addScaledVector(alto ? new V3().fromArray(alto).normalize() : tmp.copy(CAM.pos).sub(c.c).normalize(), c.r + (quota === undefined ? 0.15 : quota)); aggiornaK(true); preparaTerreno(9);
    var n = (alto ? new V3().fromArray(alto) : tmp.copy(CAM.pos).sub(c.c)).normalize();
    P.copy(c.c).addScaledVector(n, suoloDi(c, n) + PIEDI + (quota === undefined ? 0.15 : quota)); VEL.set(0, 0, 0); SU.copy(n); terra = false;
    H.set(0, 1, 0).addScaledVector(SU, -SU.y); if (H.lengthSq() < 1e-4) H.set(1, 0, 0).addScaledVector(SU, -SU.x); H.normalize();
    CF.copy(H); camPronta = false; sospeso = 3; azzeraMovimenti(); Hprima.copy(H); return true;
  },
  tasto: function(nome, v){ IN[nome] = v ? 1 : 0; return true; },
  /* velocità lungo l'alto locale (negativa = giù), per provare atterraggi */
  spingi: function(v, avanti){ VEL.copy(SU).multiplyScalar(v * K).addScaledVector(H, (avanti || 0) * K); terra = false; sospeso = 0; return true; },
  /* gira pilota e camera verso una direzione della scena */
  verso: function(d){ CF.fromArray(d).addScaledVector(SU, -CF.dot(SU)).normalize(); H.copy(CF); Hprima.copy(H); camPronta = false; return true; },
  /* mette il pilota in un punto preciso (con una velocità), per provare anelli, icone, geyser e vulcani */
  punto: function(p, v){ P.fromArray(p); aggiornaK(true); preparaTerreno(9); VEL.fromArray(v || [0, 0, 0]).multiplyScalar(K); terra = false; sospeso = 0; camPronta = false; azzeraMovimenti(); return true; },
  /* piedi: punto piantato e punto vero della suola (per controllare che non scivolino) */
  piedi: function(){ return GAMBE.map(function(g){ var p = PIL.parti['piede.' + g.lato]; p.updateMatrixWorld(true);
    var w = new V3(0, -ALT_CAV, 0).applyMatrix4(p.matrixWorld);
    return { lato: g.lato, giu: g.giu, u: +g.u.toFixed(2), anc: g.anc.toArray().map(function(x){ return +x.toFixed(5); }), suola: w.toArray().map(function(x){ return +x.toFixed(5); }) }; }); },
  movimenti: function(){ return { terra: terra, ikW: +ikW.toFixed(2), att: { A: +ATT.A.toFixed(3), eroe: ATT.eroe, t: +ATT.t.toFixed(2) }, eroeK: +eroeK.toFixed(2), carica: carica, stacco: stacco,
    raggiungi: +raggiungi.toFixed(2), passo: { vm: +PASSO.vm.toFixed(2), c: +PASSO.c.toFixed(2), f: +PASSO.f.toFixed(2), fase: +PASSO.fase.toFixed(2), fermo: PASSO.fermo }, omH: +omH.toFixed(2) }; },
  icona: function(i){ var ic = api.ICONE[i || 0]; return ic ? ic.o.position.toArray() : null; },
  anello: function(i){ var a = ANELLI[i || 0]; tmp.set(1, 0, 0).cross(a.n).normalize(); return tmp.multiplyScalar(a.R).add(NEMESI.g.position).toArray(); },
  orbita: function(a){ ORBITA = a || 0; return true; },
  /* dove sta il pilota sullo schermo (pixel CSS): centro del corpo e altezza dalla testa ai piedi */
  schermo: function(){ var a = api.proietta(new V3().copy(P).addScaledVector(SU, HP - PIEDI + 0.004 * K), {}), b = api.proietta(new V3().copy(P).addScaledVector(SU, -PIEDI - 0.004 * K), {});
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, h: Math.abs(b.y - a.y) }; },
  visuale: function(pitch, dist, giro){ if (pitch !== undefined) PITCH = pitch; if (dist) DIST = dist; if (giro) CF.applyAxisAngle(SU, giro); camPronta = false; return true; },
  prendi: function(n){ FRAMMENTI.filter(function(f){ return !f.preso; }).slice(0, n || 1).forEach(prendi); return presiTutti(); },
  ricomincia: ricomincia,
  frammenti: function(){ return FRAMMENTI.map(function(f){ return [f.id, f.preso, f.w.toArray().map(function(x){ return +x.toFixed(3); })]; }); },
  vicino: function(){ return cercaAzione() && cercaAzione().id; },
  interagisci: interagisci,
  /* volo automatico: auto(true|false), mira() = il mondo nel mirino, volaSu(id) parte verso un mondo, volo() = viaggio in corso */
  auto: function(on){ modoAuto(on); return AUTO.on; },
  mira: function(){ return AUTO.mira && AUTO.mira.id; },
  volaSu: function(id){ return partiAuto(PER_ID[id]); },
  autoK: function(){ return +autoK.toFixed(2); },
  volo: function(){ return AUTO.volo ? { verso: AUTO.volo.c.id, t: +AUTO.volo.t.toFixed(2), crociera: AUTO.volo.crociera, giu: AUTO.volo.giu, libera: !!AUTO.volo.libera } : null; },
  /* laser (4.41): spara() come F; rompi(id) rompe subito un mondo (come se fosse stato colpito); rotture() = fasi in corso */
  spara: function(){ return spara(); },
  rompi: function(id){ var c = PER_ID[id]; if (!c || !c.fr) return false; c.fr.mesh.updateMatrixWorld(true); colpisci(c, tmp.copy(CAM.pos).sub(c.c).setLength(c.r).add(c.c)); LZ.colpo = null; c.fr.prova = true; return true; },
  rotture: function(){ return ROTTE.map(function(c){ return { id: c.id, fase: c.fr.fase, t: +c.fr.t.toFixed(2), rotto: !!c.rotto }; }); },
  mirino: function(){ var c = punta(); return c ? c.id : null; },
  /* 4.43: gira la visuale verso il mondo id (chiamarla più volte, aspettando qualche fotogramma): alla fine il mondo sta dx, dy pixel
     a destra e in alto rispetto al mirino (0, 0 = al centro; per provare l'aiuto alla mira). Restituisce lo scarto prima del passo */
  guarda: function(id, dx, dy){
    var c = PER_ID[id]; if (!c) return null;
    var s = api.schermo(), v = new V3().copy(c.c).project(camera);
    if (v.z > 1){ CF.negate(); camPronta = false; return { dietro: true }; }
    var ex = v.x * s.W / 2 - (dx || 0), ey = v.y * s.H / 2 - (dy || 0), a = pxA(), rpx = c.r / (camera.position.distanceTo(c.c) * a);
    CF.applyAxisAngle(SU, -ex * a); PITCH = clamp(PITCH + ey * a, -1.3, 0.75); camPronta = false;
    return { x: +ex.toFixed(1), y: +ey.toFixed(1), r: +rpx.toFixed(1), c: c.c.toArray(), cam: camera.position.toArray() };   // r = raggio del mondo sullo schermo (pixel)
  },
  /* 4.43: stato del colpo in corso (punta che corre, mondo preso, aiuto alla mira) e distanza del mondo nel mirino */
  laser: function(){ var c = punta(); return { t: +LZ.t.toFixed(2), k: +LZ.k.toFixed(2), fronte: +LZ.fronte.toFixed(2), lungo: +LZ.lungo.toFixed(2), arrivato: LZ.arrivato,
    mira: c ? c.id : null, aiuto: LZ.aiuto, dist: c ? +LZ.mira.distanceTo(P).toFixed(2) : null, colpo: LZ.colpo ? LZ.colpo.id : null, lampi: lampi.visible }; },
  camera: function(){ return camera.position.clone(); },
  cam: function(){ return { cf: CF.toArray().map(function(x){ return +x.toFixed(3); }), pitch: +PITCH.toFixed(3) }; }
};

return {
  pronto: pronto,
  avvia: avvia,
  ferma: function(){ ferma(); },
  attivo: function(){ return stato !== 'spento'; },
  /* 4.48: true se il gioco si sta spegnendo; allora il clic sullo switch chiede di riaccenderlo alla fine dell'uscita */
  inUscita: function(){ return stato === 'uscita'; },
  riavvia: function(){ if (stato === 'uscita' && tlUscita) riavvio = true; return riavvio; },
  passo: passo,
  dopo: dopo,
  /* vai() di mondi.js passa di qui mentre si gioca: «Indietro» chiude il pannello, il logo esce dal gioco,
     il lucchetto esce e va all'area riservata, le altre sezioni aprono il loro pannello sopra il gioco */
  vai: function(id){
    if (stato === 'uscita' || stato === 'spento') return;
    if (id === 'centro'){ if (pannello) chiudiPannello(); else ferma(); return; }
    if (id === 'area'){ if (stato === 'gioco' && !pannello) esciVerso('area'); else ferma(function(){ api.vai('area'); }); return; }
    if (api.SEZIONI.indexOf(id) >= 0 && stato === 'gioco') apriPannello(id);
  }
};
};
})();
