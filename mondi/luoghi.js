/* Luoghi da scoprire nel Game Mode (dalla 4.99): per ora i quattro monumenti nel canyon di Portfolio, uno per ogni lavoro.
   Si carica con mondi/gioco.js e mondi/terreno.js, solo sul computer. Nessun modello da scaricare: i monumenti nascono qui da pezzi semplici
   (scatole, torniti, tubi, sagome) uniti in una geometria sola per monumento, con un programma unico per tutti.
   - Misure: 1 = altezza del pilota al suolo (UN = 0,01 della scena). y = alto, z = verso chi arriva seguendo il canyon dall'inizio.
   - Ogni pezzo lascia anche una forma semplice (Forme): la stessa distanza serve a non far passare il pilota, a fermare il laser,
     ad accorciare la camera, all'ombra sul pilota e all'occlusione scritta nei vertici.
   - Nome, testo, foto e indirizzo si leggono dalle schede del Portfolio in pagina: l'area riservata li cambia e qui cambiano da soli. */
(function(){
'use strict';
window.LuoghiNemesi = function(api, gi){
var THREE = api.THREE, V3 = THREE.Vector3, M4 = THREE.Matrix4, R = api.renderer, TERR = gi.TERR, C = gi.corpo, SOLE = api.SOLE, RIDOTTO = api.RIDOTTO;
if (!TERR || !TERR.canyon) return null;
var UN = 0.01, PI = Math.PI, PI2 = PI * 2, ALTO_B = 0.30, RB = 3.3;   // piano e raggio del basamento
function U(v){ return { value: v }; }
function clamp(x, a, b){ return x < a ? a : x > b ? b : x; }
function ss(a, b, x){ var t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }

/* ════════════════════════════ i lavori, letti dalla pagina ════════════════════════════ */
function leggiLavori(){
  return [].map.call(document.querySelectorAll('#p-portfolio .lavoro'), function(li){
    var a = li.querySelector('a'), im = li.querySelector('img'), t = function(s){ var e = li.querySelector(s); return e ? e.textContent.replace(/\s+/g, ' ').trim() : ''; };
    return { slot: im ? im.getAttribute('data-slot') : '', url: a && /^https?:/.test(a.href) ? a.href : '', foto: im ? im.src : '', num: t('.num'), nome: t('.nome'), desc: t('.desc') };
  });
}

/* ════════════════════════════ materiali ════════════════════════════
   c = colore (luce lineare), ru = ruvido, me = metallo, lu = luce propria, ti = tipo (vedi FS_MON) */
var MAT = {
  pietra:   { c: [0.060, 0.050, 0.047], ru: 0.72, me: 0, lu: 0, ti: 1 },
  acciaio:  { c: [0.60, 0.61, 0.64], ru: 0.24, me: 1, lu: 0, ti: 6 },
  scuro:    { c: [0.090, 0.092, 0.100], ru: 0.36, me: 1, lu: 0, ti: 6 },
  ottone:   { c: [0.83, 0.56, 0.22], ru: 0.24, me: 1, lu: 0, ti: 6 },
  oro:      { c: [1.00, 0.70, 0.29], ru: 0.13, me: 1, lu: 0, ti: 10 },
  smalto:   { c: [0.012, 0.012, 0.014], ru: 0.16, me: 0, lu: 0, ti: 0 },
  gomma:    { c: [0.016, 0.016, 0.018], ru: 0.62, me: 0, lu: 0, ti: 0 },
  filo:     { c: [0.52, 0.012, 0.018], ru: 0.34, me: 0.35, lu: 0.10, ti: 0 },
  inchiostro:{ c: [0.003, 0.003, 0.004], ru: 0.05, me: 0, lu: 0, ti: 3 },
  pelle:    { c: [0.52, 0.45, 0.36], ru: 0.55, me: 0, lu: 0, ti: 2 },
  carta:    { c: [0.80, 0.76, 0.68], ru: 0.80, me: 0, lu: 0, ti: 0 },
  foto:     { c: [0.80, 0.76, 0.68], ru: 0.34, me: 0, lu: 0, ti: 4 },
  corazza:  { c: [0.088, 0.094, 0.076], ru: 0.52, me: 0, lu: 0, ti: 7 },
  corazza2: { c: [0.170, 0.165, 0.145], ru: 0.50, me: 0, lu: 0, ti: 7 },
  bianco:   { c: [0.80, 0.81, 0.82], ru: 0.20, me: 0, lu: 0, ti: 0 },
  nuvola:   { c: [0.78, 0.79, 0.80], ru: 0.90, me: 0, lu: 0, ti: 1 },
  vetro:    { c: [0.006, 0.010, 0.013], ru: 0.05, me: 0, lu: 0, ti: 8 },
  schermo:  { c: [1, 1, 1], ru: 0.18, me: 0, lu: 0, ti: 9 }
};
function lume(col, lu){ return { c: col, ru: 0.4, me: 0, lu: lu, ti: 0 }; }

/* ════════════════════════════ forme semplici: distanza da un punto ════════════════════════════ */
function Forme(){ this.l = []; }
Forme.prototype.metti = function(k, m, a, b, c, r){   // k: 0 scatola (mezze misure), 1 cilindro in piedi (raggio, mezza altezza), 2 capsula (due estremi), 3 anello (raggi)
  var o = { k: k, a: a, b: b, c: c, r: r || 0, i: m ? new M4().copy(m).invert().elements : null, x: 0, y: 0, z: 0, R: 0 }, v = new V3();
  if (k === 2){ v.copy(a).add(b).multiplyScalar(0.5); o.R = a.distanceTo(b) / 2 + r; } else { v.setFromMatrixPosition(m); o.R = k === 0 ? Math.hypot(a, b, c) + o.r : k === 1 ? Math.hypot(a, b) : a + b; }
  o.x = v.x; o.y = v.y; o.z = v.z; this.l.push(o);
};
/* distanza dal pezzo più vicino, contando solo quelli più vicini di max */
Forme.prototype.dist = function(x, y, z, max){
  for (var i = 0, l = this.l; i < l.length; i++){
    var o = l[i], dx = x - o.x, dy = y - o.y, dz = z - o.z, q = max + o.R, d; if (dx * dx + dy * dy + dz * dz > q * q) continue;
    if (o.k === 2){ var ax = o.a.x, ay = o.a.y, az = o.a.z, bx = o.b.x - ax, by = o.b.y - ay, bz = o.b.z - az, px = x - ax, py = y - ay, pz = z - az, t = clamp((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz + 1e-9), 0, 1); d = Math.hypot(px - bx * t, py - by * t, pz - bz * t) - o.r; }
    else { var e = o.i, u = e[0] * x + e[4] * y + e[8] * z + e[12], v = e[1] * x + e[5] * y + e[9] * z + e[13], w = e[2] * x + e[6] * y + e[10] * z + e[14];
      if (o.k === 0){ var gx = Math.abs(u) - o.a, gy = Math.abs(v) - o.b, gz = Math.abs(w) - o.c; d = Math.hypot(Math.max(gx, 0), Math.max(gy, 0), Math.max(gz, 0)) + Math.min(Math.max(gx, gy, gz), 0) - o.r; }
      else if (o.k === 1){ var hr = Math.hypot(u, w) - o.a, hy = Math.abs(v) - o.b; d = Math.hypot(Math.max(hr, 0), Math.max(hy, 0)) + Math.min(Math.max(hr, hy), 0); }
      else d = Math.hypot(Math.hypot(u, v) - o.a, w) - o.b; }
    if (d < max) max = d;
  }
  return max;
};

/* ════════════════════════════ costruttore: unisce i pezzi in una geometria ════════════════════════════ */
function Opera(){ this.p = []; this.n = []; this.c = []; this.m = []; this.t = []; this.ix = []; this.forme = new Forme(); this.base = new M4(); this.parte = 0; }
var mE = new THREE.Euler(), mQ = new THREE.Quaternion(), mS = new V3(1, 1, 1), vA = new V3(), vB = new V3(), vC = new V3();
function matrice(T){ T = T || {}; return new M4().compose(new V3().fromArray(T.p || [0, 0, 0]), T.q ? T.q.clone() : new THREE.Quaternion().setFromEuler(new THREE.Euler().fromArray((T.r || [0, 0, 0]).concat(T.o || 'XYZ'))), new V3(1, 1, 1)); }
Opera.prototype = {
  /* tutto quello che si aggiunge dentro fn sta nel riferimento T */
  dentro: function(T, fn){ var prima = this.base; this.base = prima.clone().multiply(matrice(T)); fn.call(this); this.base = prima; return this; },
  mobile: function(fn){ this.parte = 1; fn.call(this); this.parte = 0; return this; },
  mette: function(g, T, mat, uv, scelta){
    var m = this.base.clone().multiply(T instanceof M4 ? T : matrice(T)), P = g.attributes.position, N = g.attributes.normal, n0 = this.p.length / 3, i, a;
    for (i = 0; i < P.count; i++){
      vA.fromBufferAttribute(P, i).applyMatrix4(m); vB.fromBufferAttribute(N, i); a = scelta ? scelta(vB, i) || mat : mat; vB.transformDirection(m);
      this.p.push(vA.x, vA.y, vA.z); this.n.push(vB.x, vB.y, vB.z); this.c.push(a.c[0], a.c[1], a.c[2], 1); this.m.push(a.ru, a.me, a.lu, a.ti); this.t.push(uv ? uv[i * 2] : 0, uv ? uv[i * 2 + 1] : 0, this.parte);
    }
    if (g.index) for (i = 0; i < g.index.count; i++) this.ix.push(n0 + g.index.getX(i)); else for (i = 0; i < P.count; i++) this.ix.push(n0 + i);
    g.dispose(); return m;
  },
  /* scatola con gli spigoli arrotondati, centrata; r = raggio dello spigolo, s = quanto è liscio lo spigolo */
  scatola: function(w, h, d, r, T, mat, op){
    op = op || {}; var s = (op.s || 1) * 2 + 1, g = new THREE.BoxGeometry(1, 1, 1, s, s, s), P = g.attributes.position, N = g.attributes.normal, me = 0.5 / s, x = w / 2 - r, y = h / 2 - r, z = d / 2 - r;
    for (var i = 0; i < P.count; i++){ vA.fromBufferAttribute(P, i); vB.set(vA.x - Math.sign(vA.x) * me, vA.y - Math.sign(vA.y) * me, vA.z - Math.sign(vA.z) * me).normalize();
      P.setXYZ(i, x * Math.sign(vA.x) + vB.x * r, y * Math.sign(vA.y) + vB.y * r, z * Math.sign(vA.z) + vB.z * r); N.setXYZ(i, vB.x, vB.y, vB.z); }
    var m = this.mette(g, T, mat, null, op.scelta); if (!op.vuota) this.forme.metti(0, m, x, y, z, r); return this;
  },
  /* trave fra due punti (scatola allungata) */
  trave: function(A, B, w, d, r, mat, op){
    vA.fromArray(A); vB.fromArray(B); var l = vA.distanceTo(vB), y = vB.clone().sub(vA).normalize(), x = new V3(1, 0, 0), z = x.clone().cross(y).normalize(); if (z.lengthSq() < 0.5) z.set(0, 0, 1); x.crossVectors(y, z);
    var m = new M4().makeBasis(x, y, z).setPosition(vA.add(vB).multiplyScalar(0.5)); return this.scatola(w, l, d, r, m, mat, op);
  },
  asta: function(A, B, r0, r1, mat, seg){ vA.fromArray(A); vB.fromArray(B); var l = vA.distanceTo(vB), q = new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), vB.clone().sub(vA).normalize()); return this.cilindro(r0, r1, l, { p: A, q: q }, mat, { seg: seg || 14, b: Math.min(r0, r1) * 0.12 }); },
  /* tornito intorno a y: prof = [raggio, y] dal basso in alto; gli spigoli sotto i 35 gradi sono lisci */
  tornito: function(prof, T, mat, op){
    op = op || {}; var seg = op.seg || 40, n = prof.length, no = [], p = [], q = [], ix = [], i, j, k, mr = 0, y0 = 1e9, y1 = -1e9;
    for (i = 0; i < n - 1; i++){ var dr = prof[i + 1][0] - prof[i][0], dy = prof[i + 1][1] - prof[i][1], l = Math.hypot(dr, dy) || 1; no.push([dy / l, -dr / l]); }
    prof.forEach(function(a){ mr = Math.max(mr, a[0]); y0 = Math.min(y0, a[1]); y1 = Math.max(y1, a[1]); });
    for (i = 0; i < n - 1; i++){
      var a0 = no[i], a1 = no[i]; if (i && no[i - 1][0] * a0[0] + no[i - 1][1] * a0[1] > 0.82) a0 = [a0[0] + no[i - 1][0], a0[1] + no[i - 1][1]]; if (i < n - 2 && no[i + 1][0] * a1[0] + no[i + 1][1] * a1[1] > 0.82) a1 = [a1[0] + no[i + 1][0], a1[1] + no[i + 1][1]];
      k = p.length / 3;
      for (j = 0; j <= seg; j++){ var t = j / seg * PI2, co = Math.cos(t), si = Math.sin(t); [[prof[i], a0], [prof[i + 1], a1]].forEach(function(e){ var le = Math.hypot(e[1][0], e[1][1]); p.push(e[0][0] * co, e[0][1], e[0][0] * si); q.push(e[1][0] / le * co, e[1][1] / le, e[1][0] / le * si); }); }
      for (j = 0; j < seg; j++){ var b = k + j * 2; if (prof[i][0] > 1e-5) ix.push(b, b + 1, b + 2); if (prof[i + 1][0] > 1e-5) ix.push(b + 1, b + 3, b + 2); }
    }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(ix);
    var m = this.mette(g, T, mat); if (!op.vuota) this.forme.metti(1, m.multiply(new M4().makeTranslation(0, (y0 + y1) / 2, 0)), mr, (y1 - y0) / 2); return this;
  },
  /* cilindro (o cono) in piedi sul punto di partenza, con lo smusso b */
  cilindro: function(r0, r1, h, T, mat, op){ op = op || {}; var b = op.b === undefined ? 0.02 : op.b; return this.tornito([[0, 0], [r0 - b, 0], [r0, b], [r1, h - b], [r1 - b, h], [0, h]], T, mat, op); },
  /* tubo lungo una curva; r = raggio o funzione(0..1) */
  tubo: function(punti, r, mat, op){
    op = op || {}; var cu = new THREE.CatmullRomCurve3(punti.map(function(a){ return new V3().fromArray(a); }), !!op.chiuso), n = op.seg || 40, l = op.lati || 12, f = cu.computeFrenetFrames(n, !!op.chiuso), p = [], q = [], ix = [], pr = null, self = this;
    for (var i = 0; i <= n; i++){ var c = cu.getPointAt(i / n), ra = typeof r === 'function' ? r(i / n) : r; for (var j = 0; j <= l; j++){ var t = j / l * PI2; vC.copy(f.normals[i]).multiplyScalar(-Math.cos(t)).addScaledVector(f.binormals[i], Math.sin(t)); q.push(vC.x, vC.y, vC.z); p.push(c.x + vC.x * ra, c.y + vC.y * ra, c.z + vC.z * ra); }
      if (i % 4 === 0){ var w = c.clone().applyMatrix4(self.base); if (pr && !op.vuota) self.forme.metti(2, null, pr, w, 0, ra); pr = w; } }
    for (i = 0; i < n; i++) for (j = 0; j < l; j++){ var a = i * (l + 1) + j, b = a + l + 1; ix.push(a, b, a + 1, b, b + 1, a + 1); }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(ix); this.mette(g, null, mat); return this;
  },
  anello: function(ra, r, T, mat, op){ op = op || {}; var m = this.mette(new THREE.TorusGeometry(ra, r, op.lati || 14, op.seg || 72, op.arco || PI2), T, mat); if (!op.vuota) this.forme.metti(3, m, ra, r); return this; },
  /* sagoma disegnata in xy e tirata in z (centrata), con lo smusso b */
  sagoma: function(pt, d, b, T, mat, op){
    op = op || {}; var s = new THREE.Shape(pt.map(function(a){ return new THREE.Vector2(a[0], a[1]); })), g = new THREE.ExtrudeGeometry(s, { depth: Math.max(d - 2 * b, 1e-3), bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: op.s || 1, steps: 1 }); g.translate(0, 0, -Math.max(d - 2 * b, 1e-3) / 2);
    var m = this.mette(g, T, mat), x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; pt.forEach(function(a){ x0 = Math.min(x0, a[0]); x1 = Math.max(x1, a[0]); y0 = Math.min(y0, a[1]); y1 = Math.max(y1, a[1]); });
    if (!op.vuota) this.forme.metti(0, m.multiply(new M4().makeTranslation((x0 + x1) / 2, (y0 + y1) / 2, 0)), (x1 - x0) / 2 * 0.86, (y1 - y0) / 2 * 0.86, d / 2 * 0.9, 0); return this;
  },
  /* fusoliera: sezioni [z, y, mezza larghezza, mezza altezza, squadratura] */
  fuso: function(se, T, mat, op){
    op = op || {}; var l = op.lati || 28, p = [], ix = [], i, j, self = this, m0, n = se.length;
    se.forEach(function(a){ var e = 2 / (a[4] || 2.2); for (j = 0; j < l; j++){ var t = j / l * PI2, co = Math.cos(t), si = Math.sin(t); p.push(Math.sign(co) * Math.pow(Math.abs(co), e) * a[2], a[1] + Math.sign(si) * Math.pow(Math.abs(si), e) * a[3], a[0]); } });
    for (i = 0; i < n - 1; i++) for (j = 0; j < l; j++){ var a = i * l + j, b = i * l + (j + 1) % l, c = a + l, d = b + l; ix.push(a, c, b, b, c, d); }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); if (se[0][0] < se[n - 1][0]) g.index.array.reverse(); g.computeVertexNormals(); m0 = this.mette(g, T, mat);
    if (!op.vuota) for (i = 0; i < n - 1; i++){ vA.set(0, se[i][1], se[i][0]).applyMatrix4(m0); vB.set(0, se[i + 1][1], se[i + 1][0]).applyMatrix4(m0); self.forme.metti(2, null, vA.clone(), vB.clone(), 0, Math.min(se[i][2] + se[i + 1][2], se[i][3] + se[i + 1][3]) / 2); }
    return this;
  },
  /* foglio curvo: x da x0 a x1, y da 0 ad alto, z = curva(t); uv[4] = angoli della foto (u0, u1, v0, v1) */
  foglio: function(x0, x1, alto, curva, T, mat, uv, seg){
    seg = seg || 28; var p = [], q = [], t2 = [], ix = [], ver = x1 > x0 ? 1 : -1;
    for (var i = 0; i <= seg; i++){ var t = i / seg, x = x0 + (x1 - x0) * t, z = curva(t), e = 0.01, dz = (curva(Math.min(1, t + e)) - curva(Math.max(0, t - e))) / ((Math.min(1, t + e) - Math.max(0, t - e)) * (x1 - x0)), l = Math.hypot(1, dz);
      for (var j = 0; j < 2; j++){ p.push(x, j * alto, z); q.push(-dz / l, 0, 1 / l); t2.push(uv ? uv[0] + (uv[1] - uv[0]) * t : 0, uv ? uv[2] + (uv[3] - uv[2]) * j : 0); } }
    for (i = 0; i < seg; i++){ var a = i * 2; if (ver > 0) ix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); else ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(q, 3)); g.setIndex(ix); this.mette(g, T, mat, t2); return this;
  },
  geometria: function(){
    /* occlusione: quanto è chiuso ogni punto, dalla distanza delle forme lungo la normale */
    var f = this.forme, p = this.p, n = this.n, c = this.c, PASSI = [[0.10, 0.45], [0.30, 0.32], [0.80, 0.26]], i, k;
    for (i = 0; i < p.length; i += 3){ if (this.m[i / 3 * 4 + 2] > 0.5) continue; var o = 0; for (k = 0; k < 3; k++){ var d = PASSI[k][0], y = p[i + 1] + n[i + 1] * d, di = Math.min(f.dist(p[i] + n[i] * d, y, p[i + 2] + n[i + 2] * d, d), Math.max(y - ALTO_B, 0) + (p[i + 1] < ALTO_B + 0.02 ? d : 0)); o += Math.max(0, d - Math.max(di, 0)) / d * PASSI[k][1]; } c[i / 3 * 4 + 3] = clamp(1 - o, 0.08, 1); }
    var g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 4)); g.setAttribute('aM', new THREE.Float32BufferAttribute(this.m, 4)); g.setAttribute('aT', new THREE.Float32BufferAttribute(this.t, 3)); g.setIndex(this.ix);
    this.p = this.n = this.c = this.m = this.t = this.ix = null; return g;
  }
};

/* ════════════════════════════ i quattro monumenti ════════════════════════════ */
/* basamento di pietra a tre gradini con un filo di luce, e stele con la foto e il testo del lavoro */
function basamento(O, luce){
  O.tornito([[RB + 0.6, -1.2], [RB + 0.6, 0.085], [RB + 0.585, 0.10], [RB + 0.3, 0.10], [RB + 0.3, 0.185], [RB + 0.285, 0.20], [RB, 0.20], [RB, 0.285], [RB - 0.015, ALTO_B], [0, ALTO_B]], null, MAT.pietra, { seg: 96, vuota: true });
  O.tornito([[RB - 0.14, 0.303], [RB - 0.20, 0.303]], null, luce, { seg: 96, vuota: true });
  O.anello(RB + 0.31, 0.018, { p: [0, 0.105, 0], r: [PI / 2, 0, 0] }, luce, { seg: 96, lati: 6, vuota: true });
}
function stele(O, x, z, gira, luce){
  O.dentro({ p: [x, ALTO_B, z], r: [0, gira, 0] }, function(){
    O.scatola(2.5, 0.16, 0.62, 0.03, { p: [0, 0.08, 0] }, MAT.scuro);
    O.dentro({ p: [0, 0.14, 0], r: [-0.10, 0, 0] }, function(){
      O.scatola(2.42, 2.52, 0.13, 0.03, { p: [0, 1.26, 0] }, MAT.smalto, { s: 2 });
      O.foglio(-1.12, 1.12, 2.24, function(){ return 0.068; }, { p: [0, 0.16, 0] }, MAT.schermo, [0, 1, 0, 1], 1);
      O.foglio(-1.12, 1.12, 2.24, function(){ return 0.068; }, { p: [0, 0.16, 0], r: [0, PI, 0] }, MAT.schermo, [0, 1, 0, 1], 1);
      O.scatola(2.42, 0.035, 0.15, 0.012, { p: [0, 2.53, 0] }, luce, { vuota: true });
    });
  });
}
/* Rain Ink: una macchinetta per tatuaggi alta sette volte il pilota, con l'ago piantato in una pozza d'inchiostro */
function rainInk(O, luce){
  var px = -0.95;
  O.tornito([[1.62, ALTO_B], [1.62, 0.36], [1.58, 0.39], [1.46, 0.39], [1.42, 0.35], [1.42, 0.30]], { p: [px, 0, 0] }, MAT.acciaio, { seg: 64, vuota: true });
  O.tornito([[1.43, 0.345], [0, 0.345]], { p: [px, 0, 0] }, MAT.inchiostro, { seg: 48, vuota: true });
  [[1.35, 1.75, 0.16], [0.9, 2.25, 0.10], [-2.75, 0.9, 0.13], [-2.35, 1.75, 0.20], [1.75, -1.6, 0.12], [-2.2, -1.9, 0.15]].forEach(function(g){ O.tornito([[g[2], 0.301], [g[2] * 0.86, 0.322], [g[2] * 0.5, 0.334], [0, 0.338]], { p: [g[0], 0, g[1]] }, MAT.inchiostro, { seg: 20, vuota: true }); });
  O.dentro({ p: [px, 0.26, 0], r: [0.05, 0, -0.16] }, function(){
    var i, pr;
    O.mobile(function(){ O.cilindro(0.028, 0.028, 6.1, { p: [0, -0.05, 0] }, MAT.acciaio, { seg: 10, b: 0.004 }); O.scatola(1.75, 0.20, 0.44, 0.03, { p: [0.92, 5.86, 0] }, MAT.acciaio); O.cilindro(0.10, 0.10, 0.34, { p: [0, 5.72, 0] }, MAT.ottone, { seg: 20 }); });
    O.tornito([[0.05, 0.02], [0.10, 0.10], [0.17, 0.52], [0.20, 0.60], [0.20, 1.02], [0.26, 1.06]], null, MAT.acciaio, { seg: 28 });
    /* impugnatura zigrinata */
    pr = [[0.24, 1.02], [0.36, 1.04], [0.43, 1.12], [0.43, 1.22]]; for (i = 0; i < 9; i++){ var y = 1.26 + i * 0.145; pr.push([0.385, y], [0.385, y + 0.03], [0.435, y + 0.055], [0.435, y + 0.12]); } pr.push([0.43, 2.66], [0.36, 2.76], [0.20, 2.78]);
    O.tornito(pr, null, MAT.scuro, { seg: 44 });
    O.cilindro(0.155, 0.155, 1.95, { p: [0, 2.7, 0] }, MAT.acciaio, { seg: 24 });
    O.scatola(0.66, 0.56, 0.86, 0.06, { p: [0.02, 3.66, 0] }, MAT.scuro, { s: 2 });
    O.asta([0.02, 3.66, 0.42], [0.02, 3.66, 0.80], 0.08, 0.08, MAT.ottone, 18); O.tornito([[0, 0], [0.24, 0.0], [0.27, 0.03], [0.27, 0.17], [0.24, 0.20], [0, 0.20]], { p: [0.02, 3.66, 0.78], r: [PI / 2, 0, 0] }, MAT.ottone, { seg: 28 });
    /* telaio */
    O.scatola(3.05, 0.22, 0.92, 0.045, { p: [1.06, 4.03, 0] }, MAT.smalto, { s: 2 });
    O.sagoma([[1.95, 4.12], [2.45, 4.12], [3.05, 4.30], [3.35, 4.72], [2.92, 4.66], [2.80, 5.00], [2.80, 5.70], [2.66, 6.08], [2.36, 6.28], [2.02, 6.24], [2.02, 6.02], [2.26, 5.92], [2.40, 5.62], [2.38, 5.00], [2.26, 4.58], [1.95, 4.40]], 0.34, 0.035, null, MAT.smalto, { s: 2, vuota: true });
    O.trave([2.55, 4.2, 0], [2.6, 6.1, 0], 0.36, 0.30, 0.02, MAT.smalto); 
    O.sagoma([[-0.58, 3.92], [-0.20, 3.92], [-0.22, 4.9], [-0.32, 5.5], [-0.24, 6.15], [0.02, 6.52], [0.42, 6.60], [0.42, 6.90], [-0.05, 6.86], [-0.44, 6.52], [-0.62, 5.95], [-0.68, 5.3], [-0.60, 4.7]], 0.34, 0.035, null, MAT.smalto, { s: 2, vuota: true });
    O.trave([-0.44, 4.0, 0], [-0.44, 6.3, 0], 0.26, 0.30, 0.02, MAT.smalto);
    /* vite di contatto e molle */
    O.cilindro(0.075, 0.075, 1.02, { p: [0.24, 6.22, 0] }, MAT.ottone, { seg: 18 }); O.tornito([[0, 0], [0.20, 0], [0.23, 0.03], [0.23, 0.17], [0.20, 0.20], [0, 0.20]], { p: [0.24, 7.12, 0] }, MAT.ottone, { seg: 24 }); O.cilindro(0.19, 0.19, 0.13, { p: [0.24, 6.92, 0] }, MAT.acciaio, { seg: 6 });
    O.mobile(function(){ O.scatola(1.02, 0.035, 0.30, 0.01, { p: [0.62, 6.08, 0], r: [0, 0, -0.26] }, MAT.acciaio, { vuota: true }); O.scatola(1.15, 0.035, 0.32, 0.01, { p: [1.86, 6.03, 0], r: [0, 0, 0.08] }, MAT.acciaio, { vuota: true }); O.cilindro(0.09, 0.09, 0.10, { p: [1.05, 5.96, 0] }, MAT.ottone, { seg: 6, vuota: true }); });
    /* due bobine col filo rosso */
    [0.68, 1.60].forEach(function(x){
      O.cilindro(0.17, 0.17, 1.62, { p: [x, 4.12, 0] }, MAT.acciaio, { seg: 24 });
      [4.14, 5.56].forEach(function(h){ O.cilindro(0.44, 0.44, 0.075, { p: [x, h, 0] }, MAT.gomma, { seg: 36, b: 0.015 }); });
      var f = [], k = 22; for (var a = 0; a <= k * 5; a++) f.push([0.355 + 0.026 * Math.abs(Math.sin(a / 5 * PI)), 4.215 + a / (k * 5) * 1.345]); O.tornito(f, { p: [x, 0, 0] }, MAT.filo, { seg: 34, vuota: true });
    });
    O.cilindro(0.13, 0.13, 0.62, { p: [1.14, 4.36, 0.42], r: [0, 0, 0] }, MAT.ottone, { seg: 20 });
    O.asta([2.62, 4.62, 0.1], [2.62, 4.62, 0.52], 0.07, 0.07, MAT.ottone, 16); O.tornito([[0, 0], [0.15, 0], [0.15, 0.14], [0, 0.14]], { p: [2.62, 4.62, 0.44], r: [PI / 2, 0, 0] }, MAT.ottone, { seg: 20 });
  });
  /* il cavo è un neon rosso che scende e gira intorno alla pozza */
  O.tubo([[2.42, 4.42, 0.55], [3.02, 4.05, 0.62], [3.10, 2.60, 0.30], [2.72, 1.05, -0.25], [2.20, 0.40, -1.10], [0.90, 0.36, -2.10], [-0.95, 0.36, -2.30], [-2.55, 0.36, -1.40], [-2.95, 0.36, 0.10], [-2.40, 0.36, 1.25]], 0.055, luce, { seg: 96, lati: 10, vuota: true });
  O.asta([2.42, 4.42, 0.55], [2.95, 4.12, 0.62], 0.10, 0.08, MAT.gomma, 14);
  stele(O, 2.05, 2.30, -0.32, luce);
}
/* Olimp: un album di nozze aperto in piedi, con la foto del lavoro sulle due pagine, gli angoli d'ottone e due fedi intrecciate */
function olimp(O, luce){
  var L = 3.72, A = 5.85, ang = 0.62;
  O.tornito([[0.34, 0], [0.34, A], [0.30, A + 0.03], [0, A + 0.03]], { p: [0, ALTO_B, -1.55] }, MAT.pelle, { seg: 28 });
  [0.7, 1.9, 3.95, 5.15].forEach(function(y){ O.anello(0.345, 0.035, { p: [0, ALTO_B + y, -1.55], r: [PI / 2, 0, 0] }, MAT.ottone, { seg: 32, lati: 8, vuota: true }); });
  [-1, 1].forEach(function(s){
    O.dentro({ p: [0, ALTO_B, -1.32], r: [0, -s * ang, 0] }, function(){
      O.scatola(L + 0.22, A, 0.17, 0.05, { p: [s * (L + 0.22) / 2, A / 2, -0.14] }, MAT.pelle, { s: 2 });
      O.scatola(L - 0.10, A - 0.36, 0.40, 0.012, { p: [s * (L / 2 - 0.02), A / 2, 0.12] }, MAT.carta, { scelta: function(n){ return Math.abs(n.z) < 0.6 ? MAT.oro : null; } });
      var gobba = function(h){ return function(t){ return 0.325 + h * ss(0, 0.16, t) * Math.pow(1 - t, 1.4); }; }, u0 = 0.5, u1 = s > 0 ? 1.035 : -0.035;
      [0.12, 0.20].forEach(function(h){ O.foglio(s * 0.03, s * (L - 0.09), A - 0.40, gobba(h), { p: [0, 0.20, 0] }, MAT.carta, null, 24); });
      O.foglio(s * 0.03, s * (L - 0.08), A - 0.38, gobba(0.28), { p: [0, 0.19, 0] }, MAT.foto, [u0, u1, -0.16, 1.16], 36);
      /* angoli d'ottone */
      [0, A].forEach(function(y){ var k = y ? -1 : 1, x = s * (L + 0.245), b = y - k * 0.025; O.sagoma([[x, b], [x - s * 0.82, b], [x, b + k * 0.82]], 0.25, 0.03, { p: [0, 0, -0.14] }, MAT.ottone, { vuota: true }); });
    });
  });
  /* la pagina che gira: parte dalla destra, ruota intorno al dorso (uParte) */
  O.mobile(function(){ O.dentro({ p: [0, ALTO_B, -1.32], r: [0, -ang, 0] }, function(){ O.foglio(0.04, L - 0.10, A - 0.42, function(t){ return 0.60 * ss(0, 0.30, t) * Math.pow(1 - t, 0.8) + 0.36; }, { p: [0, 0.21, 0] }, MAT.carta, null, 28); }); });
  O.tubo([[0, 0.55, -1.02], [0, 3.2, -1.02], [0, ALTO_B + A - 0.2, -1.02]], 0.030, luce, { seg: 12, lati: 8, vuota: true });
  O.anello(0.86, 0.105, { p: [-2.02, ALTO_B + 0.95, 1.55], r: [0.10, 0.55, 0] }, MAT.oro, { seg: 80, lati: 20 });
  O.anello(0.86, 0.105, { p: [-1.18, ALTO_B + 0.88, 1.75], r: [-0.42, -0.75, 0.2] }, MAT.oro, { seg: 80, lati: 20 });
  stele(O, 1.95, 2.42, -0.30, luce);
}
/* Metal Gear: un camminatore di guardia (disegno nostro), fermo sul basamento; l'occhio rosso scorre nella feritoia */
function metalGear(O, luce){
  var ross = lume([1.0, 0.05, 0.03], 5.0), G = { r: [0, -PI / 2, 0] };   // G: la sagoma disegnata di fianco (x = avanti)
  function omega(T, k){ O.dentro(T, function(){ O.anello(0.40 * k, 0.048 * k, { r: [0, 0, -PI / 2 + 0.52] }, luce, { arco: PI2 - 1.04, seg: 40, lati: 8, vuota: true }); [-1, 1].forEach(function(s){ O.scatola(0.27 * k, 0.09 * k, 0.09 * k, 0.02 * k, { p: [s * 0.31 * k, -0.365 * k, 0] }, luce, { vuota: true }); }); }); }
  /* scafo */
  O.dentro({ p: [0, 0.35, 0] }, function(){
    O.sagoma([[2.55, 5.02], [2.95, 5.34], [2.72, 5.78], [1.30, 6.62], [-0.55, 6.86], [-1.85, 6.52], [-2.25, 5.75], [-1.75, 4.95], [-0.45, 4.58], [1.15, 4.62]], 1.95, 0.11, G, MAT.corazza, { s: 2 });
    [-1, 1].forEach(function(s){
      O.dentro({ p: [s * 1.36, 0, 0] }, function(){
        O.sagoma([[1.72, 5.14], [2.02, 5.50], [1.25, 6.18], [-0.95, 6.36], [-1.62, 5.86], [-1.25, 5.06]], 0.80, 0.09, G, MAT.corazza2, { s: 2 });
        O.sagoma([[1.05, 5.28], [1.25, 5.50], [0.85, 5.94], [-0.70, 6.06], [-1.05, 5.80], [-0.85, 5.24]], 0.14, 0.03, { p: [s * 0.42, 0, 0], r: [0, -PI / 2, 0] }, MAT.corazza, { vuota: true });
        for (var i = 0; i < 5; i++) O.scatola(0.10, 0.30, 0.09, 0.015, { p: [s * 0.40, 5.98, -0.92 + i * 0.16], r: [0.2, 0, 0] }, MAT.scuro, { vuota: true });
      });
      omega({ p: [s * 1.875, 5.64, 0.18], r: [0, s * PI / 2, 0] }, 0.62);
      /* piastre ai lati del muso */
      O.trave([s * 0.62, 5.42, 2.86], [s * 1.02, 5.95, 1.75], 0.52, 0.12, 0.03, MAT.corazza2, { vuota: true });
      O.asta([s * 0.55, 4.80, 1.6], [s * 0.42, 4.86, 2.95], 0.085, 0.075, MAT.scuro, 14); O.cilindro(0.11, 0.11, 0.22, { p: [s * 0.42, 4.86, 2.86], r: [PI / 2, 0, 0] }, MAT.scuro, { seg: 14, vuota: true });
      /* scarichi dietro */
      O.asta([s * 0.52, 6.2, -1.7], [s * 0.60, 7.05, -2.35], 0.19, 0.21, MAT.scuro, 20); O.cilindro(0.15, 0.15, 0.02, { p: [s * 0.60, 7.05, -2.35], q: new THREE.Quaternion().setFromUnitVectors(new V3(0, 1, 0), new V3(s * 0.08, 0.85, -0.65).normalize()) }, MAT.gomma, { seg: 18, b: 0.004, vuota: true });
    });
    /* feritoia con l'occhio */
    O.scatola(1.62, 0.27, 0.34, 0.04, { p: [0, 5.60, 2.70], r: [-0.45, 0, 0] }, MAT.gomma, { vuota: true });
    O.scatola(1.46, 0.030, 0.36, 0.01, { p: [0, 5.60, 2.715], r: [-0.45, 0, 0] }, lume([1.0, 0.05, 0.03], 0.7), { vuota: true });
    O.mobile(function(){ O.scatola(0.32, 0.17, 0.38, 0.05, { p: [0, 5.60, 2.735], r: [-0.45, 0, 0] }, ross, { vuota: true }); });
    /* portello, giunture, lanciatore, faro e antenne */
    O.cilindro(0.46, 0.42, 0.16, { p: [0, 6.76, -0.55], r: [-0.13, 0, 0] }, MAT.corazza2, { seg: 28 }); O.anello(0.30, 0.03, { p: [0, 6.93, -0.57], r: [PI / 2 - 0.13, 0, 0] }, MAT.scuro, { seg: 28, lati: 8, vuota: true });
    [0.55, 1.15].forEach(function(z){ O.scatola(1.6, 0.05, 0.05, 0.01, { p: [0, 6.86 - (z + 0.4) * 0.16, z], r: [0.18, 0, 0] }, MAT.scuro, { vuota: true }); });
    O.dentro({ p: [-1.52, 6.92, -0.25], r: [-0.12, 0.06, 0] }, function(){ O.scatola(0.16, 0.5, 0.5, 0.03, { p: [0.42, -0.42, 0] }, MAT.scuro); O.scatola(1.02, 0.80, 1.65, 0.07, null, MAT.corazza, { s: 2 }); O.scatola(0.90, 0.68, 0.06, 0.02, { p: [0, 0, 0.82] }, MAT.scuro, { vuota: true });
      for (var i = 0; i < 6; i++) O.cilindro(0.115, 0.115, 0.05, { p: [-0.28 + (i % 3) * 0.28, i < 3 ? -0.16 : 0.16, 0.83], r: [PI / 2, 0, 0] }, MAT.gomma, { seg: 18, b: 0.01, vuota: true }); });
    O.dentro({ p: [1.50, 6.42, 0.2] }, function(){ O.cilindro(0.10, 0.08, 0.62, null, MAT.scuro, { seg: 16 }); O.tornito([[0, -0.36], [0.20, -0.34], [0.30, -0.12], [0.34, 0.16], [0.30, 0.20], [0.27, 0.12], [0, 0.10]], { p: [0, 0.80, 0], r: [PI / 2 - 0.1, 0, 0] }, MAT.corazza2, { seg: 28 }); O.cilindro(0.25, 0.25, 0.03, { p: [0, 0.79, 0.10], r: [PI / 2 - 0.1, 0, 0] }, lume([0.80, 0.72, 1.0], 2.2), { seg: 24, b: 0.005, vuota: true }); });
    O.asta([0.72, 6.5, -1.35], [0.80, 8.75, -1.75], 0.035, 0.012, MAT.scuro, 8); O.asta([0.90, 6.4, -1.45], [1.06, 7.9, -1.95], 0.030, 0.012, MAT.scuro, 8);
    omega({ p: [0, 6.46, 1.86], r: [-1.03, 0, 0] }, 0.72);
    /* bacino */
    O.scatola(1.7, 0.62, 1.5, 0.10, { p: [0, 4.42, -0.25] }, MAT.scuro, { s: 2 }); O.asta([-1.75, 4.42, -0.2], [1.75, 4.42, -0.2], 0.40, 0.40, MAT.scuro, 28);
  });
  /* gambe: la destra avanti, la sinistra indietro */
  [-1, 1].forEach(function(s){
    var dz = s > 0 ? 0.62 : -0.62, x = s * 1.66, an = [x, 4.77, -0.2], gi_ = [s * 1.80, 3.05, 1.18 + dz * 0.7], ca = [s * 1.80, 1.42, -0.42 + dz], pu = [s * 1.80, 0.60, 0.40 + dz], as_ = function(a, r, l, m){ O.asta([a[0] - l, a[1], a[2]], [a[0] + l, a[1], a[2]], r, r, m, 26); };
    as_(an, 0.62, 0.30, MAT.corazza2); as_(an, 0.30, 0.38, MAT.acciaio);
    O.trave(an, gi_, 0.52, 0.66, 0.08, MAT.scuro, { s: 2 }); O.trave([x + s * 0.02, an[1] - 0.18, an[2] + 0.42], [gi_[0], gi_[1] + 0.32, gi_[2] + 0.30], 0.70, 0.22, 0.07, MAT.corazza, { s: 2 });
    as_(gi_, 0.42, 0.34, MAT.scuro); as_(gi_, 0.22, 0.42, MAT.acciaio);
    O.trave(gi_, ca, 0.42, 0.50, 0.07, MAT.scuro, { s: 2 }); O.trave([gi_[0], gi_[1] + 0.12, gi_[2] + 0.36], [ca[0], ca[1] + 0.42, ca[2] + 0.52], 0.74, 0.20, 0.07, MAT.corazza2, { s: 2 });
    O.asta([an[0] - s * 0.02, an[1] - 0.42, an[2] - 0.55], [gi_[0], gi_[1] - 0.55, gi_[2] - 0.72], 0.13, 0.13, MAT.corazza, 16); O.asta([an[0], an[1] - 0.95, an[2] - 0.30], [ca[0], ca[1] + 0.55, ca[2] + 0.02], 0.07, 0.07, MAT.acciaio, 14);
    as_(ca, 0.32, 0.32, MAT.scuro); as_(ca, 0.17, 0.39, MAT.acciaio);
    O.trave(ca, pu, 0.46, 0.42, 0.07, MAT.scuro, { s: 2 }); O.asta([ca[0], ca[1] + 0.40, ca[2] - 0.32], [pu[0], pu[1] + 0.02, pu[2] - 0.72], 0.08, 0.08, MAT.acciaio, 14);
    O.scatola(1.02, 0.34, 1.10, 0.10, { p: [pu[0], 0.50, pu[2] - 0.02] }, MAT.corazza2, { s: 2 });
    [-1, 1].forEach(function(k){ O.trave([pu[0] + k * 0.27, 0.52, pu[2] + 0.38], [pu[0] + k * 0.40, 0.42, pu[2] + 1.18], 0.38, 0.24, 0.06, MAT.corazza); O.trave([pu[0] + k * 0.40, 0.42, pu[2] + 1.12], [pu[0] + k * 0.43, 0.34, pu[2] + 1.42], 0.22, 0.14, 0.03, MAT.scuro, { vuota: true }); });
    O.trave([pu[0], 0.50, pu[2] - 0.45], [pu[0], 0.40, pu[2] - 1.05], 0.44, 0.24, 0.06, MAT.corazza);
    O.tubo([[s * 0.80, 4.75, 0.55], [s * 1.10, 4.10, 0.95], [s * 1.35, 3.60, 0.95 + dz * 0.4], [s * 1.50, 3.10, 0.90 + dz * 0.7]], 0.05, MAT.gomma, { seg: 24, lati: 8, vuota: true });
  });
  stele(O, 0.10, 2.92, -0.02, luce);
}
/* Radente: un jet bianco in cima alla sua scia, mentre passa dentro un anello turchese */
function radente(O, luce){
  var CY = 4.75;
  O.anello(3.05, 0.115, { p: [0, CY, 0] }, luce, { seg: 128, lati: 16 });
  O.anello(3.22, 0.050, { p: [0, CY, -0.10] }, MAT.acciaio, { seg: 128, lati: 8, vuota: true }); O.anello(3.22, 0.050, { p: [0, CY, 0.10] }, MAT.acciaio, { seg: 128, lati: 8, vuota: true });
  O.mobile(function(){ for (var i = 0; i < 12; i++){ var a = i / 12 * PI2; O.scatola(0.34, i % 3 ? 0.20 : 0.42, 0.34, 0.05, { p: [Math.cos(a) * 3.24, CY + Math.sin(a) * 3.24, 0], r: [0, 0, a] }, i % 3 ? MAT.acciaio : MAT.bianco, { vuota: true }); } });
  O.sagoma([[-1.25, 0.28], [1.25, 0.28], [0.80, 0.85], [0.52, 1.50], [-0.52, 1.50], [-0.80, 0.85]], 0.95, 0.06, null, MAT.bianco, { s: 2 }); O.scatola(0.5, 0.05, 0.98, 0.01, { p: [0, 0.95, 0] }, luce, { vuota: true });
  /* scia: sale dal basamento e porta il jet */
  O.tubo([[0.10, 0.10, -1.55], [0.05, 0.80, -2.25], [0, 1.90, -2.80], [0, 2.95, -2.95], [0, 3.62, -2.86], [0, 3.86, -2.60]], function(t){ return 0.88 * Math.pow(1 - t, 1.5) + 0.17 + 0.05 * Math.sin(t * 21) * (1 - t); }, MAT.nuvola, { seg: 64, lati: 26 });
  O.dentro({ p: [0, CY + 0.05, 0.15], r: [-0.30, 0, 0.32], o: 'XYZ' }, function(){
    O.fuso([[3.55, -0.08, 0.01, 0.01], [3.30, -0.07, 0.055, 0.05], [2.85, -0.04, 0.15, 0.14], [2.20, 0, 0.27, 0.27], [1.50, 0.04, 0.38, 0.40, 2.3], [0.60, 0.06, 0.50, 0.46, 2.5], [-0.40, 0.05, 0.58, 0.42, 2.8], [-1.50, 0.04, 0.56, 0.38, 2.8], [-2.40, 0.02, 0.42, 0.36, 2.5], [-2.95, 0, 0.35, 0.35, 2.1]], null, MAT.bianco, { lati: 40 });
    O.fuso([[2.28, 0.20, 0.01, 0.01], [2.05, 0.24, 0.10, 0.10], [1.65, 0.32, 0.20, 0.20], [1.10, 0.40, 0.26, 0.29], [0.50, 0.42, 0.25, 0.26], [-0.10, 0.40, 0.16, 0.16], [-0.60, 0.40, 0.02, 0.02]], null, MAT.vetro, { lati: 28, vuota: true });
    O.tornito([[0.35, -0.02], [0.37, 0.05], [0.36, 0.30], [0.29, 0.46], [0.27, 0.44], [0.30, 0.20]], { p: [0, 0, -2.90], r: [-PI / 2, 0, 0] }, MAT.scuro, { seg: 36, vuota: true });
    O.cilindro(0.27, 0.25, 0.04, { p: [0, 0, -3.16], r: [-PI / 2, 0, 0] }, luce, { seg: 28, b: 0.005, vuota: true });
    O.asta([0, -0.08, 3.50], [0, -0.09, 3.95], 0.014, 0.008, MAT.scuro, 8);
    [-1, 1].forEach(function(s){
      O.scatola(0.44, 0.56, 1.95, 0.10, { p: [s * 0.66, -0.06, 0.0], r: [0, s * -0.04, 0] }, MAT.bianco, { s: 2 }); O.scatola(0.33, 0.44, 0.06, 0.02, { p: [s * 0.70, -0.06, 0.97] }, MAT.gomma, { vuota: true });
      var ali = function(pt, d, T, m){ O.sagoma(pt.map(function(a){ return [s * a[0], a[1]]; }), d, d * 0.42, T, m, { s: 2, vuota: m !== MAT.bianco }); };
      ali([[0.60, 0.85], [0.95, 0.42], [2.72, -1.25], [2.72, -1.72], [0.60, -1.92]], 0.085, { p: [0, -0.04, 0], r: [PI / 2, 0, s * -0.03] }, MAT.bianco);
      ali([[0.98, 0.34], [2.66, -1.24], [2.66, -1.34], [0.98, 0.16]], 0.100, { p: [0, -0.04, 0], r: [PI / 2, 0, s * -0.03] }, luce);
      ali([[0.36, -1.90], [1.42, -2.78], [1.42, -3.08], [0.36, -2.86]], 0.06, { p: [0, 0, 0], r: [PI / 2, 0, 0] }, MAT.bianco);
      O.asta([s * 2.74, 0.0, -1.95], [s * 2.74, 0.0, -0.75], 0.045, 0.03, MAT.scuro, 12);
      O.dentro({ p: [s * 0.44, 0.24, 0], r: [0, 0, s * -0.32] }, function(){ O.sagoma([[-1.35, 0], [-2.40, 1.22], [-2.82, 1.22], [-2.72, 0]], 0.065, 0.027, { r: [0, -PI / 2, 0] }, MAT.bianco, { s: 2 }); O.sagoma([[-2.30, 1.10], [-2.40, 1.23], [-2.83, 1.23], [-2.82, 1.10]], 0.075, 0.015, { r: [0, -PI / 2, 0] }, luce, { vuota: true }); });
    });
  });
  stele(O, 2.15, 2.25, -0.36, luce);
}

/* per ogni lavoro: come si costruisce, colore della luce, seme della grana, lampada (punto e forza) */
var OPERE = {
  'lavoro-rainink':   { fa: rainInk,   hex: '#FF2A3A', lampada: [0.9, 1.6, -0.6] },
  'lavoro-olimp':     { fa: olimp,     hex: '#FFC37A', lampada: [0, 3.0, 0.2] },
  'lavoro-metalgear': { fa: metalGear, hex: '#A56BFF', lampada: [0, 3.4, 0.6] },
  'lavoro-radente':   { fa: radente,   hex: '#38E8D6', lampada: [0, 4.75, 0.3] }
};

/* ════════════════════════════ programma dei monumenti ════════════════════════════ */
var G = TERR.glsl;
var VS_MON = [
  'attribute vec4 aC; attribute vec4 aM; attribute vec3 aT; uniform mat4 uParte;',
  '#ifndef OMBRA', 'uniform mat4 uLoc; uniform float uTh; uniform float uDetR; uniform vec3 uSoleL; varying vec3 vL; varying vec3 vN; varying vec3 vPw; varying vec4 vC; varying vec4 vM; varying vec2 vT; varying float vOmbT;', G.alt, '#endif',
  'void main(){ vec3 q = position; if (aT.z > 0.5) q = (uParte * vec4(q, 1.0)).xyz;',
  '  vec4 pw = modelMatrix * vec4(q, 1.0); gl_Position = projectionMatrix * viewMatrix * pw;',
  '#ifndef OMBRA',
  '  vec3 n = aT.z > 0.5 ? mat3(uParte) * normal : normal; vL = q; vC = aC; vM = aM; vT = aT.xy; vPw = pw.xyz; vN = mat3(modelMatrix) * n;',
  '  vOmbT = 1.0; vec3 p0 = (uLoc * vec4(q, 1.0)).xyz / uDetR * (1.0 + 0.0006 / uDetR); float t = 0.0035 / uDetR;',
  '  for (int i = 0; i < 9; i++){ vec3 k = p0 + uSoleL * t; float l = length(k), su = altBil(k / l) * uTh / uDetR - (l - 1.0), w = t * 0.07 + 0.0003; vOmbT = min(vOmbT, 1.0 - smoothstep(-w, w, su)); t *= 1.62; }',
  '#endif',
  '}'
].join('\n');
/* tipi: 0 liscio, 1 pietra, 2 pelle, 3 inchiostro (con le onde), 4 pagina con la foto, 6 metallo spazzolato, 7 vernice consumata, 8 vetro, 9 schermo della stele */
var FS_MON = [
  'uniform vec3 uSole; uniform vec3 uSoleCol; uniform highp sampler3D tGrana; uniform sampler2D tFoto; uniform vec3 uCentro; uniform float uDetR; uniform vec4 uPil; uniform vec3 uPilCol; uniform float uK;',
  'uniform vec3 uTinta; uniform float uAcc; uniform float uTempo; uniform vec3 uLamp; uniform float uSeme; uniform vec3 uSabbia;',
  'varying vec3 vL; varying vec3 vN; varying vec3 vPw; varying vec4 vC; varying vec4 vM; varying vec2 vT; varying float vOmbT; uniform vec4 uOmb; uniform float uOmbF;', G.cielo, G.aria, G.ombra, api.SAGOMA,
  'void main(){',
  '  vec3 V = normalize(cameraPosition - vPw), Ng = normalize(vN), su = normalize(vPw - uCentro); if (dot(Ng, V) < 0.0 && !gl_FrontFacing) Ng = -Ng;',
  '  vec3 alb = vC.rgb; float ru = vM.x, me = vM.y, lu = vM.z, ao = vC.a; int ti = int(vM.w + 0.5);',
  '  if (lu > 0.5){ gl_FragColor = vec4(foschiaT(alb * lu * mix(0.30, 1.0, uAcc), vPw), 1.0); return; }',
  '  vec3 q = vL + uSeme; vec4 a = texture(tGrana, q * 0.31), b = texture(tGrana, q * 1.7), c = texture(tGrana, q * 7.9); float w = a.a * 0.45 + b.a * 0.35 + c.a * 0.20, polv = 1.0; vec3 bozza = (b.xyz * 2.0 - 1.0) * 0.6 + (c.xyz * 2.0 - 1.0) * 0.6;',
  '  float rilievo = 0.012, em = 0.0;',
  '  if (ti == 1){ rilievo = 0.16; alb *= 0.65 + 0.9 * w; }',
  '  else if (ti == 2){ vec4 p = texture(tGrana, q * 19.0); bozza = p.xyz * 2.0 - 1.0; rilievo = 0.16; alb *= 0.86 + 0.28 * w; }',
  '  else if (ti == 3){ float r = length(vL.xz - vec2(-0.95, 0.0)); vec2 d = (vL.xz - vec2(-0.95, 0.0)) / max(r, 0.02); float o = cos(r * 21.0 - uTempo * 5.5) * exp(-r * 1.9) * (0.05 + 0.16 * uAcc) * step(r, 1.44); Ng = normalize(Ng + mat3(modelMatrix0) * vec3(d.x, 0.0, d.y) * o); rilievo = 0.0; polv = 0.0; }',
  '  else if (ti == 4){ vec2 u = vT; if (u.x > 0.015 && u.x < 0.985 && u.y > 0.0 && u.y < 1.0){ vec3 f = pow(texture(tFoto, vec2(u.x, 0.4375 + u.y * 0.5625)).rgb, vec3(2.2)); alb = f * 0.92; em = 0.10 + 0.30 * uAcc; } else ru = 0.75; polv = 0.0; }',
  '  else if (ti == 6){ float s = texture(tGrana, vec3(q.x * 2.1, q.y * 14.0, q.z * 2.1)).a; ru *= 0.72 + 0.62 * s; alb *= 0.90 + 0.18 * b.a; }',
  '  else if (ti == 7){ float s = smoothstep(0.585, 0.635, b.a * 0.55 + c.a * 0.45 + (1.0 - ao) * -0.10), r2 = smoothstep(0.50, 0.70, a.a * 0.6 + b.a * 0.4); alb = mix(alb * (0.75 + 0.5 * w), vec3(0.115, 0.045, 0.020), r2 * 0.55); alb = mix(alb, vec3(0.34, 0.33, 0.32), s); me = s * 0.85; ru = mix(ru + 0.12 * r2, 0.36, s); rilievo = 0.045; }',
  '  else if (ti == 9){ vec3 f = pow(texture(tFoto, vT).rgb, vec3(2.2)); alb = f * 0.25; em = 2.6 + 1.6 * uAcc; polv = 0.0; }',
  '  else if (ti == 8) polv = 0.25;',
  '  else if (ti == 10){ polv = 0.22; rilievo = 0.004; }',   // oro lucido: la sabbia ci resta appena
  '  vec3 N = normalize(Ng + bozza * rilievo);',
  /* la sabbia del deserto si posa dove guarda in su e in basso, vicino al suolo */
  '  float pos = smoothstep(0.62, 0.98, dot(Ng, su)) * smoothstep(0.40, 0.62, w + 0.10 * (1.0 - ao)) * 0.72 + smoothstep(1.9, 0.0, vL.y) * smoothstep(0.42, 0.66, w) * 0.5; pos = clamp(pos * polv, 0.0, 0.9);',
  '  alb = mix(alb, uSabbia * (0.8 + 0.4 * c.a), pos); me *= 1.0 - pos; ru = clamp(mix(ru * (0.82 + 0.36 * w), 0.95, pos), 0.045, 1.0);',
  '  float ndlG = dot(su, uSole), nl = dot(N, uSole), nv = clamp(dot(N, V), 0.02, 1.0), giorno = smoothstep(-0.06, 0.06, ndlG);',
  '  float luce = nl > 0.0 && dot(Ng, uSole) > -0.05 ? vOmbT * giorno * ombraRocce(vPw + Ng * 0.00022, 0.0014) : 0.0; nl = max(nl, 0.0); if (uSagF > 0.001 && luce > 0.0) luce *= 1.0 - uSagF * ombraSagoma(vPw);',
  '  vec3 F0 = mix(vec3(0.04), alb, me), H = normalize(V + uSole); float al = ru * ru, a2 = al * al, nh = max(dot(N, H), 0.0), dd = nh * nh * (a2 - 1.0) + 1.0, k = (ru + 1.0) * (ru + 1.0) * 0.125;',
  '  vec3 Fs = F0 + (1.0 - F0) * pow(1.0 - clamp(dot(V, H), 0.0, 1.0), 5.0); float sp = min(a2 / (dd * dd), 60.0) / (4.0 * (nl * (1.0 - k) + k) * (nv * (1.0 - k) + k));',
  '  vec3 dif = alb * (1.0 - me), sole = uSoleCol * luce * nl, col = (dif + Fs * sp) * sole;',
  '  vec3 terra = uSabbia * uSoleCol * (0.10 + 0.55 * max(ndlG, 0.0)) * giorno * 0.42;',   // luce che rimbalza dal fondo del canyon
  '  col += dif * (luceCielo(N, su, ndlG) + terra * (0.55 - 0.45 * dot(N, su))) * ao;',
  '  vec3 rf = reflect(-V, N); float ra = dot(rf, su); vec4 ci = cieloT(normalize(rf - su * min(ra, 0.0))); vec3 amb = mix(terra * 0.8, ci.rgb * (0.35 + 0.65 * ci.a) + vec3(0.010, 0.012, 0.018), smoothstep(-0.05 - 0.5 * ru, 0.30 + 0.5 * ru, ra));',
  '  if (ti == 10) amb *= mix(0.22, 2.6, smoothstep(-0.20, 0.70, ra));',   // l'oro riflette più contrasto: cielo chiaro sopra, suolo scuro sotto
  '  vec3 Fe = F0 + (max(vec3(1.0 - ru), F0) - F0) * pow(1.0 - nv, 5.0); col += amb * Fe * mix(ao, 1.0, 0.25 * (1.0 - ru)) * (1.0 - 0.4 * ru);',
  /* la luce del monumento sui suoi pezzi e quella dei propulsori */
  '  vec3 lp = uLamp - vL; float l2 = dot(lp, lp); vec3 lw = normalize(mat3(modelMatrix0) * lp); col += (dif + F0 * 0.6) * uTinta * (0.06 + 0.55 * uAcc) * (0.25 + 0.75 * max(dot(N, lw), 0.0)) / (0.6 + l2 * 0.35) * ao;',
  '  float bas = exp(-pow(length(vec2(length(vL.xz) - 3.13, max(vL.y - 0.3, 0.0))) * 1.5, 1.2)); col += (dif + F0 * 0.4) * uTinta * bas * (0.10 + 0.9 * uAcc);',
  '  if (uPil.w > 0.001){ vec3 dl = (uPil.xyz - vPw) / uK; float d2 = dot(dl, dl); col += uPilCol * uPil.w / (1.0 + d2 * 900.0) * (1.0 - smoothstep(0.012, 0.09, d2)) * (0.3 + 0.7 * max(dot(N, dl * inversesqrt(d2 + 1e-8)), 0.0)) * (0.1 + dif * 2.6); }',
  '  if (uOmbF > 0.001) col *= 1.0 - uOmbF * (1.0 - smoothstep(uOmb.w * 0.25, uOmb.w, length(vPw - uOmb.xyz)));',
  '  col += alb * em + vC.rgb * lu * (0.3 + uAcc) * step(0.001, lu);',
  '  gl_FragColor = vec4(foschiaT(col, vPw), 1.0); }'
].join('\n').replace(/modelMatrix0/g, 'uGira');
FS_MON = 'uniform mat4 uGira;\n' + FS_MON;

/* ════════════════════════════ creazione ════════════════════════════ */
var gruppo = new THREE.Group(), LISTA = [], N_OMB = 1024, LATO_O = 0.125, rtO = null, camO = null, matO = null, sabbia = new V3(0.30, 0.115, 0.050);
gruppo.visible = false;
/* alone sulla sabbia e fascio di luce che si vede da lontano */
var VS_ALONE = 'varying vec2 vQ; void main(){ vQ = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
var FS_ALONE = 'uniform vec3 uTinta; uniform float uAcc; varying vec2 vQ; void main(){ float r = length(vQ); if (r < 3.86) discard; float a = exp(-(r - 3.86) * 0.95) * smoothstep(8.6, 6.0, r) * (0.05 + 0.30 * uAcc); gl_FragColor = vec4(uTinta * vec3(0.55, 0.36, 0.30) * a, 1.0); }';
var VS_FASCIO = 'uniform vec3 uB; uniform vec3 uS; uniform float uLun; varying vec2 vQ; void main(){ vec3 lato = normalize(cross(uS, normalize(cameraPosition - uB)) + 1e-6); vec3 pw = uB + uS * (position.y * uLun) + lato * (position.x * 0.010 * clamp(distance(cameraPosition, uB) / 0.25, 0.45, 4.0) * (1.0 + 1.6 * position.y)); vQ = position.xy; gl_Position = projectionMatrix * viewMatrix * vec4(pw, 1.0); }';
var FS_FASCIO = 'uniform vec3 uTinta; uniform float uFz; varying vec2 vQ; void main(){ float a = pow(max(1.0 - vQ.y, 0.0), 1.7) * exp(-vQ.x * vQ.x * 4.0) * smoothstep(0.0, 0.03, vQ.y); gl_FragColor = vec4(uTinta * a * uFz, 1.0); }';
function crea(){
  var lavori = leggiLavori(), posti = TERR.canyon.posti, uT = TERR.u, comuni = Object.assign({ uSole: U(SOLE), uSoleCol: U(api.SOLE_COL), uDetR: U(C.r), tGrana: U(gi.GRANA), uCentro: U(C.c), uPil: C.mat.uniforms.uPil, uPilCol: C.mat.uniforms.uPilCol, uK: C.mat.uniforms.uK || U(1), uTempo: U(0), uSabbia: U(sabbia) }, uT);
  ['tSag', 'uSagO', 'uSagX', 'uSagY', 'uSagZ', 'uSagF', 'uOmb', 'uOmbF'].forEach(function(k){ comuni[k] = C.mat.uniforms[k]; });
  crea.u = comuni; var padre = C.m.sfera.parent; padre.add(gruppo);
  var geoA = new THREE.RingGeometry(3.8, 8.6, 64, 1); geoA.rotateX(-PI / 2);
  var geoF = new THREE.BufferGeometry(); geoF.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); geoF.setIndex([0, 1, 2, 0, 2, 3]);
  lavori.forEach(function(l){
    var D = OPERE[l.slot]; if (!D || LISTA.length >= posti.length) return;
    var i = LISTA.length, posto = posti[i], co = api.lin(D.hex), mx = Math.max(co.x, co.y, co.z), tinta = co.clone().multiplyScalar(1 / mx), O = new Opera(), luce = lume(tinta.toArray(), 2.6);
    basamento(O, luce); D.fa(O, luce);
    var u = Object.assign({}, comuni, { uParte: U(new M4()), uLoc: U(new M4()), uGira: U(new M4()), uTinta: U(tinta), uAcc: U(0), uLamp: U(new V3().fromArray(D.lampada)), uSeme: U(i * 3.7), tFoto: U(tela0()) });
    var mesh = new THREE.Mesh(O.geometria(), new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS_MON, fragmentShader: FS_MON, side: THREE.DoubleSide })), g = new THREE.Group();
    var alone = new THREE.Mesh(geoA, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS_ALONE, fragmentShader: FS_ALONE, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40 }));
    alone.position.y = 0.05; alone.renderOrder = 4; g.add(mesh, alone); gruppo.add(g);
    var uF = { uB: U(new V3()), uS: U(new V3(0, 1, 0)), uLun: U(0.42), uTinta: U(tinta), uFz: U(0) };
    var fascio = new THREE.Mesh(geoF, new THREE.ShaderMaterial({ uniforms: uF, vertexShader: VS_FASCIO, fragmentShader: FS_FASCIO, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })); fascio.frustumCulled = false; fascio.renderOrder = 6; fascio.visible = false; api.scene.add(fascio);
    /* riferimento del posto: y = alto locale, z = verso chi arriva */
    var y = posto.n.clone(), z = posto.da.clone(), x = new V3().crossVectors(y, z).normalize(); z.crossVectors(x, y);
    g.quaternion.setFromRotationMatrix(new M4().makeBasis(x, y, z)); mesh.frustumCulled = alone.frustumCulled = false;
    LISTA.push({ i: i, lavoro: l, nome: l.nome, hex: D.hex, col: tinta, g: g, mesh: mesh, u: u, fascio: fascio, uF: uF, forme: O.forme, n: y, x: x, y: y, z: z, pos: new V3(), w: new V3(), su: new V3(), cima: new V3(), acc: 0.0, vista: false, dist: 9, fase: i * 1.7, tempo: i * 1.7, passo: 1, gF: griglia(mesh.geometry, false), gM: griglia(mesh.geometry, true), posti: null, alt: TERR.altezza(C, y.x, y.y, y.z), foto: false });
    LISTA[i].posti = comodi(LISTA[i].gF);
  });
  matO = new THREE.ShaderMaterial({ defines: { OMBRA: '' }, uniforms: { uParte: U(new M4()) }, vertexShader: VS_MON, fragmentShader: 'void main(){ gl_FragColor = vec4(1.0); }', side: THREE.DoubleSide });
  rtO = new THREE.WebGLRenderTarget(N_OMB * 2, N_OMB * 2, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, stencilBuffer: false });
  rtO.depthTexture = new THREE.DepthTexture(N_OMB * 2, N_OMB * 2, THREE.UnsignedIntType); rtO.depthTexture.minFilter = rtO.depthTexture.magFilter = THREE.NearestFilter; rtO.scissorTest = true;
  camO = new THREE.OrthographicCamera(-LATO_O / 2, LATO_O / 2, LATO_O / 2, -LATO_O / 2, 0, LATO_O); mette(1);
}
var vuota = null; function tela0(){ if (!vuota){ vuota = new THREE.DataTexture(new Uint8Array([10, 11, 14, 255]), 1, 1); vuota.needsUpdate = true; } return vuota; }

/* foto, numero, nome e testo del lavoro: la stessa tela serve alla stele e alle pagine dell'album */
function tela(o){
  o.foto = true; var l = o.lavoro, S = 1024, HF = 576, cv = document.createElement('canvas'); cv.width = cv.height = S; var x = cv.getContext('2d');
  var stile = getComputedStyle(document.documentElement), tit = stile.getPropertyValue('--titoli').trim() || 'sans-serif', sans = stile.getPropertyValue('--sans').trim() || tit, mono = stile.getPropertyValue('--mono').trim() || 'monospace';
  function scrivi(im){
    x.fillStyle = '#07080B'; x.fillRect(0, 0, S, S);
    if (im){ var k = Math.max(S / im.naturalWidth, HF / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k; x.save(); x.beginPath(); x.rect(0, 0, S, HF); x.clip(); x.drawImage(im, (S - w) / 2, (HF - h) / 2, w, h); x.restore(); }
    x.fillStyle = o.hex; x.fillRect(0, HF, S, 5); x.textBaseline = 'alphabetic';
    x.font = '600 40px ' + mono; x.fillText(l.num, 56, HF + 84);
    var c = 104; do { x.font = '800 ' + c + 'px ' + tit; c -= 4; } while (x.measureText(l.nome).width > S - 112 && c > 40);
    x.fillStyle = '#F6F5F2'; x.fillText(l.nome, 52, HF + 200);
    x.font = '500 46px ' + sans; x.fillStyle = '#B9BAC2'; var r = '', y = HF + 284; l.desc.split(' ').forEach(function(p){ if (x.measureText(r + p).width > S - 112){ x.fillText(r.trim(), 56, y); y += 62; r = ''; } r += p + ' '; }); x.fillText(r.trim(), 56, y);
    var t = new THREE.CanvasTexture(cv); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = Math.min(8, R.capabilities.getMaxAnisotropy()); o.u.tFoto.value = t;
  }
  var car = document.fonts && document.fonts.load ? Promise.all([document.fonts.load('800 80px ' + tit), document.fonts.load('500 40px ' + sans), document.fonts.load('600 40px ' + mono)]).catch(function(){}) : Promise.resolve();
  car.then(function(){ if (!l.foto){ scrivi(null); return; } var im = new Image(); im.crossOrigin = 'anonymous'; im.onload = function(){ try { scrivi(im); } catch (e){ scrivi(null); } }; im.onerror = function(){ scrivi(null); }; im.src = l.foto; });
}

/* ════════════════════════════ a ogni fotogramma ════════════════════════════ */
var q0 = new THREE.Quaternion(), mR = new M4(), mT = new M4(), oX = new V3(), oY = new V3(), attivi = false, cresce = 0, turno = 0, fresche = 0, tempo = 0;
/* mette i monumenti sul suolo: F = quanto rilievo c'è (spuntano dal suolo insieme al canyon) */
function mette(F){
  C.m.sfera.getWorldQuaternion(q0); cresce = ss(0.18, 0.72, F);
  LISTA.forEach(function(o){
    o.g.position.copy(o.n).multiplyScalar(C.r + o.alt * F); o.g.scale.setScalar(UN * Math.max(cresce, 1e-3)); o.g.updateMatrix(); o.u.uLoc.value.copy(o.g.matrix);
    o.su.copy(o.n).applyQuaternion(q0); o.w.copy(o.g.position).applyQuaternion(q0).add(C.c); o.uF.uB.value.copy(o.w); o.uF.uS.value.copy(o.su);
    o.g.updateWorldMatrix(true, true); o.u.uGira.value.extractRotation(o.g.matrixWorld); o.cima.copy(o.w).addScaledVector(o.su, 0.098);
  });
}
/* il pezzo mobile di ognuno: ago e barra, pagina, occhio, morse dell'anello. 5.00: quando il pilota è in cima rallenta e si ferma (o.passo) */
function muove(o, t){
  var m = o.u.uParte.value, k = o.lavoro.slot, a = o.acc * o.passo;
  if (k === 'lavoro-rainink'){ var v = RIDOTTO ? 0 : Math.sin(t * 71) * 0.035 * a; m.makeTranslation(v * 0.16, v, 0); }
  else if (k === 'lavoro-olimp'){ var f = (t * 0.16) % 1, e = RIDOTTO ? 0 : ss(0.30, 0.78, f); o.giro = e; var ang = 0.06 + e * (PI - 1.36); mR.makeTranslation(0, 0, -1.32); mT.makeRotationY(-ang); m.copy(mR).multiply(mT); mR.makeTranslation(0, 0, 1.32); m.multiply(mR); }
  else if (k === 'lavoro-metalgear') m.makeTranslation(Math.sin(t * (RIDOTTO ? 0.2 : 0.8)) * 0.56, 0, 0);
  else { mR.makeTranslation(0, 4.75, 0); mT.makeRotationZ(RIDOTTO ? 0 : t * 0.25); m.copy(mR).multiply(mT); mR.makeTranslation(0, -4.75, 0); m.multiply(mR); }
}
/* ombre: una mappa sola con quattro riquadri, uno per monumento; se ne rifà uno per volta (il sole si sposta piano) */
var col0 = new THREE.Color();
function ombre(){
  camO.position.copy(LISTA[0].w).addScaledVector(SOLE, 1); camO.up.set(0, 1, 0); camO.lookAt(LISTA[0].w); camO.updateMatrixWorld(); oX.setFromMatrixColumn(camO.matrixWorld, 0); oY.setFromMatrixColumn(camO.matrixWorld, 1);
  var uT = TERR.u, prima = R.getRenderTarget(), alfa = R.getClearAlpha(); R.getClearColor(col0); uT.tMoO.value = null;
  var n = fresche ? LISTA.length : 1; fresche = 0;
  for (var j = 0; j < n; j++){
    turno = (turno + 1) % LISTA.length; var o = LISTA[turno], m0 = o.mesh.material, par = o.g.parent; vA.copy(o.w).addScaledVector(o.su, 0.043); camO.position.copy(vA).addScaledVector(SOLE, LATO_O / 2); camO.updateMatrixWorld();
    matO.uniforms.uParte = o.u.uParte; matO.uniformsNeedUpdate = true; o.mesh.material = matO; rtO.viewport.set((o.i % 2) * N_OMB, (o.i >> 1) * N_OMB, N_OMB, N_OMB); rtO.scissor.copy(rtO.viewport);
    R.setRenderTarget(rtO); R.clear(); R.render(o.mesh, camO); o.mesh.material = m0;
  }
  R.setRenderTarget(prima); R.setClearColor(col0, alfa); uT.tMoO.value = rtO.depthTexture; uT.uMoX.value.copy(oX); uT.uMoY.value.copy(oY);
  LISTA.forEach(function(o){ var v = uT.uMoO.value[o.i]; vA.copy(o.w).addScaledVector(o.su, 0.043); v.set(vA.x, vA.y, vA.z, LATO_O); });
}
/* F = rilievo di Portfolio, P = pilota, quota = quanto è alto, vista = distanza della camera dal mondo */
function aggiorna(dt, F, P, quota){
  var on = !C.rotto && !(C.fr && C.fr.fase) && LISTA.length > 0, uT = TERR.u; tempo += dt;
  /* i fasci di luce si vedono scendendo, prima dei monumenti */
  var fz = on ? ss(1.15, 0.55, quota) : 0;
  if (on && (F > 0 || fz > 0)) mette(F);
  LISTA.forEach(function(o){
    o.dist = on && F > 0.5 ? P.distanceTo(vB.copy(o.w).addScaledVector(o.su, Math.min(0.03, Math.max(0, vA.copy(P).sub(o.w).dot(o.su))))) : 9;
    var a = o.dist < 0.088 ? 1 : 0; o.acc += (a - o.acc) * (1 - Math.exp(-dt * 2.4)); if (a && !RIDOTTO) o.acc = Math.min(1, o.acc);
    o.uF.uFz.value = fz * (o.vista ? 0.20 : 0.55) * (1 - 0.85 * o.acc) * ss(0.02, 0.10, o.dist); o.fascio.visible = o.uF.uFz.value > 0.004;
  });
  var si = on && cresce > 0.01 && F > 0.02;
  if (si !== attivi){ attivi = si; gruppo.visible = si; if (si) fresche = 1; else uT.uMoN.value = 0; }
  if (!attivi) return;
  crea.u.uTempo.value = tempo; LISTA.forEach(function(o){ if (!o.foto) tela(o); o.u.uAcc.value = o.acc * (RIDOTTO ? 0.7 : 0.93 + 0.07 * Math.sin(tempo * 2.3 + o.fase));
    o.passo += ((io.ferma === o ? 0 : 1) - o.passo) * (1 - Math.exp(-dt * 3.5)); if (o.passo < 0.004) o.passo = 0; o.tempo += dt * o.passo; muove(o, o.tempo); });
  if (F > 0.6){ ombre(); uT.uMoN.value = LISTA.length; } else { uT.uMoN.value = 0; fresche = 1; }
}
function spegni(){ attivi = false; gruppo.visible = false; TERR.u.uMoN.value = 0; LISTA.forEach(function(o){ o.fascio.visible = false; o.acc = 0; }); }

/* ════════════════════════════ contatti ════════════════════════════ */
var pL = new V3(), qI = new THREE.Quaternion();
function locale(o, p, out){ pL.copy(p).sub(C.c).applyQuaternion(qI.copy(q0).invert()).sub(o.g.position).multiplyScalar(1 / (UN * Math.max(cresce, 1e-3))); return out.set(pL.dot(o.x), pL.dot(o.y), pL.dot(o.z)); }
/* il monumento abbastanza vicino da contare (raggio in unità della scena), o niente */
function presso(p, r){ if (!attivi || cresce < 0.6) return null; for (var i = 0; i < LISTA.length; i++){ vA.copy(LISTA[i].w).addScaledVector(LISTA[i].su, 0.043); if (p.distanceTo(vA) < 0.062 + r) return LISTA[i]; } return null; }
/* distanza (scena) fra un punto e il monumento o, al massimo max */
var pD = new V3();
function distanza(o, p, max){ locale(o, p, pD); return o.forme.dist(pD.x, pD.y, pD.z, max / UN) * UN; }
/* spinge fuori una palla di raggio r; in out la direzione. Restituisce quanto (0 = non tocca) */
function spinta(p, r, out){
  var o = presso(p, r); if (!o) return 0; locale(o, p, pD); var x = pD.x, y = pD.y, z = pD.z, rr = r / UN, f = o.forme, d = f.dist(x, y, z, rr); if (d >= rr) return 0;
  var e = 0.02, m = rr + 0.1, gx = f.dist(x + e, y, z, m) - f.dist(x - e, y, z, m), gy = f.dist(x, y + e, z, m) - f.dist(x, y - e, z, m), gz = f.dist(x, y, z + e, m) - f.dist(x, y, z - e, m), l = Math.hypot(gx, gy, gz); if (l < 1e-6) return 0;
  out.set(0, 0, 0).addScaledVector(o.x, gx / l).addScaledVector(o.y, gy / l).addScaledVector(o.z, gz / l).applyQuaternion(q0); return (rr - d) * UN;
}
/* gradini del basamento: quanto alzano il suolo nella direzione locale (x, y, z) */
function pedana(x, y, z){
  if (!attivi) return 0; for (var i = 0; i < LISTA.length; i++){ var n = LISTA[i].n, dx = (x - n.x) * C.r, dy = (y - n.y) * C.r, dz = (z - n.z) * C.r, d = dx * dx + dy * dy + dz * dz; if (d > 0.0018) continue; d = Math.sqrt(d) / UN;
    return UN * cresce * 0.1 * (ss(RB + 0.64, RB + 0.56, d) + ss(RB + 0.34, RB + 0.26, d) + ss(RB + 0.04, RB - 0.04, d)); }
  return 0;
}
/* ── cime (5.00): dove si può stare in piedi sopra un monumento. I triangoli veri rivolti in su stanno in una griglia vista dall'alto, così si sta sulla
   superficie che si vede; le forme degli urti sono più semplici e più grosse. Il pezzo mobile può girare: i suoi triangoli si provano tutti, nel suo riferimento */
var CELLA = 0.25, LATO_G = 40, MEZZO_G = LATO_G * CELLA / 2, mP = new M4(), mPi = new M4(), pC = new V3(), pS = new V3(), nC = new V3(), nS = new V3(), suM = new V3();
function griglia(geo, mobile){
  var p = geo.attributes.position.array, n = geo.attributes.normal.array, t = geo.attributes.aT.array, ix = geo.index.array, celle = [], T = [];
  function cella(v){ return clamp(Math.floor((v + MEZZO_G) / CELLA), 0, LATO_G - 1); }
  for (var i = 0; i < ix.length; i += 3){
    var a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3; if ((t[a + 2] > 0.5) !== mobile || Math.max(p[a + 1], p[b + 1], p[c + 1]) < 0.35) continue;
    var ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2], vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
    var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz); if (l < 1e-8) continue;
    if (nx * (n[a] + n[b] + n[c]) + ny * (n[a + 1] + n[b + 1] + n[c + 1]) + nz * (n[a + 2] + n[b + 2] + n[c + 2]) < 0) l = -l;
    if (!mobile && ny / l < 0.5) continue;
    var k = T.length; T.push(p[a], p[a + 1], p[a + 2], p[b], p[b + 1], p[b + 2], p[c], p[c + 1], p[c + 2], nx / l, ny / l, nz / l);
    if (mobile) continue;
    var i0 = cella(Math.min(p[a], p[b], p[c])), i1 = cella(Math.max(p[a], p[b], p[c])), j0 = cella(Math.min(p[a + 2], p[b + 2], p[c + 2])), j1 = cella(Math.max(p[a + 2], p[b + 2], p[c + 2]));
    for (var j = j0; j <= j1; j++) for (var h = i0; h <= i1; h++) (celle[j * LATO_G + h] || (celle[j * LATO_G + h] = [])).push(k);
  }
  return T.length ? { T: new Float32Array(T), celle: celle } : null;
}
/* quanto è sotto il punto p (lungo -su) il triangolo più vicino rivolto verso su; -1 = niente. l = quali triangoli provare (senza: tutti); normale in out */
function sottoP(T, l, p, su, out){
  var best = 1e9, kb = -1, n = l ? l.length : T.length / 12;
  for (var q = 0; q < n; q++){
    var k = l ? l[q] : q * 12, d = T[k + 9] * su.x + T[k + 10] * su.y + T[k + 11] * su.z; if (d < 0.5) continue;
    var t = (T[k + 9] * (p.x - T[k]) + T[k + 10] * (p.y - T[k + 1]) + T[k + 11] * (p.z - T[k + 2])) / d; if (t < 0 || t >= best) continue;
    var x = p.x - su.x * t, y = p.y - su.y * t, z = p.z - su.z * t, dentro = true;
    for (var e = 0; e < 3 && dentro; e++){
      var a = k + e * 3, b = k + ((e + 1) % 3) * 3, c = k + ((e + 2) % 3) * 3, ex = T[b] - T[a], ey = T[b + 1] - T[a + 1], ez = T[b + 2] - T[a + 2], wx = x - T[a], wy = y - T[a + 1], wz = z - T[a + 2], cx = T[c] - T[a], cy = T[c + 1] - T[a + 1], cz = T[c + 2] - T[a + 2];
      var px = ey * wz - ez * wy, py = ez * wx - ex * wz, pz = ex * wy - ey * wx; if (px * (ey * cz - ez * cy) + py * (ez * cx - ex * cz) + pz * (ex * cy - ey * cx) < -1e-9) dentro = false;
    }
    if (dentro){ best = t; kb = k; }
  }
  if (kb >= 0) out.set(T[kb + 9], T[kb + 10], T[kb + 11]); return kb < 0 ? -1 : best;
}
/* distanza (scena) dei piedi p dalla cima che hanno sotto: negativa se la cima è più in alto (al massimo di salto), null = niente. largo = raggio dell'appoggio:
   il corpo resta su finché ha qualcosa sotto entro quel raggio. In out la normale; in io.sotto il monumento */
function cima(p, out, salto, largo){
  io.sotto = null; var o = presso(p, 0.022); if (!o) return null;
  var s = UN * cresce, alto = salto / s, R0 = (largo || 0) / s, best = 1e9; locale(o, p, pC); pC.y += alto; if (pC.y < 0.35) return null;
  if (o.gM){ mP.copy(o.u.uParte.value); mPi.copy(mP).invert(); suM.set(0, 1, 0).transformDirection(mPi); }
  for (var i = 0; i < (R0 ? 7 : 1); i++){
    pS.copy(pC); if (i){ pS.x += Math.cos(i * PI / 3) * R0; pS.z += Math.sin(i * PI / 3) * R0; }
    var gi2 = Math.floor((pS.x + MEZZO_G) / CELLA), gj = Math.floor((pS.z + MEZZO_G) / CELLA), l = gi2 >= 0 && gj >= 0 && gi2 < LATO_G && gj < LATO_G ? o.gF.celle[gj * LATO_G + gi2] : null;
    var t = l ? sottoP(o.gF.T, l, pS, C_SU, nS) : -1; if (t >= 0 && t < best - (i ? 0.02 : 0)){ best = t; nC.copy(nS); }
    if (o.gM && !i){ t = sottoP(o.gM.T, null, pS.applyMatrix4(mPi), suM, nS); if (t >= 0 && t < best){ best = t; nC.copy(nS).transformDirection(mP); } }
  }
  if (best > 1e8) return null;
  out.set(0, 0, 0).addScaledVector(o.x, nC.x).addScaledVector(o.y, nC.y).addScaledVector(o.z, nC.z).applyQuaternion(q0); io.sotto = o; return (best - alto) * s;
}
var C_SU = new V3(0, 1, 0);
/* i punti comodi delle cime: piani, larghi più dei piedi, senza niente che sporge intorno. Chi ci scende sopra senza toccare i tasti di direzione ci viene portato piano */
function comodi(G){
  var N = 76, q = 0.12, h = new Float32Array(N * N).fill(-1), nx = new Float32Array(N * N), nz = new Float32Array(N * N), l = [], scelti = [], i, j, di, dj, p = new V3(), n = new V3();
  for (j = 0; j < N; j++) for (i = 0; i < N; i++){
    p.set((i - N / 2) * q, 9.9, (j - N / 2) * q); var ce = G.celle[Math.floor((p.z + MEZZO_G) / CELLA) * LATO_G + Math.floor((p.x + MEZZO_G) / CELLA)], t = ce ? sottoP(G.T, ce, p, C_SU, n) : -1;
    if (t >= 0 && n.y > 0.8){ var k = j * N + i; h[k] = 9.9 - t; nx[k] = n.x / n.y; nz[k] = n.z / n.y; }
  }
  for (j = 3; j < N - 3; j++) for (i = 3; i < N - 3; i++){
    var a = h[j * N + i], w = 0, sporge = 0; if (a < 2) continue;
    for (dj = -3; dj <= 3; dj++) for (di = -3; di <= 3; di++){ if (di * di + dj * dj > 10) continue; var b = h[(j + dj) * N + i + di] - a + (nx[j * N + i] * di + nz[j * N + i] * dj) * q; if (Math.abs(b) < 0.07) w++; else if (b > 0.2) sporge++; }
    if (w > 6 && sporge < 5) l.push({ v: w - sporge * 2 + a * 0.4 - Math.hypot(nx[j * N + i], nz[j * N + i]) * 8, x: (i - N / 2) * q, y: a, z: (j - N / 2) * q });
  }
  l.sort(function(a, b){ return b.v - a.v; });
  for (i = 0; i < l.length && scelti.length < 48; i++) if (!scelti.some(function(s){ return Math.hypot(s.x - l[i].x, s.y - l[i].y, s.z - l[i].z) < 0.42; })) scelti.push(l[i]);
  return scelti;
}
/* il punto comodo più vicino sotto i piedi p: in out lo spostamento (scena) per arrivarci sopra. Restituisce quanto tira (0 = niente) */
function posto(p, out){
  var o = presso(p, 0.03); if (!o) return 0; locale(o, p, pC); var m = null, dm = 1.5;
  for (var i = 0; i < o.posti.length; i++){ var s = o.posti[i], giu = pC.y - s.y, d = Math.hypot(s.x - pC.x, s.z - pC.z); if (giu > -0.1 && giu < 4 && d < dm){ dm = d; m = s; } }
  if (!m) return 0; out.set(0, 0, 0).addScaledVector(o.x, m.x - pC.x).addScaledVector(o.z, m.z - pC.z).applyQuaternion(q0).multiplyScalar(UN * cresce);
  return ss(1.5, 1, dm) * ss(4, 2.4, pC.y - m.y);
}
/* primo punto di un raggio (o, d) contro i monumenti fra t0 e t1; -1 = niente */
var pR = new V3();
function raggio(o, d, t0, t1){
  if (!attivi || cresce < 0.6) return -1; var best = -1;
  for (var i = 0; i < LISTA.length; i++){ var a = LISTA[i]; vC.copy(a.w).addScaledVector(a.su, 0.043).sub(o); var b = vC.dot(d), q = vC.lengthSq() - b * b, R2 = 0.062 * 0.062; if (q > R2) continue; var h = Math.sqrt(R2 - q), t = Math.max(t0, b - h), fine = Math.min(t1, b + h);
    for (var k = 0; k < 80 && t < fine; k++){ var s = distanza(a, pR.copy(o).addScaledVector(d, t), 0.03); if (s < 0.00006){ if (best < 0 || t < best) best = t; break; } t += Math.max(s, 0.00005); } }
  return best;
}
/* sole sul punto p con i monumenti davanti (0..1) */
function sole(p){ if (!attivi) return 1; var o = presso(p, 0.12); if (!o) return 1; var t = 0.0012, v = 1; for (var k = 0; k < 26 && t < 0.16; k++){ var s = distanza(o, pR.copy(p).addScaledVector(SOLE, t), 0.02); v = Math.min(v, s / (t * 0.05 + 0.0002)); if (v <= 0) return 0; t += Math.max(s * 0.9, 0.0006); } return clamp(v, 0, 1); }

/* sotto = il monumento trovato dall'ultima cima(); ferma = il monumento su cui sta il pilota (lo dice gioco.js) */
var io = { corpo: C, crea: crea, lista: LISTA, gruppo: gruppo, aggiorna: aggiorna, spegni: spegni, spinta: spinta, pedana: pedana, raggio: raggio, sole: sole, distanza: distanza, presso: presso, cima: cima, posto: posto, sotto: null, ferma: null, attivi: function(){ return attivi; },
  radici: function(){ return [gruppo].concat(LISTA.map(function(o){ return o.fascio; })); } };
return io;
};
})();
