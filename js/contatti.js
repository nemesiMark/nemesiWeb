/* Modulo dei contatti (dalla 3.93): manda nome, email e messaggio a /api/contatti (Vercel → Resend → email di Mark).
   Il campo nascosto «sito» e il tempo passato dall'apertura (t) fermano i programmi che compilano i moduli da soli. */
(function () {
  var f = document.getElementById('modulo'); if (!f) return;
  var esito = document.getElementById('esito'), bott = f.querySelector('button[type=submit]');
  var aperto = Date.now(), invio = false;

  function scrivi(testo, tipo) { esito.textContent = testo; esito.className = 'esito' + (tipo ? ' ' + tipo : ''); }
  function segna(nome) {
    [].forEach.call(f.querySelectorAll('input, textarea'), function (c) { c.removeAttribute('aria-invalid'); });
    if (nome && f.elements[nome]) { f.elements[nome].setAttribute('aria-invalid', 'true'); f.elements[nome].focus(); }
  }
  f.addEventListener('input', function (e) { if (e.target.getAttribute('aria-invalid')) e.target.removeAttribute('aria-invalid'); });

  f.addEventListener('submit', function (e) {
    e.preventDefault(); if (invio) return;
    var d = { nome: f.elements.nome.value.trim(), email: f.elements.email.value.trim(), messaggio: f.elements.messaggio.value.trim(), sito: f.elements.sito.value, t: Date.now() - aperto };
    var manca = !d.nome ? ['nome', 'Scrivi il tuo nome'] : !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(d.email) ? ['email', 'Controlla l\'email']
      : d.messaggio.length < 5 ? ['messaggio', 'Scrivi il messaggio'] : null;
    if (manca) { segna(manca[0]); scrivi(manca[1], 'no'); return; }
    segna(null); invio = true; bott.disabled = true; scrivi('Invio in corso…');
    fetch('/api/contatti', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(d) })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, stato: r.status, j: j }; }); })
      .then(function (x) {
        if (x.ok) { f.reset(); scrivi('Messaggio inviato. Ti rispondo presto.', 'ok'); return; }
        if (x.j.campo) segna(x.j.campo);
        scrivi(x.j.campo ? x.j.errore : x.stato === 429 ? 'Troppi invii. Riprova più tardi o scrivi a nemesi.mark@gmail.com' : 'Invio non riuscito. Riprova o scrivi a nemesi.mark@gmail.com', 'no');
      }, function () { scrivi('Nessuna connessione. Riprova o scrivi a nemesi.mark@gmail.com', 'no'); })
      .then(function () { invio = false; bott.disabled = false; });
  });
})();
