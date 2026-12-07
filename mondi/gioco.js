/* Game Mode di Nemesi (dalla 3.90): si carica solo quando si accende lo switch «Game» nella barra (mondi/mondi.js, caricaGioco()).
   Il pilota, personaggio originale di Nemesi (mondi/pilota.bin, fatto in Blender da mondi/blender/pilota.py: armatura grafite e
   bianco perla, visiera a fascia, luci verdi), vola fra i mondi con i propulsori nei palmi e sotto gli stivali.
   Comandi: Spazio propulsori (sale), W S (o frecce) avanti e indietro, A D (o frecce) gira, Maiuscole turbo, C scende, E interagisce, Esc esce, M audio;
   trascinando sullo schermo si gira la visuale, con la rotella la si avvicina. Sul telefono: leva a sinistra, tasti a destra.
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
var TOCCO = MOBILE;   // comandi a schermo (leva e tasti)

/* ════════════════════════════ misure e costanti ════════════════════════════ */
var HP = 0.07;                         // altezza del pilota nella scena (i mondi piccoli hanno raggio 0,36–0,5)
var A_ARIA = 1.25, A_SPAZIO = 1.5;     // accelerazione con le direzioni: vicino ai mondi, nello spazio aperto
var A_SU = 1.05, A_GIU = 0.95;         // propulsori: in su (oltre la gravità), in giù
var V_ARIA = 0.55, V_SPAZIO = 1.6, V_CAMMINA = 0.13, V_SU = 0.8, TURBO = 2.3;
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
function suoloDi(c, n){ return c.r + (c.alto ? c.alto(n) : 0); }

/* ════════════════════════════ il modello (pilota.bin) ════════════════════════════ */
function leggiModello(buf){
  var dv = new DataView(buf), o = 24, i, k;
  if (String.fromCharCode(dv.getUint8(0), dv.getUint8(1), dv.getUint8(2), dv.getUint8(3)) !== 'PILO') throw new Error('pilota: formato');
  var nMat = dv.getUint32(8, true), nParti = dv.getUint32(12, true), nPunti = dv.getUint32(16, true), alt = dv.getFloat32(20, true);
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
    var mm = new Uint8Array(buf, o, nv); o += nv; o = (o + 3) & ~3;
    var grande = nv > 65535, idx = grande ? new Uint32Array(buf, o, ni) : new Uint16Array(buf, o, ni); o += ni * (grande ? 4 : 2); o = (o + 3) & ~3;
    var pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), pbr = new Float32Array(nv * 4);
    for (var j = 0; j < nv; j++){
      for (var a = 0; a < 3; a++){ pos[j * 3 + a] = mn[a] + q[j * 3 + a] / 65535 * (mx[a] - mn[a]); nor[j * 3 + a] = nn[j * 3 + a] / 127; }
      var M = mat[mm[j]];
      col[j * 3] = M[0]; col[j * 3 + 1] = M[1]; col[j * 3 + 2] = M[2];
      pbr[j * 4] = M[3]; pbr[j * 4 + 1] = M[4]; pbr[j * 4 + 2] = M[5]; pbr[j * 4 + 3] = M[6];
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
    g.setAttribute('aCol', new THREE.BufferAttribute(col, 3)); g.setAttribute('aPbr', new THREE.BufferAttribute(pbr, 4));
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
   degli ugelli sono accesi (gli ugelli con la spinta). uScan: il pilota compare e sparisce con una linea di luce che lo percorre */
var VS_PIL = [
  'attribute vec3 aCol; attribute vec4 aPbr;',
  'varying vec3 vPw; varying vec3 vN; varying vec3 vCol; varying vec4 vPbr;',
  'void main(){ vec4 pw = modelMatrix * vec4(position, 1.0); vPw = pw.xyz; vN = normalize(mat3(modelMatrix) * normal); vCol = aCol; vPbr = aPbr;',
  '  gl_Position = projectionMatrix * viewMatrix * pw; }'
].join('\n');
var FS_PIL = [
  'uniform sampler2D tCielo; uniform vec3 uSole; uniform vec3 uSoleCol; uniform float uSoleVis; uniform vec3 uVerde;',
  'uniform vec4 uRimb; uniform vec3 uRimbCol; uniform vec4 uLuci[4]; uniform float uLuceR; uniform float uSpinta; uniform float uLuce; uniform float uLampo;',
  'uniform vec3 uScanO; uniform vec3 uScanU; uniform float uScanH; uniform float uScanOn;',
  'varying vec3 vPw; varying vec3 vN; varying vec3 vCol; varying vec4 vPbr;',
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
  'void main(){',
  '  float h = 0.0;',
  '  if (uScanOn > 0.5){ h = dot(vPw - uScanO, uScanU); if (h > uScanH) discard; }',
  '  vec3 N = normalize(vN); vec3 V = normalize(cameraPosition - vPw);',
  '  float met = vPbr.x, ruv = clamp(vPbr.y, 0.05, 1.0), emi = vPbr.z, tipo = vPbr.w;',
  '  vec3 base = vCol;',
  '  vec3 F0 = mix(vec3(0.04), base, met);',
  '  float ndv = max(dot(N, V), 0.001);',
  '  vec3 col = vec3(0.0);',
  '  float ndl = max(dot(N, uSole), 0.0);',
  '  if (ndl > 0.0 && uSoleVis > 0.001){',
  '    vec3 H = normalize(uSole + V); float ndh = max(dot(N, H), 0.0); float a = ruv * ruv; float a2 = a * a;',
  '    float dd = ndh * ndh * (a2 - 1.0) + 1.0; float D = a2 / (3.14159 * dd * dd);',
  '    float k = (ruv + 1.0) * (ruv + 1.0) / 8.0; float G = 1.0 / ((ndl * (1.0 - k) + k) * (ndv * (1.0 - k) + k));',
  '    vec3 F = F0 + (1.0 - F0) * pow(1.0 - max(dot(H, V), 0.0), 5.0);',
  '    col += (base * (1.0 - met) * (1.0 - F) + D * G * F * 0.25 * 3.14159) * uSoleCol * ndl * uSoleVis;',
  '  }',
  '  vec3 R = reflect(-V, N);',
  '  vec3 Fa = F0 + (max(vec3(1.0 - ruv), F0) - F0) * pow(1.0 - ndv, 5.0);',
  '  col += base * (1.0 - met) * cielo(N, 1.0) * 0.9;',
  '  col += cielo(R, ruv) * Fa * (1.0 - 0.45 * ruv);',
  '  vec3 dp = uRimb.xyz - vPw; float lp = length(dp) + 1e-5;',
  '  col += (base * (1.0 - met) + F0 * 0.5) * uRimbCol * uRimb.w * (max(dot(N, dp / lp), 0.0) * 0.85 + 0.15);',
  '  for (int i = 0; i < 4; i++){',
  '    vec3 dl = uLuci[i].xyz - vPw; float d2 = dot(dl, dl);',
  '    col += (base * (1.0 - met) + F0) * uVerde * uLuci[i].w * max(dot(N, dl * inversesqrt(d2 + 1e-10)), 0.0) / (1.0 + d2 / uLuceR);',
  '  }',
  '  col += vec3(0.32, 0.4, 0.55) * pow(1.0 - ndv, 3.0) * 0.32;',
  '  float em = emi * (tipo > 1.5 ? (0.06 + uSpinta * 1.25) : 1.0);',
  '  col += vCol * em * (1.0 + uLampo * 1.5);',
  '  if (tipo > 0.5 && tipo < 1.5) col += cielo(R, 0.02) * 0.55 * (0.25 + 0.75 * pow(1.0 - ndv, 2.0)) + uVerde * 0.03;',
  '  col *= uLuce;',
  '  if (uScanOn > 0.5) col += uVerde * 7.0 * exp(-pow((uScanH - h) / 0.0022, 2.0));',
  '  gl_FragColor = vec4(col, 1.0);',
  '}'
].join('\n');
var LUCI = [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()];
var uPil = {
  tCielo: U(api.T.cielo), uSole: U(SOLE), uSoleCol: U(api.SOLE_COL), uSoleVis: U(1), uVerde: U(VERDE),
  uRimb: U(new THREE.Vector4()), uRimbCol: U(new V3()), uLuci: U(LUCI), uLuceR: U(0.0045 * 0.0045), uSpinta: U(0), uLuce: U(1), uLampo: U(0),
  uScanO: U(new V3()), uScanU: U(new V3(0, 1, 0)), uScanH: U(1), uScanOn: U(0)
};
var matPil = new THREE.ShaderMaterial({ uniforms: uPil, vertexShader: VS_PIL, fragmentShader: FS_PIL });

/* fiamma dei propulsori: un fuso di luce (fatto al tornio) che esce dall'ugello; trasparente ai lati, più acceso verso l'asse,
   anima bianca vicino alla bocca, poi verde, con i «diamanti» che scorrono e un tremolio veloce */
var GEO_FIAMMA = (function(){
  var seg = 14, fette = 14, pos = [], idx = [];
  for (var i = 0; i <= fette; i++){
    var v = i / fette, r = Math.pow(1 - v, 0.62) * (0.72 + 0.28 * Math.sin(Math.min(v * 4, 1) * Math.PI * 0.5));
    for (var j = 0; j <= seg; j++){ var a = j / seg * Math.PI * 2; pos.push(Math.cos(a) * r, v, Math.sin(a) * r); }
  }
  for (i = 0; i < fette; i++) for (var k = 0; k < seg; k++){ var a0 = i * (seg + 1) + k, b0 = a0 + seg + 1; idx.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1); }
  var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
})();
var VS_FIAMMA = [
  'uniform float uLen; uniform float uRad; uniform float uTempo; uniform float uSeme; uniform float uK;',
  'varying float vT; varying vec3 vN; varying vec3 vV;',
  'void main(){',
  '  vec3 p = position; float t = p.y;',
  '  float w = 1.0 + 0.11 * sin(uTempo * 41.0 + t * 9.0 + uSeme) + 0.07 * sin(uTempo * 67.0 - t * 15.0 + uSeme * 2.0);',
  '  p.xz *= uRad * w * (0.55 + 0.45 * uK); p.y *= uLen;',
  '  vec4 mv = modelViewMatrix * vec4(p, 1.0);',
  '  vN = normalize(normalMatrix * normalize(vec3(position.x, 0.3, position.z) + 1e-5)); vV = normalize(-mv.xyz); vT = t;',
  '  gl_Position = projectionMatrix * mv;',
  '}'
].join('\n');
var FS_FIAMMA = [
  'uniform float uK; uniform float uTempo; uniform float uSeme; uniform vec3 uCol; uniform float uNucleo; uniform float uForza;',
  'varying float vT; varying vec3 vN; varying vec3 vV;',
  'void main(){',
  '  float bordo = pow(abs(dot(normalize(vN), normalize(vV))), 1.7);',
  '  float lungo = pow(1.0 - vT, 1.5) * smoothstep(0.0, 0.05, vT);',
  '  float diamanti = 0.72 + 0.28 * sin(vT * 32.0 - uTempo * 46.0 + uSeme);',
  '  float tremo = 0.82 + 0.18 * sin(uTempo * 93.0 + vT * 19.0 + uSeme * 3.0);',
  '  vec3 c = mix(vec3(1.0, 1.0, 0.9) * 1.5, uCol, smoothstep(0.0, uNucleo, vT));',
  '  gl_FragColor = vec4(c * bordo * lungo * diamanti * tremo * uK * uForza, 1.0);',
  '}'
].join('\n');
function fiamma(nucleo){
  var u = { uLen: U(0.5), uRad: U(0.04), uTempo: U(0), uSeme: U(Math.random() * 10), uK: U(0), uCol: U(VERDE.clone().multiplyScalar(nucleo ? 1.6 : 1.25)),
    uNucleo: U(nucleo ? 0.6 : 0.28), uForza: U(nucleo ? 2.8 : 2.0) };
  var m = new THREE.Mesh(GEO_FIAMMA, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS_FIAMMA, fragmentShader: FS_FIAMMA,
    blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, side: THREE.DoubleSide }));
  m.renderOrder = 8; m.frustumCulled = false; m.u = u; return m;
}

/* il pilota: radice (posizione e orientamento del corpo) → scala (metri del modello → scena) → bacino → le altre parti nei loro giunti */
var PIL = { root: new THREE.Group(), scala: new THREE.Group(), parti: {}, prop: [], pronto: false };
PIL.root.add(PIL.scala); PIL.root.visible = false; scene.add(PIL.root);
var S = 1;
function costruisci(mod){
  S = HP / mod.alt;
  PIL.scala.scale.setScalar(S);
  var gruppi = [];
  mod.parti.forEach(function(p, i){
    var g = new THREE.Group(); g.name = p.nome;
    var mesh = new THREE.Mesh(p.geo, matPil); mesh.frustumCulled = false; g.add(mesh);
    if (p.gen < 0) PIL.scala.add(g);
    else { var pg = mod.parti[p.gen]; g.position.set(p.perno[0] - pg.perno[0], p.perno[1] - pg.perno[1], p.perno[2] - pg.perno[2]); gruppi[p.gen].add(g); }
    gruppi[i] = g; PIL.parti[p.nome] = g;
  });
  PIEDI = mod.parti[0].perno[1] * S;   // il bacino è la radice: dal bacino alle suole
  mod.punti.forEach(function(pt){
    var nodo = new THREE.Object3D(); nodo.position.fromArray(pt.p);
    nodo.quaternion.setFromUnitVectors(ALTO, new V3().fromArray(pt.d).normalize());
    gruppi[pt.parte].add(nodo);
    var sole = pt.nome.indexOf('suola') === 0, est = fiamma(false), nuc = fiamma(true);
    nodo.add(est); nodo.add(nuc);
    PIL.prop.push({ nome: pt.nome, nodo: nodo, est: est, nuc: nuc, sole: sole, len: sole ? 0.8 : 0.62, rad: sole ? 0.056 : 0.041, k: 0, w: new V3(), dir: new V3() });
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
var aP = new THREE.InstancedBufferAttribute(new Float32Array(NP * 3), 3), aC = new THREE.InstancedBufferAttribute(new Float32Array(NP * 4), 4), aS = new THREE.InstancedBufferAttribute(new Float32Array(NP), 1);
[aP, aC, aS].forEach(function(a){ a.setUsage(THREE.DynamicDrawUsage); });
geoP.setAttribute('aP', aP); geoP.setAttribute('aC', aC); geoP.setAttribute('aS', aS); geoP.instanceCount = NP;
var particelle = new THREE.Mesh(geoP, new THREE.ShaderMaterial({
  vertexShader: [
    'attribute vec3 aP; attribute vec4 aC; attribute float aS; varying vec2 vQ; varying vec4 vC;',
    'void main(){ vQ = position.xy; vC = aC; vec4 mv = viewMatrix * vec4(aP, 1.0); vC.a *= smoothstep(0.04, 0.2, -mv.z); mv.xy += position.xy * aS; gl_Position = projectionMatrix * mv;',
    '  if (aS < 1e-6) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }'
  ].join('\n'),
  fragmentShader: 'varying vec2 vQ; varying vec4 vC; void main(){ float r = dot(vQ, vQ); if (r > 1.0) discard; float a = exp(-r * 4.0) - 0.0183; gl_FragColor = vec4(vC.rgb * vC.a * a, 1.0); }',
  blending: THREE.AdditiveBlending, depthWrite: false, transparent: true
}));
particelle.frustumCulled = false; particelle.renderOrder = 9; particelle.visible = false; scene.add(particelle);
function emetti(px, py, pz, vx, vy, vz, vita, s0, s1, r, g, b, a, attr, corpo){
  var i = PT.prossima; PT.prossima = PT.prossima + 1 >= NP ? NA : PT.prossima + 1;
  PT.p[i * 3] = px; PT.p[i * 3 + 1] = py; PT.p[i * 3 + 2] = pz; PT.v[i * 3] = vx; PT.v[i * 3 + 1] = vy; PT.v[i * 3 + 2] = vz;
  PT.vita[i] = vita; PT.max[i] = vita; PT.s0[i] = s0; PT.s1[i] = s1; PT.c[i * 3] = r; PT.c[i * 3 + 1] = g; PT.c[i * 3 + 2] = b; PT.a[i] = a;
  PT.attr[i] = attr || 0; PT.corpo[i] = corpo === undefined ? -1 : corpo;
}
var rv = new V3();
function casuale(s){ do { rv.set(Math.random() * 2 - 1, Math.random() * 2 - 1, Math.random() * 2 - 1); } while (rv.lengthSq() > 1); return rv.multiplyScalar(s); }
/* scoppio di scintille (frammenti, anelli, urti) */
function scintille(p, col, n, vel, vita, grand){
  for (var i = 0; i < n; i++){
    casuale(1).normalize().multiplyScalar((vel || 0.35) * (0.35 + Math.random() * 0.75));
    emetti(p.x, p.y, p.z, rv.x, rv.y, rv.z, (vita || 0.7) * (0.6 + Math.random() * 0.6), (grand || 0.006) * 1.4, (grand || 0.006) * 0.2, col.x * 2.2, col.y * 2.2, col.z * 2.2, 1, 2.2);
  }
}
function aggiornaParticelle(dt){
  var P_ = PT.p, V_ = PT.v, Pa = aP.array, Ca = aC.array, Sa = aS.array;
  for (var i = NA; i < NP; i++){
    if (PT.vita[i] <= 0){ Sa[i] = 0; continue; }
    PT.vita[i] -= dt;
    if (PT.vita[i] <= 0){ Sa[i] = 0; continue; }
    var k = 1 - PT.vita[i] / PT.max[i], at = Math.exp(-PT.attr[i] * dt), i3 = i * 3;
    V_[i3] *= at; V_[i3 + 1] *= at; V_[i3 + 2] *= at;
    P_[i3] += V_[i3] * dt; P_[i3 + 1] += V_[i3 + 1] * dt; P_[i3 + 2] += V_[i3 + 2] * dt;
    /* lo scarico che tocca il suolo si allarga sulla superficie */
    var ci = PT.corpo[i];
    if (ci >= 0){
      var c = CORPI[ci], cx = P_[i3] - c.c.x, cy = P_[i3 + 1] - c.c.y, cz = P_[i3 + 2] - c.c.z, l = Math.sqrt(cx * cx + cy * cy + cz * cz) || 1;
      tmp5.set(cx / l, cy / l, cz / l);
      var su = suoloDi(c, tmp5) + 0.002;
      if (l < su){
        P_[i3] = c.c.x + tmp5.x * su; P_[i3 + 1] = c.c.y + tmp5.y * su; P_[i3 + 2] = c.c.z + tmp5.z * su;
        var vn = V_[i3] * tmp5.x + V_[i3 + 1] * tmp5.y + V_[i3 + 2] * tmp5.z;
        if (vn < 0){ V_[i3] -= vn * tmp5.x * 1.3; V_[i3 + 1] -= vn * tmp5.y * 1.3; V_[i3 + 2] -= vn * tmp5.z * 1.3; }
        V_[i3] *= 1.35; V_[i3 + 1] *= 1.35; V_[i3 + 2] *= 1.35;
        PT.corpo[i] = -1;
      }
    }
    Pa[i3] = P_[i3]; Pa[i3 + 1] = P_[i3 + 1]; Pa[i3 + 2] = P_[i3 + 2];
    var f = (1 - k) * (1 - k) * PT.a[i];
    Ca[i * 4] = PT.c[i3]; Ca[i * 4 + 1] = PT.c[i3 + 1]; Ca[i * 4 + 2] = PT.c[i3 + 2]; Ca[i * 4 + 3] = f;
    Sa[i] = mix(PT.s0[i], PT.s1[i], k);
  }
  aP.needsUpdate = true; aC.needsUpdate = true; aS.needsUpdate = true;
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
    var quota = c.id === 'centro' ? 0.3 : 0.15, base = c.id === 'area' ? c.r + altoLavaLocale(v) : c.r;
    FRAMMENTI.push({ id: c.id + '-' + k, corpo: c, loc: v.clone().multiplyScalar(base + quota), su: v.clone(), w: new V3(), wu: new V3(),
      preso: SALVA.f.indexOf(c.id + '-' + k) >= 0, lampo: 0, fase: rnd() * 6.28 });
  });
});
var NF = FRAMMENTI.length;
/* cristalli (ottaedri allungati) e colonne di luce sopra di loro, per trovarli da lontano */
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
    '  float f = pow(1.0 - abs(dot(N, V)), 2.0); float l = 0.35 + 0.65 * max(dot(N, uSole), 0.0);',
    '  vec3 c = vC * (0.55 + 1.3 * l) + vC * f * 2.4 + vec3(1.0) * vF * 4.0;',
    '  gl_FragColor = vec4(c, 1.0); }'].join('\n')
}));
cristalli.frustumCulled = false; cristalli.visible = false; scene.add(cristalli);
var geoCo = new THREE.InstancedBufferGeometry();
geoCo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); geoCo.setIndex([0, 1, 2, 0, 2, 3]);
geoCo.setAttribute('aP', crP); geoCo.setAttribute('aU', crU); geoCo.setAttribute('aC', crC); geoCo.setAttribute('aK', crK); geoCo.instanceCount = NF;
var colonne = new THREE.Mesh(geoCo, new THREE.ShaderMaterial({
  uniforms: { uLen: U(0.32), uLarg: U(0.009) },
  vertexShader: [
    'uniform float uLen; uniform float uLarg; attribute vec3 aP; attribute vec3 aU; attribute vec3 aC; attribute vec4 aK; varying vec2 vQ; varying vec3 vC; varying float vA;',
    'void main(){ vec3 lato = normalize(cross(aU, normalize(cameraPosition - aP)) + 1e-6);',
    '  vec3 pw = aP + aU * (position.y * uLen) + lato * (position.x * uLarg * (1.0 + position.y * 0.6));',
    '  vQ = position.xy; vC = aC; vA = aK.z; gl_Position = projectionMatrix * viewMatrix * vec4(pw, 1.0);',
    '  if (aK.z < 0.01) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }'].join('\n'),
  fragmentShader: 'varying vec2 vQ; varying vec3 vC; varying float vA; void main(){ float a = pow(1.0 - vQ.y, 2.2) * exp(-vQ.x * vQ.x * 3.5) * vA; gl_FragColor = vec4(vC * a * 0.55, 1.0); }',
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
var spintaK = 0, turboK = 0, energia = 1, sospeso = 0, atterraK = 0, passoF = 0, caldo = 0, orologio = 0;
var corpo = CORPI[0], gVec = new V3(), gNuova = new V3(), wP = 1;
var IN = { su: 0, giu: 0, ava: 0, ind: 0, sx: 0, dx: 0, turbo: 0, levaX: 0, levaY: 0, padX: 0, padY: 0, tSu: 0, tGiu: 0, tTurbo: 0 };
var CF = new V3(0, 0, -1), PITCH = -0.32, DIST = 0.33, trascina = null, ultimoTrascina = -10, CAMP = new V3(), CAMT = new V3(), camPronta = false;
var giroK = 0;
var cool = {}, visto = {}, tlEntrata = null, tlUscita = null, ultimoPulv = 0;

function comandi(){
  /* dalla 3.91 A D, frecce e leva del telefono girano il pilota (e la visuale con lui); di lato si va solo con la levetta sinistra del gamepad */
  var gira = clamp(IN.dx - IN.sx + IN.levaX, -1, 1), ix = clamp(IN.padX, -1, 1), iz = clamp(IN.ava - IN.ind + IN.levaY + IN.padY, -1, 1);
  var iy = clamp(IN.su + IN.tSu - IN.giu - IN.tGiu, -1, 1);
  return { gira: gira, ix: ix, iz: iz, iy: iy, turbo: IN.turbo || IN.tTurbo };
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

function fisica(dt){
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
  var tk = k.turbo && energia > 0.02 && muove ? 1 : 0;
  turboK += (tk - turboK) * smorza(tk ? 5 : 3, dt);
  energia = tk ? Math.max(0, energia - dt * 0.2) : Math.min(1, energia + dt * (terra ? 0.2 : 0.1));
  if (terra){
    /* a terra si cammina (col turbo si corre); Spazio stacca da terra */
    var vn = VEL.dot(terraN);
    tmp.copy(VEL).addScaledVector(terraN, -vn);
    tmp5.copy(dir).addScaledVector(terraN, -dir.dot(terraN)).multiplyScalar(V_CAMMINA * (1 + tk * 0.9));
    tmp.lerp(tmp5, smorza(muove ? 7 : 11, dt));
    VEL.copy(tmp);
    if (k.iy > 0){ VEL.addScaledVector(terraN, 0.32); terra = false; decollo(); }
  } else {
    var acc = tmp5.copy(gVec);
    if (sospeso > 0) acc.set(0, 0, 0);
    if (k.iy > 0) acc.addScaledVector(gVec, -0.95).addScaledVector(SU, A_SU);   // la spinta vince la gravità
    if (k.iy < 0) acc.addScaledVector(SU, -A_GIU);
    acc.addScaledVector(dir, mix(A_SPAZIO, A_ARIA, wP) * (1 + tk * 1.4));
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
    var vmaxH = mix(V_SPAZIO, V_ARIA, wP) * (1 + tk * (TURBO - 1));
    var lh = hv.length(); if (lh > vmaxH) hv.multiplyScalar(mix(1, vmaxH / lh, smorza(5, dt)));
    var vmaxV = mix(V_SPAZIO * 0.85, V_SU, wP) * (1 + tk * 0.9);
    vv = clamp(vv, -2.4, vmaxV);
    VEL.copy(hv).addScaledVector(SU, vv);
    if (sospeso > 0) sospeso -= dt;
  }
  P.addScaledVector(VEL, dt);
  /* vicino a un mondo il moto segue la curva della superficie: velocità, verso e camera girano con l'alto locale
     (senza, sui mondi piccoli si andava dritti per la tangente e si scappava nello spazio) */
  if (!terra && wP > 0.02 && gl > 1e-4){
    gravita(P, gNuova); var gl2 = gNuova.length();
    if (gl2 > 1e-4){
      tmp.copy(gVec).multiplyScalar(-1 / gl); tmp2.copy(gNuova).multiplyScalar(-1 / gl2);
      tmpQ.setFromUnitVectors(tmp, tmp2); tmpQ2.identity().slerp(tmpQ, wP);
      VEL.applyQuaternion(tmpQ2); H.applyQuaternion(tmpQ2); CF.applyQuaternion(tmpQ2); QB.premultiply(tmpQ2);
    }
  }
  collisioni();
  if (terra && terraC && terraC.vel) trasporta(terraC, dt);
}
function collisioni(){
  var era = terra; terra = false;
  var piede = mix(PIEDI, PIEDI * 0.32, voloK);
  for (var i = 0; i < CORPI.length; i++){
    var c = CORPI[i]; tmp.copy(P).sub(c.c); var dist = tmp.length();
    if (dist > c.r * 1.4 + 0.3 || dist < 1e-6) continue;
    var n = tmp.multiplyScalar(1 / dist), suolo = suoloDi(c, n), pen = suolo + piede - dist;
    if (pen > -0.0015){
      var vn = VEL.dot(n);
      if (vn < 0){ if (!era && vn < -0.26) impatto(-vn, c, n); VEL.addScaledVector(n, -vn); }
      if (comandi().iy <= 0 || era){
        if (comandi().iy <= 0){ terra = true; terraC = c; terraN.copy(n); P.copy(c.c).addScaledVector(n, suolo + piede); }
        else if (pen > 0) P.addScaledVector(n, pen);
      } else if (pen > 0) P.addScaledVector(n, pen);
      if (!era && terra) atterrato(c);
    }
  }
}
/* sul mondo che gira il pilota a terra si muove con la superficie (anche verso e camera) */
var asseW = new V3();
function trasporta(c, dt){
  var a = c.vel * dt * (RIDOTTO ? 0.2 : 1);
  asseW.set(0, 1, 0).applyQuaternion(c.asse.getWorldQuaternion(tmpQ)).normalize();
  tmpQ2.setFromAxisAngle(asseW, a);
  P.sub(c.c).applyQuaternion(tmpQ2).add(c.c);
  H.applyQuaternion(tmpQ2); CF.applyQuaternion(tmpQ2); QB.premultiply(tmpQ2); SU.applyQuaternion(tmpQ2); terraN.applyQuaternion(tmpQ2);
}
function decollo(){ suono('decollo'); }
function atterrato(c){ atterraK = Math.max(atterraK, 0.6); }
function impatto(v, c, n){
  atterraK = Math.min(1.2, 0.6 + v * 0.8);
  if (!RIDOTTO) FX.scossa = Math.min(0.004, 0.0012 + v * 0.002);
  var ci = CORPI.indexOf(c), col = c.risp;
  tmp4.copy(c.c).addScaledVector(n, suoloDi(c, n) + 0.002);
  for (var i = 0; i < Math.round(14 + v * 26); i++){
    casuale(1); rv.addScaledVector(n, -rv.dot(n)).normalize().multiplyScalar(0.12 + Math.random() * 0.2 * (0.6 + v)).addScaledVector(n, 0.03 + Math.random() * 0.06);
    emetti(tmp4.x, tmp4.y, tmp4.z, rv.x, rv.y, rv.z, 0.5 + Math.random() * 0.5, 0.006, 0.02, col.x * 0.5, col.y * 0.5, col.z * 0.5, 0.55, 2.5, -1);
  }
  suono('impatto', Math.min(1, v));
}

/* ════════════════════════════ orientamento e posa ════════════════════════════ */
function orienta(dt){
  var hv = tmp.copy(VEL).addScaledVector(SU, -VEL.dot(SU)), lh = hv.length();
  virata = 0;
  if (lh > 0.03 && stato === 'gioco'){
    hv.multiplyScalar(1 / lh);
    var a = Math.atan2(tmp2.crossVectors(H, hv).dot(SU), H.dot(hv)), giro = a * smorza(terra ? 12 : 6, dt);
    H.applyAxisAngle(SU, giro); virata = giro / Math.max(dt, 1e-3);
  }
  H.addScaledVector(SU, -H.dot(SU)); if (H.lengthSq() < 1e-8) H.copy(CF); H.normalize();
  var v = VEL.length();
  var vt = terra || stato !== 'gioco' ? 0 : ss(0.2, 0.62, v);
  voloK += (vt - voloK) * smorza(vt > voloK ? 2.6 : 3.4, dt);
  axX.crossVectors(SU, H);
  mB.makeBasis(axX, SU, H); QT.setFromRotationMatrix(mB);
  /* in volo il corpo si stende verso dove va (in su resta dritto, in picchiata va a testa in giù) */
  if (voloK > 0.001 && v > 0.02){
    tmp3.copy(VEL).multiplyScalar(1 / v);
    var ang = Math.min(Math.atan2(Math.max(0, tmp3.dot(H)), tmp3.dot(SU)) * 0.86, Math.PI * 0.8) * voloK;
    tmpQ.setFromAxisAngle(axX, ang); QT.premultiply(tmpQ);
  }
  /* nelle curve si piega verso l'interno */
  var roll = clamp(virata * 0.28, -0.75, 0.75) * voloK;
  rollK += (roll - rollK) * smorza(4, dt);
  if (Math.abs(rollK) > 1e-4){ tmp4.set(0, 1, 0).applyQuaternion(QT); tmpQ.setFromAxisAngle(tmp4, rollK); QT.premultiply(tmpQ); }
  QB.slerp(QT, smorza(10, dt));
}
/* pose del lato sinistro (angoli di Eulero nel giunto; il lato destro è lo specchio: y e z cambiano segno).
   X: avanti è negativo per braccia e cosce, positivo piega ginocchio; Z: positivo apre il braccio sinistro; mano Z 1,4 = palmo in giù */
var POSE = {
  riposo:  { busto: [0.03, 0, 0], testa: [-0.04, 0, 0], braccio: [0.05, 0, 0.11], avambraccio: [-0.24, 0, 0], mano: [0, 0, 0.14], coscia: [-0.03, 0, 0.03], gamba: [0.06, 0, 0] },
  sospeso: { busto: [0.08, 0, 0], testa: [-0.1, 0, 0], braccio: [0.1, 0, 0.44], avambraccio: [-0.16, 0, 0], mano: [0, 0, 1.4], coscia: [-0.16, 0, 0.07], gamba: [0.32, 0, 0] },
  volo:    { busto: [-0.04, 0, 0], testa: [-0.95, 0, 0], braccio: [0.24, 0, 0.17], avambraccio: [-0.04, 0, 0], mano: [0, 0, 1.42], coscia: [0.05, 0, 0.035], gamba: [0.1, 0, 0] },
  caduta:  { busto: [0.1, 0, 0], testa: [-0.3, 0, 0], braccio: [-0.2, 0, 0.95], avambraccio: [-0.55, 0, 0], mano: [0, 0, 0.7], coscia: [-0.45, 0, 0.1], gamba: [0.8, 0, 0] }
};
var GIUNTI = ['busto', 'testa', 'braccio', 'avambraccio', 'mano', 'coscia', 'gamba'];
var EU = {};
GIUNTI.forEach(function(g){ EU[g] = [0, 0, 0]; });
function posa(dt){
  if (!PIL.pronto) return;
  var t = orologio, k = comandi();
  terraK += ((terra ? 1 : 0) - terraK) * smorza(10, dt);
  var aria = 1 - terraK, sp = clamp01(spintaK * 1.6);
  var w = { riposo: terraK, volo: aria * voloK, sospeso: aria * (1 - voloK) * sp, caduta: aria * (1 - voloK) * (1 - sp) };
  GIUNTI.forEach(function(g){ var e = EU[g]; e[0] = e[1] = e[2] = 0; Object.keys(w).forEach(function(p){ var a = POSE[p][g]; e[0] += a[0] * w[p]; e[1] += a[1] * w[p]; e[2] += a[2] * w[p]; }); });
  /* camminata a terra */
  var vt = terra ? tmp.copy(VEL).addScaledVector(terraN, -VEL.dot(terraN)).length() : 0;
  var cam = terraK * ss(0.01, 0.06, vt);
  passoF += vt / (HP * 0.42) * dt * 2.1;
  var sn = Math.sin(passoF), cs = Math.cos(passoF), corsa = 1 + turboK * 0.5;
  var L = { coscia: -0.55 * sn * cam * corsa, gamba: 0.75 * Math.max(0, Math.sin(passoF - 1.1)) * cam * corsa, braccio: 0.42 * sn * cam * corsa };
  var R = { coscia: 0.55 * sn * cam * corsa, gamba: 0.75 * Math.max(0, -Math.sin(passoF - 1.1)) * cam * corsa, braccio: -0.42 * sn * cam * corsa };
  /* respiro, guardarsi intorno da fermi, atterraggio che piega le ginocchia */
  var fermo = terraK * (1 - cam);
  atterraK = Math.max(0, atterraK - dt * 2.6);
  var at = Math.sin(Math.min(1, atterraK) * Math.PI * 0.5);
  var turbo = turboK * voloK;
  var lati = { L: 1, R: -1 };
  Object.keys(lati).forEach(function(lato){
    var s = lati[lato], X = lato === 'L' ? L : R;
    function metti(g, ex, ey, ez){ var p = PIL.parti[g + '.' + lato]; if (p) p.rotation.set(ex, ey * s, ez * s); }
    metti('braccio', EU.braccio[0] + X.braccio - turbo * 0.1, EU.braccio[1], EU.braccio[2] - turbo * 0.09 + 0.03 * Math.sin(t * 1.7) * aria);
    metti('avambraccio', EU.avambraccio[0] - 0.3 * cam, EU.avambraccio[1], EU.avambraccio[2]);
    metti('mano', EU.mano[0], EU.mano[1], EU.mano[2]);
    metti('coscia', EU.coscia[0] + X.coscia - at * 0.55, EU.coscia[1], EU.coscia[2]);
    metti('gamba', EU.gamba[0] + X.gamba + at * 1.05, EU.gamba[1], EU.gamba[2]);
  });
  var b = PIL.parti.busto, te = PIL.parti.testa, ba = PIL.parti.bacino;
  if (b) b.rotation.set(EU.busto[0] + 0.018 * Math.sin(t * 1.9) + at * 0.3 + 0.08 * cam, 0.12 * Math.sin(passoF) * cam, 0);
  if (te) te.rotation.set(EU.testa[0] - at * 0.15, 0.22 * Math.sin(t * 0.37) * fermo, 0);
  if (ba){ ba.position.y = (-0.13 * at - 0.025 * Math.abs(cs) * cam + 0.02 * Math.sin(t * 2.3) * aria * (1 - voloK)) ; ba.rotation.set(0, -0.1 * Math.sin(passoF) * cam, 0); }
}

/* ════════════════════════════ propulsori ════════════════════════════ */
function propulsori(dt){
  var k = comandi(), muove = Math.abs(k.ix) + Math.abs(k.iz) > 0.05, kt = 0;
  if (stato === 'entrata') kt = PROP_ENTRATA.k;
  else if (stato === 'uscita') kt = 0;
  else if (pannello) kt = terra ? 0 : 0.55;
  else if (terra) kt = k.iy > 0 ? 1 : 0;
  else kt = Math.max(k.iy > 0 ? 1 : 0, muove ? 0.72 : 0, sospeso > 0 ? 0.6 : 0, k.iy < 0 ? 0.4 : 0, 0.08);
  spintaK += (kt - spintaK) * smorza(kt > spintaK ? 16 : 6, dt);
  var v = VEL.length(), lung = 1 + turboK * 0.85 + Math.min(1, v / 1.5) * 0.35, t = orologio;
  uPil.uSpinta.value = spintaK;
  var ci = CORPI.indexOf(vicino().c), nEm = (MOBILE ? 34 : 60) * dt;
  PIL.prop.forEach(function(p, i){
    var kk = spintaK * (p.sole ? 1 : 0.88) * (0.92 + 0.08 * Math.sin(t * 31 + i * 2));
    p.k = kk;
    [p.est, p.nuc].forEach(function(f, j){
      f.visible = kk > 0.01 && PIL.root.visible;
      f.u.uK.value = kk; f.u.uTempo.value = t; f.u.uLen.value = p.len * lung * (0.3 + 0.7 * kk) * (j ? 0.55 : 1); f.u.uRad.value = p.rad * (j ? 0.5 : 1);
    });
    p.nodo.getWorldPosition(p.w);
    p.dir.set(0, 1, 0).applyQuaternion(p.nodo.getWorldQuaternion(tmpQ));
    /* alone dell'ugello (fra le particelle, i primi quattro) */
    var i3 = i * 3, a = aP.array, c = aC.array;
    a[i3] = p.w.x + p.dir.x * 0.004; a[i3 + 1] = p.w.y + p.dir.y * 0.004; a[i3 + 2] = p.w.z + p.dir.z * 0.004;
    c[i * 4] = VERDE.x * 1.6 + 0.4; c[i * 4 + 1] = VERDE.y * 1.6 + 0.4; c[i * 4 + 2] = VERDE.z * 1.6 + 0.3; c[i * 4 + 3] = PIL.root.visible ? kk * 0.7 : 0;
    aS.array[i] = (0.0032 + 0.0068 * kk) * (p.sole ? 1.15 : 1);
    LUCI[i].set(p.w.x + p.dir.x * 0.01, p.w.y + p.dir.y * 0.01, p.w.z + p.dir.z * 0.01, kk * 1.4);
    /* scarico: granelli verdi che escono dall'ugello e si allargano sul suolo */
    if (PIL.root.visible && kk > 0.05){
      var quanti = nEm * kk * (p.sole ? 1 : 0.7); quanti = Math.floor(quanti) + (Math.random() < quanti % 1 ? 1 : 0);
      for (var q = 0; q < quanti; q++){
        var vel = (0.3 + 0.45 * kk) * (1 + turboK * 0.6);
        casuale(0.07 + 0.05 * kk);
        rv.addScaledVector(p.dir, vel).addScaledVector(VEL, 0.55);
        var f0 = Math.random() * 0.012;
        emetti(p.w.x + p.dir.x * f0, p.w.y + p.dir.y * f0, p.w.z + p.dir.z * f0, rv.x, rv.y, rv.z, 0.17 + Math.random() * 0.2,
          0.0024, 0.0052 + 0.003 * kk, VERDE.x * 1.2 + 0.3, VERDE.y * 1.2 + 0.3, VERDE.z * 1.2 + 0.15, 0.36 * kk, 1.8, ci);
      }
    }
  });
  aP.needsUpdate = true; aC.needsUpdate = true; aS.needsUpdate = true;
}

/* ════════════════════════════ camera ════════════════════════════ */
function posaCamera(out){
  /* in volo la camera sale un poco: si vede la schiena del pilota, non solo le suole */
  var pc = clamp(PITCH - 0.32 * voloK, -1.4, 0.8);
  var look = tmp3.copy(CF).multiplyScalar(Math.cos(pc)).addScaledVector(SU, Math.sin(pc));
  var dist = DIST * (1 + 0.12 * turboK + 0.12 * voloK);
  out.tgt.copy(P).addScaledVector(SU, HP * 0.42);
  out.pos.copy(out.tgt).addScaledVector(look, -dist);
  for (var i = 0; i < CORPI.length; i++){
    var c = CORPI[i]; tmp.copy(out.pos).sub(c.c); var l = tmp.length(); if (l > c.r * 1.5 + 0.2) continue;
    tmp.multiplyScalar(1 / l); var min = suoloDi(c, tmp) + 0.022;
    if (l < min) out.pos.copy(c.c).addScaledVector(tmp, min);
  }
  return out;
}
var POSA = { pos: new V3(), tgt: new V3() };
function telecamera(dt){
  CF.addScaledVector(SU, -CF.dot(SU)); if (CF.lengthSq() < 1e-8) CF.copy(H); CF.normalize();
  /* la camera torna piano dietro al pilota quando va di lato con la levetta del gamepad (con A D gira già con lui: dalla 3.91
     niente più inseguimento, che si metteva contro le curve) */
  var hv = tmp.copy(VEL).addScaledVector(SU, -VEL.dot(SU)), lh = hv.length();
  if (Math.abs(IN.padX) > 0.05 && !trascina && orologio - ultimoTrascina > 1.2 && lh > 0.06 && wP > 0.3 && !pannello){
    hv.multiplyScalar(1 / lh);
    var ang = Math.atan2(tmp2.crossVectors(CF, hv).dot(SU), CF.dot(hv));
    if (Math.abs(ang) < 2.3) CF.applyAxisAngle(SU, ang * smorza(1.3 * Math.min(1, lh / 0.35), dt));
  }
  posaCamera(POSA);
  if (!camPronta){ CAMP.copy(POSA.pos); CAMT.copy(POSA.tgt); camPronta = true; }
  var vk = VEL.length();
  CAMP.lerp(POSA.pos, smorza(13 + vk * 5, dt)); CAMT.lerp(POSA.tgt, smorza(24 + vk * 6, dt));   // più veloce si va, più stretta la segue
  CU.copy(SU);
  CAM.pos.copy(CAMP); CAM.tgt.copy(CAMT); CAM.ox = 0; CAM.oy = OY;
  var v = VEL.length();
  CAM.fov += ((fovGioco() + (RIDOTTO ? 0 : turboK * 9 + Math.min(1, v / 2) * 4)) - CAM.fov) * smorza(4, dt);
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
  CORPI.forEach(function(c){ c.mat.uniforms.uPil.value.w = 0; c.mat.uniforms.uOmbF.value = 0; });
  if (!PIL.root.visible) return;
  var vc = vicino(), c = vc.c;
  /* sole: coperto se un mondo sta fra il pilota e il sole */
  var vis = 1;
  CORPI.forEach(function(b){ tmp.copy(b.c).sub(P); var t = tmp.dot(SOLE); if (t <= 0) return; var cl = tmp.addScaledVector(SOLE, -t).length(); vis = Math.min(vis, ss(b.r * 0.96, b.r * 1.05, cl)); });
  uPil.uSoleVis.value += (vis - uPil.uSoleVis.value) * 0.25;
  /* luce rimandata dal mondo vicino */
  uPil.uRimb.value.set(c.c.x, c.c.y, c.c.z, 0.11 * (1 - ss(0.0, c.r * 1.6, vc.alt)));
  uPil.uRimbCol.value.copy(c.risp);
  if (vc.alt > 0.7) return;
  var n = tmp.copy(P).sub(c.c).normalize(), suolo = suoloDi(c, n);
  var h = Math.max(0, P.distanceTo(c.c) - suolo - PIEDI);
  var g = tmp2.copy(c.c).addScaledVector(n, suolo);
  var u = c.mat.uniforms;
  u.uOmb.value.set(g.x, g.y, g.z, 0.028 + h * 0.14); u.uOmbF.value = 0.62 * (1 - ss(0.0, 0.5, h)) * uPil.uLuce.value;
  /* la luce dei propulsori sul suolo: dalle suole, un poco sotto */
  tmp3.copy(P).addScaledVector(n, -PIEDI - 0.02);
  u.uPil.value.set(tmp3.x, tmp3.y, tmp3.z, spintaK * 1.5 * (1 - ss(0.04, 0.55, h)) * uPil.uLuce.value);
  u.uPilCol.value.copy(c.risp);
  /* polvere sollevata dal getto vicino al suolo */
  if (spintaK > 0.3 && h < 0.22 && !terra){
    var q = (MOBILE ? 16 : 30) * spintaK * (1 - h / 0.22) * 0.016;
    if (Math.random() < q * 3){
      casuale(1); rv.addScaledVector(n, -rv.dot(n)).normalize();
      var gx = g.x + rv.x * 0.02, gy = g.y + rv.y * 0.02, gz = g.z + rv.z * 0.02;
      rv.multiplyScalar(0.14 + Math.random() * 0.14).addScaledVector(n, 0.02 + Math.random() * 0.03);
      emetti(gx, gy, gz, rv.x, rv.y, rv.z, 0.6 + Math.random() * 0.5, 0.008, 0.026, c.risp.x * 0.35, c.risp.y * 0.35, c.risp.z * 0.35, 0.5, 1.5, -1);
    }
  }
}

/* ════════════════════════════ frammenti e interazioni ════════════════════════════ */
function aggiornaFrammenti(dt){
  var t = orologio;
  FRAMMENTI.forEach(function(f, i){
    f.corpo.padre.updateMatrixWorld(true);
    f.w.copy(f.loc).applyMatrix4(f.corpo.padre.matrixWorld);
    f.wu.copy(f.su).transformDirection(f.corpo.padre.matrixWorld);
    var bob = Math.sin(t * 1.6 + f.fase) * 0.006;
    var i3 = i * 3;
    crP.array[i3] = f.w.x + f.wu.x * bob; crP.array[i3 + 1] = f.w.y + f.wu.y * bob; crP.array[i3 + 2] = f.w.z + f.wu.z * bob;
    crU.array[i3] = f.wu.x; crU.array[i3 + 1] = f.wu.y; crU.array[i3 + 2] = f.wu.z;
    f.lampo = Math.max(0, f.lampo - dt * 2.2);
    var vis = f.preso ? (f.lampo > 0 ? f.lampo : 0) : 1;
    crK.array[i * 4] = 0.0115 * (f.preso ? 1 + (1 - f.lampo) * 1.5 : 1 + 0.08 * Math.sin(t * 3 + f.fase));
    crK.array[i * 4 + 1] = t * 1.3 + f.fase; crK.array[i * 4 + 2] = vis; crK.array[i * 4 + 3] = f.preso ? 1 : 0.15 + 0.15 * Math.sin(t * 2.4 + f.fase);
    if (!f.preso && stato === 'gioco' && !pannello && P.distanceTo(f.w) < 0.05) prendi(f);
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
  CORPI.forEach(function(c, i){ setTimeout(function(){ tmp.copy(c.c); scintille(tmp, c.col, 50, 0.6, 1.2, 0.01); }, i * 140); });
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
      var v = VEL.length(); tmp2.copy(v > 0.05 ? VEL : H).normalize();
      VEL.addScaledVector(tmp2, 0.85); energia = Math.min(1, energia + 0.25);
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
      cool[ic.id] = t + 0.7; ic.lampo = 1; ic.giroV += (Math.random() < 0.5 ? -1 : 1) * (8 + VEL.length() * 6);
      tmp.copy(P).sub(ic.o.position).normalize(); VEL.addScaledVector(tmp, 0.42);
      scintille(ic.o.position, PER_ID.tool.col, 24, 0.3, 0.6, 0.006); suono('tocco');
      var s = (window.STRUMENTI || []).filter(function(x){ return x.id === ic.id; })[0];
      if (s) hud.nome(ic, s.nome);
    }
  });
  /* geyser di Contatti: sopra una bocca attiva si viene lanciati in alto */
  if (P.distanceTo(CT.c) < CT.r * 2.2){
    var tg = api.tempo() * (RIDOTTO ? 0.2 : 1);
    CT.gira.getWorldQuaternion(qCt);
    BOC.forEach(function(b, i){
      var f = frac(tg * 0.055 + b.fase), att = ss(0.0, 0.08, f) * (1 - ss(0.42, 0.55, f));
      if (att < 0.25) return;
      b.w.copy(b.n).applyQuaternion(qCt);
      tmp.copy(P).sub(CT.c).addScaledVector(b.w, -CT.r);
      var h = tmp.dot(b.w); if (h < -0.03 || h > b.alto * CT.r) return;
      var lat = tmp.addScaledVector(b.w, -h).length(); if (lat > 0.035 + h * 0.3) return;
      VEL.addScaledVector(b.w, 3.4 * att * dt); if (terra){ terra = false; VEL.addScaledVector(b.w, 0.2); }
      if ((cool['gey' + i] || 0) < t){ cool['gey' + i] = t + 1.2; suono('geyser'); if (!visto.geyser){ visto.geyser = 1; messaggio('Geyser', PER_ID.contatti.hex); } }
      if (Math.random() < 0.5){ casuale(0.06); rv.addScaledVector(b.w, 0.3); emetti(P.x, P.y, P.z, rv.x, rv.y, rv.z, 0.6, 0.006, 0.018, 0.5, 0.85, 0.9, 0.6, 1.2, -1); }
    });
  }
  /* vulcani della lava: le eruzioni spingono via; il suolo scotta */
  if (P.distanceTo(LAVA.c) < LAVA.r * 2.4){
    var tv = api.tempo() * (RIDOTTO ? 0.2 : 1);
    VULC.forEach(function(v, i){
      var st = api.attivitaBocca(tv, MONDI.area.bocche[i]); if (st.a < 0.3) return;
      tmp4.copy(v.b).applyQuaternion(qLava);
      tmp.copy(P).sub(LAVA.c).addScaledVector(tmp4, -LAVA.r * (1 + v.h));
      var h = tmp.dot(tmp4); if (h < -0.04 || h > LAVA.r * 0.75) return;
      var lat = tmp.addScaledVector(tmp4, -h).length(); if (lat > LAVA.r * (0.09 + 0.3 * h / LAVA.r)) return;
      if ((cool['v' + i] || 0) < t){
        cool['v' + i] = t + 1.0; terra = false;
        VEL.addScaledVector(tmp4, 0.9 + 0.5 * st.a).add(casuale(0.35));
        if (!RIDOTTO){ FX.scossa = 0.0035; FX.flash = 0.05; }
        brace(P, 40); suono('eruzione');
        if (!visto.eruz){ visto.eruz = 1; messaggio('Eruzione', PER_ID.area.hex); }
      }
    });
    if (terra && terraC === LAVA){
      caldo += dt;
      if (caldo > 1.4){ caldo = 0; VEL.addScaledVector(terraN, 0.6); terra = false; brace(tmp.copy(P).addScaledVector(terraN, -PIEDI), 22); suono('scotta');
        if (!visto.scotta){ visto.scotta = 1; messaggio('Il suolo scotta', PER_ID.area.hex); } }
    } else caldo = 0;
  }
  /* Bologna, sulla Terra */
  if (P.distanceTo(api.bologna) < 0.075 && !visto.bologna){ visto.bologna = 1; messaggio('Bologna: qui c’è lo studio', '#CDFD67'); suono('bip'); }
  if (P.distanceTo(api.bologna) > 0.25) visto.bologna = 0;
}
function brace(p, n){
  for (var i = 0; i < n; i++){
    casuale(0.4);
    emetti(p.x, p.y, p.z, rv.x, rv.y, rv.z, 0.5 + Math.random() * 0.6, 0.006, 0.0015, 1.6, 0.45 + Math.random() * 0.3, 0.06, 1, 1.4, -1);
  }
}
/* E: interagisci con il mondo vicino */
var azione = null;
function cercaAzione(){
  var best = null, ba = 1e9;
  CORPI.forEach(function(c){ var a = P.distanceTo(c.c) - c.r, lim = c.id === 'centro' ? 0.5 : c.r * 1.05 + 0.1; if (a < lim && a < ba){ ba = a; best = c; } });
  return best;
}
function testoAzione(c){ return c.id === 'centro' ? 'Accendi Nemesi' : c.id === 'area' ? 'Entra nell’area riservata' : 'Apri ' + c.nome; }
function interagisci(){
  if (stato !== 'gioco' || pannello || !azione) return;
  var c = azione;
  if (c.id === 'centro'){ api.impulso(tmp.copy(P).sub(NEMESI.g.position)); suono('onda'); return; }
  if (c.id === 'area'){ esciVerso('area'); return; }
  apriPannello(c.id);
}
function apriPannello(id){
  if (pannello === id) return;
  if (pannello) api.chiudiPannello(pannello);
  pannello = id; rilascia(); hud.pausa(true); suono('apri');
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
  '  .gm-en{ width:58px; } .gm-azione{ bottom:calc(176px + env(safe-area-inset-bottom)); } }',
  '@media (max-height:520px) and (orientation:landscape){ .gm{ --hb:72px; } .gm-azione{ bottom:24px; } .gm-leva{ width:108px; height:108px; } }',
  '@media (prefers-reduced-motion: reduce){ .gm-msg.su{ animation-duration:.01s; opacity:1; transform:translate(-50%, 0); } .gm-fr.pop b{ animation:none; } }'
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
    '<button class="gm-azione" type="button"><kbd>E</kbd><span></span></button>' +
    '<div class="gm-msg" role="status" aria-live="polite"></div>' +
    '<div class="gm-tasti"><span><kbd>Spazio</kbd><em>Propulsori</em></span><span><kbd>W</kbd><kbd>S</kbd><em>Avanti, indietro</em></span><span><kbd>A</kbd><kbd>D</kbd><em>Gira</em></span>' +
      '<span><kbd>⇧</kbd><em>Turbo</em></span><span><kbd>C</kbd><em>Scendi</em></span><span><kbd>E</kbd><em>Interagisci</em></span>' +
      '<span><kbd>Mouse</kbd><em>Visuale</em></span><span><kbd>Esc</kbd><em>Esci</em></span></div>' +
    '<div class="gm-aiuto"><kbd>H</kbd></div>' +
    '<div class="gm-tocco"><div class="gm-leva" aria-label="Direzioni"><i></i></div>' +
      '<div class="gm-pul"><button class="gm-b grande" type="button" data-t="su" aria-label="Propulsori">' + SU_ + '<path d="M12 19V5M5 12l7-7 7 7"/></svg></button>' +
      '<button class="gm-b" type="button" data-t="turbo" aria-label="Turbo">' + SU_ + '<path d="m6 17 5-5-5-5M13 17l5-5-5-5"/></svg></button>' +
      '<button class="gm-b" type="button" data-t="giu" aria-label="Scendi">' + SU_ + '<path d="M12 5v14M5 12l7 7 7-7"/></svg></button></div></div>' +
    '<div class="gm-nome"></div>';
  document.body.appendChild(el);
  var q = function(s){ return el.querySelector(s); };
  var dove = q('.gm-dove'), doveB = dove.querySelector('b'), en = q('.gm-en'), fr = q('.gm-fr'), frB = fr.querySelector('b'), az = q('.gm-azione'), azT = az.querySelector('span');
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
  var miniT = null, ultimoDove = '', ultimoE = -1, ultimoAz = null, nomeT = null, nomeIc = null;
  return {
    el: el,
    su: function(on){ el.classList.toggle('su', on); if (on){ clearTimeout(miniT); tasti.classList.remove('mini'); miniT = setTimeout(function(){ tasti.classList.add('mini'); }, 14000); } },
    pausa: function(on){ el.classList.toggle('pausa', on); },
    tasti: function(){ tasti.classList.toggle('mini'); clearTimeout(miniT); },
    conta: function(){
      var n = presiTutti(); frB.textContent = n; fr.classList.remove('pop'); void fr.offsetWidth; fr.classList.add('pop');
      segni.forEach(function(s){ var k = presiDi(s.c); s.pt.forEach(function(p, i){ p.classList.toggle('on', i < k); }); });
      rico.classList.toggle('su', n >= NF);
    },
    ricomincia: function(on){ rico.classList.toggle('su', on); },
    audio: function(on){ audio.setAttribute('aria-pressed', String(on)); },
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
      /* segni dei mondi */
      var fpx = (H / 2) / Math.tan(camera.fov * Math.PI / 360), m = 46, top = TOCCO ? 112 : 128, bot = TOCCO ? 190 : 70;
      var messi = [];
      segni.forEach(function(sg){
        var c = sg.c, vis = stato === 'gioco' && !pannello;
        tmp.copy(c.c).applyMatrix4(camera.matrixWorldInverse);
        var dist = tmp.length(), dietro = tmp.z > 0, rpx = c.r * fpx / Math.max(dist, 0.01);
        var sc = api.proietta(c.c, {}), x = sc.x, y = sc.y - rpx - 22, fuori = false, ang = 0;
        if (vis && (rpx > H * 0.3 || P.distanceTo(c.c) - c.r < c.r * 0.9)) vis = false;   // ci si è sopra: il nome è già in alto a sinistra
        if (dietro || x < m || x > W - m || y < top || y > H - bot){
          fuori = true;
          var dx = tmp.x, dy = -tmp.y; if (dietro && Math.abs(dx) + Math.abs(dy) < 1e-3) dy = 1;
          var l = Math.hypot(dx, dy) || 1; dx /= l; dy /= l;
          var hx = W / 2 - m, hy = (H - top - bot) / 2, cy = top + hy, k = Math.min(hx / Math.max(Math.abs(dx), 1e-4), hy / Math.max(Math.abs(dy), 1e-4));
          x = W / 2 + dx * k; y = cy + dy * k; ang = Math.atan2(dy, dx) * 180 / Math.PI + 90;
        }
        if (sg.su !== vis){ sg.su = vis; sg.el.classList.toggle('su', vis); }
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
    segniVia: function(){ segni.forEach(function(sg){ sg.su = false; sg.el.classList.remove('su'); }); }
  };
})();
function messaggio(t, col, dur){ hud.messaggio(t, col, dur); }

/* ════════════════════════════ comandi: tastiera, mouse, tocco ════════════════════════════ */
var TASTI = { KeyW: 'ava', ArrowUp: 'ava', KeyS: 'ind', ArrowDown: 'ind', KeyA: 'sx', ArrowLeft: 'sx', KeyD: 'dx', ArrowRight: 'dx',
  Space: 'su', KeyC: 'giu', ControlLeft: 'giu', ShiftLeft: 'turbo', ShiftRight: 'turbo' };
function inCampo(e){ var t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable); }
function tastoGiu(e){
  if (stato === 'spento') return;
  if (e.key === 'Escape'){ e.preventDefault(); if (pannello) chiudiPannello(); else ferma(); return; }
  if (pannello || stato !== 'gioco' || inCampo(e) || e.metaKey || e.ctrlKey && e.code !== 'ControlLeft') return;
  var k = TASTI[e.code];
  if (k){ IN[k] = 1; e.preventDefault(); return; }
  var suTasto = e.target && e.target !== document.body && (e.target.tagName === 'BUTTON' || e.target.tagName === 'A');
  if (e.code === 'Enter' && suTasto) return;   // Invio su un pulsante (switch, audio…) fa il suo lavoro
  if (e.code === 'KeyE' || e.code === 'Enter'){ e.preventDefault(); if (!e.repeat) interagisci(); }
  else if (e.code === 'KeyM'){ attivaAudio(!SALVA.audio); }
  else if (e.code === 'KeyH'){ hud.tasti(); }
}
function tastoSu(e){ var k = TASTI[e.code]; if (k){ IN[k] = 0; if (stato === 'gioco') e.preventDefault(); } }
function rilascia(){ Object.keys(IN).forEach(function(k){ IN[k] = 0; }); trascina = null; levaFine(); hud.el.querySelectorAll('.gm-b.on').forEach(function(b){ b.classList.remove('on'); }); }
addEventListener('keydown', tastoGiu, true);
addEventListener('keyup', tastoSu, true);
addEventListener('blur', function(){ rilascia(); });
document.addEventListener('visibilitychange', function(){ if (document.hidden){ rilascia(); if (AU.ctx && AU.ctx.state === 'running') AU.ctx.suspend(); } else if (AU.ctx && stato !== 'spento' && SALVA.audio) AU.ctx.resume(); });
/* visuale: trascinando sulla scena (mouse o dito), rotella per avvicinarla */
canvas.addEventListener('pointerdown', function(e){
  if (stato !== 'gioco' || pannello || trascina) return;
  trascina = { id: e.pointerId, x: e.clientX, y: e.clientY };
  try { canvas.setPointerCapture(e.pointerId); } catch (er){}
  canvas.style.cursor = 'grabbing';
});
canvas.addEventListener('pointermove', function(e){
  if (!trascina || e.pointerId !== trascina.id) return;
  var dx = e.clientX - trascina.x, dy = e.clientY - trascina.y; trascina.x = e.clientX; trascina.y = e.clientY;
  var k = TOCCO ? 0.0075 : 0.0055;
  CF.applyAxisAngle(SU, -dx * k); PITCH = clamp(PITCH - dy * k * 0.8, -1.3, 0.75); ultimoTrascina = orologio;
});
function fineTrascina(e){ if (trascina && (!e || e.pointerId === trascina.id)){ trascina = null; ultimoTrascina = orologio; canvas.style.cursor = stato === 'gioco' ? 'grab' : ''; } }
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

/* ════════════════════════════ suoni (Web Audio, fatti al momento) ════════════════════════════ */
var AU = { ctx: null };
function avviaAudio(){
  if (AU.ctx){ if (AU.ctx.state !== 'running' && SALVA.audio) AU.ctx.resume(); return; }
  var C = window.AudioContext || window.webkitAudioContext; if (!C) return;
  try { AU.ctx = new C(); } catch (e){ return; }
  var ctx = AU.ctx;
  AU.master = ctx.createGain(); AU.master.gain.value = SALVA.audio ? 0.5 : 0; AU.master.connect(ctx.destination);
  var buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), dat = buf.getChannelData(0), ult = 0;
  for (var i = 0; i < dat.length; i++){ var w = Math.random() * 2 - 1; ult = (ult + 0.02 * w) / 1.02; dat[i] = w * 0.6 + ult * 3.2; }
  AU.rumore = buf;
  function anello(tipo, f, q){ var s = ctx.createBufferSource(); s.buffer = buf; s.loop = true; var fl = ctx.createBiquadFilter(); fl.type = tipo; fl.frequency.value = f; fl.Q.value = q; var g = ctx.createGain(); g.gain.value = 0; s.connect(fl); fl.connect(g); g.connect(AU.master); s.start(0, Math.random() * 2); return { f: fl, g: g }; }
  AU.sibilo = anello('bandpass', 700, 0.8); AU.rombo = anello('lowpass', 150, 0.7); AU.vento = anello('highpass', 1400, 0.5);
}
function attivaAudio(on){
  SALVA.audio = on; salva(); hud.audio(on);
  if (on) avviaAudio();
  if (AU.ctx){ AU.master.gain.setTargetAtTime(on ? 0.5 : 0, AU.ctx.currentTime, 0.05); if (on && AU.ctx.state !== 'running') AU.ctx.resume(); }
}
function suoniContinui(){
  if (!AU.ctx || AU.ctx.state !== 'running') return;
  var t = AU.ctx.currentTime, k = PIL.root.visible ? spintaK : 0, v = VEL.length(), att = stato === 'gioco' && !pannello ? 1 : stato === 'entrata' ? 0.8 : 0.25;
  AU.sibilo.g.gain.setTargetAtTime(k * 0.13 * att * (1 + turboK * 0.6), t, 0.05);
  AU.sibilo.f.frequency.setTargetAtTime(480 + k * 650 + v * 260 + turboK * 500, t, 0.08);
  AU.rombo.g.gain.setTargetAtTime(k * 0.55 * att, t, 0.07);
  AU.vento.g.gain.setTargetAtTime(Math.min(1, v / 2.6) * 0.06 * att * (1 - wP * 0.5), t, 0.2);
}
function nota(f, dur, tipo, vol, rit, scivola){
  if (!AU.ctx || AU.ctx.state !== 'running') return;
  var ctx = AU.ctx, t = ctx.currentTime + (rit || 0), o = ctx.createOscillator(), g = ctx.createGain();
  o.type = tipo || 'sine'; o.frequency.setValueAtTime(f, t); if (scivola) o.frequency.exponentialRampToValueAtTime(scivola, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(AU.master); o.start(t); o.stop(t + dur + 0.05);
}
function soffio(dur, f0, f1, vol, tipo, rit){
  if (!AU.ctx || AU.ctx.state !== 'running') return;
  var ctx = AU.ctx, t = ctx.currentTime + (rit || 0), s = ctx.createBufferSource(), fl = ctx.createBiquadFilter(), g = ctx.createGain();
  s.buffer = AU.rumore; fl.type = tipo || 'bandpass'; fl.Q.value = 0.9; fl.frequency.setValueAtTime(f0, t); fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(fl); fl.connect(g); g.connect(AU.master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
function suono(n, x){
  switch (n){
    case 'frammento': nota(1318.5, 0.35, 'sine', 0.16); nota(1975.5, 0.5, 'sine', 0.12, 0.07); nota(2637, 0.6, 'triangle', 0.05, 0.12); break;
    case 'mondo': [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function(f, i){ nota(f, 0.9, 'triangle', 0.08, i * 0.08); }); soffio(1.2, 400, 4000, 0.06); break;
    case 'finale': [392, 523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98].forEach(function(f, i){ nota(f, 1.4, 'triangle', 0.08, i * 0.11); nota(f * 2, 0.8, 'sine', 0.03, i * 0.11 + 0.05); }); break;
    case 'anello': soffio(0.6, 300, 3000, 0.16); nota(880, 0.4, 'sine', 0.08, 0, 1760); break;
    case 'anelli': for (var i = 0; i < 6; i++) nota(2000 + Math.random() * 2500, 0.25, 'sine', 0.035, i * 0.04); break;
    case 'tocco': nota(320, 0.22, 'square', 0.05, 0, 180); nota(1200, 0.2, 'sine', 0.05, 0.02); break;
    case 'geyser': soffio(0.9, 2500, 600, 0.14, 'highpass'); break;
    case 'eruzione': soffio(1.1, 220, 60, 0.4, 'lowpass'); nota(70, 0.8, 'sine', 0.3, 0, 40); break;
    case 'scotta': soffio(0.4, 3000, 1200, 0.1, 'highpass'); nota(160, 0.25, 'sawtooth', 0.04, 0, 90); break;
    case 'impatto': nota(90, 0.3, 'sine', 0.2 + (x || 0) * 0.25, 0, 45); soffio(0.25, 900, 200, 0.08 + (x || 0) * 0.1, 'lowpass'); break;
    case 'decollo': soffio(0.5, 200, 1400, 0.1); break;
    case 'onda': nota(220, 1.4, 'sine', 0.15, 0, 440); soffio(1.4, 200, 2400, 0.06); break;
    case 'bip': nota(988, 0.15, 'sine', 0.1); nota(1318.5, 0.25, 'sine', 0.1, 0.12); break;
    case 'apri': nota(660, 0.16, 'sine', 0.08); nota(990, 0.2, 'sine', 0.07, 0.07); break;
    case 'chiudi': nota(990, 0.14, 'sine', 0.06); nota(660, 0.18, 'sine', 0.06, 0.06); break;
    case 'accendi': soffio(1.4, 120, 2600, 0.14); nota(110, 1.2, 'sine', 0.14, 0.2, 220); nota(1318.5, 0.5, 'sine', 0.05, 0.9); break;
    case 'spegni': soffio(0.9, 2400, 120, 0.12); nota(330, 0.8, 'sine', 0.08, 0, 110); break;
  }
}

/* ════════════════════════════ entrata e uscita ════════════════════════════ */
var PROP_ENTRATA = { k: 0 }, SU0 = new V3(0, 1, 0);
function mostraPilota(on){
  PIL.root.visible = on; particelle.visible = on; cristalli.visible = on; colonne.visible = on;
  if (!on){ svuotaParticelle(); PIL.prop.forEach(function(p){ p.est.visible = p.nuc.visible = false; }); }
}
function scan(da, a, dur, poi){
  uPil.uScanOn.value = 1;
  var T = { h: da };
  return gsap.to(T, { h: a, duration: dur, ease: 'power1.inOut', onUpdate: function(){ uPil.uScanH.value = T.h; },
    onComplete: function(){ if (a > HP) uPil.uScanOn.value = 0; if (poi) poi(); } });
}
function aggiornaScan(){ uPil.uScanO.value.copy(P).addScaledVector(tmp.set(0, 1, 0).applyQuaternion(QB), -PIEDI - 0.002); uPil.uScanU.value.set(0, 1, 0).applyQuaternion(QB); }
function avvia(){
  if (stato !== 'spento' || !api.pronto() || !PIL.pronto) return false;
  api.modoGioco(true);
  stato = 'entrata'; pannello = null; rilascia(); visto = {}; cool = {}; camPronta = false;
  avviaAudio(); if (AU.ctx && SALVA.audio && AU.ctx.state !== 'running') AU.ctx.resume();
  try { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); } catch (e){}
  leggiAnelli();
  /* il pilota compare sopra Nemesi, dalla parte della camera, e guarda oltre il mondo */
  var dirCam = tmp.copy(CAM.pos).sub(NEMESI.g.position).normalize();
  SU.set(0, 1, 0).addScaledVector(dirCam, 0.55).normalize();
  P.copy(NEMESI.g.position).addScaledVector(SU, R0 + PIEDI + 0.14);
  VEL.set(0, 0, 0); terra = false; voloK = 0; turboK = 0; spintaK = 0; energia = 1; sospeso = 4; atterraK = 0; rollK = 0;
  H.copy(dirCam).negate().addScaledVector(SU, -tmp2.copy(dirCam).negate().dot(SU)).normalize();
  CF.copy(H); PITCH = -0.3; DIST = distGioco();
  axX.crossVectors(SU, H); mB.makeBasis(axX, SU, H); QB.setFromRotationMatrix(mB);
  PIL.root.position.copy(P); PIL.root.quaternion.copy(QB); PIL.root.updateMatrixWorld(true);
  posa(0.016); mostraPilota(true); aggiornaScan(); uPil.uScanOn.value = 1; uPil.uScanH.value = -0.004; uPil.uLuce.value = 1;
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
  tlEntrata.add(scan(-0.004, HP * 1.15, 1.0), 0.55);
  tlEntrata.to(PROP_ENTRATA, { k: 0.75, duration: 0.35, ease: 'power2.out' }, 1.35);
  tlEntrata.to(FX, { flash: 0, duration: 0.6, ease: 'power2.in' }, 0.62);
  return true;
}
/* uscita: il pilota si spegne (la linea di luce lo percorre dall'alto) e la camera torna a vedere tutto il sistema */
function ferma(poi){
  if (stato === 'spento' || stato === 'uscita') return;
  if (tlEntrata){ tlEntrata.kill(); tlEntrata = null; }
  if (pannello){ api.chiudiPannello(pannello); pannello = null; }
  stato = 'uscita'; rilascia(); hud.su(false); hud.pausa(false); hud.segniVia(); canvas.style.cursor = '';
  suono('spegni'); FX.sfoca = 0; FX.pulv = 0;
  var da = { pos: CAM.pos.clone(), tgt: CAM.tgt.clone(), fov: CAM.fov, oy: CAM.oy, cu: CU.clone() }, fin = api.posaCentro();
  aggiornaScan();
  var finisci = function(){
    tlUscita = null; mostraPilota(false); stato = 'spento';
    ANELLI.forEach(function(a){ a.g.u.uLuce.value = a.base; });
    api.ICONE.forEach(function(ic){ ic.giro = 0; ic.giroV = 0; ic.lampo = 0; });
    api.modoGioco(false);
    CAM.pos.copy(fin.pos); CAM.tgt.copy(fin.tgt); CAM.fov = fin.fov; CAM.ox = 0; CAM.oy = 0;
    if (AU.ctx){ var a = AU.ctx; setTimeout(function(){ if (stato === 'spento' && a.state === 'running') a.suspend(); }, 1200); }
    if (poi) poi(); else api.riaccendiLinee();
  };
  if (RIDOTTO){ finisci(); return; }
  var T = { k: 0 };
  tlUscita = gsap.timeline({ onComplete: finisci });
  tlUscita.add(scan(HP * 1.15, -0.004, 0.55), 0);
  tlUscita.to(T, { k: 1, duration: 1.8, ease: 'power3.inOut', onUpdate: function(){
    var k = T.k;
    CAM.pos.lerpVectors(da.pos, fin.pos, k); CAM.tgt.lerpVectors(da.tgt, fin.tgt, k); CAM.fov = mix(da.fov, fin.fov, k); CAM.ox = 0; CAM.oy = mix(da.oy, 0, k);
    CU.copy(da.cu).lerp(SU0, k).normalize();
  } }, 0.15);
}
/* uscita verso un'altra pagina (l'area riservata): il pilota si spegne, la camera si raddrizza dov'è, poi il viaggio di mondi.js */
function esciVerso(id){
  if (stato !== 'gioco') return;
  stato = 'uscita'; rilascia(); hud.su(false); hud.segniVia(); canvas.style.cursor = ''; suono('spegni');
  aggiornaScan();
  var cu = CU.clone(), T = { k: 0 };
  tlUscita = gsap.timeline({ onComplete: function(){
    tlUscita = null; mostraPilota(false); stato = 'spento'; api.modoGioco(false); api.vai(id);
  } });
  tlUscita.add(scan(HP * 1.15, -0.004, 0.45), 0);
  tlUscita.to(T, { k: 1, duration: 0.6, ease: 'power2.inOut', onUpdate: function(){ CU.copy(cu).lerp(SU0, T.k).normalize(); } }, 0);
}

/* ════════════════════════════ il ciclo ════════════════════════════ */
function passo(dt){
  if (stato === 'spento' || !PIL.pronto) return;
  orologio += dt;
  if (LAVA.gira){ LAVA.gira.getWorldQuaternion(qLava); qLavaInv.copy(qLava).invert(); }
  leggiPad(dt);
  if (stato === 'gioco' && !pannello) fisica(dt);
  if (stato === 'gioco' && !pannello) azione = cercaAzione(); else azione = null;
  orienta(dt);
  posa(dt);
  PIL.root.position.copy(P); PIL.root.quaternion.copy(QB); PIL.root.updateMatrixWorld(true);
  if (uPil.uScanOn.value > 0.5) aggiornaScan();
  if (stato === 'gioco') telecamera(dt);
  propulsori(dt);
  aggiornaParticelle(dt);
  aggiornaFrammenti(dt);
  if (stato === 'gioco') interazioni(dt);
  superficie();
  suoniContinui();
}
function dopo(){
  if (stato === 'spento') return;
  hud.aggiorna();
}

/* ════════════════════════════ caricamento ════════════════════════════ */
var pronto = fetch('mondi/pilota.bin?v=1').then(function(r){ if (!r.ok) throw new Error('pilota.bin ' + r.status); return r.arrayBuffer(); })
  .then(function(buf){
    costruisci(leggiModello(buf));
    /* compila gli shader prima di mostrarli (niente scatto alla prima accensione) */
    PIL.root.visible = true; particelle.visible = true; cristalli.visible = true; colonne.visible = true;
    PIL.prop.forEach(function(p){ p.est.visible = p.nuc.visible = true; });
    try { api.renderer.compile(scene, camera); } catch (e){}
    mostraPilota(false);
  });

/* prove: window.__gioco */
window.__gioco = {
  stato: function(){ return { stato: stato, pannello: pannello, pos: P.toArray().map(function(x){ return +x.toFixed(3); }), vel: +VEL.length().toFixed(3), terra: terra,
    corpo: corpo && corpo.id, vicino: vicino().c.id, quota: +vicino().alt.toFixed(3), energia: +energia.toFixed(2), frammenti: presiTutti() + '/' + NF, azione: azione && azione.id }; },
  /* porta il pilota vicino a un mondo (quota sopra la superficie), con la camera dietro */
  vai: function(id, quota, alto){
    var c = PER_ID[id]; if (!c) return false;
    var n = (alto ? new V3().fromArray(alto) : tmp.copy(CAM.pos).sub(c.c)).normalize();
    P.copy(c.c).addScaledVector(n, suoloDi(c, n) + PIEDI + (quota === undefined ? 0.15 : quota)); VEL.set(0, 0, 0); SU.copy(n); terra = false;
    H.set(0, 1, 0).addScaledVector(SU, -SU.y); if (H.lengthSq() < 1e-4) H.set(1, 0, 0).addScaledVector(SU, -SU.x); H.normalize();
    CF.copy(H); camPronta = false; sospeso = 3; return true;
  },
  tasto: function(nome, v){ IN[nome] = v ? 1 : 0; return true; },
  /* mette il pilota in un punto preciso (con una velocità), per provare anelli, icone, geyser e vulcani */
  punto: function(p, v){ P.fromArray(p); VEL.fromArray(v || [0, 0, 0]); terra = false; sospeso = 0; camPronta = false; return true; },
  icona: function(i){ var ic = api.ICONE[i || 0]; return ic ? ic.o.position.toArray() : null; },
  anello: function(i){ var a = ANELLI[i || 0]; tmp.set(1, 0, 0).cross(a.n).normalize(); return tmp.multiplyScalar(a.R).add(NEMESI.g.position).toArray(); },
  visuale: function(pitch, dist, giro){ if (pitch !== undefined) PITCH = pitch; if (dist) DIST = dist; if (giro) CF.applyAxisAngle(SU, giro); camPronta = false; return true; },
  prendi: function(n){ FRAMMENTI.filter(function(f){ return !f.preso; }).slice(0, n || 1).forEach(prendi); return presiTutti(); },
  ricomincia: ricomincia,
  frammenti: function(){ return FRAMMENTI.map(function(f){ return [f.id, f.preso, f.w.toArray().map(function(x){ return +x.toFixed(3); })]; }); },
  vicino: function(){ return cercaAzione() && cercaAzione().id; },
  interagisci: interagisci
};

return {
  pronto: pronto,
  avvia: avvia,
  ferma: function(){ ferma(); },
  attivo: function(){ return stato !== 'spento'; },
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
