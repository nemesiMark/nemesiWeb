/* Area riservata di Nemesi (dalla 3.88): effetti del tema «spazio».
   - cielo: stelle che brillano e scorrono piano, qualche stella cadente verde (canvas #cielo, dietro a tutto)
   - luce che segue il puntatore su quadrati e righe (variabili --mx/--my), quadrati dei Preferiti che si inclinano (--rx/--ry)
   - entrate: quando si apre una vista, i suoi elementi salgono uno dopo l'altro (classe .entra per poco più di un secondo)
   Con «riduci movimento» il cielo è un'immagine ferma e non c'è nient'altro. */
(function () {
  'use strict';
  var ridotto = matchMedia('(prefers-reduced-motion: reduce)');
  var fine = matchMedia('(hover: hover) and (pointer: fine)');

  /* ---------- cielo ---------- */
  var cv = document.getElementById('cielo');
  if (cv && cv.getContext) {
    var ctx = cv.getContext('2d'), L = 0, H = 0, dpr = 1, stelle = [], cadente = null, prossima = 0, ultimo = 0, raf = 0, px = 0, py = 0, tx = 0, ty = 0;
    var TINTE = ['255,255,255', '255,255,255', '255,255,255', '206,222,255', '226,214,255', '232,255,196'];
    var misura = function () {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      L = window.innerWidth; H = window.innerHeight;
      cv.width = Math.round(L * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var n = Math.min(460, Math.round(L * H / 4200));
      stelle = [];
      for (var i = 0; i < n; i++) {
        var z = Math.pow(Math.random(), 2.2); // poche stelle vicine e grandi, molte lontane
        stelle.push({ x: Math.random() * L, y: Math.random() * H, z: z, r: .35 + z * 1.35, a: .25 + Math.random() * .6,
          f: .4 + Math.random() * 1.6, p: Math.random() * 6.28, c: TINTE[Math.random() * TINTE.length | 0] });
      }
    };
    var disegna = function (t) {
      ctx.clearRect(0, 0, L, H);
      px += (tx - px) * .04; py += (ty - py) * .04; // parallasse lenta verso il puntatore
      for (var i = 0; i < stelle.length; i++) {
        var s = stelle[i];
        if (!ridotto.matches) { s.x -= .02 + s.z * .1; if (s.x < -4) { s.x = L + 4; s.y = Math.random() * H; } }
        var x = s.x + px * s.z * 14, y = s.y + py * s.z * 10;
        var b = s.a * (.62 + .38 * Math.sin(t * .001 * s.f + s.p));
        ctx.globalAlpha = b; ctx.fillStyle = 'rgb(' + s.c + ')';
        ctx.beginPath(); ctx.arc(x, y, s.r, 0, 6.2832); ctx.fill();
        if (s.r > 1.25) { // le più vicine con un piccolo alone
          ctx.globalAlpha = b * .18; ctx.beginPath(); ctx.arc(x, y, s.r * 3.2, 0, 6.2832); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
      if (ridotto.matches) return;
      if (!cadente && t > prossima) {
        var da = Math.random() < .5;
        cadente = { x: L * (.15 + Math.random() * .8), y: H * Math.random() * .45, vx: (da ? -1 : 1) * (6 + Math.random() * 4), vy: 2.4 + Math.random() * 2, v: 1 };
        prossima = t + 7000 + Math.random() * 9000;
      }
      if (cadente) {
        var c = cadente, g = ctx.createLinearGradient(c.x, c.y, c.x - c.vx * 14, c.y - c.vy * 14);
        g.addColorStop(0, 'rgba(240,255,210,' + c.v + ')'); g.addColorStop(.3, 'rgba(205,253,103,' + c.v * .5 + ')'); g.addColorStop(1, 'rgba(205,253,103,0)');
        ctx.strokeStyle = g; ctx.lineWidth = 1.6; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(c.x, c.y); ctx.lineTo(c.x - c.vx * 14, c.y - c.vy * 14); ctx.stroke();
        c.x += c.vx; c.y += c.vy; c.v -= .018;
        if (c.v <= 0 || c.x < -200 || c.x > L + 200 || c.y > H + 200) cadente = null;
      }
    };
    var giro = function (t) {
      raf = requestAnimationFrame(giro);
      if (document.hidden || t - ultimo < 33) return; // ~30 fotogrammi al secondo bastano
      ultimo = t; disegna(t);
    };
    var avvia = function () {
      cancelAnimationFrame(raf); misura();
      if (ridotto.matches) { disegna(0); return; }
      prossima = performance.now() + 2500;
      raf = requestAnimationFrame(giro);
    };
    var t0; window.addEventListener('resize', function () { clearTimeout(t0); t0 = setTimeout(avvia, 150); });
    window.addEventListener('pointermove', function (e) { tx = e.clientX / (L || 1) - .5; ty = e.clientY / (H || 1) - .5; }, { passive: true });
    if (ridotto.addEventListener) ridotto.addEventListener('change', avvia);
    avvia();
  }

  /* ---------- luce che segue il puntatore e quadrati che si inclinano ---------- */
  var LUCE = '.barra-pref>a,.barra-pref>.cart,.giorno:not(.intest),.oggi li,.elenco-a li,.nota,.comando';
  var TILT = '.barra-pref>a,.barra-pref>.cart';
  var sotto = null;
  function lascia(el) { if (el) { el.style.removeProperty('--rx'); el.style.removeProperty('--ry'); } }
  document.addEventListener('pointermove', function (e) {
    if (!fine.matches || e.pointerType !== 'mouse') return;
    var el = e.target.closest && e.target.closest(LUCE);
    if (el !== sotto) { lascia(sotto); sotto = el; }
    if (!el) return;
    var r = el.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    el.style.setProperty('--mx', x + 'px'); el.style.setProperty('--my', y + 'px');
    if (!ridotto.matches && el.matches(TILT) && !el.closest('.in-modifica')) {
      el.style.setProperty('--ry', ((x / r.width - .5) * 14).toFixed(2) + 'deg');
      el.style.setProperty('--rx', ((.5 - y / r.height) * 14).toFixed(2) + 'deg');
    }
  }, { passive: true });
  document.addEventListener('pointerleave', function () { lascia(sotto); sotto = null; });

  /* ---------- entrate ---------- */
  var ELEMENTI = '.pers-testa,.riquadro,.settimana,.oggi li,.giorno,.elenco-a li,.barra-pref>a,.barra-pref>.cart,.nota,.comando,.slot,.card,.pag-head,.tabs';
  function numera(box) { // ordine d'entrata: dall'alto in basso, al massimo 10 passi (4.81: prima 24, gli ultimi arrivavano dopo quasi 2 secondi)
    [].forEach.call(box.querySelectorAll(ELEMENTI), function (el, i) { el.style.setProperty('--i', Math.min(i, 10)); });
  }
  ['vista-anime', 'vista-preferiti', 'vista-note', 'vista-comandi', 'vista-lavori'].forEach(function (id) {
    var box = document.getElementById(id); if (!box) return;
    var fine_ = 0, obs = null, gia = false;
    function entra() {
      if (ridotto.matches || gia) return; // 4.15: l'entrata solo la prima volta; poi la sezione compare subito
      gia = true;
      box.classList.remove('entra'); void box.offsetWidth; box.classList.add('entra'); numera(box);
      // i dati arrivano poco dopo (Supabase): anche loro entrano, finché dura l'entrata
      if (obs) obs.disconnect();
      obs = new MutationObserver(function () { numera(box); });
      obs.observe(box, { childList: true, subtree: true });
      clearTimeout(fine_);
      fine_ = setTimeout(function () { box.classList.remove('entra'); if (obs) { obs.disconnect(); obs = null; } }, 1000);
    }
    new MutationObserver(function () { if (!box.hidden) entra(); }).observe(box, { attributes: true, attributeFilter: ['hidden'] });
    if (!box.hidden) entra();
  });
})();
