/* Suoni del Game Mode (dalla 5.00): si carica con mondi/gioco.js, solo sul computer. Nessun file audio da scaricare: tutto nasce qui.
   Lo stesso file lavora in due posti:
   - in un worker («Fucina») calcola i suoni campione per campione, all'avvio del gioco, senza rubare tempo al disegno;
   - nella pagina (SuoniNemesi) li suona: a destra e a sinistra, vicini e lontani, e tiene accesi i suoni continui.
   Catena: effetti, motori, ambiente e raggio → mondo (si chiude quando si apre un pannello) + comandi + sala (riverbero) → compressore →
   limitatore → volume. Le botte dei mondi che si rompono saltano il compressore: devono restare molto più forti del resto.
   I suoni seguono i tempi veri di gioco.js: LASER_CARICA (carica del braccio), FR_T (crepe, pezzi sospesi, ritorno) e la legge con cui
   ogni pezzo parte e si richiude nello shader FRANTUMA di mondi.js. Se cambiano quelli, vanno cambiati anche qui (TEMPI). */
(function(){
'use strict';
var TEMPI = { carica: 0.36, crepe: 3.0, ritorno: 3.6, fronte: 0.42, raffredda: 2.2 };
/* com'è il suolo di ogni mondo sotto i piedi (stesso ordine dei tipi di terreno.js) */
var SUOLI = [
  { tonfo: 82, peso: 0.55, n: 14, f0: 700, f1: 2600, tau: 0.0024, rum: 1500, q: 0.6, rt: 0.030, rv: 0.55 },                  // centro: regolite, polvere compatta
  { tonfo: 88, peso: 0.45, n: 30, f0: 1300, f1: 5200, tau: 0.0017, rum: 2500, q: 0.5, rt: 0.045, rv: 0.85 },                 // portfolio: sabbia di rame
  { tonfo: 74, peso: 0.60, n: 10, f0: 500, f1: 1700, tau: 0.0032, rum: 1100, q: 0.5, rt: 0.036, rv: 0.60, erba: 0.22 },      // studio: terra ed erba
  { tonfo: 118, peso: 0.45, n: 7, f0: 2200, f1: 6500, tau: 0.0060, rum: 3200, q: 0.7, rt: 0.012, rv: 0.40, vetro: 0.42 },    // tool: ossidiana, dura come il vetro
  { tonfo: 90, peso: 0.40, n: 44, f0: 1000, f1: 4600, tau: 0.0034, rum: 3000, q: 0.8, rt: 0.050, rv: 0.45 },                 // contatti: neve ghiacciata
  { tonfo: 78, peso: 0.60, n: 16, f0: 420, f1: 1900, tau: 0.0046, rum: 900, q: 0.6, rt: 0.030, rv: 0.55, sfrigola: 0.20 },   // area riservata: crosta di lava
  { tonfo: 64, peso: 0.75, n: 4, f0: 300, f1: 900, tau: 0.0050, rum: 480, q: 0.9, rt: 0.045, rv: 0.65, molle: 0.30 }         // bio: suolo morbido
];

/* ════════════════════════════ fucina: i suoni campione per campione ════════════════════════════ */
function Fucina(SR){
  var TAU = Math.PI * 2, exp = Math.exp, tanh = Math.tanh, sin = Math.sin, sx = 0, dx = 0;   // sx, dx = campione di sinistra e di destra che ogni strato lascia
  function caso(s){ s = (s * 2654435761) >>> 0 || 1; return function(){ s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  function tela(dur, canali){ var o = []; for (var i = 0; i < (canali || 2); i++) o.push(new Float32Array(Math.ceil(dur * SR))); return o; }
  function fra(a, b, x){ return a * Math.pow(b / a, x); }   // fra due frequenze, a orecchio
  function liscio(a, b, x){ x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }
  /* filtro a stati: l basso, m banda, h alto; la frequenza si può muovere senza fischi */
  function Filtro(f, q){ this.a = this.b = this.l = this.m = this.h = 0; this.metti(f, q || 0.707); }
  Filtro.prototype.metti = function(f, q){ if (q) this.k = 1 / q; var g = Math.tan(Math.PI * Math.min(Math.max(f, 8), SR * 0.44) / SR); this.a1 = 1 / (1 + g * (g + this.k)); this.a2 = g * this.a1; this.a3 = g * this.a2; };
  Filtro.prototype.va = function(x){
    var v3 = x - this.b, v1 = this.a1 * this.a + this.a2 * v3, v2 = this.b + this.a2 * this.a + this.a3 * v3;
    this.a = 2 * v1 - this.a; this.b = 2 * v2 - this.b; this.l = v2; this.m = v1 * this.k; this.h = x - this.k * v1 - v2; return v2; };
  function rosa(r){ var a = 0, b = 0, c = 0, d = 0, e = 0, f = 0, g = 0; return function(){ var w = r() * 2 - 1; a = 0.99886 * a + w * 0.0555179; b = 0.99332 * b + w * 0.0750759; c = 0.969 * c + w * 0.153852; d = 0.8665 * d + w * 0.3104856; e = 0.55 * e + w * 0.5329522; f = -0.7616 * f - w * 0.016898; var p = a + b + c + d + e + f + g + w * 0.5362; g = w * 0.115926; return p * 0.22; }; }
  function bruno(r){ var y = 0; return function(){ y = (y + 0.03 * (r() * 2 - 1)) / 1.012; return y * 3.4; }; }
  function lento(r, f){ var a = r(), b = r(), t = r(), p = f / SR; return function(){ t += p; if (t >= 1){ t -= 1; a = b; b = r(); } return a + (b - a) * t * t * (3 - 2 * t); }; }   // caso che cambia piano, 0..1
  function strato(o, da, dur, fn){
    var L = o[0], R = o[1], a = Math.max(0, Math.floor(da * SR)), n = Math.min(L.length - a, Math.floor(dur * SR));
    for (var i = 0; i < n; i++){ fn(i / SR, i); L[a + i] += sx; if (R) R[a + i] += dx; }
  }
  function lati(pan){ var a = ((pan || 0) + 1) * Math.PI / 4; return [Math.cos(a) * 1.4142, sin(a) * 1.4142]; }
  /* onda di scoppio (Friedlander): fronte ripido, poi la depressione */
  function botto(o, t0, T, A, pan){ var g = lati(pan); strato(o, t0, T * 8, function(t){ var y = A * (1 - exp(-t / 0.0002)) * (1 - t / T) * exp(-t / T); sx = y * g[0]; dx = y * g[1]; }); }
  /* colpo basso che scende: dr aggiunge le armoniche che si sentono anche dalle casse del portatile */
  function sotto(o, t0, fa, fb, tf, A, tau, dr, att){ var fase = 0; strato(o, t0, tau * 7, function(t){ fase += TAU * (fb + (fa - fb) * exp(-t / tf)) / SR; sx = dx = A * tanh(sin(fase) * dr) * (1 - exp(-t / (att || 0.002))) * exp(-t / tau); }); }
  /* pietra: modi smorzati di un corpo irregolare, più il graffio del contatto. duro: 0,6 terra, 1 roccia, 2,5 vetro */
  var RAP = [1, 1.47, 1.93, 2.62, 3.38, 4.4];
  function pietra(o, t0, f0, A, pan, r, duro, modi){
    var L = o[0], R = o[1], n0 = Math.floor(t0 * SR), g = lati(pan), i, y;
    if (n0 < 0 || n0 >= L.length) return;
    for (var m = 0; m < (modi || 5); m++){
      var f = f0 * RAP[m] * (0.92 + 0.16 * r()); if (f > SR * 0.4) break;
      var tau = duro * (0.6 + 0.8 * r()) * 0.05 * Math.pow(100 / f, 0.56), am = A * (0.45 + 0.9 * r()) / Math.pow(m + 1, 0.7), q = exp(-1 / (tau * SR)), c = 2 * q * Math.cos(TAU * f / SR), q2 = q * q, y1 = q * sin(TAU * f / SR), y2 = 0, n = Math.min(L.length - n0, Math.floor(tau * 7 * SR));
      for (i = 0; i < n; i++){ y = y1; L[n0 + i] += y * am * g[0]; if (R) R[n0 + i] += y * am * g[1]; y = c * y1 - q2 * y2; y2 = y1; y1 = y; }
    }
    var fl = new Filtro(Math.min(f0 * 4.5, 9000), 0.7), tn = 0.0012 + 0.35 / (f0 + 60), nn = Math.min(L.length - n0, Math.floor(tn * 6 * SR));
    for (i = 0; i < nn; i++){ fl.va((r() * 2 - 1) * exp(-i / SR / tn)); y = fl.m * A * 1.1; L[n0 + i] += y * g[0]; if (R) R[n0 + i] += y * g[1]; }
  }
  /* granelli: tanti piccoli schiocchi (sabbia, neve, ghiaia) sparsi in dur secondi; sparso > 1 li ammucchia all'inizio */
  function grani(o, t0, dur, n, f0, f1, tau, A, r, sparso, largo){
    var L = o[0], R = o[1];
    for (var k = 0; k < n; k++){
      var u = Math.pow(r(), sparso || 1), n0 = Math.floor((t0 + u * dur) * SR), f = fra(f0, f1, r()), ta = tau * (0.5 + r()), am = A * (0.25 + 0.75 * r() * r()) * (1 - 0.6 * u), g = lati((r() * 2 - 1) * (largo === undefined ? 0.5 : largo)), ph = r() * TAU, w = TAU * f / SR, n1 = Math.min(L.length - n0, Math.floor(ta * 7 * SR));
      if (n0 < 0) continue;
      for (var i = 0; i < n1; i++){ var y = sin(ph + w * i) * exp(-i / SR / ta) * (i < 8 ? i / 8 : 1) * am; L[n0 + i] += y * g[0]; if (R) R[n0 + i] += y * g[1]; }
    }
  }
  /* rifiniture: niente corrente continua, coda che si spegne, picco dato */
  function rifinisci(o, picco, coda, forza){
    var n = o[0].length, m = 0, i, c = Math.floor((coda || 0.03) * SR), q = exp(-TAU * 22 / SR);
    o.forEach(function(d){ var x1 = 0, y1 = 0; for (var i = 0; i < n; i++){ var x = d[i], y = x - x1 + q * y1; x1 = x; y1 = y; if (forza) y = tanh(y * forza) / forza; d[i] = i > n - c ? y * (n - i) / c : y; var a = Math.abs(d[i]); if (a > m) m = a; } });
    if (m > 0) o.forEach(function(d){ var k = picco / m; for (i = 0; i < n; i++) d[i] *= k; });
    return o;
  }
  /* anello: la fine si scioglie nell'inizio, così si ripete senza scatti */
  function anello(o, dur, picco){
    var n = Math.floor(dur * SR), s = o[0].length - n, m = 0, i;
    o = o.map(function(d){ var e = d.slice(0, n); for (var i = 0; i < s; i++){ var k = i / s; e[i] = d[i] * Math.sqrt(k) + d[n + i] * Math.sqrt(1 - k); } for (i = 0; i < n; i++) m = Math.max(m, Math.abs(e[i])); return e; });
    o.forEach(function(d){ for (i = 0; i < n; i++) d[i] *= picco / m; }); return o;
  }
  function capovolgi(o){ o.forEach(function(d){ d.reverse(); }); return o; }
  function unisci(o, p, da, k){ var a = Math.floor(da * SR); o.forEach(function(d, c){ var q = p[c] || p[0], n = Math.min(q.length, d.length - a); for (var i = 0; i < n; i++) d[a + i] += q[i] * k; }); }

  /* detriti che volano e ricadono: grandi all'inizio, piccoli alla fine */
  function detriti(o, da, quanti, media, fino, A, r){
    for (var i = 0; i < quanti; i++){ var t = -Math.log(1 - r() * 0.985) * media; if (t > fino) t = r() * fino; pietra(o, da + t, fra(170, 2800, Math.pow(r(), 0.8)), A * exp(-t / (media * 1.5)) * (0.25 + 0.75 * r()), (r() * 2 - 1) * 0.95, r, 1, 4); }
  }

  var FAI = {
    /* sala: riverbero di uno spazio grande; gli acuti si spengono prima dei bassi */
    sala: function(){
      var o = tela(2.8, 2);
      o.forEach(function(d, c){
        var r = caso(31 + c * 7), y = 0, n = d.length, i;
        for (i = 0; i < n; i++){ var t = i / SR, k = 1 - exp(-TAU * (650 + 8500 * exp(-t / 0.42)) / SR); y += k * ((r() * 2 - 1) - y); d[i] = y * (0.75 * exp(-t / 0.36) + 0.4 * exp(-t / 0.72)) * liscio(0.012, 0.05, t) / Math.sqrt(k); }
        for (i = 0; i < 11; i++){ var a = Math.floor((0.013 + 0.085 * Math.pow(r(), 1.2)) * SR); d[a] += (r() < 0.5 ? -1 : 1) * (0.9 - i * 0.05); }   // prime pareti
      });
      return rifinisci(o, 0.9, 0.3);
    },
    /* getto: il ruggito dei propulsori, con la turbolenza e gli schiocchi dei gas */
    getto: function(){
      var D = 5, o = tela(D + 0.5, 2);
      [0, 1].forEach(function(c){
        var r = caso(101 + c), p = rosa(caso(111 + c)), b = bruno(caso(121 + c)), a1 = lento(caso(131 + c), 17), a2 = lento(caso(141), 5.3), a3 = lento(caso(151 + c), 61), f = new Filtro(1500, 0.6), d = o[c];
        for (var i = 0; i < d.length; i++){ var u = a1(), v = a2(), w = a3(); f.va(p() * 1.5 + b() * 0.9); var y = f.l * (0.42 + 0.5 * u + 0.35 * v) * (0.7 + 0.6 * w); y = y > 0 ? y * 1.35 : y; d[i] = tanh(y * 1.6); }   // i gas veri battono più in un verso: suono più «strappato»
      });
      return anello(o, D, 0.8);
    },
    /* aria: soffio largo per vento, sibilo dei propulsori e atmosfere */
    aria: function(){
      var D = 6, o = tela(D + 0.6, 2);
      [0, 1].forEach(function(c){ var r = caso(201 + c), p = rosa(caso(211 + c)), a = lento(caso(221 + c), 2.3), d = o[c]; for (var i = 0; i < d.length; i++) d[i] = (p() * 0.8 + (r() * 2 - 1) * 0.22) * (0.75 + 0.5 * a()); });
      return anello(o, D, 0.8);
    },
    /* crepitio: braci, lava, schegge calde */
    crepitio: function(){
      var D = 5, o = tela(D + 0.4, 2), r = caso(301), i;
      for (i = 0; i < 210; i++){ var t = r() * (D + 0.35), g = Math.pow(r(), 3); grani(o, t, 0.012 + 0.02 * g, 2 + Math.floor(g * 7), 900, 6500, 0.0012 + 0.002 * g, 0.12 + 0.9 * g, r, 1.5, 0.9); }
      for (i = 0; i < 16; i++) pietra(o, r() * D, fra(140, 420, r()), 0.35 * r(), r() * 1.6 - 0.8, r, 0.7, 3);
      return anello(o, D, 0.9);
    },
    /* campana: vetro leggero (do alto) per i segnali; corda: più calda e bassa (do centrale) per gli accordi */
    campana: function(){
      var o = tela(1.7, 2), P = [[1, 1, 0.5], [2.003, 0.34, 0.33], [3.01, 0.16, 0.2], [4.17, 0.10, 0.12], [5.43, 0.07, 0.07], [8.2, 0.05, 0.03]];
      P.forEach(function(p, j){ [0, 1].forEach(function(c){ var w = TAU * 1046.5 * p[0] * (1 + (c ? 1 : -1) * 0.0006 * (j + 1)) / SR, d = o[c]; for (var i = 0; i < d.length; i++){ var t = i / SR; d[i] += sin(w * i) * p[1] * (1 - exp(-t / 0.0016)) * exp(-t / p[2]); } }); });
      grani(o, 0, 0.004, 5, 3000, 8000, 0.001, 0.12, caso(9), 1, 0.4);
      return rifinisci(o, 0.8, 0.2);
    },
    corda: function(){
      var o = tela(3.4, 2), P = [[0.5, 0.35, 1.5], [1, 1, 1.2], [2.001, 0.42, 0.8], [3.004, 0.22, 0.5], [4.01, 0.12, 0.3], [6.02, 0.05, 0.16]];
      P.forEach(function(p, j){ [0, 1].forEach(function(c){ var w = TAU * 261.63 * p[0] / SR, d = o[c], de = (c ? 1 : -1) * 0.0011; for (var i = 0; i < d.length; i++){ var t = i / SR; d[i] += (sin(w * i * (1 + de)) + 0.6 * sin(w * i * (1 - de * 2.1) + 1)) * p[1] * (1 - exp(-t / 0.018)) * exp(-t / p[2]); } }); });
      return rifinisci(o, 0.8, 0.4);
    },
    /* accensione della tuta: relè, turbina che sale, spinta */
    accendi: function(){
      var o = tela(2.6, 2), r = caso(401), f1 = 0, f2 = 0, L = new Filtro(300, 0.9), a = rosa(caso(402)), b = rosa(caso(403)), A = new Filtro(300, 0.8), B = new Filtro(300, 0.8);
      [0, 0.09, 0.16, 0.2].forEach(function(t, i){ pietra(o, t, 900 + i * 260, 0.22, i % 2 ? 0.4 : -0.4, r, 0.8, 4); grani(o, t, 0.006, 4, 2500, 7000, 0.001, 0.2, r, 1, 0.3); });
      strato(o, 0.1, 2.4, function(t, i){ var k = liscio(0, 1.5, t), f = fra(46, 392, k), e = liscio(0, 0.9, t) * exp(-Math.max(0, t - 1.4) / 0.3); f1 += f / SR; f2 += f * 1.507 / SR; if (!(i & 31)) L.metti(260 + 2600 * k, 1.1); var s = (f1 % 1) * 2 - 1, q = (f2 % 1) * 2 - 1; L.va((s + q * 0.6) * 0.5); sx = L.l * e * 0.24 + sin(TAU * f1 * 2) * e * 0.05; dx = L.l * e * 0.24 + sin(TAU * f1 * 2.004) * e * 0.05; });
      strato(o, 0.25, 2.3, function(t, i){ if (!(i & 31)){ var f = 160 + 2600 * liscio(0, 1.3, t); A.metti(f); B.metti(f * 1.05); } var e = liscio(0, 1.2, t) * exp(-Math.max(0, t - 1.25) / 0.32) * 0.75; A.va(a()); B.va(b()); sx = A.l * e; dx = B.l * e; });
      botto(o, 1.5, 0.02, 0.5); sotto(o, 1.5, 120, 42, 0.09, 0.5, 0.26, 1.7);
      return rifinisci(o, 0.85, 0.3, 1.2);
    },
    spegni: function(){
      var o = tela(1.7, 2), f1 = 0, L = new Filtro(2000, 1), a = rosa(caso(411)), b = rosa(caso(412)), A = new Filtro(300), B = new Filtro(300);
      strato(o, 0, 1.6, function(t, i){ var f = fra(330, 34, liscio(0, 1.25, t)), e = (1 - exp(-t / 0.02)) * exp(-t / 0.5); f1 += f / SR; if (!(i & 31)){ L.metti(180 + 2400 * exp(-t / 0.3)); A.metti(120 + 2600 * exp(-t / 0.22)); B.metti(130 + 2500 * exp(-t / 0.22)); } L.va((f1 % 1) * 2 - 1); A.va(a()); B.va(b()); sx = L.l * e * 0.3 + A.l * e * 0.8; dx = L.l * e * 0.3 + B.l * e * 0.8; });
      pietra(o, 0.95, 620, 0.22, 0.2, caso(413), 0.9, 4); pietra(o, 1.06, 480, 0.18, -0.2, caso(414), 0.9, 4);
      return rifinisci(o, 0.7, 0.3, 1);
    },
    /* carica del salto: servomotori che si piegano e gas che si accende */
    carica: function(){
      var o = tela(0.42, 2), f = 0, g = 0, r = caso(421), H = new Filtro(3000, 0.8), n = rosa(caso(422));
      strato(o, 0, 0.36, function(t, i){ var q = 250 - 90 * liscio(0, 0.2, t) + 130 * liscio(0.2, 0.36, t), e = liscio(0, 0.03, t) * (1 - liscio(0.28, 0.36, t)); f += q / SR; g += q * 2.98 / SR; if (!(i & 31)) H.metti(900 + 4200 * liscio(0.05, 0.36, t)); H.va(n()); sx = (sin(TAU * f + 1.6 * sin(TAU * g)) * 0.16 + H.m * (0.15 + 0.9 * liscio(0.05, 0.36, t))) * e; dx = (sin(TAU * f + 1.4 * sin(TAU * g + 0.6)) * 0.16 + H.m * (0.15 + 0.8 * liscio(0.05, 0.36, t))) * e; });
      return rifinisci(o, 0.6, 0.05);
    },
    /* decollo: lo scoppio dell'accensione, poi il getto che si apre e si allontana dal suolo */
    decollo: function(){
      var o = tela(1.6, 2), a = rosa(caso(431)), b = rosa(caso(432)), A = new Filtro(400, 0.7), B = new Filtro(400, 0.7), tu = lento(caso(433), 24), r = caso(434);
      botto(o, 0, 0.008, 0.7); botto(o, 0.018, 0.02, 0.5); sotto(o, 0, 150, 44, 0.07, 0.75, 0.2, 1.8);
      strato(o, 0, 1.55, function(t, i){ if (!(i & 31)){ var f = 260 + 5200 * (1 - exp(-t / 0.02)) * exp(-t / 0.2); A.metti(f); B.metti(f * 1.08); } var e = (1 - exp(-t / 0.006)) * (exp(-t / 0.12) + 0.45 * exp(-t / 0.45)) * (0.65 + 0.7 * tu()); A.va(a()); B.va(b()); sx = A.l * e * 1.7; dx = B.l * e * 1.7; });
      grani(o, 0.01, 0.5, 70, 900, 5000, 0.0016, 0.22, r, 1.8, 0.8);
      return rifinisci(o, 0.9, 0.2, 1.4);
    },
    /* il braccio si arma: servomotore, energia che si raccoglie nel palmo, scariche sempre più fitte; finisce di netto un attimo prima del colpo */
    arma: function(){
      var T = TEMPI.carica, o = tela(T + 0.06, 2), r = caso(501), a = 0, b = 0, c = 0, s = 0, S = new Filtro(500, 1.2), A = new Filtro(400, 2.6), B = new Filtro(400, 2.6), n = caso(502), m = caso(503), fine = T - 0.012;
      strato(o, 0, 0.22, function(t){ s += (260 + 300 * liscio(0, 0.12, t) - 120 * liscio(0.14, 0.22, t)) / SR; var e = liscio(0, 0.015, t) * (1 - liscio(0.15, 0.22, t)) * 0.09; sx = sin(TAU * s + 1.8 * sin(TAU * s * 3.01)) * e; dx = sin(TAU * s + 1.8 * sin(TAU * s * 2.99 + 0.5)) * e; });
      strato(o, 0, T + 0.02, function(t, i){
        var k = t / T, e = Math.pow(Math.min(1, k), 2.1) * (1 - liscio(fine - 0.014, fine, t)), f = fra(98, 784, Math.pow(Math.min(1, k), 1.25));
        a += f / SR; b += f * 1.006 / SR; c += f * 2 / SR; if (!(i & 31)){ S.metti(300 + 5200 * k * k); var q = fra(420, 5200, Math.min(1, k)); A.metti(q); B.metti(q * 1.12); }
        S.va(((a % 1) + (b % 1) - 1) * 0.8); A.va(n() * 2 - 1); B.va(m() * 2 - 1);
        sx = (S.l * 0.42 + A.m * 0.75 + sin(TAU * c) * 0.12) * e; dx = (S.l * 0.42 + B.m * 0.75 + sin(TAU * c * 1.003) * 0.12) * e; });
      for (var t = 0.03, passo = 0.034; t < fine - 0.004; t += passo, passo = Math.max(0.0055, passo * 0.84)) grani(o, t, 0.002, 3, 2600, 8200, 0.0009, 0.1 + 0.5 * Math.pow(t / T, 1.6), r, 1, 0.8);
      return rifinisci(o, 0.8, 0.01, 1.1);
    },
    /* il colpo che parte: schiocco dell'aria, frustata che scende di tono, spinta bassa, strappo */
    laser: function(){
      var o = tela(1.5, 2), a = rosa(caso(511)), b = rosa(caso(512)), A = new Filtro(4000, 0.8), B = new Filtro(4000, 0.8), p = 0, q = 0, r = caso(513), w = 0;
      botto(o, 0, 0.0011, 1.0); botto(o, 0.0015, 0.007, 0.75); botto(o, 0.012, 0.022, 0.4);
      strato(o, 0, 0.9, function(t){ var f = 104 + 5600 * exp(-t / 0.021) + 1150 * exp(-t / 0.085); p += f / SR; q += f * 1.013 / SR; w += 98 / SR; var e = (1 - exp(-t / 0.0004)) * (0.75 * exp(-t / 0.075) + 0.2 * exp(-t / 0.24)); sx = tanh(sin(TAU * p + 1.3 * sin(TAU * w)) * 2.6) * e * 0.62; dx = tanh(sin(TAU * q + 1.3 * sin(TAU * w + 0.8)) * 2.6) * e * 0.62; });
      sotto(o, 0, 190, 47, 0.045, 1.0, 0.17, 1.9);
      strato(o, 0, 1.4, function(t, i){ if (!(i & 31)){ var f = 420 + 11000 * exp(-t / 0.045) + 1800 * exp(-t / 0.3); A.metti(f); B.metti(f * 0.93); } var e = (1 - exp(-t / 0.0005)) * (1.1 * exp(-t / 0.05) + 0.26 * exp(-t / 0.33)); A.va(a()); B.va(b()); sx = A.l * e * 1.5; dx = B.l * e * 1.5; });
      grani(o, 0.004, 0.45, 60, 2200, 9000, 0.0011, 0.3, r, 2.4, 0.9);
      return rifinisci(o, 0.95, 0.3, 1.5);
    },
    /* il raggio che resta: arco elettrico irregolare (rumore che scatta 98 volte al secondo), ringhio basso, canto metallico, aria che brucia.
       Le frequenze sono multiple di 1/4 di hertz: in 4 secondi tornano al punto di partenza */
    raggio: function(){
      var D = 4, o = tela(D + 0.4, 2);
      [0, 1].forEach(function(c){
        var r = caso(521 + c), d = o[c], am = 1, am2 = 0.5, pr = 0, BP = new Filtro(2300, 0.55), LP = new Filtro(520, 1.3), HP = new Filtro(5200, 0.7), l1 = lento(caso(531 + c), 7), l2 = lento(caso(541 + c), 2.7), l3 = lento(caso(551 + c), 47), l4 = lento(caso(561), 11), g = c ? 1 : -1;
        for (var i = 0; i < d.length; i++){
          var t = i / SR, f = (98 * t + c * 0.11) % 1, u = l1(), v = l2(), z = l4(); if (f < pr){ am = 0.3 + 0.9 * r(); am2 = r() < 0.7 ? 0.2 + 0.7 * r() : 0; } pr = f;
          var arco = am * exp(-f * 5.5) + am2 * exp(-((f + 0.5) % 1) * 7), w = r() * 2 - 1; BP.va(w * arco);
          var s = ((49 * t) % 1) * 2 - 1, s2 = ((49.25 * t + 0.3 * c) % 1) * 2 - 1, s3 = ((98.25 * t + 0.6) % 1) * 2 - 1; if (!(i & 31)) LP.metti(300 + 620 * v + 160 * u); LP.va((s + s2 + s3 * 0.8) * 0.4 + w * 0.12 * arco);
          HP.va(w); var canto = sin(TAU * 1176 * t + (1.2 + 2.6 * v) * sin(TAU * 98 * t) + g * 0.7) * 0.5 + sin(TAU * 1764.5 * t + (0.8 + 2 * u) * sin(TAU * 147 * t + g)) * 0.35;
          d[i] = tanh((LP.l * 1.5 + BP.m * 1.9 * (0.6 + 0.8 * u) + sin(TAU * 49 * t) * 0.55 + canto * 0.13 * (0.4 + z) + HP.h * 0.13 * (0.3 + 1.1 * l3())) * 1.25);
        }
      });
      return anello(o, D, 0.85);
    },
    /* il raggio si spegne: il tono cade, il palmo sfiata */
    basta: function(){
      var o = tela(0.9, 2), p = 0, L = new Filtro(1500, 1.4), H = new Filtro(3500, 0.7), G = new Filtro(3500, 0.7), a = caso(571), b = caso(572), r = caso(573);
      strato(o, 0, 0.85, function(t, i){ var f = 38 + 420 * exp(-t / 0.075); p += f / SR; if (!(i & 31)){ L.metti(140 + 3000 * exp(-t / 0.07)); var q = 1800 + 4200 * exp(-t / 0.2); H.metti(q); G.metti(q * 1.1); } L.va((p % 1) * 2 - 1); H.va(a() * 2 - 1); G.va(b() * 2 - 1); var e = (1 - exp(-t / 0.002)) * exp(-t / 0.13), h = (1 - exp(-t / 0.01)) * exp(-t / 0.17) * 0.22; sx = L.l * e * 0.8 + H.m * h; dx = L.l * e * 0.8 + G.m * h; });
      for (var t = 0.02, q = 0.012; t < 0.5; t += q, q *= 1.33) grani(o, t, 0.002, 3, 2200, 7000, 0.001, 0.28 * exp(-t / 0.2), r, 1, 0.7);
      return rifinisci(o, 0.7, 0.2, 1);
    },
    /* il raggio tocca il mondo: botto secco, roccia che si spacca, materia che frigge */
    colpo: function(){
      var o = tela(1.9, 2), r = caso(601), a = rosa(caso(602)), b = rosa(caso(603)), A = new Filtro(4000), B = new Filtro(4000), H = new Filtro(3400, 0.7), G = new Filtro(3700, 0.7), l = lento(caso(604), 38), m = lento(caso(605), 38);
      botto(o, 0, 0.0022, 0.8); botto(o, 0.002, 0.012, 1.0); sotto(o, 0, 130, 36, 0.08, 0.95, 0.3, 1.8);
      for (var i = 0; i < 16; i++) pietra(o, 0.002 + 0.11 * Math.pow(r(), 1.7), fra(150, 1500, r()), 0.55 * (0.4 + 0.6 * r()), r() * 1.6 - 0.8, r, 1, 5);
      strato(o, 0, 1.0, function(t, i){ if (!(i & 31)){ var f = 240 + 6500 * exp(-t / 0.07); A.metti(f); B.metti(f * 1.06); } var e = exp(-t / 0.11) + 0.12 * exp(-t / 0.4); A.va(a()); B.va(b()); sx = A.l * e * 1.7; dx = B.l * e * 1.7; });
      strato(o, 0.02, 1.8, function(t){ var e = (1 - exp(-t / 0.03)) * exp(-t / 0.42) * 0.42, u = l(), v = m(); H.va(r() * 2 - 1); G.va(r() * 2 - 1); sx = H.h * e * u * u * 1.6; dx = G.h * e * v * v * 1.6; });
      detriti(o, 0.12, 22, 0.35, 1.2, 0.3, r);
      return rifinisci(o, 0.95, 0.3, 1.6);
    },
    /* le crepe corrono: la pietra geme, si strappa sempre più fitta, il mondo rimbomba sempre più forte */
    crepe: function(){
      var T = TEMPI.crepe, o = tela(T + 0.35, 2), r = caso(611), i, a = bruno(caso(612)), b = bruno(caso(613)), A = new Filtro(130, 0.8), B = new Filtro(140, 0.8), am = lento(caso(614), 9);
      strato(o, 0, T + 0.3, function(t, i){ var k = Math.min(1, t / T), e = (0.10 + 0.9 * k * k) * (0.55 + 0.7 * am()) * (1 - liscio(T, T + 0.25, t)); if (!(i & 63)){ A.metti(90 + 190 * k * k); B.metti(96 + 200 * k * k); } A.va(a()); B.va(b()); sx = A.l * e * 1.5; dx = B.l * e * 1.5; });
      for (i = 0; i < 74; i++){
        var u = Math.pow(r(), 0.55), t0 = u * (T - 0.02), forte = 0.14 + 0.62 * Math.pow(u, 1.5) * (0.4 + 0.6 * r()), pan = (r() * 2 - 1) * (0.25 + 0.7 * u), f = fra(190, 1500, r());
        pietra(o, t0, f, forte, pan, r, 1, 5);
        for (var j = 0, n = 2 + Math.floor(r() * 6), q = t0; j < n; j++){ q += 0.004 + 0.022 * r(); pietra(o, q, f * (1.3 + 2 * r()), forte * 0.5 * (1 - j / n), pan + (r() - 0.5) * 0.3, r, 0.8, 3); }   // ogni crepa è uno strappo: tanti colpi vicini
      }
      [[0.35, 0.5, 34], [1.05, 0.55, 29], [1.75, 0.6, 26], [2.35, 0.62, 22]].forEach(function(g, j){   // pietra sotto sforzo: scatti lenti e irregolari in un corpo che risuona
        var R1 = new Filtro(170 - j * 14, 7), R2 = new Filtro(330 - j * 25, 8), R3 = new Filtro(560 - j * 30, 7), pr = 0, y = 0, sc = lento(caso(620 + j), 13), k = 0.5 + 0.17 * j, pan = lati(j % 2 ? 0.35 : -0.35);
        strato(o, g[0], g[1], function(t){ var e = sin(Math.PI * t / g[1]); pr += g[2] * (0.6 + 1.1 * sc()) * (1 + 0.8 * t / g[1]) / SR; y = 0; if (pr >= 1){ pr -= 1; y = 18 * (0.5 + 0.5 * r()); } R1.va(y); R2.va(y); R3.va(y); var z = (R1.m * 7 + R2.m * 5 + R3.m * 3.4) * e * k * 0.42; sx = z * pan[0]; dx = z * pan[1]; });
      });
      grani(o, 0.2, T - 0.2, 260, 1600, 7000, 0.0013, 0.17, r, 0.5, 0.9);
      return rifinisci(o, 0.9, 0.12, 1.3);
    },
    /* il mondo cede: tre botti vicini, il corpo dello scoppio che si chiude, il fondo che scende, la rottura che gira intorno al mondo
       (0,42 secondi come nello shader), i detriti che volano, il rombo lontano */
    frantuma: function(){
      var D = 6, o = tela(D, 2), r = caso(701), a = rosa(caso(702)), b = rosa(caso(703)), c = rosa(caso(704)), A = new Filtro(6000, 0.75), B = new Filtro(6000, 0.75), i;
      strato(o, 0, 4.5, function(t, i){
        if (!(i & 31)){ var f = 105 + 8200 * exp(-t / 0.085) + 1500 * exp(-t / 0.6); A.metti(f); B.metti(f * 1.07); }
        var e = (1 - exp(-t / 0.0008)) * (1.15 * exp(-t / 0.13) + 0.6 * exp(-t / 0.55) + 0.2 * exp(-t / 1.5)), z = c() * 0.7; A.va(z + a() * 0.8); B.va(z + b() * 0.8); sx = A.l * e * 2.3; dx = B.l * e * 2.3; });
      botto(o, 0, 0.0016, 0.9); botto(o, 0.001, 0.013, 1.3); botto(o, 0.026, 0.02, 0.75, -0.4); botto(o, 0.064, 0.034, 0.7, 0.4); botto(o, 0, 0.085, 0.9);
      sotto(o, 0, 104, 27, 0.26, 1.15, 0.85, 1.9, 0.004); sotto(o, 0.05, 210, 54, 0.2, 0.42, 0.5, 2.2, 0.004);
      for (i = 0; i < 52; i++){ var l = Math.acos(1 - 2 * r()) / Math.PI; pietra(o, 0.004 + l * TEMPI.fronte + 0.035 * r(), fra(62, 460, r()), 0.62 * (1 - 0.45 * l) * (0.5 + 0.5 * r()), (r() < 0.5 ? -1 : 1) * Math.min(0.95, l * 1.3) * (0.5 + 0.5 * r()), r, 1.25, 6); }
      detriti(o, 0.3, 150, 0.95, 4.6, 0.36, r); grani(o, 0.12, 3.6, 420, 1100, 6500, 0.0016, 0.15, r, 2.2, 1);
      var ba = bruno(caso(711)), bb = bruno(caso(712)), P = new Filtro(105, 0.8), Q = new Filtro(112, 0.8), am = lento(caso(713), 3.4), H = new Filtro(4200, 0.7), G = new Filtro(4500, 0.7), h1 = lento(caso(714), 33), h2 = lento(caso(715), 33);
      strato(o, 0.05, D - 0.1, function(t){ var e = (1 - exp(-t / 0.2)) * exp(-t / 1.7) * (0.55 + 0.9 * am()); P.va(ba()); Q.va(bb()); sx = P.l * e * 1.5; dx = Q.l * e * 1.5; });
      strato(o, 0.02, 3.2, function(t){ var e = (1 - exp(-t / 0.05)) * exp(-t / 0.8) * 0.34, u = h1(), v = h2(); H.va(r() * 2 - 1); G.va(r() * 2 - 1); sx = H.h * e * u * u * 1.5; dx = G.h * e * v * v * 1.5; });
      return rifinisci(o, 0.98, 0.8, 1.5);
    },
    /* schegge di vetro o di ghiaccio, in più per i mondi che ne sono fatti */
    cristalli: function(){
      var o = tela(3.4, 2), r = caso(721);
      for (var i = 0; i < 130; i++){ var t = i < 40 ? 0.03 + 0.4 * r() : -Math.log(1 - r() * 0.97) * 0.75 + 0.15; pietra(o, t, fra(1500, 5200, r()), 0.3 * exp(-t / 1.2) * (0.3 + 0.7 * r()), r() * 1.9 - 0.95, r, 3.2 + 3 * r(), 4); }
      grani(o, 0, 1.8, 160, 4000, 12000, 0.0018, 0.16, r, 2.2, 1);
      return rifinisci(o, 0.8, 0.5);
    },
    /* l'onda d'urto che passa addosso al pilota: 0,3 secondi di aria che si gonfia, la botta, il vento che se ne va */
    urto: function(){
      var o = tela(1.9, 2), a = rosa(caso(731)), b = rosa(caso(732)), A = new Filtro(300, 0.9), B = new Filtro(300, 0.9);
      strato(o, 0, 1.85, function(t, i){ var s = t - 0.3; if (!(i & 31)){ var f = s < 0 ? fra(140, 1300, t / 0.3) : 150 + 2600 * exp(-s / 0.12) + 500 * exp(-s / 0.5); A.metti(f); B.metti(f * 1.08); } var e = s < 0 ? Math.pow(t / 0.3, 2.6) * 0.8 : 1.25 * exp(-s / 0.16) + 0.4 * exp(-s / 0.5); A.va(a()); B.va(b()); sx = A.l * e * 1.6; dx = B.l * e * 1.6; });
      botto(o, 0.3, 0.028, 1.0); sotto(o, 0.3, 74, 31, 0.12, 0.8, 0.28, 1.6);
      return rifinisci(o, 0.9, 0.3, 1.3);
    },
    /* la ricomposizione: i detriti tornano indietro nel tempo, la gravità sale di un'ottava, ogni pezzo si incastra quando si incastra nell'immagine
       (stessa legge dello shader), l'ultimo chiude il mondo; poi le crepe si raffreddano */
    ricompone: function(){
      var T = TEMPI.ritorno, D = T + 3.2, o = tela(D, 2), r = caso(801), i, a = rosa(caso(802)), b = rosa(caso(803)), A = new Filtro(150, 1.1), B = new Filtro(150, 1.1), am = lento(caso(804), 8), p = 0, q = 0, s = 0;
      var ind = tela(T - 0.15, 2); detriti(ind, 0.02, 90, 0.85, T - 0.5, 0.42, r); grani(ind, 0, T - 0.5, 240, 1200, 6000, 0.0022, 0.16, r, 2, 1); unisci(o, capovolgi(ind), 0.05, 0.8);
      strato(o, 0, T + 0.25, function(t, i){ var k = Math.min(1, t / T), e = Math.pow(k, 1.9) * (1 - liscio(T - 0.03, T + 0.2, t)) * (0.7 + 0.6 * am()); if (!(i & 31)){ var f = fra(110, 1700, Math.pow(k, 1.3)); A.metti(f); B.metti(f * 1.1); } A.va(a()); B.va(b()); sx = A.l * e * 0.85; dx = B.l * e * 0.85; });
      strato(o, 0, T + 0.3, function(t){ var k = Math.min(1, t / T), f = fra(32.7, 65.4, liscio(0, 1, k)), e = 0.55 * liscio(0, 0.8, t) * (0.25 + 0.75 * k) * (1 - liscio(T - 0.02, T + 0.28, t)); p += f / SR; q += f * 1.004 / SR; s += f * 3 / SR; sx = (tanh(sin(TAU * p) * 1.9) + 0.22 * sin(TAU * s)) * e; dx = (tanh(sin(TAU * q) * 1.9) + 0.22 * sin(TAU * s + 0.9)) * e; });
      for (i = 0; i < 78; i++){
        var l = Math.acos(1 - 2 * r()) / Math.PI, tc = T * Math.min(1, (1 - l) * 0.42 + 0.14 * r() + 0.44) - 0.004, fo = (0.3 + 0.5 * r()) * (0.45 + 0.55 * tc / T), pan = (r() * 2 - 1) * Math.min(0.9, 0.2 + l);
        pietra(o, tc, fra(95, 520, r()), fo, pan, r, 1.1, 5); if (r() < 0.5) pietra(o, tc + 0.012 + 0.03 * r(), fra(500, 1700, r()), fo * 0.4, pan, r, 0.8, 3);
      }
      botto(o, T, 0.003, 0.6); botto(o, T, 0.03, 1.0); sotto(o, T, 118, 32.7, 0.1, 1.1, 0.55, 1.8); for (i = 0; i < 9; i++) pietra(o, T + 0.03 * r(), fra(70, 300, r()), 0.7, r() * 1.2 - 0.6, r, 1.4, 6);
      [130.81, 196, 261.63, 329.63].forEach(function(f, j){ var x = 0, y = 0; strato(o, T + 0.02, D - T - 0.05, function(t){ var e = (1 - exp(-t / 0.22)) * exp(-t / 0.95) * (0.085 - j * 0.012); x += f * 1.0012 / SR; y += f * 0.9988 / SR; var h = 0.25 * exp(-t / 0.5); sx = (sin(TAU * x) + h * sin(TAU * x * 2)) * e; dx = (sin(TAU * y) + h * sin(TAU * y * 2)) * e; }); });   // un accordo piano: il mondo è di nuovo intero
      var H = new Filtro(3300, 0.7), G = new Filtro(3600, 0.7), h1 = lento(caso(811), 29), h2 = lento(caso(812), 29);
      strato(o, T, D - T, function(t){ var e = (1 - exp(-t / 0.06)) * exp(-t / 0.75) * 0.2, u = h1(), v = h2(); H.va(r() * 2 - 1); G.va(r() * 2 - 1); sx = H.h * e * u * u * 1.6; dx = G.h * e * v * v * 1.6; });
      for (i = 0; i < 26; i++){ var tt = TEMPI.raffredda * Math.pow(r(), 1.4); pietra(o, T + 0.15 + tt, fra(1300, 4200, r()), 0.10 * (1 - tt / 2.6), r() * 1.8 - 0.9, r, 2.6, 3); }   // la roccia che si raffredda schiocca
      return rifinisci(o, 0.95, 0.6, 1.35);
    },
    anello: function(){
      var o = tela(1.1, 2), a = rosa(caso(821)), b = rosa(caso(822)), A = new Filtro(600, 1.6), B = new Filtro(600, 1.6);
      strato(o, 0, 1.05, function(t, i){ if (!(i & 31)){ var f = t < 0.26 ? fra(380, 2600, t / 0.26) : fra(2600, 420, Math.min(1, (t - 0.26) / 0.6)); A.metti(f); B.metti(f * 1.12); } var e = t < 0.26 ? Math.pow(t / 0.26, 1.7) : exp(-(t - 0.26) / 0.2), g = liscio(0.12, 0.42, t); A.va(a()); B.va(b()); sx = A.m * e * (1.25 - 0.8 * g); dx = B.m * e * (0.45 + 0.8 * g); });
      return rifinisci(o, 0.8, 0.2);
    },
    geyser: function(){
      var o = tela(2.2, 2), r = caso(831), H = new Filtro(1500, 0.6), G = new Filtro(1600, 0.6), l = lento(caso(832), 26), m = lento(caso(833), 26), z = lento(caso(834), 6), a = rosa(caso(835)), A = new Filtro(260, 1);
      botto(o, 0, 0.01, 0.4); sotto(o, 0, 120, 48, 0.1, 0.35, 0.2, 1.5);
      strato(o, 0, 2.15, function(t, i){ if (!(i & 31)){ var f = 900 + 3200 * exp(-t / 0.5); H.metti(f); G.metti(f * 1.08); } var e = (1 - exp(-t / 0.03)) * exp(-t / 0.62) * (0.5 + 0.7 * z()); H.va(r() * 2 - 1); G.va(r() * 2 - 1); A.va(a()); sx = H.h * e * (0.3 + 0.5 * l()) + A.l * e * 0.9; dx = G.h * e * (0.3 + 0.5 * m()) + A.l * e * 0.9; });
      grani(o, 0.1, 1.8, 160, 1400, 6000, 0.002, 0.12, r, 1.2, 1);
      return rifinisci(o, 0.8, 0.5);
    },
    /* la lava esplode: colpo sordo, materia densa che gorgoglia, lapilli */
    eruzione: function(){
      var o = tela(2.8, 2), r = caso(841), a = rosa(caso(842)), b = rosa(caso(843)), A = new Filtro(900, 0.8), B = new Filtro(900, 0.8), am = lento(caso(844), 11), i;
      botto(o, 0, 0.02, 1.0); botto(o, 0.05, 0.045, 0.6, 0.3); sotto(o, 0, 96, 30, 0.14, 1.0, 0.5, 1.8);
      strato(o, 0, 2.6, function(t, i){ if (!(i & 31)){ var f = 150 + 2400 * exp(-t / 0.13) + 500 * exp(-t / 0.7); A.metti(f); B.metti(f * 1.08); } var e = (exp(-t / 0.2) + 0.5 * exp(-t / 0.8)) * (0.5 + 0.9 * am()); A.va(a()); B.va(b()); sx = A.l * e * 2; dx = B.l * e * 2; });
      for (i = 0; i < 15; i++){ (function(t0, f0, g){ var p = 0; strato(o, t0, 0.13, function(t){ p += f0 * (1 + 5 * t) / SR; var e = sin(Math.PI * Math.min(1, t / 0.13)) * exp(-t / 0.06) * 0.42; sx = sin(TAU * p) * e * g[0]; dx = sin(TAU * p) * e * g[1]; }); })(0.12 + 1.5 * r(), 85 + 150 * r(), lati(r() * 1.6 - 0.8)); }   // bolle
      detriti(o, 0.3, 34, 0.6, 2.1, 0.22, r);
      return rifinisci(o, 0.95, 0.5, 1.4);
    },
    scotta: function(){
      var o = tela(0.9, 2), r = caso(851), H = new Filtro(3600, 0.7), G = new Filtro(3900, 0.7), l = lento(caso(852), 60), m = lento(caso(853), 60);
      strato(o, 0, 0.88, function(t){ var e = (1 - exp(-t / 0.008)) * exp(-t / 0.2), u = l(), v = m(); H.va(r() * 2 - 1); G.va(r() * 2 - 1); sx = H.h * e * (0.2 + u * u); dx = G.h * e * (0.2 + v * v); });
      grani(o, 0, 0.4, 40, 1500, 7000, 0.0016, 0.5, r, 1.6, 0.9); botto(o, 0, 0.007, 0.35);
      return rifinisci(o, 0.7, 0.2);
    }
  };
  /* un passo: tallone, poi punta; ogni suolo ha la sua materia. In più un filo di servomotore: è un androide */
  function passo(s, seme){
    var o = tela(0.36, 1), r = caso(1000 + seme * 17), S = SUOLI[s], due = 0.058 + 0.02 * r(), f = 0;
    [[0, 1], [due, 0.55]].forEach(function(c, j){
      var t0 = c[0], A = c[1], F = new Filtro(S.rum * (0.88 + 0.24 * r()), S.q);
      sotto(o, t0, S.tonfo * 1.7, S.tonfo * (0.92 + 0.16 * r()), 0.014, S.peso * 0.66 * A, 0.028, 1.5, 0.0015);
      strato(o, t0, 0.3, function(t){ F.va(r() * 2 - 1); sx = (S.molle ? F.l * 0.8 : F.m * 1.3) * S.rv * A * (1 - exp(-t / 0.0012)) * exp(-t / S.rt); });
      grani(o, t0, S.rt * 2.4, Math.ceil(S.n * (j ? 0.6 : 1)), S.f0, S.f1, S.tau, 0.42 * A, r, 1.7);
      if (S.vetro) for (var i = 0; i < 2; i++) pietra(o, t0 + 0.004 * r(), fra(1500, 3400, r()), S.vetro * A * (0.5 + 0.5 * r()), 0, r, 2.4, 4);
    });
    if (S.erba){ var E = new Filtro(4200, 0.6), l = lento(caso(2000 + seme), 40); strato(o, 0.01, 0.2, function(t){ E.va(r() * 2 - 1); sx = E.m * S.erba * l() * sin(Math.PI * Math.min(1, t / 0.2)); }); }
    if (S.sfrigola){ var H = new Filtro(4600, 0.6), h = lento(caso(2100 + seme), 55); strato(o, 0.012, 0.33, function(t){ H.va(r() * 2 - 1); sx = H.h * S.sfrigola * h() * exp(-t / 0.1); }); }
    if (S.molle){ var M = new Filtro(420, 3.5); strato(o, 0, 0.22, function(t, i){ if (!(i & 31)) M.metti(430 - 1100 * t); M.va(r() * 2 - 1); sx = M.m * S.molle * exp(-t / 0.05); }); }
    strato(o, 0, 0.09, function(t){ f += (250 - 700 * t) / SR; sx = sin(TAU * f + 1.2 * sin(TAU * f * 3)) * 0.028 * sin(Math.PI * t / 0.09); });
    return rifinisci(o, 0.8, 0.05);
  }
  /* atterraggio: tutto il peso in un colpo, la corazza che vibra, il suolo che schizza e ricade */
  function impatto(s){
    var o = tela(1.5, 2), r = caso(3000 + s * 31), S = SUOLI[s], a = rosa(caso(3100 + s)), b = rosa(caso(3200 + s)), A = new Filtro(900, 0.7), B = new Filtro(900, 0.7), i;
    botto(o, 0, 0.004, 0.45); botto(o, 0.001, 0.019, 1.0); sotto(o, 0, S.tonfo * 1.9, S.tonfo * 0.5, 0.05, 0.95, 0.19, 1.8);
    strato(o, 0, 1.4, function(t, i){ if (!(i & 31)){ var f = 170 + (S.rum * 1.6) * exp(-t / 0.07) + S.rum * 0.35 * exp(-t / 0.35); A.metti(f); B.metti(f * 1.06); } var e = (1 - exp(-t / 0.001)) * (exp(-t / 0.075) + 0.22 * exp(-t / 0.35)); A.va(a()); B.va(b()); sx = A.l * e * 1.5; dx = B.l * e * 1.5; });
    grani(o, 0, 0.16, S.n * 4, S.f0, S.f1, S.tau * 1.2, 0.42, r, 1.6, 0.8); grani(o, 0.08, 1.0, S.n * 6, S.f0, S.f1 * 1.1, S.tau, 0.15, r, 1.3, 1);
    for (i = 0; i < 5; i++) pietra(o, 0.012 * r(), fra(110, 420, r()), 0.34, r() * 1.2 - 0.6, r, S.molle ? 0.5 : 1, 4);
    [[418, 0.09], [693, 0.075], [1127, 0.06], [1871, 0.04], [2940, 0.025]].forEach(function(m, j){ var w = TAU * m[0] / SR, g = lati(j % 2 ? 0.3 : -0.3); strato(o, 0.004, m[1] * 6, function(t, i){ var y = sin(w * i) * exp(-t / m[1]) * 0.075; sx = y * g[0]; dx = y * g[1]; }); });
    if (S.vetro) for (i = 0; i < 12; i++) pietra(o, 0.25 * Math.pow(r(), 1.6), fra(1500, 4800, r()), 0.24 * r(), r() * 1.8 - 0.9, r, 3, 4);
    return rifinisci(o, 0.95, 0.3, 1.4);
  }
  var VARIANTI = 4;
  SUOLI.forEach(function(S, s){ for (var v = 0; v < VARIANTI; v++) (function(v){ FAI['passo' + s + v] = function(){ return passo(s, s * 10 + v); }; })(v); FAI['impatto' + s] = function(){ return impatto(s); }; });
  return { fai: function(n){ return FAI[n](); }, nomi: Object.keys(FAI) };
}

/* ════════════════════════════ nel worker: solo la fucina ════════════════════════════ */
if (typeof window === 'undefined'){
  if (typeof module !== 'undefined' && module.exports){ module.exports = { Fucina: Fucina, TEMPI: TEMPI, SUOLI: SUOLI }; return; }   // per le prove con node
  self.onmessage = function(e){
    var F = Fucina(e.data.sr);
    e.data.nomi.forEach(function(n){ var c = F.fai(n); self.postMessage({ nome: n, canali: c }, c.map(function(d){ return d.buffer; })); });
    self.postMessage({ fine: true }); self.close();
  };
  return;
}

/* ════════════════════════════ nella pagina: chi suona ════════════════════════════ */
var QUI = (document.currentScript || {}).src, INDICE = { centro: 0, portfolio: 1, studio: 2, tool: 3, contatti: 4, area: 5, bio: 6 };
/* ogni mondo visto da vicino: v = vento [frequenza, forza], f = fischio [frequenza, forza], r = ronzio [due note, forza], c = scoppiettio, b = rombo,
   eco = quanto rispondono le pareti */
var LUOGO = [
  { v: [260, 0.55], f: [600, 0.08], r: [55, 82.41, 0.5], c: 0, b: 0.25, eco: 0 },         // centro: polvere, e la massa di Nemesi che ronza
  { v: [340, 1.0], f: [780, 0.5], r: [73.42, 110, 0.1], c: 0, b: 0.3, eco: 1 },           // portfolio: vento nel canyon, fischia fra le rocce
  { v: [480, 0.75], f: [1500, 0.1], r: [98, 147, 0.05], c: 0, b: 0.1, eco: 0 },           // studio: aria aperta
  { v: [200, 0.45], f: [1200, 0.35], r: [65.41, 98, 0.45], c: 0, b: 0.2, eco: 0.25 },     // tool: cristalli che risuonano
  { v: [900, 0.85], f: [2100, 0.35], r: [130.8, 196, 0.06], c: 0, b: 0.1, eco: 0.1 },     // contatti: vento gelato
  { v: [160, 0.7], f: [420, 0.05], r: [41.2, 61.74, 0.25], c: 0.9, b: 1, eco: 0.15 },     // area riservata: lava che scoppietta
  { v: [420, 0.35], f: [900, 0.05], r: [98, 146.8, 0.55], c: 0, b: 0.15, eco: 0 }         // bio: un suolo vivo, che mormora
];
/* l'ordine in cui la fucina prepara i suoni: prima quelli che servono subito */
var PRIMA = ['accendi', 'sala', 'getto', 'aria', 'corda', 'campana', 'decollo', 'carica', 'arma', 'laser', 'raggio', 'basta', 'colpo', 'crepe', 'frantuma', 'urto', 'ricompone'];
var VOLUME = 0.9, RIPORTA = [0.563, 0.8];   // VOLUME = volume finale; RIPORTA = l’inverso di quanto alzano da soli i due compressori

/* dati: camera (per la destra e la sinistra); per le prove anche ctx (un OfflineAudioContext) */
window.SuoniNemesi = function(dati){
  var C = window.AudioContext || window.webkitAudioContext, camera = dati.camera, ctx = dati.ctx || null, prova = !!dati.ctx, acceso = false;
  var BUS = {}, N = null, pronto = {}, vive = 0, lunghe = [], attesa = null, tutto = new Promise(function(ok){ attesa = ok; });
  if (!C && !ctx) return null;
  function lim(x, a, b){ return x < a ? a : x > b ? b : x; }
  function mix(a, b, k){ return a + (b - a) * k; }
  function viva(){ return !!ctx && acceso && (prova || ctx.state === 'running'); }

  /* ─────────── catena ─────────── */
  function guad(v, dove){ var g = ctx.createGain(); g.gain.value = v; if (dove) g.connect(dove); return g; }
  function filtro(tipo, f, q, dove){ var n = ctx.createBiquadFilter(); n.type = tipo; n.frequency.value = f; n.Q.value = q || 0.7; if (dove) n.connect(dove); return n; }
  function pressa(soglia, curva, quanto, su, giu){ var c = ctx.createDynamicsCompressor(); c.threshold.value = soglia; c.knee.value = curva; c.ratio.value = quanto; c.attack.value = su; c.release.value = giu; return c; }
  /* un valore che insegue: scrive nel parametro solo se cambia davvero */
  function Par(p, v){ this.p = p; this.v = v; p.value = v; }
  Par.prototype.a = function(v, tau){ if (Math.abs(v - this.v) < 1e-5 + Math.abs(this.v) * 0.006) return; this.v = v; this.p.setTargetAtTime(v, ctx.currentTime, tau); };
  function catena(){
    BUS.volume = guad(acceso ? VOLUME : 0, ctx.destination);
    /* ultimo riparo: sopra 0,8 la punta si arrotonda, mai un taglio netto */
    var tondo = ctx.createWaveShaper(), cu = new Float32Array(4097), i, x, a;
    for (i = 0; i < 4097; i++){ x = i / 2048 - 1; a = Math.abs(x); cu[i] = (a < 0.8 ? a : 0.8 + 0.18 * Math.tanh((a - 0.8) / 0.18)) * (x < 0 ? -1 : 1); }
    tondo.curve = cu; tondo.connect(BUS.volume);
    /* il compressore del browser alza da solo il volume: i due guadagni lo riportano com'era (misurati) */
    var dopo2 = guad(RIPORTA[1], tondo), limite = pressa(-4, 2, 20, 0.002, 0.15), dopo1 = guad(RIPORTA[0], limite), colla = pressa(-20, 12, 2.5, 0.012, 0.22);
    limite.connect(dopo2); colla.connect(dopo1); BUS.somma = guad(1, colla);
    BUS.chiude = filtro('lowpass', 20000, 0.5, BUS.somma); BUS.mondo = guad(1, BUS.chiude);
    BUS.effetti = guad(1, BUS.mondo); BUS.raggio = guad(1, BUS.mondo); BUS.motori = guad(1, BUS.mondo); BUS.ambiente = guad(1, BUS.mondo); BUS.comandi = guad(1, BUS.somma); BUS.botte = guad(1, limite);
    /* riverbero, e l'eco delle pareti del canyon */
    BUS.sala = guad(0.8, BUS.somma); BUS.mandata = guad(1);
    var rit = ctx.createDelay(1), scuro = filtro('lowpass', 1900, 0.5), torna = guad(0.34, rit); rit.delayTime.value = 0.34; BUS.eco = guad(0, rit); BUS.mandata.connect(BUS.eco); rit.connect(scuro); scuro.connect(torna); BUS.ecoVia = guad(0.9, BUS.somma); scuro.connect(BUS.ecoVia);
    BUS.scuro = scuro;
  }

  /* ─────────── voci ─────────── */
  /* o: vol, vel (velocità), pan, rit (fra quanto), da (da che punto), riv (riverbero), taglio (acuti persi con la distanza), gruppo, giro (si ripete) */
  function voce(nome, o){
    var b = pronto[nome]; if (!b || !viva() || (vive > 32 && !o.giro)) return null;
    var t = ctx.currentTime + (o.rit || 0), s = ctx.createBufferSource(), nodi = [s], u = s, v = { s: s, taglio: null };
    function poi(n){ u.connect(n); u = n; nodi.push(n); return n; }
    s.buffer = b; s.playbackRate.value = o.vel || 1; s.loop = !!o.giro;
    if (o.taglio && o.taglio < 17000) v.taglio = new Par(poi(filtro('lowpass', o.taglio, 0.5)).frequency, o.taglio);
    v.vol = new Par(poi(guad(o.vol)).gain, o.vol); v.vel = new Par(s.playbackRate, o.vel || 1);
    if (o.pan || b.numberOfChannels === 1){ var p = ctx.createStereoPanner(); p.pan.value = o.pan || 0; poi(p); }
    u.connect(BUS[o.gruppo || 'effetti']); if (o.riv){ var m = guad(o.riv, BUS.mandata); u.connect(m); nodi.push(m); }
    vive++;
    s.onended = function(){ vive--; nodi.forEach(function(n){ n.disconnect(); }); var i = lunghe.indexOf(v); if (i >= 0) lunghe.splice(i, 1); };
    v.ferma = function(tau){ var q = ctx.currentTime; v.vol.p.cancelScheduledValues(q); v.vol.p.setTargetAtTime(0, q, tau); try { s.stop(q + tau * 7); } catch (e){} };
    s.start(t, o.da || 0); if (b.duration > 2.5) lunghe.push(v);
    return v;
  }
  /* destra o sinistra, per chi guarda dalla camera; dove = un punto o un mondo */
  function lato(dove){
    var p = dove && (dove.c || dove); if (!p || !camera) return 0;
    var e = camera.matrixWorld.elements, x = p.x - e[12], y = p.y - e[13], z = p.z - e[14], d = Math.sqrt(x * x + y * y + z * z) || 1;
    return lim((x * e[0] + y * e[1] + z * e[2]) / d * 0.85, -0.8, 0.8);
  }
  function lontano(vic){ return 700 + 18000 * Math.pow(vic, 1.5); }
  function nota(f, vol, rit, corda, gruppo){ voce(corda ? 'corda' : 'campana', { vel: f / (corda ? 261.63 : 1046.5), vol: vol, rit: rit, riv: 0.35, gruppo: gruppo || 'comandi' }); }
  function accordo(note, passo, vol, corda){ note.forEach(function(f, i){ nota(f, vol, i * passo, corda); }); }
  function acaso(a, b){ return a + (b - a) * Math.random(); }
  /* la botta copre tutto il resto per un momento */
  function abbassa(k, quanto){ var t = ctx.currentTime; [BUS.motori, BUS.ambiente].forEach(function(g){ g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(k, t, 0.02); g.gain.setTargetAtTime(1, t + quanto, 0.5); }); }

  /* ─────────── suoni di un momento ─────────── */
  var ult = -1, piede = 1, Q = { mondo: 0, duro: false }, LUOGHI = [[196, 293.66, 440], [261.63, 392, 587.33], [110, 164.81, 233.08], [329.63, 493.88, 739.99]];
  function suolo(){ return Q.duro ? 3 : Q.mondo; }
  function passoSuona(x){
    var v = Math.floor(Math.random() * 3); if (v >= ult) v++; ult = v; piede = -piede;
    voce('passo' + suolo() + v, { vol: mix(0.3, 0.62, x), vel: acaso(0.94, 1.06) * mix(0.96, 1.08, x) * (Q.duro ? 0.78 : 1), pan: piede * 0.14, taglio: mix(5200, 16000, x), riv: 0.08 + 0.1 * x });
  }
  /* x = forza o vicinanza (0..1), dove = punto o mondo, rit = fra quanti secondi */
  function suona(n, x, dove, rit){
    if (!viva()) return;
    x = x === undefined ? 1 : x; var p = lato(dove), i;
    switch (n){
      /* pilota */
      case 'passo': passoSuona(x); break;
      case 'impatto':
        voce('impatto' + suolo(), { vol: mix(0.14, 0.66, x * x), vel: acaso(0.96, 1.04) * mix(1.14, 0.97, x) * (Q.duro ? 0.85 : 1), taglio: mix(1800, 17000, x), riv: mix(0.06, 0.24, x) });
        if (x < 0.5) passoSuona(1); break;
      case 'decollo': voce('decollo', { vol: 0.46, vel: acaso(0.96, 1.05), riv: 0.16 }); break;
      case 'carica': voce('carica', { vol: 0.46, riv: 0.06 }); break;
      case 'accendi': voce('accendi', { vol: 0.42, riv: 0.25 }); break;
      case 'spegni': voce('spegni', { vol: 0.5, riv: 0.25 }); break;
      /* laser: la carica dura quanto il braccio che si arma; il raggio continuo lo tiene passo() */
      case 'arma': voce('arma', { vol: 0.62, riv: 0.1, gruppo: 'raggio' }); break;
      case 'laser': voce('laser', { vol: 0.52, vel: acaso(0.97, 1.03), riv: 0.3, gruppo: 'raggio' }); break;
      case 'colpo': voce('colpo', { vol: 0.5 * Math.pow(x, 0.8), vel: acaso(0.95, 1.05), pan: p, taglio: lontano(x), riv: 0.34 }); break;
      /* rottura: più è grande il mondo, più il suono è grave */
      case 'frantuma':
        var ve = dove && dove.r ? lim(Math.pow(0.6 / dove.r, 0.18), 0.88, 1.12) : 1, su = dove && INDICE[dove.id];
        abbassa(mix(0.8, 0.3, x), 0.9); if (CRE){ CRE.ferma(0.12); CRE = null; }
        voce('frantuma', { gruppo: 'botte', vol: 0.54 * Math.pow(x, 0.75), vel: ve, pan: p, taglio: lontano(x), riv: 0.42 });
        if (su === 3 || su === 4) voce('cristalli', { vol: 0.42 * x, rit: 0.06, pan: p, taglio: lontano(x), riv: 0.4, vel: su === 3 ? 0.84 : 1.06 });
        if (su === 5) voce('eruzione', { vol: 0.3 * x, rit: 0.12, pan: p, taglio: lontano(x), riv: 0.3, vel: 0.85 });
        break;
      case 'urto': voce('urto', { gruppo: 'botte', vol: 0.6 * x, rit: Math.max(0, (rit || 0) - 0.3), da: Math.max(0, 0.3 - (rit || 0)), pan: p * 0.5, riv: 0.25 }); break;   // il picco è a 0,3 s dall'inizio
      case 'ricompone': voce('ricompone', { vol: 0.4 * Math.pow(x, 0.7), pan: p, taglio: lontano(Math.pow(x, 0.7)), riv: 0.35 }); break;
      /* mondi */
      case 'geyser': voce('geyser', { vol: 0.5, vel: acaso(0.94, 1.06), pan: p, riv: 0.18 }); break;
      case 'eruzione': abbassa(0.5, 0.6); voce('eruzione', { vol: 0.52, vel: acaso(0.95, 1.04), pan: p, riv: 0.3 }); break;
      case 'scotta': voce('scotta', { vol: 0.62, riv: 0.08 }); break;
      case 'anello': voce('anello', { vol: 0.46, vel: acaso(0.97, 1.04), riv: 0.25 }); nota(1760, 0.05, 0.1); break;
      case 'anelli': for (i = 0; i < 7; i++) voce('campana', { vol: acaso(0.03, 0.07), vel: acaso(1.9, 4.1), rit: i * 0.045 + acaso(0, 0.02), pan: acaso(-0.6, 0.6), riv: 0.4 }); voce('cristalli', { vol: 0.16, vel: 1.25, riv: 0.3 }); break;
      case 'tocco': voce('passo3' + Math.floor(Math.random() * 4), { vol: 0.5, vel: 1.35, riv: 0.2 }); nota(330, 0.12, 0, true); nota(1318.5, 0.05, 0.02); break;
      /* premi */
      case 'frammento': i = [1, 1.1225, 1.3348][lim((x | 0) - 1, 0, 2)]; nota(329.63 * i, 0.12, 0, true); nota(1318.5 * i, 0.13, 0); nota(1975.5 * i, 0.1, 0.07); nota(2637 * i, 0.06, 0.13); break;   // a ogni frammento un poco più su
      case 'mondo': accordo([261.63, 329.63, 392, 523.25, 659.25], 0.08, 0.13, true); accordo([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.08, 0.08); voce('anello', { vol: 0.16, vel: 0.8, riv: 0.4, gruppo: 'comandi' }); break;
      case 'finale':
        accordo([392, 523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98], 0.11, 0.09); accordo([196, 261.63, 329.63, 392, 523.25], 0.15, 0.13, true);
        [130.81, 196, 261.63, 329.63, 523.25].forEach(function(f){ nota(f, 0.12, 0.95, true); }); nota(2093, 0.05, 1.0); break;
      case 'luogo': accordo(LUOGHI[(x | 0) % 4], 0.13, 0.2, true); voce('anello', { vol: 0.2, vel: 0.66, riv: 0.5, gruppo: 'comandi' }); break;
      case 'onda': accordo([110, 164.81, 220, 329.63, 440], 0.09, 0.14, true); voce('anello', { vol: 0.24, vel: 0.6, riv: 0.5, gruppo: 'comandi' }); break;
      /* comandi */
      case 'bip': nota(988, 0.08, 0); nota(1318.5, 0.08, 0.12); break;
      case 'apri': nota(660, 0.13, 0, true); nota(990, 0.12, 0.07, true); break;
      case 'chiudi': nota(990, 0.1, 0, true); nota(660, 0.1, 0.06, true); break;
    }
  }

  /* ─────────── suoni che restano accesi ─────────── */
  /* le sorgenti sono poche e girano sempre; ogni strato è un filtro e un volume che passo() muove */
  function strato(sorg, tipo, f, q, dove){ var g = guad(0, dove), n = filtro(tipo, f, q, g); sorg.connect(n); return { f: new Par(n.frequency, f), g: new Par(g.gain, 0), q: n }; }
  function gira(nome, vel){ var s = ctx.createBufferSource(); s.buffer = pronto[nome]; s.loop = true; s.playbackRate.value = vel; s.start(ctx.currentTime, Math.random() * s.buffer.duration); return s; }
  function onda(tipo, f){ var o = ctx.createOscillator(); o.type = tipo; o.frequency.value = f; o.start(); return o; }
  function monta(){
    if (N || !pronto.getto || !pronto.aria || !pronto.crepitio) return;
    var ge = gira('getto', 1), gl = gira('getto', 0.5), ar = gira('aria', 1), cr = gira('crepitio', 1), M = BUS.motori, A = BUS.ambiente; N = {};
    /* propulsori: il getto, il rombo sotto, il sibilo, gli schiocchi del turbo e la turbina */
    N.getto = strato(ge, 'lowpass', 400, 0.6, M); N.rombo = strato(gl, 'lowpass', 120, 0.7, M); N.sibilo = strato(ar, 'bandpass', 900, 0.7, M); N.schiocchi = strato(cr, 'highpass', 500, 0.7, M);
    var tu = guad(1), a = onda('sawtooth', 110), b = onda('sawtooth', 110.8); a.connect(tu); b.connect(tu); N.turbina = strato(tu, 'lowpass', 500, 1.2, M); N.t1 = new Par(a.frequency, 110); N.t2 = new Par(b.frequency, 110.8);
    /* aria che scorre addosso, e i piedi che frenano sul suolo */
    N.vento = strato(ar, 'bandpass', 500, 0.6, A); N.frena = strato(ar, 'bandpass', 1500, 0.7, BUS.effetti);
    /* il mondo che si ha sotto */
    N.aria1 = strato(ar, 'bandpass', 300, 0.8, A); N.aria2 = strato(ar, 'bandpass', 900, 11, A); N.fondo = strato(gl, 'lowpass', 85, 0.7, A); N.lava = strato(cr, 'bandpass', 1500, 0.5, A);
    var r1 = onda('triangle', 55), r2 = onda('sine', 82.41), rg = guad(1); r1.connect(rg); r2.connect(rg); N.ronzio = strato(rg, 'lowpass', 420, 0.5, A); N.r1 = new Par(r1.frequency, 55); N.r2 = new Par(r2.frequency, 82.41);
  }
  var RAG = null, CRE = null, NUC = null, toc = 0, ora = 0, acc = 0, SOTTO = LUOGO[0];
  /* a ogni fotogramma, con lo stato del gioco */
  function passo(q){
    Q.duro = q.duro; var m = INDICE[q.mondo]; if (m !== undefined) Q.mondo = m;
    if (!viva()) return;
    ora += q.dt;
    /* raggio: acceso finché il gioco lo tiene acceso; quando tocca un mondo si apre e sale, e con le crepe sale ancora */
    toc += ((q.tocca ? 1 : 0) - toc) * (1 - Math.exp(-q.dt * 14));
    if (q.raggio && !RAG){ RAG = voce('raggio', { giro: true, gruppo: 'raggio', vol: 0, taglio: 2600, riv: 0.12, da: Math.random() * 3 }); if (RAG) RAG.vol.a(0.24, 0.025); toc = 0; }
    else if (!q.raggio && RAG){ RAG.ferma(0.045); RAG = null; if (q.gioca) voce('basta', { vol: 0.5, vel: acaso(0.97, 1.04), riv: 0.25, gruppo: 'raggio' }); }
    if (RAG && ora - (RAG.t || 0) > 0.03){
      var cp = q.tocca ? q.crepa : 0; RAG.t = ora;
      RAG.vol.a((0.24 + 0.08 * toc + 0.05 * cp) * (0.94 + 0.06 * Math.sin(ora * 21)), 0.03); RAG.taglio.a(2600 + 3200 * toc + 6000 * cp * cp, 0.06); RAG.vel.a(1 + 0.012 * Math.sin(ora * 37) - 0.03 * toc + 0.07 * cp, 0.03);
    }
    /* crepe: il suono parte dal punto a cui sono arrivate e si ferma quando si fermano loro */
    if (q.tocca && q.crepa < 1){ if (!CRE){ CRE = voce('crepe', { da: q.crepa * TEMPI.crepe, vol: 0.5 * Math.pow(q.vic, 0.8), pan: lato(q.colpito), taglio: lontano(q.vic), riv: 0.25 }); } } else if (CRE && !q.tocca){ CRE.ferma(0.12); CRE = null; }
    /* il nucleo scoperto ronza finché il mondo non si richiude */
    if (q.nucleo > 0.02 && !NUC) NUC = voce('raggio', { giro: true, vol: 0, vel: 0.42, taglio: 320, riv: 0.2, da: Math.random() * 3 }); else if (NUC && q.nucleo <= 0.02){ NUC.ferma(0.25); NUC = null; }
    if ((acc += q.dt) < 0.032) return;
    acc = 0; if (NUC) NUC.vol.a(Math.min(0.4, 0.26 * q.nucleo), 0.12);
    if (!N){ monta(); if (!N) return; }
    var k = q.spinta, tu = q.turbo, v = q.vel, s = q.suolo * q.suolo, L = LUOGO[Q.mondo], raf = 0.62 + 0.24 * Math.sin(ora * 0.61 + 1.7 * Math.sin(ora * 0.23)) + 0.14 * Math.sin(ora * 1.73 + 0.6), vn = Math.min(1, v / 2.4);
    BUS.forza.a(q.forza, 0.12); BUS.forzaB.a(q.forza, 0.12); BUS.chiudeF.a(q.pannello ? 750 : 20000, q.pannello ? 0.08 : 0.2);
    N.getto.f.a(300 + 1500 * k + 2600 * tu, 0.07); N.getto.g.a(0.29 * Math.pow(k, 0.9) * (1 + 0.4 * tu), 0.05);
    N.rombo.g.a(0.42 * k * (1 + 0.5 * tu), 0.07); N.sibilo.f.a(800 + 900 * k + 280 * v + 700 * tu, 0.08); N.sibilo.g.a(0.1 * k + 0.12 * tu * k, 0.05); N.schiocchi.g.a(0.5 * tu * k, 0.06);
    var gt = 1 + 1.6 * k + 0.5 * tu; N.t1.a(110 * gt, 0.16); N.t2.a(110.8 * gt, 0.16); N.turbina.f.a(300 + 1100 * k + 900 * tu, 0.1); N.turbina.g.a(0.014 * k + 0.008 * tu, 0.08);
    N.vento.f.a(380 + 420 * v, 0.15); N.vento.g.a(0.34 * Math.pow(vn, 1.4) * (1 - 0.35 * q.suolo), 0.15);
    N.frena.f.a(SUOLI[suolo()].rum * 1.15, 0.05); N.frena.g.a(q.terra ? 0.62 * q.slitta : 0, 0.03);
    /* lontano dal suolo resta solo un filo di fondo; scendendo il mondo prende voce (le frequenze cambiano quando non si sente) */
    if (s < 0.02 || N.aria1.g.v < 0.002) SOTTO = L;
    var S = SOTTO, w = S === L ? s : 0;
    N.aria1.f.a(S.v[0] * (0.85 + 0.35 * raf), 0.4); N.aria1.g.a(0.38 * S.v[1] * w * raf, 0.3); N.aria2.f.a(S.f[0] * (0.9 + 0.22 * raf), 0.5); N.aria2.g.a(0.5 * S.f[1] * w * raf * raf, 0.35);
    N.r1.a(S.r[0], 0.3); N.r2.a(S.r[1], 0.3); N.ronzio.g.a(0.045 * S.r[2] * w * (0.75 + 0.25 * raf), 0.4); N.lava.g.a(0.32 * S.c * w, 0.3); N.fondo.g.a(0.05 + 0.2 * S.b * w, 0.4);
    BUS.ecoF.a(0.55 * S.eco * w, 0.4);
  }

  /* ─────────── preparazione ─────────── */
  function arriva(nome, canali, sr){
    var b = ctx.createBuffer(canali.length, canali[0].length, sr); canali.forEach(function(d, c){ b.copyToChannel(d, c); });
    pronto[nome] = b;
    if (nome === 'sala'){ var cv = ctx.createConvolver(); cv.buffer = b; BUS.mandata.connect(cv); BUS.scuro.connect(cv); cv.connect(BUS.sala); }
  }
  function prepara(){
    var sr = ctx.sampleRate, nomi = Fucina(sr).nomi, W = null; nomi = PRIMA.concat(nomi.filter(function(n){ return PRIMA.indexOf(n) < 0; }));
    /* senza worker si calcola qui, un suono per volta */
    function qui(){ var F = Fucina(sr), coda = nomi.filter(function(n){ return !pronto[n]; }); (function via(){ var n = coda.shift(); if (!n) return attesa(); arriva(n, F.fai(n), sr); setTimeout(via, 50); })(); }
    try { W = new Worker(QUI); } catch (e){ return qui(); }
    W.onmessage = function(e){ if (e.data.fine) attesa(); else arriva(e.data.nome, e.data.canali, sr); };
    W.onerror = function(e){ if (e.preventDefault) e.preventDefault(); W.terminate(); qui(); };
    W.postMessage({ sr: sr, nomi: nomi });
  }
  function avvia(){
    acceso = true;
    if (!ctx){ try { ctx = new C({ latencyHint: 'interactive' }); if (ctx.sampleRate > 48000){ ctx.close(); ctx = new C({ latencyHint: 'interactive', sampleRate: 48000 }); } } catch (e){ ctx = null; return; } }
    if (!BUS.volume){ catena(); BUS.forza = new Par(BUS.mondo.gain, 1); BUS.forzaB = new Par(BUS.botte.gain, 1); BUS.chiudeF = new Par(BUS.chiude.frequency, 20000); BUS.ecoF = new Par(BUS.eco.gain, 0); prepara(); }
    if (!prova && ctx.state !== 'running') ctx.resume();
  }
  function attiva(si){
    if (si) avvia(); else acceso = false;
    if (!ctx || !BUS.volume) return;
    BUS.volume.gain.setTargetAtTime(si ? VOLUME : 0, ctx.currentTime, 0.05);
    if (!si) setTimeout(function(){ if (!acceso && ctx.state === 'running'){ basta(); ctx.suspend(); } }, 500);
  }
  function pausa(){ if (ctx && ctx.state === 'running') ctx.suspend(); }
  function riprendi(){ if (ctx && acceso && ctx.state !== 'running') ctx.resume(); }
  /* i suoni lunghi si spengono (si esce dal gioco) */
  function basta(){ lunghe.slice().forEach(function(v){ v.ferma(0.12); }); RAG = CRE = NUC = null; }
  return { avvia: avvia, attiva: attiva, pausa: pausa, riprendi: riprendi, suona: suona, passo: passo, basta: basta, tutto: tutto, banco: function(){ return { ctx: ctx, BUS: BUS, N: N, pronto: pronto, vive: vive }; } };
};
})();
