/* Nemesi: area riservata, il programma della pagina (dalla 4.05 in un file a parte, prima era dentro area-riservata.html,
   così le regole della pagina possono vietare gli script scritti nell'HTML). */
(function () {
  'use strict';
  var meta = function (n) { var m = document.querySelector('meta[name="' + n + '"]'); return m ? m.content : ''; };
  var API = meta('ar-api').replace(/\/+$/, ''), SB = meta('ar-supabase'), CHIAVE = meta('ar-chiave');
  var $ = function (id) { return document.getElementById(id); };

  var gallerie = {}, immagini = [], testi = [], anteprimeLocali = {}, token = null, dentro = false;
  var SOLO_FOTO = 'image/jpeg,image/png';
  // nel browser si ricordano accesso, scheda e guida vista; il prefisso evita di confondersi con
  // altri siti pubblicati sullo stesso indirizzo (nemesimark.github.io)
  var mem = { get: function (k) { try { return JSON.parse(localStorage.getItem('nemesiweb-' + k)); } catch (e) { return null; } },
              set: function (k, v) { try { v == null ? localStorage.removeItem('nemesiweb-' + k) : localStorage.setItem('nemesiweb-' + k, JSON.stringify(v)); } catch (e) {} } };

  /* ---------- pagine del sito e blocchi, nell'ordine in cui si vedono ----------
     { t: titolo, slots: [id di data/immagini.json] } immagini fisse
     { t: titolo, galleria: nome in data/gallerie.json } elenco da riordinare (uguale a scripts/genera_contenuti.py)
     { t: titolo, nota: testo } solo una spiegazione */
  var MENU = 'menu';
  /* OGNI PAGINA HTML DEL SITO VA AGGIUNTA QUI (foto, testi e, se ci sono, video), anche quelle aggiunte dopo.
     Le foto e i testi che una pagina ripete da un'altra (es. Portfolio ripete i lavori della Home) compaiono
     anche nella sua scheda: l'area legge la pagina vera e vede quali data-testo e data-slot contiene (PRESENTI). */
  var PAGINE = [
    // dalla 3.57 il sito è una pagina sola, i mondi (portfolio.html è andata con il vecchio sito)
    ['index.html', 'Home', 'Home (la pagina del sito)', [
      { t: 'Apertura e mondi', nota: 'Il video dell\'apertura, i mondi in 3D e i loro nomi (scritte in 3D) non si cambiano da qui: per quelli chiedi a chi cura il sito. I due angoli in basso sono in Testi.' },
      { t: 'Bio', slots: ['bio-foto'] },
      { t: 'Portfolio', slots: ['lavoro-rainink', 'lavoro-olimp', 'lavoro-metalgear', 'lavoro-radente'] },
      { t: 'Studio', slots: ['studio-foto'], nota: 'La sede (indirizzo, coordinate e il punto su Bologna) non si cambia da qui. Occhiello, titolo e pulsante della mappa sono in Testi.' },
      { t: 'Tool', nota: 'I sette strumenti (loghi, colori e nomi delle marche) non si cambiano da qui: per quelli chiedi a chi cura il sito. Occhiello e titolo della sezione sono in Testi.' }]]
  ];

  /* ---------- chiamate al servizio ---------- */
  /* accesso (dalla 4.05): token e rinnovo di Supabase stanno in due cookie HttpOnly che questa pagina non vede;
     il servizio li rinnova da solo (30 giorni senza entrare). Qui si sa solo se si è dentro.
     «token» c'è solo per il link della mail (password dimenticata) e non si salva mai. */
  function ricorda() { token = null; dentro = true; mem.set('ar-dentro', true); }
  var INTEST = { 'X-Area': '1' }; // senza, il servizio non risponde (protezione dalle richieste fatte da altri siti)
  function chiama(percorso, corpo) {
    return fetch(API + percorso, {
      method: corpo ? 'POST' : 'GET', credentials: 'same-origin',
      headers: Object.assign({ 'Content-Type': 'application/json' }, INTEST, token ? { Authorization: 'Bearer ' + token } : {}),
      body: corpo ? JSON.stringify(corpo) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (r.status === 401 && percorso !== '/login') { esci(); throw new Error('Accesso scaduto, entra di nuovo'); }
        if (!r.ok) { var e = new Error(d.errore || 'Errore ' + r.status); e.conflitto = !!d.conflitto; e.serveCodice = !!d.serveCodice; throw e; }
        return d;
      });
    }, function () { throw new Error('Nessuna connessione, riprova'); });
  }
  /* Anime, Preferiti e Note (dalla 4.05 passano dal servizio, che aggiunge l'accesso del cookie) */
  function sb(percorso, metodo, corpo, intest) {
    return fetch(API + '/dati?p=' + encodeURIComponent(percorso), {
      method: metodo || 'GET', credentials: 'same-origin',
      headers: Object.assign({}, INTEST, corpo !== undefined ? { 'Content-Type': 'application/json' } : {}, intest && intest.Prefer ? { Prefer: intest.Prefer } : {}),
      body: corpo === undefined ? undefined : JSON.stringify(corpo)
    }).then(function (r) {
      if (r.status === 401) { esci(); throw new Error('Accesso scaduto, entra di nuovo'); }
      if (!r.ok) throw new Error((metodo && metodo !== 'GET' ? 'Non salvato' : 'Non caricato') + ', riprova (' + r.status + ')'); // 4.78: prima diceva «Non salvato» anche quando non riusciva a leggere
      return r.status === 204 ? null : r.json().catch(function () { return null; });
    }, function () { throw new Error('Nessuna connessione, riprova'); });
  }
  window.__area = { sb: function () { return sb.apply(null, arguments); } }; // per le sezioni personali (più sotto)

  /* ---------- accesso ---------- */
  function mostraVista(nome) {
    $('vista-login').hidden = nome !== 'login';
    $('vista-lavori').hidden = nome !== 'lavori';
    $('esci').hidden = nome !== 'lavori';
    $('apri-pw').hidden = nome !== 'lavori';
    $('apri-guida').hidden = nome !== 'lavori';
    if (window.__personale) window.__personale.vista(nome);
  }
  // «Esci»: il servizio chiude la sessione su Supabase e toglie i cookie (anche il biglietto di Word ed Excel)
  function esci() { try { fetch(API + '/esci', { method: 'POST', keepalive: true, credentials: 'same-origin', headers: INTEST }).catch(function () {}); } catch (e) {} token = null; dentro = false; mem.set('ar-dentro', null); if (window.__personale) window.__personale.esci(); gallerie = {}; mostraVista('login'); $('pw').value = ''; }
  // 4.84: prima di uscire chiede conferma
  $('esci').onclick = function () { $('d-esci').returnValue = ''; $('d-esci').showModal(); };
  $('d-esci').addEventListener('close', function () { if (this.returnValue !== 'si') return; if (sel) confermaScelta(); esci(); });
  // 3.100: Word ed Excel si aprono con il «biglietto» (cookie che il servizio dà solo a chi è dentro)
  [].forEach.call(document.querySelectorAll('a[data-app]'), function (a) {
    a.onclick = function (e) {
      e.preventDefault();
      var w = window.open('', '_blank'); // subito, se no il browser blocca la scheda nuova
      chiama('/biglietto', {}).then(function () {
        if (w) w.location.href = a.href; else location.href = a.href;
      }).catch(function (er) { if (w) w.close(); alert(er.message); });
    };
  });
  $('mostra').onclick = function () {
    var vis = $('pw').type === 'password'; $('pw').type = vis ? 'text' : 'password';
    this.textContent = vis ? 'Nascondi' : 'Mostra'; this.setAttribute('aria-pressed', vis);
  };
  $('f-login').onsubmit = function (e) {
    e.preventDefault();
    var pw = $('pw').value; if (!pw) { $('err-login').textContent = 'Scrivi la password'; $('pw').focus(); return; }
    var cod = $('campo-codice').hidden ? '' : $('codice').value.replace(/\s/g, '');
    if (!$('campo-codice').hidden && !cod) { $('err-login').textContent = 'Scrivi il codice di Google Authenticator'; $('codice').focus(); return; }
    $('entra').disabled = true; $('entra').textContent = 'Controllo…'; $('err-login').textContent = ''; $('info-login').textContent = '';
    chiama('/login', cod ? { password: pw, codice: cod } : { password: pw }).then(function (d) {
      $('codice').value = ''; mem.set('ar-codice', !!cod); ricorda(); carica();
    }).catch(function (err) {
      if (err.serveCodice) { // 3.98: la password è giusta, serve anche il codice
        mem.set('ar-codice', true); $('campo-codice').hidden = false; $('codice').value = '';
        if (cod) $('err-login').textContent = err.message; else $('info-login').textContent = 'Scrivi il codice di 6 cifre che vedi in Google Authenticator';
        $('codice').focus(); return;
      }
      $('err-login').textContent = err.message;
      if (cod && /[Cc]odice/.test(err.message)) $('codice').select(); else $('pw').select();
    }).then(function () { $('entra').disabled = false; $('entra').textContent = 'Entra'; });
  };
  // con il codice attivo il campo c'è già; alla sesta cifra si entra da soli
  $('campo-codice').hidden = !mem.get('ar-codice');
  $('codice').oninput = function () {
    this.value = this.value.replace(/\D/g, '').slice(0, 6);
    if (this.value.length === 6 && $('pw').value && !$('entra').disabled) $('f-login').requestSubmit();
  };

  /* testi e foto che si vedono davvero in ogni pagina (letti dalle pagine del sito): così una pagina che ripete
     i contenuti di un'altra li mostra anche nella sua scheda. Se la lettura non riesce, restano quelli della pagina. */
  var PRESENTI = {};
  function leggiPagine() {
    return Promise.all(PAGINE.filter(function (p) { return p[0] !== MENU; }).map(function (p) {
      return fetch(new URL(p[0], location.href).href, { cache: 'no-store' })
        .then(function (r) { return r.ok ? r.text() : ''; })
        .then(function (h) {
          var d = new DOMParser().parseFromString(h, 'text/html'), s = {};
          [].forEach.call(d.querySelectorAll('[data-testo]'), function (e) { s[e.getAttribute('data-testo')] = true; });
          [].forEach.call(d.querySelectorAll('[data-slot]'), function (e) { s['slot:' + e.getAttribute('data-slot')] = true; });
          PRESENTI[p[0]] = s;
        }).catch(function () {});
    }));
  }
  // il testo si vede nella pagina pag? (il menu ha la sua scheda e non si ripete nelle altre)
  function inPagina(v, pag) { return v.pagina === pag || (v.pagina !== MENU && pag !== MENU && !!(PRESENTI[pag] && PRESENTI[pag][v.id])); }
  function pagineDel(v) { return PAGINE.filter(function (p) { return inPagina(v, p[0]); }).map(function (p) { return p[0]; }); }
  // pagina su cui mostrare l'anteprima: quella aperta, se il testo (o la foto) c'è; altrimenti la sua
  function paginaVista(pagina, chiave) { return tabAttiva !== MENU && PRESENTI[tabAttiva] && PRESENTI[tabAttiva][chiave] ? tabAttiva : pagina; }

  function carica() {
    mostraVista('lavori'); centraTab(); stato('lav', 'Caricamento delle foto…');
    Promise.all([chiama('/contenuti'), leggiPagine()]).then(function (r) {
      var d = r[0];
      gallerie = d.gallerie || {}; immagini = d.immagini || []; testi = d.testi || [];
      fissaBase(); disegna(); stato('', ''); aggiornaSpazio();
      if (!mem.get('ar-guida-vista')) apriGuida(); // la prima volta si apre da sola
    })
      .catch(function (err) { stato('err', err.message, carica); });
  }

  /* ---------- spazio occupato (foto nel repository GitHub, sito su GitHub Pages: 1 GB) ---------- */
  function misura(b) { return b >= 1073741824 ? (b / 1073741824).toFixed(2).replace('.', ',') + ' GB' : Math.max(1, Math.round(b / 1048576)) + ' MB'; }
  function aggiornaSpazio() {
    return chiama('/spazio').then(function (d) {
      if (!d || !d.limite) return;
      var perc = Math.min(100, d.usato / d.limite * 100), resto = Math.max(0, d.limite - d.usato);
      var foto = Math.floor(resto / (d.mediaFoto || 409600));
      var p = perc < 1 ? perc.toFixed(1).replace('.', ',') : String(Math.round(perc));
      $('spazio-t').textContent = misura(d.usato) + ' usati di 1 GB (' + p + '%)';
      $('spazio-bar').style.width = Math.max(perc, 0.5) + '%';
      $('spazio-barra').setAttribute('aria-valuenow', String(Math.round(perc)));
      $('spazio').className = 'spazio' + (perc >= 95 ? ' pieno' : perc >= 80 ? ' quasi' : '');
      $('spazio-p').textContent = perc >= 95 ? 'Lo spazio è quasi finito: prima di aggiungere altre foto avvisa chi cura il sito.'
        : 'C\'è ancora posto per circa ' + foto.toLocaleString('it-IT') + ' foto (in media ' + Math.round((d.mediaFoto || 409600) / 1024) + ' KB l\'una).' +
          (perc >= 80 ? ' Lo spazio sta finendo: avvisa chi cura il sito.' : '');
      $('spazio').hidden = false;
    }).catch(function () { $('spazio').hidden = true; }); // senza il dato la pagina funziona lo stesso
  }

  /* ---------- elenco ---------- */
  function sorgente(foto) {
    return anteprimeLocali[foto] || foto.replace(/^\/+/, '');
  }
  // foto appena caricata e non ancora pubblicata: la si prende dal repository;
  // se non c'è nemmeno lì (foto vera non ancora arrivata) si mostra quella provvisoria
  function riserva(img, foto, provvisoria) {
    // dalla 3.81 le foto caricate stanno su Supabase e si vedono subito: se una manca, quella provvisoria
    img.onerror = function () { img.onerror = null; if (provvisoria) img.src = provvisoria; };
  }

  /* ---------- schede delle pagine: menu a livelli come la navbar del sito ----------
     Prima riga: Home, Grafica & Stampa, Servizi, Prodotti, Collezioni. Scegliendo una pagina che ha
     sottopagine compare sotto la riga successiva (es. Collezioni → Matrimoniali → le linee). */
  var GENITORE = {}; // una pagina sola: nessuna sottopagina
  var ORDINE_PRIMA = ['index.html'];
  var NOME = {}; PAGINE.forEach(function (p) { NOME[p[0]] = p[1]; });
  function figli(id) { return PAGINE.filter(function (p) { return (GENITORE[p[0]] || '') === id; }).map(function (p) { return p[0]; }); }
  function catena(id) { var c = [id]; while (GENITORE[c[0]]) c.unshift(GENITORE[c[0]]); return c; }
  var RIGHE = {}; // genitore ('' = prima riga) → riga
  function riga(gen) {
    if (RIGHE[gen]) return RIGHE[gen];
    var r = document.createElement('div'); r.className = 'riga' + (gen ? ' sotto' : ''); r.setAttribute('role', 'tablist');
    r.setAttribute('aria-label', gen ? 'Pagine dentro ' + NOME[gen] : 'Pagine principali');
    if (gen) { var d = document.createElement('span'); d.className = 'dove'; d.textContent = NOME[gen]; r.appendChild(d); }
    r.hidden = !!gen; RIGHE[gen] = r; return r;
  }
  [''].concat(PAGINE.map(function (p) { return p[0]; })).forEach(function (g) { if (!g || figli(g).length) $('tabs').appendChild(riga(g)); });
  var SEZIONI = {}; // galleria → sezione
  var tabAttiva = mem.get('ar-tab') || 'index.html';
  PAGINE.forEach(function (p) {
    var b = document.createElement('button'); b.type = 'button'; b.className = 'tab'; b.setAttribute('role', 'tab');
    b.id = 'tab-' + p[0]; b.dataset.pag = p[0]; b.setAttribute('aria-controls', 'pag-' + p[0]); b.textContent = p[1];
    if (figli(p[0]).length) { var gi = document.createElement('span'); gi.className = 'giu'; gi.setAttribute('aria-hidden', 'true'); gi.textContent = '▼'; b.appendChild(gi); }
    b.onclick = function () { mostraPagina(p[0]); };
    riga(GENITORE[p[0]] || '').appendChild(b);
    var s = document.createElement('section'); s.className = 'pag'; s.id = 'pag-' + p[0]; s.setAttribute('role', 'tabpanel'); s.hidden = true;
    s.setAttribute('aria-labelledby', b.id);
    var h = document.createElement('div'); h.className = 'pag-head';
    var h1 = document.createElement('h1'); h1.textContent = p[2] + ' ';
    var sm = document.createElement('small'); sm.textContent = p[0] === MENU ? 'tutte le pagine' : p[0]; h1.appendChild(sm);
    var a = document.createElement('a'); a.className = 'vedi'; a.target = '_blank'; a.rel = 'noopener'; a.href = new URL(p[0] === MENU ? 'index.html' : p[0], location.href).href; a.textContent = 'Vedi la pagina ↗';
    h.appendChild(h1); h.appendChild(a); s.appendChild(h);
    var ol = document.createElement('ol'); ol.className = 'blocchi';
    p[3].forEach(function (bl, k) {
      var li = document.createElement('li'), h2 = document.createElement('h2');
      h2.innerHTML = '<span class="num">' + (k + 1) + '</span> ';
      h2.appendChild(document.createTextNode(bl.t));
      li.appendChild(h2);
      if (bl.nota) { var n = document.createElement('p'); n.className = 'nota-pw'; n.textContent = bl.nota; li.appendChild(n); }
      if (bl.slots && bl.galleria) { // Portfolio: lavori della Home ({rif}) e aggiunti in un solo elenco, poi il + (dalla 3.37)
        var c2 = document.createElement('small'); c2.id = 'conta-' + bl.galleria; h2.appendChild(document.createTextNode(' ')); h2.appendChild(c2);
        var u2 = document.createElement('ul'); u2.className = 'slots due'; u2.id = 'gal-' + bl.galleria; li.appendChild(u2);
        SEZIONI[bl.galleria] = { id: u2.id, lista: bl.galleria, pagina: p[0], nome: p[1] + ' · ' + bl.t, capitolo: bl.t, accetta: SOLO_FOTO,
          lavori: bl.lavori, fissi: bl.slots, trova: trovaSlot(bl.slots[0]) };
      } else if (bl.slots) { var u = document.createElement('ul'); u.className = 'slots'; u.dataset.slots = bl.slots.join(' '); li.appendChild(u); }
      else if (bl.galleria) {
        var c = document.createElement('small'); c.id = 'conta-' + bl.galleria; h2.appendChild(document.createTextNode(' ')); h2.appendChild(c);
        var g = document.createElement('ul'); g.className = 'griglia'; g.id = 'gal-' + bl.galleria; li.appendChild(g);
        SEZIONI[bl.galleria] = { id: g.id, lista: bl.galleria, pagina: p[0], nome: p[1] + ' · ' + bl.t, accetta: SOLO_FOTO };
      }
      ol.appendChild(li);
    });
    ol.dataset.modo = 'foto';
    var modo = document.createElement('div'); modo.className = 'modo'; modo.setAttribute('role', 'group'); modo.setAttribute('aria-label', 'Cosa vuoi modificare');
    ['foto', 'testi'].forEach(function (m) {
      var bm = document.createElement('button'); bm.type = 'button'; bm.dataset.modo = m; bm.id = 'modo-' + m + '-' + p[0];
      bm.innerHTML = (m === 'foto' ? 'Foto' : 'Testi') + ' <small></small>';
      bm.onclick = function () { mem.set('ar-modo', m); mostraModo(); };
      modo.appendChild(bm);
    });
    var ot = document.createElement('ol'); ot.className = 'blocchi'; ot.dataset.modo = 'testi'; ot.id = 'testi-' + p[0];
    s.appendChild(modo); s.appendChild(ol); s.appendChild(ot); $('pagine').appendChild(s);
  });
  /* in ogni pagina si sceglie se modificare le foto o i testi (la scelta vale per tutte le pagine) */
  function mostraModo() {
    var voluto = mem.get('ar-modo') || 'foto';
    PAGINE.forEach(function (p) {
      var sec = $('pag-' + p[0]), nFoto = p[3].length, nTesti = $('testi-' + p[0]).children.length;
      var m = voluto === 'testi' ? (nTesti ? 'testi' : 'foto') : (nFoto ? 'foto' : 'testi');
      [].forEach.call(sec.querySelectorAll('.modo button'), function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.modo === m));
        b.disabled = b.dataset.modo === 'foto' ? !nFoto : !nTesti;
      });
      [].forEach.call(sec.querySelectorAll('ol.blocchi'), function (o) { o.hidden = o.dataset.modo !== m; });
    });
  }
  ORDINE_PRIMA.forEach(function (id) { RIGHE[''].appendChild($('tab-' + id)); }); // stesso ordine della navbar del sito
  function mostraPagina(id) {
    if (sel) confermaScelta(); // cambiando pagina la foto selezionata resta dov'è
    if (!$('pag-' + id)) id = 'index.html';
    tabAttiva = id; mem.set('ar-tab', id);
    var c = catena(id);
    PAGINE.forEach(function (p) {
      $('pag-' + p[0]).hidden = p[0] !== id;
      $('tab-' + p[0]).setAttribute('aria-selected', String(p[0] === id));
      $('tab-' + p[0]).classList.toggle('aperta', p[0] !== id && c.indexOf(p[0]) >= 0);
    });
    Object.keys(RIGHE).forEach(function (g) { RIGHE[g].hidden = !!g && c.indexOf(g) < 0; });
    centraTab();
    window.scrollTo(0, 0);
  }
  function centraTab() { // in ogni riga la scheda scelta (o aperta) resta visibile (le righe scorrono di lato)
    catena(tabAttiva).forEach(function (id) {
      var t = $('tab-' + id); if (t) t.parentNode.scrollLeft = t.offsetLeft - t.parentNode.offsetLeft - (t.parentNode.clientWidth - t.offsetWidth) / 2;
    });
  }
  mostraPagina(tabAttiva); mostraModo();

  /* ---------- gallerie (data/gallerie.json): ogni pagina ha il suo elenco, da riordinare ---------- */
  function elenco(sez) { return gallerie[sez.lista] || (gallerie[sez.lista] = []); }
  function membri(sez) { return elenco(sez).map(function (x, i) { return i; }); }
  function posto(sez, x) { return elenco(sez).indexOf(x) + 1; }

  /* Portfolio: lavori numerati di fila nell'ordine della pagina (fissi e aggiunti), come in portfolio.html */
  function numeriLavori() {
    var m = { slot: {}, gal: new Map() }, n = 0;
    Object.keys(SEZIONI).forEach(function (g) {
      var z = SEZIONI[g]; if (!z.lavori) return;
      elenco(z).forEach(function (x) { m.gal.set(x, ++n); });
    });
    return m;
  }
  function duecifre(n) { return (n < 10 ? '0' : '') + n; }
  // lavoro della Home nell'elenco del Portfolio: foto e nome sono quelli della Home
  function slotDi(x) { return x && x.rif ? immagini.filter(function (v) { return v.id === x.rif; })[0] : null; }
  function nomeSlot(v) { var t = v && v.testi && testi.filter(function (y) { return y.id === v.testi[0]; })[0]; return t ? t.testo : v ? v.sezione : ''; }
  function nomeVoce(x) { return x.rif ? nomeSlot(slotDi(x)) || x.rif : x.titolo; }
  var NUMERI = { slot: {}, gal: new Map() };
  function cartaLavoro(sez, x, numero) {
    if (sez.lavori) return cartaAggiunto(sez, x, numero);
    var li = document.createElement('li'); li.className = 'card'; li.tabIndex = 0;
    var ph = document.createElement('div'); ph.className = 'ph';
    var im = document.createElement('img'); im.alt = ''; im.loading = 'lazy'; riserva(im, x.foto, x.provvisoria); im.src = sorgente(x.foto);
    ph.appendChild(im);
    li.appendChild(ph);
    var n = document.createElement('span'); n.className = 'n'; n.textContent = numero; li.appendChild(n);
    var tx = document.createElement('div'); tx.className = 'tx';
    var b = document.createElement('b'); b.textContent = x.titolo;
    var s = document.createElement('span'); s.textContent = 'Foto';
    tx.appendChild(b); tx.appendChild(s); li.appendChild(tx);
    var scelta = sel && sel.x === x;
    if (scelta) li.classList.add('scelta');
    li.setAttribute('aria-label', numero + '. ' + x.titolo + (scelta ? ', selezionata: trascinala dove vuoi' : '. Premi Invio per selezionarla'));
    function tocca() { if (trascinato || scelta) return; scegli(sez, x); }
    li.onclick = tocca;
    li.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tocca(); } };
    return li;
  }
  // lavoro aggiunto al Portfolio: si presenta come i lavori fissi (foto, nome, numero e capitolo)
  function cartaAggiunto(sez, x, numero) {
    var li = document.createElement('li'); li.className = 'card lav'; li.tabIndex = 0;
    var ph = document.createElement('div'); ph.className = 'ph';
    var v = slotDi(x), foto = v ? v.foto : x.foto;
    var im = document.createElement('img'); im.alt = ''; im.loading = 'lazy'; riserva(im, foto, v ? v.provvisoria : x.provvisoria); im.src = sorgente(foto);
    ph.appendChild(im); li.appendChild(ph);
    var n = document.createElement('span'); n.className = 'n'; n.textContent = numero; li.appendChild(n);
    var tx = document.createElement('div'); tx.className = 'tx';
    var b = document.createElement('b'); b.textContent = nomeVoce(x);
    var d = document.createElement('span'); d.textContent = 'Lavoro ' + duecifre(NUMERI.gal.get(x) || 0) + ' · ' + sez.capitolo + (x.rif ? ' · anche nella Home' : ' · solo Portfolio');
    var bt = document.createElement('span'); bt.className = 'btn'; bt.textContent = 'Sposta o modifica';
    tx.appendChild(b); tx.appendChild(d); tx.appendChild(bt); li.appendChild(tx);
    var scelta = sel && sel.x === x;
    if (scelta) li.classList.add('scelta');
    li.setAttribute('aria-label', nomeVoce(x) + (scelta ? ', selezionato: trascinalo dove vuoi' : '. Premi Invio per spostarlo, modificarlo o toglierlo'));
    function tocca() { if (trascinato || scelta) return; scegli(sez, x); }
    li.onclick = tocca;
    li.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tocca(); } };
    return li;
  }
  function cartaImmagine(v, descr) {
    var li = document.createElement('li'); li.className = 'slot'; li.tabIndex = 0;
    li.setAttribute('aria-label', v.sezione + '. Premi Invio per cambiare la foto');
    var ph = document.createElement('div'); ph.className = 'ph';
    var im = document.createElement('img'); im.alt = ''; im.loading = 'lazy'; riserva(im, v.foto, v.provvisoria); im.src = sorgente(v.foto);
    ph.appendChild(im);
    var tx = document.createElement('div');
    var b = document.createElement('b'); b.textContent = v.sezione;
    var d = document.createElement('span'); d.textContent = descr || v.descrizione || '';
    var bt = document.createElement('span'); bt.className = 'btn'; bt.textContent = 'Cambia foto';
    tx.appendChild(b); if (d.textContent) tx.appendChild(d); tx.appendChild(bt);
    li.appendChild(ph); li.appendChild(tx);
    li.onclick = function () { if (sel) confermaScelta(); apriImmagine(v.id); };
    li.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); li.onclick(); } };
    return li;
  }
  var PIU = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  function cartaAggiungi(testo, sez) {
    var li = document.createElement('li'); li.className = 'aggiungi';
    var b = document.createElement('button'); b.type = 'button';
    b.innerHTML = '<span class="croce">' + PIU + '</span>';
    var t = document.createElement('span'); t.textContent = testo; b.appendChild(t);
    b.onclick = function () { if (sel) confermaScelta(); nuovoLavoro(sez); };
    li.appendChild(b); return li;
  }
  function disegnaImmagini() {
    NUMERI = numeriLavori();
    [].forEach.call(document.querySelectorAll('[data-slots]'), function (ul) {
      ul.innerHTML = '';
      var z = ul.id && SEZIONI[ul.id.slice(4)]; // Portfolio: numero di fila nella pagina
      ul.dataset.slots.split(' ').forEach(function (id) {
        var v = immagini.filter(function (x) { return x.id === id; })[0];
        if (v) ul.appendChild(cartaImmagine(v, z && z.lavori ? 'Lavoro ' + duecifre(NUMERI.slot[id]) + ' · ' + z.capitolo : ''));
      });
    });
  }

  /* ---------- testi (data/testi.json): per pagina e per sezione ---------- */
  // le stesse regole di scripts/genera_contenuti.py: a capo, **grassetto**, ==evidenziato==, `codice`, [testo](indirizzo)
  var LINK_VALIDO = /^(https?:\/\/[^\s<>"']+|mailto:[^\s<>"']+|tel:\+?[0-9 ()./-]+|#[A-Za-z0-9_-]*|(?!.*\.\.)[A-Za-z0-9][A-Za-z0-9._\/-]*(#[A-Za-z0-9_-]*)?)$/;
  var MARCHE = /\[([^\]\n]+)\]\(([^)\s]+)\)|\*\*([\s\S]+?)\*\*|==([\s\S]+?)==|`([\s\S]+?)`/g;
  function esc(t) { return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function htmlTesto(t, linkAmmessi) {
    var out = '', i = 0, m, re = new RegExp(MARCHE.source, 'g');
    while ((m = re.exec(t))) {
      out += esc(t.slice(i, m.index)).replace(/\n/g, '<br>');
      if (m[1] != null) out += linkAmmessi !== false && LINK_VALIDO.test(m[2]) ? '<a href="' + esc(m[2]) + '" target="_blank" rel="noopener">' + htmlTesto(m[1], false) + '</a>' : esc(m[0]);
      else if (m[3] != null) out += '<strong>' + htmlTesto(m[3], linkAmmessi) + '</strong>';
      else if (m[4] != null) out += '<mark>' + htmlTesto(m[4], linkAmmessi) + '</mark>';
      else out += '<code>' + esc(m[5]) + '</code>';
      i = re.lastIndex;
    }
    return out + esc(t.slice(i)).replace(/\n/g, '<br>');
  }
  function normTesto(t, semplice) {
    t = String(t).replace(/\r\n?/g, '\n').split('\n').map(function (r) { return r.replace(/[ \t]+/g, ' ').trim(); }).join('\n').replace(/\n{3,}/g, '\n\n').trim();
    return semplice ? t.replace(/\s+/g, ' ') : t;
  }
  function linkSbagliati(t) { var r = [], m, re = /\[([^\]\n]+)\]\(([^)\s]+)\)/g; while ((m = re.exec(t))) if (!LINK_VALIDO.test(m[2])) r.push(m[2]); return r; }
  /* menu: la scritta sotto la foto (computer) e la voce dell'elenco (tablet e telefono) della
     stessa pagina si vedono e si cambiano insieme; le coppie vengono dai «testi» delle foto del menu */
  function coppie() {
    var c = {};
    immagini.forEach(function (f) {
      if (f.pagina !== MENU || !f.testi || f.testi.length !== 2) return;
      var vv = f.testi.map(function (id) { return testi.filter(function (v) { return v.id === id; })[0]; });
      if (!vv[0] || !vv[1]) return;
      var g = { titolo: f.sezione, voci: vv.sort(function (a, b) { return ('link' in a) - ('link' in b); }) }; // prima il computer
      c[vv[0].id] = c[vv[1].id] = g;
    });
    return c;
  }
  function cartaCoppia(g) {
    var li = document.createElement('li'); li.className = 'testo'; li.tabIndex = 0; li.id = 'tx-' + g.voci[0].id;
    li.setAttribute('aria-label', g.titolo + ': sul computer «' + g.voci[0].testo + '», su tablet e telefono «' + g.voci[1].testo + '». Premi Invio per modificarli');
    var tx = document.createElement('div');
    var b = document.createElement('b'); b.textContent = g.titolo + ' ';
    var l = document.createElement('span'); l.className = 'dove-link'; l.textContent = '→ ' + g.voci[1].link; b.appendChild(l);
    var righe = document.createElement('div'); righe.className = 'coppia-righe';
    [['Computer', g.voci[0]], ['Tablet e telefono', g.voci[1]]].forEach(function (r) {
      var e = document.createElement('span'); e.className = 'dove-schermo'; e.textContent = r[0];
      var q = document.createElement('div'); q.className = 'anteprima-testo'; q.innerHTML = htmlTesto(r[1].testo, false);
      righe.appendChild(e); righe.appendChild(q);
    });
    tx.appendChild(b); tx.appendChild(righe);
    var bt = document.createElement('span'); bt.className = 'btn'; bt.textContent = 'Modifica';
    li.appendChild(tx); li.appendChild(bt);
    li.onclick = function () { if (sel) confermaScelta(); apriTesto(g.voci[0].id); };
    li.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); li.onclick(); } };
    return li;
  }
  // i testi delle pagine sono uno solo per tutti gli schermi; nel menu le linee si vedono solo nell'elenco
  function doveSiVede(v) { return 'Computer, tablet e telefono'; } // Nemesi Web: le voci del sottomenu Portfolio sono le stesse su tutti gli schermi
  function cartaTesto(v, pag) {
    var li = document.createElement('li'); li.className = 'testo'; li.tabIndex = 0; li.id = 'tx-' + v.id + (pag && pag !== v.pagina ? '-' + pag : '');
    li.setAttribute('aria-label', v.descrizione + ': ' + v.testo.slice(0, 80) + '. Premi Invio per modificarlo');
    var tx = document.createElement('div');
    var b = document.createElement('b'); b.textContent = v.descrizione + ('link' in v ? ' ' : '');
    if ('link' in v) { var l = document.createElement('span'); l.className = 'dove-link'; l.textContent = '→ ' + v.link; b.appendChild(l); }
    var q = document.createElement('div'); q.className = 'anteprima-testo'; q.innerHTML = htmlTesto(v.testo, v.tipo !== 'semplice' && !('link' in v));
    var righe = document.createElement('div'); righe.className = 'coppia-righe';
    var altre = pagineDel(v).filter(function (x) { return x !== pag; }).map(function (x) { return NOME[x] || x; });
    var e = document.createElement('span'); e.className = 'dove-schermo'; e.textContent = doveSiVede(v) + (altre.length ? ' · uguale anche in ' + altre.join(', ') : '');
    righe.appendChild(e); righe.appendChild(q);
    tx.appendChild(b); tx.appendChild(righe);
    var bt = document.createElement('span'); bt.className = 'btn'; bt.textContent = 'Modifica';
    li.appendChild(tx); li.appendChild(bt);
    li.onclick = function () { if (sel) confermaScelta(); apriTesto(v.id); };
    li.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); li.onclick(); } };
    return li;
  }
  var COPPIE = {};
  function disegnaTesti() {
    COPPIE = coppie();
    PAGINE.forEach(function (p) {
      var ol = $('testi-' + p[0]); ol.innerHTML = '';
      var sezioni = [], per = {};
      // prima i testi della pagina stessa (in cima), poi quelli ripresi da altre pagine
      testi.filter(function (v) { return v.pagina === p[0]; }).concat(testi.filter(function (v) { return v.pagina !== p[0]; })).forEach(function (v) {
        if (!inPagina(v, p[0])) return;
        if (!per[v.sezione]) { per[v.sezione] = []; sezioni.push(v.sezione); }
        per[v.sezione].push(v);
      });
      sezioni.forEach(function (nome, k) {
        var li = document.createElement('li'), h2 = document.createElement('h2');
        h2.innerHTML = '<span class="num">' + (k + 1) + '</span> ';
        h2.appendChild(document.createTextNode(nome));
        var quante = per[nome].filter(function (v) { return !COPPIE[v.id] || COPPIE[v.id].voci[0] === v; }).length;
        var c = document.createElement('small'); c.textContent = '(' + quante + ')'; h2.appendChild(document.createTextNode(' ')); h2.appendChild(c);
        var u = document.createElement('ul'); u.className = 'testi';
        per[nome].forEach(function (v) {
          var g = COPPIE[v.id];
          if (!g) u.appendChild(cartaTesto(v, p[0]));
          else if (!g.fatta) { g.fatta = true; u.appendChild(cartaCoppia(g)); }
        });
        li.appendChild(h2); li.appendChild(u); ol.appendChild(li);
      });
      var nT = testi.filter(function (v) { return inPagina(v, p[0]) && (!COPPIE[v.id] || COPPIE[v.id].voci[0] === v); }).length;
      $('modo-testi-' + p[0]).querySelector('small').textContent = nT ? '(' + nT + ')' : '';
      $('modo-foto-' + p[0]).querySelector('small').textContent = '';
    });
    mostraModo();
  }

  var ordinatori = [], trascinato = false;
  function disegnaSezione(sez, ul) {
    [].slice.call(ul.children).forEach(function (c) { if (!c.classList.contains('slot')) c.remove(); }); // i lavori fissi restano
    var lista = elenco(sez);
    membri(sez).forEach(function (i, k) { ul.appendChild(cartaLavoro(sez, lista[i], k + 1)); });
    ul.appendChild(cartaAggiungi(sez.lavori ? 'Aggiungi ' + sez.lavori : 'Aggiungi una foto', sez));
    if (sez.lavori) sez.fissi.forEach(function (id) { // lavori della Home tolti dal Portfolio: si possono rimettere
      if (lista.some(function (x) { return x.rif === id; })) return;
      var c = cartaAggiungi('Rimetti «' + nomeSlot(slotDi({ rif: id })) + '» (dalla Home)', sez);
      c.classList.add('rimetti');
      c.querySelector('button').onclick = function () {
        if (sel) confermaScelta();
        var x = { rif: id }, l = elenco(sez);
        sel = { sez: sez, x: x, nuovo: true, nuove: null, prima: l.slice() };
        l.push(x); mostraScelta('center');
      };
      ul.appendChild(c);
    });
    ordinatori.push(new Sortable(ul, {
      // si trascina solo la foto selezionata (le altre sono «filtrate»); trascinamento gestito da
      // Sortable con il puntatore, uguale su telefono e computer
      forceFallback: true, fallbackTolerance: 3, animation: 180, easing: 'cubic-bezier(.23,1,.32,1)',
      scroll: true, bubbleScroll: true,
      draggable: '.card', filter: '.card:not(.scelta), .aggiungi', preventOnFilter: false,
      ghostClass: 'sortable-ghost', chosenClass: 'sortable-chosen', fallbackClass: 'sortable-drag',
      onStart: function () { trascinato = true; },
      onMove: function (e) { return !e.related.classList.contains('aggiungi'); }, // il + resta in fondo
      onEnd: function (e) {
        setTimeout(function () { trascinato = false; }, 50);
        if (e.oldDraggableIndex === e.newDraggableIndex) return;
        var pos = membri(sez), voci = pos.map(function (i) { return lista[i]; });
        var x = voci.splice(e.oldDraggableIndex, 1)[0]; voci.splice(e.newDraggableIndex, 0, x);
        pos.forEach(function (i, k) { lista[i] = voci[k]; });
        setTimeout(function () { disegna(); barraScelta(); }, 0); // si ridisegna dopo che Sortable ha finito
      }
    }));
  }
  function disegna() {
    disegnaTesti();
    disegnaImmagini();
    ordinatori.forEach(function (o) { o.destroy(); }); ordinatori = [];
    Object.keys(SEZIONI).forEach(function (g) {
      var z = SEZIONI[g];
      disegnaSezione(z, $(z.id));
      $('conta-' + g).textContent = '(' + elenco(z).length + ')';
    });
    document.body.classList.toggle('selezione', !!sel);
  }

  /* ---------- foto selezionata: rossa che lampeggia, le altre più chiare; si trascina e si conferma ---------- */
  var sel = null; // { sez, x, nuovo, nuove: foto da inviare, prima: copia dell'elenco per «Annulla» }
  function scegli(sez, x) {
    if (sel) confermaScelta();
    sel = { sez: sez, x: x, nuovo: false, nuove: null, prima: elenco(sez).slice() };
    mostraScelta('nearest');
  }
  function mostraScelta(blocco) {
    $('scelta').hidden = false; disegna(); barraScelta();
    var c = document.querySelector('.card.scelta');
    if (c) c.scrollIntoView({ block: blocco });
  }
  function barraScelta() {
    if (!sel) return;
    $('sc-t').textContent = '«' + nomeVoce(sel.x) + '» · posto ' + posto(sel.sez, sel.x) + ' di ' + membri(sel.sez).length + ' in ' + sel.sez.nome;
    $('sc-ok').textContent = sel.nuovo ? 'Conferma e salva' : 'Conferma';
    document.body.classList.toggle('bloccata', cambiato(sel));
  }
  function cambiato(s) { var l = elenco(s.sez); return s.nuovo || l.length !== s.prima.length || l.some(function (x, i) { return x !== s.prima[i]; }); }
  function fineScelta() {
    sel = null; $('scelta').hidden = true; document.body.classList.remove('bloccata', 'avvisata');
    $('scelta').classList.remove('avvisa'); $('sc-p').textContent = TESTO_SCELTA; disegna();
  }
  /* foto spostata (o nuova) e non ancora confermata: fuori dalla barra non si tocca nulla,
     la barra lampeggia per ricordare di scegliere «Annulla» o «Conferma» */
  var TESTO_SCELTA = $('sc-p').textContent;
  function avvisaScelta() {
    var b = $('scelta');
    b.classList.remove('avvisa'); void b.offsetWidth; b.classList.add('avvisa'); // riparte ogni volta
    document.body.classList.add('avvisata');
    $('sc-p').textContent = sel.nuovo ? 'Prima di fare altro scegli: «Conferma e salva» per tenerla qui, «Annulla» per toglierla.'
      : 'Prima di fare altro scegli: «Conferma» per salvare il nuovo posto, «Annulla» per rimetterla dov\'era.';
  }
  document.addEventListener('click', function (e) {
    if (!sel || trascinato || !cambiato(sel) || document.querySelector('dialog[open]')) return;
    var t = e.target;
    if (t.closest && (t.closest('#scelta') || t.closest('.card.scelta'))) return;
    e.preventDefault(); e.stopPropagation(); avvisaScelta();
  }, true);
  function confermaScelta() {
    if (!sel) return;
    var s = sel, n = posto(s.sez, s.x), mod = cambiato(s); fineScelta();
    if (mod) salva((s.nuovo ? (s.x.rif ? 'Rimesso «' : 'Aggiunto «') : 'Spostato «') + nomeVoce(s.x) + '» (' + s.sez.nome + ', posto ' + n + ')', s.nuove);
  }
  function annullaScelta() {
    if (!sel) return;
    var l = elenco(sel.sez); l.length = 0; sel.prima.forEach(function (x) { l.push(x); });
    fineScelta();
  }
  $('sc-ok').onclick = confermaScelta;
  $('sc-annulla').onclick = annullaScelta;
  $('sc-mod').onclick = function () {
    if (!sel.x.rif) { apriScheda(sel.sez, sel.x); return; }
    // lavoro della Home: la finestra della foto della Home (foto, nome, descrizione) con «Togli dal Portfolio»
    var z = sel.sez, x = sel.x, nuovo = sel.nuovo;
    if (nuovo) { annullaScelta(); return; } // appena rimesso e non salvato: «Modifica» lo toglie di nuovo
    confermaScelta(); apriImmagine(x.rif, { sez: z, x: x });
  };
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sel && !document.querySelector('dialog[open]')) annullaScelta(); });
  // si avvisa prima di chiudere o ricaricare la pagina se c'è una scelta non confermata o un salvataggio in corso
  window.addEventListener('beforeunload', function (e) { if ((sel && cambiato(sel)) || svAttivo) { e.preventDefault(); e.returnValue = ''; } });

  /* ---------- salvataggio ---------- */
  var timer = null, inCorso = false, inAttesa = null, fotoInAttesa = {};
  function stato(tipo, testo, riprova) {
    var el = $('stato'); el.className = 'stato ' + tipo; el.textContent = testo;
    if (riprova) { var b = document.createElement('button'); b.type = 'button'; b.textContent = 'Riprova'; b.onclick = riprova; el.appendChild(document.createTextNode(' ')); el.appendChild(b); }
  }
  /* finestra di salvataggio: compare subito, la barra avanza da sola fino a circa il 90% e si
     completa solo quando il salvataggio è davvero riuscito; poi si chiude con «OK» */
  var dsv = $('d-salva'), svGiro = null, svVal = 0, svAttivo = false;
  var ICO = {
    lav: '<svg class="giro" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M21 12a9 9 0 1 1-6.2-8.6"/></svg>',
    ok: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    err: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 7v6M12 17h.01"/></svg>'
  };
  function barra(v) { svVal = v; $('sv-bar').style.width = v + '%'; $('sv-barra').setAttribute('aria-valuenow', Math.round(v)); }
  function inizioSalva(titolo) {
    svAttivo = true; clearInterval(svGiro);
    $('sv').className = 'sv'; $('sv-ico').innerHTML = ICO.lav;
    $('sv-t').textContent = titolo || 'Salvataggio in corso…'; $('sv-p').textContent = 'Non chiudere la pagina.';
    $('sv-ok').hidden = true; $('sv-riprova').hidden = true;
    barra(4); if (!dsv.open) dsv.showModal();
    svGiro = setInterval(function () { barra(svVal + (90 - svVal) * 0.07); }, 150);
  }
  // t = testi diversi da quelli del salvataggio: { ok, okP, no } (per il cambio password)
  function fineSalva(riuscito, testo, riprova, t) {
    t = t || {};
    clearInterval(svGiro); svAttivo = false;
    barra(100);
    $('sv').className = 'sv ' + (riuscito ? 'ok' : 'err'); $('sv-ico').innerHTML = riuscito ? ICO.ok : ICO.err;
    $('sv-t').textContent = riuscito ? (t.ok || 'Salvataggio riuscito correttamente') : (t.no || 'Salvataggio non riuscito');
    $('sv-p').textContent = riuscito ? (t.okP || 'Le modifiche saranno visibili sul sito tra qualche minuto.') : testo;
    $('sv-ok').textContent = riuscito ? 'OK' : 'Chiudi'; $('sv-ok').hidden = false;
    $('sv-riprova').hidden = !riprova; $('sv-riprova').onclick = riprova || null; $('sv-riprova').textContent = 'Riprova';
    if (!dsv.open) dsv.showModal();
    $('sv-ok').focus();
  }
  $('sv-ok').onclick = function () { dsv.close(); };
  dsv.addEventListener('cancel', function (e) { if (svAttivo) e.preventDefault(); }); // durante il salvataggio non si chiude
  /* ---------- ar 1.0: si salvano solo le modifiche ----------
     «sulSito» = i contenuti come sono sul sito (letti all'apertura o dopo l'ultimo salvataggio). A ogni
     salvataggio si mandano solo le voci diverse da sulSito, ognuna con il valore di prima: se intanto
     qualcuno le ha cambiate da un'altra parte (un altro dispositivo, chi cura il sito) il Worker non
     salva e la pagina ricarica i contenuti, invece di riscrivere sopra le modifiche degli altri. */
  var sulSito = null, nascostaDa = 0;
  var CONFLITTO = 'Nel frattempo questo contenuto è stato cambiato da un\'altra parte (da un altro dispositivo o da chi cura il sito). Ho caricato la versione attuale: controlla e, se serve, rifai la modifica.';
  function copia(x) { return JSON.parse(JSON.stringify(x)); }
  function voceDi(elenco, id) { return (elenco || []).filter(function (v) { return v.id === id; })[0]; }
  // dopo un salvataggio quello che è stato mandato entra in sulSito, come l'ha scritto il Worker
  function allinea(loc, srv, chiavi) { chiavi.forEach(function (k) { if (srv[k] == null) delete loc[k]; else loc[k] = srv[k]; }); }
  function diffImmagini(b, x) {
    immagini.forEach(function (v) {
      var p = voceDi(b.immagini, v.id);
      if (p && p.foto === v.foto && (p.alt || '') === (v.alt || '')) return;
      x.immagini.push({ id: v.id, foto: v.foto, alt: v.alt }); x.n++;
      if (p) x.prima.immagini[v.id] = { foto: p.foto, alt: p.alt || '' };
    });
  }
  function diffTesti(b, x, conLink) {
    testi.forEach(function (v) {
      var p = voceDi(b.testi, v.id);
      if (p && p.testo === v.testo) return;
      var o = { id: v.id, testo: v.testo }; if (conLink && 'link' in v) o.link = v.link;
      x.testi.push(o); x.n++;
      if (p) x.prima.testi[v.id] = p.testo;
    });
  }
  function baseVoci(x, d) { // immagini e testi salvati: valori del sito nella pagina e in sulSito
    [['immagini', immagini, ['foto', 'alt', 'provvisoria']], ['testi', testi, ['testo']]].forEach(function (t) {
      x[t[0]].forEach(function (y) {
        var srv = voceDi(d[t[0]], y.id), loc = voceDi(t[1], y.id); if (!srv) return;
        if (loc) allinea(loc, srv, t[2]);
        var i = sulSito[t[0]].findIndex(function (v) { return v.id === y.id; });
        if (i >= 0) sulSito[t[0]][i] = copia(srv); else sulSito[t[0]].push(copia(srv));
      });
    });
  }
  function rinominaImmagini(x, d) { // foto fisse nuove: nome definitivo, anteprima locale finché il sito non le pubblica
    (d.immagini || []).forEach(function (srv) {
      var loc = voceDi(immagini, srv.id);
      if (loc && loc.foto.indexOf('nuova:') === 0 && x.immagini.some(function (y) { return y.id === srv.id && y.foto === loc.foto; })) {
        anteprimeLocali[srv.foto] = anteprimeLocali[loc.foto]; loc.foto = srv.foto;
      }
    });
  }
  // tornando sulla pagina dopo almeno un minuto si rileggono i contenuti; non mentre si sta facendo
  // qualcosa o se ci sono modifiche non ancora salvate
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { nascostaDa = Date.now(); return; }
    var lontano = nascostaDa && Date.now() - nascostaDa > 60000; nascostaDa = 0;
    if (!lontano || !dentro || !sulSito || inCorso || $('vista-lavori').hidden) return;
    if (document.querySelector('dialog[open]') || document.body.classList.contains('selezione') || differenze().n) return;
    ricarica().catch(function () {});
  });
  function fissaBase() { sulSito = copia({ gallerie: gallerie, immagini: immagini, testi: testi }); }
  function formaGal(v) { if (v.rif) return { rif: v.rif }; var o = { foto: v.foto, titolo: v.titolo }; if (v.alt) o.alt = v.alt; if (v.provvisoria) o.provvisoria = v.provvisoria; if (v.descrizione) o.descrizione = v.descrizione; if (v.link) o.link = v.link; return o; }
  function differenze() {
    var b = sulSito || { gallerie: {}, immagini: [], testi: [] };
    var x = { gallerie: {}, immagini: [], testi: [], prima: { gallerie: {}, immagini: {}, testi: {} }, n: 0 };
    Object.keys(gallerie).forEach(function (g) {
      var ora = gallerie[g].map(formaGal), prima = b.gallerie[g] || [];
      if (JSON.stringify(ora) === JSON.stringify(prima.map(formaGal))) return;
      x.gallerie[g] = ora; x.prima.gallerie[g] = prima; x.n++;
    });
    diffImmagini(b, x); diffTesti(b, x, true);
    return x;
  }
  function aggiornaBase(x, d) {
    if (!sulSito) return;
    Object.keys(x.gallerie).forEach(function (g) {
      var srv = d.gallerie && d.gallerie[g]; if (!srv) return;
      sulSito.gallerie[g] = copia(srv);
      if (gallerie[g] && gallerie[g].length === srv.length) gallerie[g].forEach(function (l, i) { allinea(l, srv[i], ['rif', 'foto', 'titolo', 'alt', 'provvisoria', 'descrizione', 'link']); });
    });
    baseVoci(x, d);
  }
  function ricarica() { // i contenuti di adesso (dopo un conflitto, o tornando sulla pagina)
    return chiama('/contenuti').then(function (d) {
      gallerie = d.gallerie || {}; immagini = d.immagini || []; testi = d.testi || [];
      fissaBase(); disegna();
    });
  }
  function caricaFoto(foto) {
    var giorno = new Date().toISOString().slice(0, 10), percorsi = {};
    return Promise.all(Object.keys(foto).map(function (id) {
      var bin = atob(foto[id]), u = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      var png = u[0] === 0x89 && u[1] === 0x50, tipo = png ? 'image/png' : 'image/jpeg';
      var nome = 'caricate/' + giorno + '-' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36) + (png ? '.png' : '.jpg');
      // 4.05: il servizio dà un indirizzo firmato per questa foto e la foto va direttamente su Supabase Storage
      return chiama('/carica', { nome: nome }).then(function (d) {
        return fetch(d.url, { method: 'PUT', headers: { apikey: CHIAVE, 'Content-Type': tipo, 'x-upsert': 'false' }, body: new Blob([u], { type: tipo }) });
      }).then(function (r) {
        if (!r.ok) throw new Error('Foto non caricata, riprova (' + r.status + ')');
        percorsi[id] = nome;
      }, function (e) { throw e && e.message && e.message.indexOf('Errore') !== 0 ? e : new Error('Nessuna connessione, riprova'); });
    })).then(function () { return percorsi; });
  }
  function salva(msg, nuove) {
    clearTimeout(timer);
    if (nuove) Object.assign(fotoInAttesa, nuove);
    if (inCorso) { inAttesa = msg; return Promise.resolve(); }
    inCorso = true; inizioSalva(); // l'avanzamento si vede solo nella finestra di salvataggio
    var foto = fotoInAttesa; fotoInAttesa = {};
    var x = differenze(), inviati = {};
    Object.keys(x.gallerie).forEach(function (g) { inviati[g] = x.gallerie[g].map(function (v) { return v.foto || ''; }); });
    // dalla 3.81 le foto nuove vanno prima su Supabase Storage; alla funzione si manda solo dove sono
    return caricaFoto(foto).then(function (percorsi) {
      return chiama('/salva', { gallerie: x.gallerie, immagini: x.immagini, testi: x.testi, prima: x.prima, nuoveFoto: percorsi, messaggio: 'Area riservata: ' + msg });
    }).then(function (d) {
      // le foto nuove ricevono il nome definitivo; si tiene l'anteprima locale finché il sito non pubblica la foto
      var nomi = {};
      Object.keys(inviati).forEach(function (g) {
        inviati[g].forEach(function (f, i) { if (f.indexOf('nuova:') === 0 && d.gallerie && d.gallerie[g] && d.gallerie[g][i]) nomi[f] = d.gallerie[g][i].foto; });
      });
      Object.keys(gallerie).forEach(function (g) {
        gallerie[g].forEach(function (l) { var n = l.foto && nomi[l.foto]; if (n) { anteprimeLocali[n] = anteprimeLocali[l.foto]; l.foto = n; } });
      });
      rinominaImmagini(x, d);
      aggiornaBase(x, d);
      disegna();
      return true;
    }).catch(function (err) {
      if (!err.conflitto) Object.assign(fotoInAttesa, foto); // dopo un conflitto le foto non inviate non servono più
      return err;
    }).then(function (esito) {
      inCorso = false;
      if (esito !== true && esito.conflitto) { inAttesa = null; fineSalva(false, CONFLITTO); ricarica().catch(function () {}); return; }
      if (inAttesa) { var m = inAttesa; inAttesa = null; salva(m); return; } // la finestra resta aperta per il salvataggio successivo
      if (esito === true) { fineSalva(true); aggiornaSpazio(); }
      else fineSalva(false, esito.message, function () { salva(msg); });
    });
  }

  /* ---------- foto: formati, peso e forma consigliata per ogni posto del sito ---------- */
  var MAX_MB = 30, LATO_MIN = 500;
  // si accettano JPG e PNG; prima dell'invio diventano JPG
  var FORMATI = 'JPG/JPEG o PNG';
  // le pagine nascoste delle anteprime si aprono sempre nella versione online di adesso, mai da quella
  // tenuta in memoria dal browser (GitHub Pages la tiene 10 minuti): un numero diverso a ogni apertura dell'area
  var FRESCA = Date.now().toString(36);
  function fresca(pagina) { var u = new URL(pagina, location.href); u.searchParams.set('ar', FRESCA); return u.href; }
  // r = larghezza / altezza come si vede sul computer; nota = cosa cambia sul telefono
  var FORME = {
    larga: { r: 16 / 9, nome: 'orizzontale 16:9', w: 1600, h: 900, nota: 'Nel sito la foto si vede intera sulla faccia della lastra 3D: tieni tutto quello che conta dentro il riquadro.' },
    // Bio e Studio (dalla 4.87): come nel sito, 2:1 sul computer e 16:10 sul telefono (CSS .ritratto e .foto-studio di index.html)
    ritratto: { r: 2, nome: 'orizzontale 2:1', w: 1800, h: 900, nota: 'Sul computer la foto si vede larga, con la frase della Bio sopra la parte in basso a sinistra: tieni il viso al centro o a destra. Sul telefono si vede in 16:10, un po\' tagliata ai lati.' },
    studio: { r: 2, nome: 'orizzontale 2:1', w: 1600, h: 800, nota: 'Sul computer la foto si vede larga; sul telefono si vede in 16:10, un po\' tagliata ai lati: tieni quello che conta al centro.' }
  };
  // le foto dei lavori hanno tutte la stessa forma; Bio e Studio hanno la loro
  function formaDi(id) { return id === 'bio-foto' ? FORME.ritratto : id === 'studio-foto' ? FORME.studio : FORME.larga; }
  function sagoma(r) { var w = r >= 1 ? 26 : Math.round(26 * r), h = r >= 1 ? Math.round(26 / r) : 26; return '<span class="sagoma" aria-hidden="true"><i style="width:' + w + 'px;height:' + h + 'px"></i></span>'; }
  function mostraRequisiti(box, anteprima, f) {
    box.innerHTML = sagoma(f.r) + '<span><b>Misura giusta: ' + f.w + ' × ' + f.h + ' pixel</b> (' + f.nome + '), in formato JPG/JPEG o PNG, fino a ' + MAX_MB + ' MB. Se la tua foto ha un\'altra misura puoi farla adattare in automatico.' +
      (f.nota ? '<span class="nota-forma">' + f.nota + '</span>' : '') + '</span>';
    anteprima.style.setProperty('--r', String(f.r)); // forma di riserva finché non si legge quella vera del sito
    anteprima._forma = f; // serve per portare la foto alla misura giusta
  }
  /* due modi per la misura della foto nuova:
     «auto» (scelto all'inizio): ritagliata alla forma del posto (la parte la sceglie chi carica, trascinandola)
     e portata esattamente alla misura giusta, anche ingrandendola;
     «esatta»: resta com'è, stessi pixel, niente tagli (chi la carica l'ha già preparata da sé). */
  function sceltaMisura(el, box, p) {
    var f = box._forma;
    box._foto = p || null; box._modo = 'auto'; box._fatto = false;
    if (!p || !f) { el.hidden = true; el.innerHTML = ''; return; }
    el.innerHTML = '<p class="modo-t">Misura della foto</p>' +
      '<label><input type="radio" name="' + el.id + '" value="auto" checked><span><b>Adatta in automatico</b> (consigliato): diventa ' + f.w + ' × ' + f.h + ' pixel; la parte che si vede la scegli nell\'anteprima.</span></label>' +
      '<label><input type="radio" name="' + el.id + '" value="esatta"><span><b>Usa la mia foto così com\'è</b>: resta ' + p.w + ' × ' + p.h + ' pixel, senza tagli né ridimensionamenti.</span></label>';
    el.hidden = p.w === f.w && p.h === f.h; // già della misura giusta: non c'è niente da scegliere
    el.onchange = function (ev) {
      box._modo = ev.target.value; box._fatto = false;
      if (box._modo === 'esatta') spegniInquadra(box); else inquadra(box, p); // così com'è: l'anteprima la mostra intera, con il taglio del sito
      if (box._avv) avvisoFoto(box._avv, p, f, box._modo);
    };
  }
  function misuraGiusta(box, sw, sh) { // modo automatico: la misura del posto (se la forma è un'altra, ci sta dentro)
    var f = box._forma; if (!f) return null;
    var r = sw / sh;
    if (Math.max(r / f.r, f.r / r) <= 1.03) return { w: f.w, h: f.h };
    return r > f.r ? { w: f.w, h: Math.max(1, Math.round(f.w / r)) } : { w: Math.max(1, Math.round(f.h * r)), h: f.h };
  }
  /* ---------- anteprima come sul sito ----------
     La pagina vera si apre di nascosto, larga come un computer e come un telefono, e si leggono forma
     e inquadratura della foto (object-fit e object-position del sito): così l'anteprima taglia la foto
     esattamente come il sito. Le foto nuove hanno un altro nome (images/caricate/…), quindi per loro
     non valgono le inquadrature fatte apposta per la foto di prima: si misura anche questo caso. */
  // il computer si misura larga come la finestra di chi sta guardando (vede il sito sullo stesso schermo)
  var VISTE = [{ nome: 'Computer', w: window.innerWidth >= 900 ? window.innerWidth : 1440 }, { nome: 'Telefono', w: 390 }];
  var misureSito = {};
  function trovaSlot(id) { var t = function (d) { return d.querySelector('img[data-slot="' + id + '"]'); }; t.chiave = 'slot:' + id; return t; }
  function trovaGalleria(lista) {
    var t = function (d) { // prima foto dopo il segno <!-- galleria:inizio --> (una galleria per pagina)
      var w = d.createTreeWalker(d.body, NodeFilter.SHOW_COMMENT), c;
      while ((c = w.nextNode())) if (c.nodeValue.trim() === lista + ':inizio' || c.nodeValue.trim() === 'galleria:inizio') {
        var el = c.nextElementSibling; if (!el) return null;
        return el.tagName === 'IMG' ? el : el.querySelector('img');
      }
      return null;
    };
    t.chiave = 'gal:' + lista; return t;
  }
  function misuraA(pagina, trova, v) {
    return new Promise(function (ok) {
      var f = document.createElement('iframe'), fatto = false;
      f.setAttribute('aria-hidden', 'true'); f.tabIndex = -1;
      f.style.cssText = 'position:fixed;left:-30000px;top:0;width:' + v.w + 'px;height:900px;border:0;visibility:hidden;pointer-events:none';
      function fine(r) { if (fatto) return; fatto = true; ok(r); setTimeout(function () { f.remove(); }, 0); }
      setTimeout(function () { fine([]); }, 15000);
      f.onload = function () {
        setTimeout(function () {
          try {
            var d = f.contentDocument, w = f.contentWindow, im = trova(d); if (!im) return fine([]);
            function leggi() { var cs = w.getComputedStyle(im); return { fit: cs.objectFit, pos: cs.objectPosition, filtro: cs.filter }; }
            function forma() { var a = im.offsetWidth, b = im.offsetHeight; return a && b ? a / b : 0; }
            var r = forma(), ora = leggi();
            // colore che il sito mette dietro la foto (si vede ai lati delle foto «contenute»)
            for (var e = im, fondo = ''; e && e.nodeType === 1; e = e.parentElement) { var bg = w.getComputedStyle(e).backgroundColor; if (bg && !/rgba\(0, 0, 0, 0\)|transparent/.test(bg)) { fondo = bg; break; } }
            ora.fondo = fondo;
            im.setAttribute('src', 'images/caricate/nuova.jpg');
            var dopo = leggi(), out = [];
            if (r) out.push({ nome: v.nome, r: r, fit: ora.fit, pos: ora.pos, fitN: dopo.fit, posN: dopo.pos, filtro: ora.filtro, fondo: ora.fondo }); // filtro: es. bianco e nero finché non ci passa il mouse
            // strisce della home: con il mouse sopra la striscia si allarga e la foto si vede quasi intera;
            // è così che la si guarda, quindi questa diventa la vista grande
            var st = im.closest('.strip');
            if (st && r && v.w > 900) {
              st.style.transition = 'none'; st.style.flex = '3';
              var r2 = forma(); out[0].nome = 'Computer, senza mouse sopra'; if (r2) out.unshift({ nome: 'Computer', r: r2, fit: ora.fit, pos: ora.pos, fitN: dopo.fit, posN: dopo.pos, filtro: 'none', fondo: ora.fondo });
            }
            fine(out);
          } catch (e) { fine([]); }
        }, 400);
      };
      f.src = fresca(pagina === MENU ? 'index.html' : pagina);
      document.body.appendChild(f);
    });
  }
  function misuraSito(pagina, trova) {
    var k = pagina + '|' + trova.chiave;
    if (!misureSito[k]) misureSito[k] = Promise.all(VISTE.map(function (v) { return misuraA(pagina, trova, v); }))
      .then(function (l) { var r = [].concat.apply([], l); if (!r.length) delete misureSito[k]; return r; });
    return misureSito[k];
  }
  function vistaSito(box, pagina, trova) {
    var img = box.querySelector('img'), viste = box.nextElementSibling;
    while (viste && !viste.classList.contains('viste') && viste.classList.contains('zoom-riga')) viste = viste.nextElementSibling;
    if (!viste || !viste.classList.contains('viste')) {
      viste = document.createElement('div'); viste.className = 'viste'; viste.hidden = true;
      var dopo = rigaZoom(box); // sotto la foto grande: prima la barra dello zoom, poi le viste piccole
      box.parentNode.insertBefore(viste, dopo.nextSibling);
      var nome = document.createElement('span'); nome.className = 'vista-nome'; nome.hidden = true; box.insertBefore(nome, box.firstChild);
      // ogni volta che cambia la foto grande cambiano anche le piccole, con l'inquadratura giusta
      new MutationObserver(function () { applicaViste(box); }).observe(img, { attributes: true, attributeFilter: ['src'] });
    }
    box._vistePiccole = viste;
    var k = pagina + '|' + trova.chiave; box.dataset.vista = k; box._viste = null;
    box.querySelector('.vista-nome').hidden = true; viste.hidden = true; viste.innerHTML = '';
    img.style.objectFit = ''; img.style.objectPosition = ''; img.style.filter = ''; box.style.background = '';
    misuraSito(pagina, trova).then(function (l) {
      if (box.dataset.vista !== k || !l.length) return;
      l = l.map(function (v) { return Object.assign({}, v); }); // sempre anche la vista Telefono, pure se è uguale (deciso da Mark)
      box._viste = l;
      box.style.setProperty('--r', String(l[0].r)); box.style.background = l[0].fondo || '';
      var n = box.querySelector('.vista-nome'); n.textContent = l[0].nome; n.hidden = false;
      l.slice(1).forEach(function (v) {
        var fg = document.createElement('figure'), vb = document.createElement('div'), im2 = document.createElement('img'), fc = document.createElement('figcaption');
        vb.className = 'vbox'; vb.style.aspectRatio = String(v.r); vb.style.background = v.fondo || ''; im2.alt = ''; fc.textContent = v.nome;
        vb.appendChild(im2); fg.appendChild(vb); fg.appendChild(fc); viste.appendChild(fg);
      });
      viste.hidden = l.length < 2;
      if (box._ed) { if (contenuta(box)) spegniInquadra(box); else { partenza(box); posiziona(box); } }
      applicaViste(box);
    });
  }
  function applicaViste(box) {
    var l = box._viste, img = box.querySelector('img'); if (!l) return;
    var e = box._ed, tagliata = !!(e && daTagliare(box) && e.piccola);
    // foto appena scelta o inquadratura cambiata: sul sito avrà un nome nuovo (niente regole fatte per la foto di prima)
    var nuova = /^blob:/.test(img.src || '') || tagliata;
    function usa(el, v) { el.style.objectFit = nuova ? v.fitN : v.fit; el.style.objectPosition = nuova ? v.posN : v.pos; el.style.filter = v.filtro && v.filtro !== 'none' ? v.filtro : ''; }
    if (e) img.style.filter = l[0].filtro && l[0].filtro !== 'none' ? l[0].filtro : ''; // inquadratura libera: posizione dall'editore
    else usa(img, l[0]);
    var sorg = tagliata ? e.piccola : (img.getAttribute('src') ? img.src : '');
    var piccole = box._vistePiccole ? box._vistePiccole.querySelectorAll('img') : [];
    l.slice(1).forEach(function (v, i) {
      var p = piccole[i]; if (!p) return;
      if (sorg) p.src = sorg; else p.removeAttribute('src');
      usa(p, v);
    });
  }
  /* ---------- inquadratura libera: la foto si sposta in tutte le direzioni e si ingrandisce ----------
     Nella vista Computer si trascina col dito o col mouse (con due dita o la rotella si ingrandisce;
     da tastiera frecce e + / -). Al salvataggio si salva esattamente la parte che si vede; le viste
     piccole (telefono, computer senza mouse sopra) mostrano subito come verrà. Vale per le foto nuove
     e per quelle già sul sito; parte dall'inquadratura che la foto ha sul sito. Non serve dove il sito
     mostra la foto intera (object-fit: contain). */
  var ZOOM_MAX = 4;
  function rigaZoom(box) {
    var r = box.nextElementSibling;
    if (r && r.classList.contains('zoom-riga')) return r;
    r = document.createElement('div'); r.className = 'zoom-riga'; r.hidden = true;
    r.innerHTML = '<button type="button" aria-label="Rimpicciolisci">−</button><input type="range" min="100" max="' + (ZOOM_MAX * 100) + '" value="100" aria-label="Ingrandimento della foto"><button type="button" aria-label="Ingrandisci">+</button>';
    box.parentNode.insertBefore(r, box.nextSibling);
    var b = r.querySelectorAll('button'), rg = r.querySelector('input');
    b[0].onclick = function () { zoomA(box, box._ed && box._ed.z / 1.25); };
    b[1].onclick = function () { zoomA(box, box._ed && box._ed.z * 1.25); };
    rg.oninput = function () { zoomA(box, rg.value / 100); };
    return r;
  }
  function zoomA(box, z) {
    var e = box._ed; if (!e || !z) return;
    e.z = Math.max(1, Math.min(ZOOM_MAX, z)); e.mossa = true; posiziona(box);
  }
  function contenuta(box) { // il sito mostra la foto intera: niente da inquadrare
    var v = box._viste && box._viste[0], e = box._ed, img = box.querySelector('img');
    return !!(v && ((e && e.p) || /^blob:/.test(img.src || '') ? v.fitN : v.fit) === 'contain');
  }
  function inquadra(box, p) { // p: foto appena scelta (con la sua «tela»), oppure null per la foto che c'è già
    spegniInquadra(box);
    var img = box.querySelector('img');
    var e = box._ed = { z: 1, cx: .5, cy: .5, mossa: false, p: p || null, punti: {} };
    function via() {
      if (box._ed !== e || !img.naturalWidth) return;
      if (contenuta(box)) { box._ed = null; return; }
      box.classList.add('libera'); box.tabIndex = 0;
      var m = document.createElement('span'); m.className = 'mano'; m.textContent = '✥ Trascina la foto'; box.appendChild(m);
      rigaZoom(box).hidden = false; partenza(box); posiziona(box); applicaViste(box);
    }
    if (img.complete && img.naturalWidth) via(); else img.addEventListener('load', via, { once: true });
  }
  function spegniInquadra(box) {
    var img = box.querySelector('img'), m = box.querySelector('.mano'); if (m) m.remove();
    box._ed = null; box.classList.remove('libera'); box.removeAttribute('tabindex');
    ['left', 'top', 'width', 'height'].forEach(function (k) { img.style[k] = ''; });
    var r = box.nextElementSibling; if (r && r.classList.contains('zoom-riga')) r.hidden = true;
    applicaViste(box);
  }
  function partenza(box) { // si parte dalla parte che il sito mostra (object-position del sito)
    var e = box._ed, v = box._viste && box._viste[0]; if (!e || e.mossa || !v) return;
    var pos = String((e.p ? v.posN : v.pos) || '50% 50%').split(' '), px = parseFloat(pos[0]), py = parseFloat(pos[1]);
    if (!/%$/.test(pos[0]) || isNaN(px)) px = 50; if (!/%$/.test(pos[1] || '') || isNaN(py)) py = 50;
    e.z = 1; e.cx = .5; e.cy = .5; var m = misure(box);
    e.cx = (50 - (100 - m.W) * px / 100) / m.W; e.cy = (50 - (100 - m.H) * py / 100) / m.H;
  }
  function misure(box) { // in % del riquadro: larghezza, altezza, sinistra, alto della foto
    var e = box._ed, img = box.querySelector('img');
    var R = box.clientWidth / box.clientHeight, tr = img.naturalWidth / img.naturalHeight;
    if (!isFinite(R) || !R) R = parseFloat(box.style.getPropertyValue('--r')) || 1.3333; // riquadro non ancora disegnato
    if (!isFinite(e.cx)) e.cx = .5; if (!isFinite(e.cy)) e.cy = .5;
    var W = (tr > R ? tr / R : 1) * 100 * e.z, H = (tr > R ? 1 : R / tr) * 100 * e.z;
    var L = Math.min(0, Math.max(100 - W, 50 - e.cx * W)), T = Math.min(0, Math.max(100 - H, 50 - e.cy * H));
    e.cx = (50 - L) / W; e.cy = (50 - T) / H;
    return { W: W, H: H, L: L, T: T };
  }
  function posiziona(box) {
    var e = box._ed; if (!e) return;
    var img = box.querySelector('img'), m = misure(box);
    img.style.width = m.W + '%'; img.style.height = m.H + '%'; img.style.left = m.L + '%'; img.style.top = m.T + '%';
    var r = box.nextElementSibling; if (r && r.classList.contains('zoom-riga')) r.querySelector('input').value = Math.round(e.z * 100);
    clearTimeout(e.t); e.t = setTimeout(function () { piccolaAnteprima(box); }, 120);
  }
  function parteVisibile(box, lato, giusta) { // disegna la parte visibile su una tela (lato lungo al massimo «lato»; con «giusta» esattamente la misura del posto)
    var e = box._ed, img = box.querySelector('img'), m = misure(box);
    var src = e.p && e.p.tela ? e.p.tela : img, tw = src.width, th = src.height;
    if (src === img) { tw = img.naturalWidth; th = img.naturalHeight; }
    var sx = -m.L / m.W * tw, sy = -m.T / m.H * th, sw = 100 / m.W * tw, sh = 100 / m.H * th;
    var f = giusta && box._forma;
    if (f) { // il riquadro del sito può avere una forma un po' diversa dalla misura giusta: si allarga la parte scelta
      // (restando dentro la foto) fino alla forma giusta, e se non c'è spazio si stringe dall'altro lato
      var nw = sh * f.r, nh = sw / f.r;
      if (nw > sw && nw <= tw) { sx = Math.max(0, Math.min(tw - nw, sx - (nw - sw) / 2)); sw = nw; }
      else if (nh > sh && nh <= th) { sy = Math.max(0, Math.min(th - nh, sy - (nh - sh) / 2)); sh = nh; }
      else if (nw < sw) { sx += (sw - nw) / 2; sw = nw; }
      else if (nh < sh) { sy += (sh - nh) / 2; sh = nh; }
    }
    var k = Math.min(1, lato / Math.max(sw, sh)), c = document.createElement('canvas');
    c.width = f ? f.w : Math.max(1, Math.round(sw * k)); c.height = f ? f.h : Math.max(1, Math.round(sh * k));
    var x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    x.drawImage(src, sx, sy, sw, sh, 0, 0, c.width, c.height);
    return c;
  }
  function piccolaAnteprima(box) { // le viste piccole mostrano la parte scelta, tagliata come sul sito
    var e = box._ed; if (!e) return;
    if (box._viste && box._viste.length > 1 && daTagliare(box)) { try { e.piccola = parteVisibile(box, 520).toDataURL('image/jpeg', .8); } catch (er) { e.piccola = null; } }
    else e.piccola = null;
    applicaViste(box);
  }
  // da salvare: foto nuova di forma diversa dal riquadro, oppure inquadratura cambiata
  function daTagliare(box) {
    var e = box._ed; if (!e) return false;
    if (e.mossa) return true;
    if (!e.p || e.fatta) return false; // già tagliata (e non più mossa)
    var img = box.querySelector('img'), R = box.clientWidth / box.clientHeight, tr = img.naturalWidth / img.naturalHeight;
    return Math.max(R / tr, tr / R) > 1.01;
  }
  var MAX_INVIO = 4 * 1024 * 1024 - 64 * 1024; // il Worker accetta foto fino a 4 MB
  function inJpeg(c, qualita) { // la prima qualità che sta nel limite del Worker, altrimenti null
    for (var j = 0; j < qualita.length; j++) {
      var b64 = c.toDataURL('image/jpeg', qualita[j]).split(',')[1];
      if (b64.length * 3 / 4 > MAX_INVIO) continue;
      var bin = atob(b64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
      return { b64: b64, anteprima: URL.createObjectURL(new Blob([u], { type: 'image/jpeg' })), w: c.width, h: c.height };
    }
    return null;
  }
  function telaIntera(img, w, h) { // tutta la foto su una tela w × h (le parti trasparenti delle PNG diventano bianche)
    var c = document.createElement('canvas'); c.width = w; c.height = h;
    var x = c.getContext('2d'); x.imageSmoothingQuality = 'high'; x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
    x.drawImage(img, 0, 0, w, h);
    return c;
  }
  // prima di salvare: in automatico la foto diventa esattamente quella che si vede, alla misura giusta del posto;
  // «così com'è» resta con i suoi pixel (si toglie solo l'EXIF, come sempre)
  function tagliaPrima(box, blocca, err, poi) {
    var e = box._ed, p = box._foto, esatta = box._modo === 'esatta', taglia = !esatta && daTagliare(box), g = null, q;
    if (!taglia) {
      if (!p || box._fatto) return false;
      g = esatta ? { w: p.w, h: p.h } : misuraGiusta(box, p.w, p.h);
      if (!g || (!esatta && g.w === p.w && g.h === p.h)) return false; // già della misura giusta: va bene com'è stata preparata
    }
    // tutto subito (toDataURL è sincrono): con toBlob o con un timer Chrome a volte non risponde più e il salvataggio resterebbe fermo
    try { q = inJpeg(taglia ? parteVisibile(box, 1600, true) : telaIntera(p.img, g.w, g.h), esatta ? [0.92, 0.85, 0.75] : [0.85]); }
    catch (er) { err(taglia ? 'Non riesco a leggere la foto per tagliarla: ricarica la pagina e riprova.' : 'Non riesco a preparare la foto: ricarica la pagina e riprova.'); return true; }
    if (!q) { err('La foto è troppo pesante per salvarla così com\'è (' + p.w + ' × ' + p.h + ' pixel): scegli «Adatta in automatico» oppure riducila prima di caricarla.'); return true; }
    if (e) { e.mossa = false; e.fatta = q; }
    box._fatto = true; poi(q);
    return true;
  }
  // trascinamento (un dito o il mouse), ingrandimento (due dita o rotella), tastiera
  function attivaGesti(box) {
    box.addEventListener('pointerdown', function (ev) {
      var e = box._ed; if (!e || ev.target.closest('button')) return;
      ev.preventDefault(); box.setPointerCapture(ev.pointerId); box.focus({ preventScroll: true });
      e.punti[ev.pointerId] = { x: ev.clientX, y: ev.clientY };
    });
    box.addEventListener('pointermove', function (ev) {
      var e = box._ed; if (!e || !e.punti[ev.pointerId]) return;
      var ids = Object.keys(e.punti), prima = e.punti[ev.pointerId], ora = { x: ev.clientX, y: ev.clientY };
      if (ids.length >= 2) { // due dita: si ingrandisce come la distanza fra le dita
        var altro = e.punti[ids[0] == ev.pointerId ? ids[1] : ids[0]];
        var d0 = Math.hypot(prima.x - altro.x, prima.y - altro.y), d1 = Math.hypot(ora.x - altro.x, ora.y - altro.y);
        if (d0 > 10) { e.z = Math.max(1, Math.min(ZOOM_MAX, e.z * d1 / d0)); }
      } else if (box.clientWidth && box.clientHeight) {
        var m = misure(box);
        e.cx -= (ora.x - prima.x) / (box.clientWidth * m.W / 100);
        e.cy -= (ora.y - prima.y) / (box.clientHeight * m.H / 100);
      }
      e.punti[ev.pointerId] = ora; e.mossa = true; posiziona(box);
    });
    function su(ev) { var e = box._ed; if (e) delete e.punti[ev.pointerId]; }
    box.addEventListener('pointerup', su); box.addEventListener('pointercancel', su);
    box.addEventListener('wheel', function (ev) {
      if (!box._ed) return; ev.preventDefault();
      zoomA(box, box._ed.z * Math.exp(-ev.deltaY * 0.0015));
    }, { passive: false });
    box.addEventListener('keydown', function (ev) {
      var e = box._ed; if (!e || ev.target !== box) return;
      var p = 0.04 / e.z, k = ev.key;
      if (k === 'ArrowLeft') e.cx -= p; else if (k === 'ArrowRight') e.cx += p; else if (k === 'ArrowUp') e.cy -= p; else if (k === 'ArrowDown') e.cy += p;
      else if (k === '+' || k === '=') e.z = Math.min(ZOOM_MAX, e.z * 1.15); else if (k === '-') e.z = Math.max(1, e.z / 1.15); else return;
      ev.preventDefault(); e.mossa = true; posiziona(box);
    });
  }
  attivaGesti($('anteprima').parentNode); attivaGesti($('img-ant').parentNode);
  $('anteprima').parentNode._avv = $('avv-scheda'); $('img-ant').parentNode._avv = $('avv-img');

  function nomeForma(r) { return r > 1.15 ? 'orizzontale' : r < 0.87 ? 'verticale' : 'quadrata'; }
  // controlli prima di preparare la foto: un errore ferma, l'avviso no
  function controllaFile(file) {
    if (eVideo(file)) return 'Qui va una foto, non un video: il sito non ha spazi per i video.';
    var buonoTipo = /^image\/(jpeg|png)$/.test(file.type) || (!file.type && /\.(jpe?g|png)$/i.test(file.name));
    if (!buonoTipo) return 'Formato non accettato: usa una foto ' + FORMATI + '.';
    if (file.size > MAX_MB * 1024 * 1024) return 'La foto è troppo pesante (' + Math.round(file.size / 1048576) + ' MB): il massimo è ' + MAX_MB + ' MB.';
    return '';
  }
  function avvisoFoto(el, p, f, modo) {
    var testi = [], r = p.w / p.h;
    var giusta = f.w + ' × ' + f.h + ' pixel', sua = 'La foto è ' + p.w + ' × ' + p.h + ' pixel' + (nomeForma(r) !== nomeForma(f.r) ? ' (' + nomeForma(r) + ')' : '');
    var diversa = Math.max(r / f.r, f.r / r) > 1.03;
    if (modo === 'esatta') {
      if (p.w === f.w && p.h === f.h) { /* misura giusta: niente da dire */ }
      else if (diversa) testi.push(sua + ', qui va ' + giusta + ': si salva così com\'è e sul sito si vedrà con il taglio del sito, come nell\'anteprima.');
      else if (p.w < f.w * 0.97) testi.push(sua + ', più piccola di ' + giusta + ': si salva così com\'è e sul sito potrebbe vedersi sgranata.');
      else if (Math.max(p.w, p.h) > Math.max(f.w, f.h) * 1.5) testi.push(sua + ', più grande di ' + giusta + ': si salva così com\'è, ma occupa più spazio del necessario.');
    }
    else if (diversa)
      testi.push(sua + ', qui va ' + giusta + ': una parte verrà tagliata. Trascina la foto nell\'anteprima (e ingrandiscila se vuoi) per scegliere la parte che si vede: si salva così come la vedi.');
    else if (p.w < f.w * 0.97)
      testi.push('La foto è ' + p.w + ' × ' + p.h + ' pixel, più piccola di ' + giusta + ': verrà ingrandita a ' + giusta + ' e sul sito potrebbe vedersi sgranata.');
    el.textContent = testi.join(' '); el.hidden = !testi.length;
  }

  /* ---------- foto: ridimensionata nel telefono prima dell'invio ---------- */
  function preparaFoto(file) {
    return new Promise(function (ok, ko) {
      var errore = controllaFile(file); if (errore) return ko(new Error(errore));
      var url = URL.createObjectURL(file), img = new Image();
      img.onload = function () {
        var w0 = img.naturalWidth, h0 = img.naturalHeight;
        if (Math.max(w0, h0) < LATO_MIN) { URL.revokeObjectURL(url); return ko(new Error('La foto è troppo piccola (' + w0 + ' × ' + h0 + ' pixel): prepara la foto alla misura indicata nella finestra.')); }
        var t = document.createElement('canvas'), kt = Math.min(1, 3200 / Math.max(w0, h0)); // copia grande: serve al ritaglio
        t.width = Math.round(w0 * kt); t.height = Math.round(h0 * kt);
        var tx = t.getContext('2d'); tx.fillStyle = '#fff'; tx.fillRect(0, 0, t.width, t.height); tx.drawImage(img, 0, 0, t.width, t.height);
        var max = 1600, k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        var c = document.createElement('canvas'); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k);
        var cx = c.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, c.width, c.height); // le parti trasparenti delle PNG diventano bianche
        cx.drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        c.toBlob(function (blob) {
          if (!blob) return ko(new Error('Foto non leggibile'));
          var r = new FileReader();
          r.onload = function () { ok({ b64: String(r.result).split(',')[1], anteprima: URL.createObjectURL(blob), w: w0, h: h0, tela: t, img: img }); }; // img: la foto intera, per la misura giusta o «così com'è»
          r.onerror = function () { ko(new Error('Foto non leggibile')); };
          r.readAsDataURL(blob);
        }, 'image/jpeg', 0.85); // il nuovo file non contiene i dati EXIF (né la posizione GPS)
      };
      img.onerror = function () { URL.revokeObjectURL(url); ko(new Error('Questa foto non si apre: usa una foto ' + FORMATI + '.')); };
      img.src = url;
    });
  }
  function eVideo(f) { return /^video\//.test(f.type) || /\.(mov|mp4|m4v|webm)$/i.test(f.name); }

  /* ---------- scheda: nuova foto o modifica ---------- */
  var scheda = $('scheda'), schSez = null, schX = null, fotoScelta = null, confermaElimina = false;

  function scegliFile(accetta) { $('file').accept = accetta; $('file').value = ''; $('file').click(); }
  function nuovoLavoro(sez) { schSez = sez; schX = null; scegliFile(sez.accetta); }
  $('cambia').onclick = function () { scegliFile(schSez.accetta); };
  function mostraAnteprima(foto) {
    var im = $('anteprima');
    if (foto) im.src = foto; else im.removeAttribute('src');
  }
  $('file').onchange = function () {
    var f = this.files && this.files[0]; if (!f) return;
    if (dimg.open) { fotoImmagine(f); return; }
    var sbaglio = controllaFile(f);
    if (sbaglio && !scheda.open) { stato('err', sbaglio); return; } // la scheda non si apre per un file sbagliato
    if (sbaglio) { $('err-scheda').textContent = sbaglio; return; } // nella scheda aperta resta la foto di prima
    var nuovo = !schX && !scheda.open;
    if (nuovo) apriScheda(schSez, null);
    $('err-scheda').textContent = ''; $('avv-scheda').hidden = true; $('conferma').disabled = true; $('cambia').disabled = true;
    spegniInquadra($('anteprima').parentNode); mostraAnteprima(null); $('anteprima').alt = 'Preparazione della foto…';
    $('avanza').textContent = '';
    preparaFoto(f).then(function (p) {
      fotoScelta = p;
      mostraAnteprima(p.anteprima); $('anteprima').alt = 'Anteprima della foto';
      sceltaMisura($('modo-scheda'), $('anteprima').parentNode, p);
      avvisoFoto($('avv-scheda'), p, formaDi(), 'auto'); inquadra($('anteprima').parentNode, p);
    })
      .catch(function (err) { $('err-scheda').textContent = err.message; if (nuovo) fotoScelta = null; })
      .then(function () { $('conferma').disabled = false; $('cambia').disabled = false; });
  };

  // nella scheda solo foto e titolo
  function apriScheda(sez, x) {
    schSez = sez; schX = x; fotoScelta = null; confermaElimina = false;
    var nuovo = !x || (sel && sel.nuovo && sel.x === x);
    $('scheda-t').textContent = (nuovo ? (sez.lavori ? 'Nuovo lavoro · ' : 'Nuova foto · ') : 'Modifica · ') + sez.nome;
    // lavori del Portfolio: nome, descrizione e indirizzo
    $('campo-descr').hidden = $('campo-link').hidden = !sez.lavori;
    $('titolo-l').innerHTML = sez.lavori ? 'Nome del lavoro <span class="facoltativo">(scritto sotto la foto)</span>' : 'Titolo <span class="facoltativo">(il nome del modello, scritto sotto la foto)</span>';
    $('titolo').placeholder = sez.lavori ? 'Es. Rain Ink Tattoo' : 'Es. Modello Flower';
    $('descr').value = x && x.descrizione || ''; $('link-lav').value = x && x.link || '';
    $('cambia').textContent = 'Cambia foto';
    $('avanza').textContent = '';
    $('conferma').textContent = x ? 'Salva' : 'Aggiungi';
    $('titolo').value = x ? x.titolo : '';
    $('elimina').hidden = !x; $('elimina').textContent = 'Elimina'; $('elimina').classList.remove('conf');
    $('err-scheda').textContent = ''; $('avv-scheda').hidden = true;
    mostraRequisiti($('req-scheda'), $('anteprima').parentNode, formaDi()); sceltaMisura($('modo-scheda'), $('anteprima').parentNode, null);
    vistaSito($('anteprima').parentNode, sez.pagina, sez.trova || trovaGalleria(sez.lista));
    var im = $('anteprima'); spegniInquadra(im.parentNode);
    if (x) { riserva(im, x.foto, x.provvisoria); mostraAnteprima(sorgente(x.foto)); im.alt = 'Foto attuale'; inquadra(im.parentNode, null); } else { mostraAnteprima(null); im.alt = ''; }
    if (!scheda.open) scheda.showModal();
    $('titolo').focus();
  }
  $('annulla').onclick = function () { scheda.close(); };
  $('elimina').onclick = function () {
    if (!confermaElimina) { confermaElimina = true; this.textContent = 'Sì, elimina'; this.classList.add('conf'); return; }
    scheda.close();
    if (sel && sel.nuovo && sel.x === schX) { annullaScelta(); return; } // mai salvata: basta toglierla
    var l = elenco(schSez), i = l.indexOf(schX); if (i < 0) return;
    if (sel && sel.x === schX) { sel = null; $('scelta').hidden = true; }
    l.splice(i, 1); disegna(); salva('Eliminato «' + schX.titolo + '» (' + schSez.nome + ')');
  };
  $('f-lavoro').onsubmit = function (e) {
    e.preventDefault();
    var titolo = $('titolo').value.trim();
    var descr = schSez.lavori ? $('descr').value.replace(/\s+/g, ' ').trim() : '';
    var link = schSez.lavori ? $('link-lav').value.trim() : '';
    if (link && !/^https?:\/\//i.test(link)) link = 'https://' + link; // «www.sito.it» basta
    var err = !schX && !fotoScelta ? 'Scegli una foto' : !titolo ? (schSez.lavori ? 'Scrivi il nome del lavoro' : 'Scrivi un titolo') : '';
    if (err) { $('err-scheda').textContent = err; if (!titolo && fotoScelta) $('titolo').focus(); return; }
    if (link && (link.length > 300 || !/^https?:\/\/[^\s<>"']+\.[^\s<>"']+$/.test(link))) { $('err-scheda').textContent = 'L\'indirizzo non sembra giusto: scrivilo come https://www.sito.it'; $('link-lav').focus(); return; }
    // si salva esattamente la parte della foto che si vede nell'anteprima
    if (tagliaPrima($('anteprima').parentNode, function (b) { ['conferma', 'annulla', 'cambia'].forEach(function (k) { $(k).disabled = b; }); },
      function (m) { $('err-scheda').textContent = m; },
      function (q) { fotoScelta = Object.assign(fotoScelta || {}, { b64: q.b64, anteprima: q.anteprima }); $('f-lavoro').onsubmit(e); })) return;
    var nuove = null, id = null;
    if (fotoScelta) {
      id = 'nuova:' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      anteprimeLocali[id] = fotoScelta.anteprima; nuove = {}; nuove[id] = fotoScelta.b64;
    }
    scheda.close();
    if (!schX) { // foto nuova: in fondo alla galleria, già selezionata per scegliere il posto
      var x = { foto: id, titolo: titolo }, l = elenco(schSez);
      if (descr) x.descrizione = descr; if (link) x.link = link;
      sel = { sez: schSez, x: x, nuovo: true, nuove: nuove, prima: l.slice() };
      l.push(x); mostraScelta('center'); return;
    }
    var x2 = schX;
    // foto o titolo nuovi: la descrizione per Google si riscrive da sola («Modello … della Linea …»)
    if (id) { x2.foto = id; delete x2.alt; delete x2.provvisoria; }
    if (titolo !== x2.titolo) delete x2.alt;
    x2.titolo = titolo;
    if (schSez.lavori) { if (descr) x2.descrizione = descr; else delete x2.descrizione; if (link) x2.link = link; else delete x2.link; }
    if (sel && sel.nuovo && sel.x === x2) { // ancora da salvare: si aggiorna e si continua a posizionarla
      if (nuove) sel.nuove = nuove;
      disegna(); barraScelta(); return;
    }
    if (sel) { sel = null; $('scelta').hidden = true; }
    disegna();
    salva('Modificato «' + titolo + '» (' + schSez.nome + ')', nuove);
  };

  /* ---------- immagini fisse delle pagine ---------- */
  var dimg = $('d-img'), immAperta = null, fotoImm = null, imgEd = [], immPort = null, confermaTogli = false;
  // port = { sez, x }: aperta da un lavoro della Home nel Portfolio, si può togliere da lì (resta nella Home)
  function apriImmagine(id, port) {
    immAperta = immagini.filter(function (v) { return v.id === id; })[0]; if (!immAperta) return;
    fotoImm = null; immPort = port || null; confermaTogli = false;
    $('img-togli').hidden = !immPort; $('img-togli').textContent = 'Togli dal Portfolio'; $('img-togli').classList.remove('conf');
    $('img-t').textContent = immAperta.sezione;
    var dove = immPort ? 'Lavoro ' + duecifre(NUMERI.gal.get(immPort.x) || 0) + ' · ' + immPort.sez.capitolo + ' · foto e testi sono gli stessi della Home: cambiati qui cambiano anche lì' : immAperta.descrizione || '';
    $('img-dove').textContent = dove; $('img-dove').hidden = !dove;
    $('img-alt').value = immAperta.alt || ''; $('err-img').textContent = '';
    $('img-alt-campo').hidden = !!immAperta.decorativa; // foto del menu: la scritta sotto la descrive già
    $('avv-img').hidden = true; mostraRequisiti($('req-img'), $('img-ant').parentNode, formaDi(immAperta.id)); sceltaMisura($('modo-img'), $('img-ant').parentNode, null);
    vistaSito($('img-ant').parentNode, paginaVista(immAperta.pagina, 'slot:' + immAperta.id), trovaSlot(immAperta.id));
    var im = $('img-ant'); spegniInquadra(im.parentNode); riserva(im, immAperta.foto, immAperta.provvisoria); im.src = sorgente(immAperta.foto); im.alt = 'Foto attuale'; inquadra(im.parentNode, null);
    var box = $('img-testi'); box.innerHTML = '';
    var vicini = (immAperta.testi || []).map(function (id) { return testi.filter(function (v) { return v.id === id; })[0]; }).filter(Boolean);
    $('img-testi-box').hidden = !vicini.length;
    imgEd = vicini.map(function (v) {
      var c = document.createElement('div'); c.className = 'campo';
      var l = document.createElement('p'); l.className = 'etichetta-ant'; l.textContent = v.descrizione;
      var box2 = document.createElement('div'); c.appendChild(l); c.appendChild(box2);
      var ed = editore(box2, v);
      if ('link' in v) { var k = document.createElement('p'); k.className = 'aiuto'; k.textContent = 'Porta a: ' + v.link + ' (non si cambia da qui)'; c.appendChild(k); }
      box.appendChild(c);
      return { v: v, ed: ed };
    });
    dimg.showModal();
  }
  function fotoImmagine(f) {
    $('err-img').textContent = ''; $('avv-img').hidden = true;
    var sbaglio = controllaFile(f); if (sbaglio) { $('err-img').textContent = sbaglio; return; } // la foto di prima resta
    $('img-ok').disabled = true; spegniInquadra($('img-ant').parentNode); $('img-ant').removeAttribute('src'); $('img-ant').alt = 'Preparazione della foto…';
    preparaFoto(f).then(function (p) { fotoImm = p; $('img-ant').onerror = null; $('img-ant').src = p.anteprima; $('img-ant').alt = 'Anteprima della foto nuova'; sceltaMisura($('modo-img'), $('img-ant').parentNode, p); avvisoFoto($('avv-img'), p, formaDi(immAperta.id), 'auto'); inquadra($('img-ant').parentNode, p); if (!immAperta.decorativa) $('img-alt').focus(); })
      .catch(function (err) { // torna a vedersi la foto che c'era
        $('err-img').textContent = err.message;
        if (fotoImm) $('img-ant').src = fotoImm.anteprima; else { riserva($('img-ant'), immAperta.foto, immAperta.provvisoria); $('img-ant').src = sorgente(immAperta.foto); }
        $('img-ant').alt = fotoImm ? 'Anteprima della foto nuova' : 'Foto attuale';
        sceltaMisura($('modo-img'), $('img-ant').parentNode, fotoImm || null); if (fotoImm) avvisoFoto($('avv-img'), fotoImm, formaDi(immAperta.id), 'auto');
        inquadra($('img-ant').parentNode, fotoImm || null);
      })
      .then(function () { $('img-ok').disabled = false; });
  }
  $('img-cambia').onclick = function () { $('file').value = ''; $('file').click(); };
  $('img-annulla').onclick = function () { dimg.close(); };
  $('img-togli').onclick = function () {
    if (!confermaTogli) { confermaTogli = true; this.textContent = 'Sì, togli (resta nella Home)'; this.classList.add('conf'); return; }
    var p = immPort, l = elenco(p.sez), i = l.indexOf(p.x);
    dimg.close(); if (i < 0) return;
    l.splice(i, 1); disegna(); salva('Tolto «' + nomeVoce(p.x) + '» dal Portfolio (' + p.sez.nome + ')');
  };
  $('f-img').onsubmit = function (e) {
    e.preventDefault();
    var alt = $('img-alt').value.trim();
    if (!alt && !immAperta.decorativa) { $('err-img').textContent = 'Scrivi in poche parole cosa si vede nella foto'; $('img-alt').focus(); return; }
    // testi accanto alla foto: controllati prima di toccare qualcosa
    var cambiati = [], sbaglio = null;
    imgEd.forEach(function (x) {
      if (sbaglio) return;
      var r = x.ed.valore();
      if (r.errore) sbaglio = [x.ed.primo, x.v.descrizione + ': ' + r.errore.charAt(0).toLowerCase() + r.errore.slice(1)];
      else if (r.testo !== x.v.testo) cambiati.push([x.v, r.testo]);
    });
    if (sbaglio) { $('err-img').textContent = sbaglio[1]; sbaglio[0].focus(); return; }
    // si salva esattamente la parte della foto che si vede nell'anteprima
    if (tagliaPrima($('img-ant').parentNode, function (b) { $('img-ok').disabled = b; $('img-cambia').disabled = b; },
      function (m) { $('err-img').textContent = m; },
      function (q) { fotoImm = Object.assign(fotoImm || {}, { b64: q.b64, anteprima: q.anteprima }); $('f-img').onsubmit(e); })) return;
    if (!fotoImm && alt === (immAperta.alt || '') && !cambiati.length) { dimg.close(); return; }
    cambiati.forEach(function (c) { c[0].testo = c[1]; });
    var nuove = null;
    if (fotoImm) {
      var id = 'nuova:' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
      anteprimeLocali[id] = fotoImm.anteprima; nuove = {}; nuove[id] = fotoImm.b64; immAperta.foto = id; delete immAperta.provvisoria;
    }
    var altCambiato = alt !== (immAperta.alt || '');
    immAperta.alt = alt;
    dimg.close(); disegna();
    var cosa = fotoImm ? 'Cambiata la foto' : altCambiato ? 'Cambiata la descrizione' : 'Cambiati i testi';
    if (fotoImm && cambiati.length) cosa = 'Cambiati foto e testi';
    salva(cosa + ' «' + immAperta.sezione + '» (' + (NOME[immAperta.pagina] || immAperta.pagina) + ')', nuove);
  };

  /* ---------- testi: finestra per modificarli ---------- */
  var dtx = $('d-testo'), txAperto = null;
  /* il cliente cambia solo le parole: un testo con grassetto, evidenziato o link si divide in parti,
     ognuna nel suo campo; i segni (** == ` [](…)) restano fuori dai campi e non si toccano */
  var NOMI_SEGNI = { '**': 'in grassetto', '==': 'evidenziata', '`': 'codice' };
  function parti(t) {
    var out = [], re = new RegExp(MARCHE.source, 'g'), i = 0, m;
    function semplice(x) {
      if (!x) return;
      if (!x.trim()) { out.push({ fisso: x }); return; }
      var a = x.match(/^\s*/)[0], b = x.match(/\s*$/)[0];
      out.push({ pre: a, testo: x.trim(), post: b, nome: 'normale' });
    }
    while ((m = re.exec(t))) {
      semplice(t.slice(i, m.index));
      var pre, post, dentro, nomi = [];
      if (m[1] != null) { pre = '['; post = '](' + m[2] + ')'; dentro = m[1]; nomi.push('cliccabile, porta a ' + m[2]); }
      else { var w = m[3] != null ? '**' : m[4] != null ? '==' : '`'; pre = post = w; dentro = m[3] != null ? m[3] : m[4] != null ? m[4] : m[5]; nomi.push(NOMI_SEGNI[w]); }
      var g;
      while ((g = dentro.match(/^(\*\*|==|`)([\s\S]+)\1$/)) && !/\*\*|==|`/.test(g[2])) { pre += g[1]; post = g[1] + post; dentro = g[2]; nomi.push(NOMI_SEGNI[g[1]]); }
      out.push({ pre: pre, testo: dentro, post: post, nome: nomi.join(', ') });
      i = re.lastIndex;
    }
    semplice(t.slice(i));
    return out;
  }
  // la «firma» è la formattazione del testo: deve restare la stessa (lo controlla anche il Worker)
  function firma(t) {
    var out = [], re = new RegExp(MARCHE.source, 'g'), m;
    while ((m = re.exec(t))) out.push(m[1] != null ? 'L' + m[2] + '(' + firma(m[1]) + ')' : m[3] != null ? 'B(' + firma(m[3]) + ')' : m[4] != null ? 'M(' + firma(m[4]) + ')' : 'C');
    return out.join(',');
  }
  function editore(box, v, alCambio) {
    box.innerHTML = '';
    var ps = parti(v.testo), campi = [], semplice = v.tipo === 'semplice', piu = ps.filter(function (p) { return p.fisso == null; }).length > 1 || ps.some(function (p) { return p.nome && p.nome !== 'normale'; });
    ps.forEach(function (p, k) {
      if (p.fisso != null) return;
      var c = document.createElement('div'); c.className = 'parte';
      var ta = document.createElement('textarea'); ta.maxLength = 4000; ta.value = p.testo; ta.dataset.k = k;
      ta.rows = semplice ? 1 : Math.min(10, Math.max(piu ? 1 : 3, Math.ceil(p.testo.length / 60) + (p.testo.split('\n').length - 1)));
      if (piu) { var l = document.createElement('span'); l.className = 'nome-parte' + (p.nome !== 'normale' ? ' speciale' : ''); l.textContent = 'Parte ' + (campi.length + 1) + ' · ' + p.nome; c.appendChild(l); ta.setAttribute('aria-label', l.textContent); }
      ta.oninput = alCambio || null;
      c.appendChild(ta); box.appendChild(c); campi.push(ta);
    });
    return {
      primo: campi[0], campi: campi,
      valore: function () {
        var vuota = false;
        var t = ps.map(function (p, k) {
          if (p.fisso != null) return p.fisso;
          var ta = campi.filter(function (x) { return +x.dataset.k === k; })[0];
          var x = normTesto(ta.value, semplice);
          if (!x && p.nome !== 'normale') vuota = true;
          return x ? p.pre + x + p.post : (p.nome === 'normale' ? (p.pre || p.post ? ' ' : '') : '');
        }).join('');
        t = normTesto(t, semplice);
        if (vuota) return { errore: 'Non lasciare vuote le parti in grassetto, evidenziate o cliccabili' };
        if (!t) return { errore: 'Il testo non può essere vuoto' };
        if (firma(t) !== firma(v.testo)) return { errore: 'Puoi cambiare solo le parole: togli i simboli ** == ` e le parentesi [ ]( )' };
        return { testo: t };
      }
    };
  }
  var txEd = null;
  var txCoppia = null;
  function apriCoppia(g) {
    txCoppia = g; txAperto = null; txEd = null;
    $('tx-t').textContent = g.titolo;
    $('tx-dove').textContent = 'Menu · vale per tutte le pagine del sito';
    $('tx-etichetta').hidden = true; $('tx-aiuto').hidden = true; $('tx-aiuto-semplice').hidden = true;
    $('tx-campo-link').hidden = true; $('tx-ant-et').hidden = true; $('tx-ant').hidden = true; $('tx-viste').hidden = true;
    var box = $('tx-parti'); box.innerHTML = '';
    g.eds = g.voci.map(function (v, k) {
      var c = document.createElement('div'); c.className = 'coppia-campo';
      var l = document.createElement('p'); l.className = 'etichetta-ant'; l.textContent = k ? 'Su tablet e telefono: voce dell\'elenco' : 'Sul computer: scritta sotto la foto';
      var d = document.createElement('div'); c.appendChild(l); c.appendChild(d);
      var ed = editore(d, v); ed.primo.id = 'tx-coppia-' + k; ed.primo.setAttribute('aria-label', l.textContent);
      var a = document.createElement('p'); a.className = 'aiuto';
      a.textContent = k ? 'Porta a: ' + v.link + ' (non si cambia da qui). Su una riga.' : 'Su una riga.';
      if (v.tipo !== 'semplice') a.textContent = a.textContent.replace(' Su una riga.', ' Per andare a capo premi Invio.');
      c.appendChild(a); box.appendChild(c);
      return ed;
    });
    $('err-tx').textContent = '';
    dtx.showModal(); g.eds[0].primo.focus();
  }
  function apriTesto(id) {
    if (COPPIE[id]) { apriCoppia(COPPIE[id]); return; }
    txCoppia = null;
    $('tx-etichetta').hidden = false; $('tx-ant-et').hidden = false; $('tx-ant').hidden = true; $('tx-viste').hidden = false;
    txAperto = testi.filter(function (v) { return v.id === id; })[0]; if (!txAperto) return;
    var semplice = txAperto.tipo === 'semplice', link = 'link' in txAperto;
    $('tx-t').textContent = txAperto.descrizione;
    $('tx-dove').textContent = pagineDel(txAperto).map(function (x) { return NOME[x] || x; }).join(' e ') + ' · ' + txAperto.sezione + ' · si vede su: ' + doveSiVede(txAperto).toLowerCase();
    txEd = editore($('tx-parti'), txAperto, anteprimaTesto);
    if (txEd.campi.length === 1) txEd.primo.id = 'tx-testo';
    $('tx-etichetta').textContent = txEd.campi.length > 1 ? 'Testo (diviso in parti)' : 'Testo';
    $('tx-aiuto').hidden = semplice; $('tx-aiuto-semplice').hidden = !semplice;
    $('tx-campo-link').hidden = !link; $('tx-link').value = link ? txAperto.link : '';
    $('err-tx').textContent = ''; anteprimaTesto();
    dtx.showModal(); txEd.primo.focus();
    vtApri(txAperto);
  }
  function anteprimaTesto() {
    if (txCoppia || !txAperto || !txEd) return;
    var r = txEd.valore();
    $('tx-ant').innerHTML = r.testo ? htmlTesto(r.testo, txAperto.tipo !== 'semplice' && !('link' in txAperto)) : '<span class="vuoto">(vuoto)</span>';
    clearTimeout(vtT); vtT = setTimeout(vtAggiorna, 120);
  }

  /* ---------- testi: anteprima come sul sito, sul computer e sul telefono (come per le foto) ----------
     La pagina vera si apre in due finestre, larga 1440 px (Computer) e 390 px (Telefono), rimpicciolite
     nella scheda: il testo che si scrive prende il posto di quello del sito (con le stesse regole del
     generatore), è contornato e la vista si centra su di lui. Le finestre restano aperte finché si
     modificano testi della stessa pagina, così l'anteprima della volta dopo è subito pronta. */
  var vtFin = [].slice.call(document.querySelectorAll('#tx-viste .vt-fin')), vtStato = [], vtT = 0, vtVoce = null;
  var VT_ALTO = [900, 844];
  function vtMsg(k, t, guasto) { var f = vtFin[k]; f.classList.remove('pronta'); f.querySelector('.vt-msg').textContent = t; if (vtStato[k]) vtStato[k].guasto = !!guasto; vtRiserva(); }
  function vtPagina(k, pagina) { // apre (o riusa) la pagina vera nella finestra k
    var c = vtStato[k];
    if (c && c.pagina === pagina) return c.pronta;
    if (c) c.f.remove();
    var f = document.createElement('iframe');
    f.tabIndex = -1; f.setAttribute('aria-hidden', 'true'); f.title = 'Anteprima';
    f.style.width = VISTE[k].w + 'px'; f.style.height = VT_ALTO[k] + 'px';
    c = vtStato[k] = { pagina: pagina, f: f, el: null };
    c.pronta = new Promise(function (ok) {
      var fatto = false;
      function fine(d) { if (fatto) return; fatto = true; if (!d) c.pagina = null; ok(d); }
      setTimeout(function () { fine(null); }, 20000);
      f.onload = function () {
        try {
          var d = f.contentDocument, st = d.createElement('style');
          // niente animazioni d'entrata, niente barra dei cookie, scorrimento immediato
          st.textContent = 'html{scroll-behavior:auto!important}.hdr .links,.hdr .links li,.links .sub,.map-ok{transition:none!important}.cookie{display:none!important}.hdr.open .links li{opacity:1!important;transform:none!important}';
          d.head.appendChild(st);
          d.documentElement.classList.remove('fx-pre', 'fx-on'); // effetto «Sipario» spento: tutto subito al suo posto
          [].forEach.call(d.querySelectorAll('.fx'), function (e) { e.classList.add('in', 'fx-done'); });
          [].forEach.call(d.querySelectorAll('video'), function (v) { try { v.autoplay = false; v.pause(); } catch (er) {} });
          setTimeout(function () { fine(d); }, 300);
        } catch (er) { fine(null); }
      };
    });
    f.src = fresca(pagina);
    vtFin[k].appendChild(f);
    return c.pronta;
  }
  function vtApri(v) {
    vtVoce = v;
    vtFin.forEach(function (fin, k) {
      if (vtStato[k]) vtStato[k].guasto = false;
      vtMsg(k, 'Preparazione dell\'anteprima…');
      vtPagina(k, v.pagina === MENU ? 'index.html' : paginaVista(v.pagina, v.id)).then(function (d) { // menu: uguale in tutte le pagine, si mostra sulla Home
        if (vtVoce !== v || !dtx.open) return;
        var c = vtStato[k];
        if (c.el) { c.el.innerHTML = c.el._vtOrig; c.el.style.outline = ''; c.el.style.outlineOffset = ''; c.el = null; }
        (c.aperti || []).forEach(function (e) { e.classList.remove('open'); }); c.aperti = [];
        var el = d && d.querySelector('[data-testo="' + v.id + '"]');
        if (!el) { vtMsg(k, d ? 'Questo testo non si trova nella pagina.' : 'Anteprima non disponibile: controlla la connessione.', true); return; }
        if (el._vtOrig == null) el._vtOrig = el.innerHTML;
        for (var p = el; p; p = p.parentElement) if (p.tagName === 'DETAILS') p.open = true; // domande chiuse: si aprono
        // voci dei sottomenu della navbar: si apre il menu (sul telefono) e il sottomenu, come toccandoli
        for (p = el.parentElement; p; p = p.parentElement) if ((p.id === 'hdr' && k) || (p.classList.contains('dd') && p.closest('#hdr'))) { p.classList.add('open'); c.aperti.push(p); }
        c.el = el; vtScrivi(k);
        if (d.fonts && d.fonts.ready) d.fonts.ready.then(function () { vtCentra(k); });
        setTimeout(function () { vtCentra(k); }, 800); // foto e caratteri arrivati
      });
    });
  }
  function vtRiserva() { // se nessuna delle due finestre funziona resta l'anteprima semplice di prima
    $('tx-ant').hidden = !(vtStato.length === vtFin.length && vtStato.every(function (c) { return c && c.guasto; }));
  }
  function vtTesto() { var r = txEd && txEd.valore(); return r && r.testo != null ? r.testo : null; }
  function vtScrivi(k) {
    var c = vtStato[k]; if (!c || !c.el || !vtVoce) return;
    var el = c.el, t = vtTesto(); if (t == null) return; // con un errore (es. simboli tolti) resta l'ultima versione giusta
    if (vtVoce.tipo === 'semplice') { // come il generatore: cambia solo il pezzo di testo diretto, le parti fisse restano
      el.innerHTML = el._vtOrig;
      var n = [].filter.call(el.childNodes, function (x) { return x.nodeType === 3 && x.nodeValue.trim(); });
      if (n.length === 1) { var m = n[0].nodeValue.match(/^(\s*)[\s\S]*?(\s*)$/); n[0].nodeValue = m[1] + t.replace(/\s+/g, ' ') + m[2]; }
    } else el.innerHTML = htmlTesto(t, el.tagName !== 'A');
    vtCentra(k);
  }
  function vtAggiorna() { if (dtx.open && !txCoppia) vtFin.forEach(function (f, k) { vtScrivi(k); }); }
  function vtCentra(k) {
    var c = vtStato[k], fin = vtFin[k]; if (!c || !c.el || !dtx.open) return;
    var w = c.f.contentWindow, el = c.el, W = fin.clientWidth, H = fin.clientHeight, vw = VISTE[k].w, vh = VT_ALTO[k];
    var r = el.getBoundingClientRect();
    if (!W || !H) return;
    if (!r.width || !r.height) { vtMsg(k, 'Su questo schermo questo testo non si vede.'); return; }
    w.scrollTo(0, Math.max(0, r.top + w.scrollY + r.height / 2 - vh / 2)); r = el.getBoundingClientRect();
    // telefono: tutta la larghezza; computer: abbastanza vicino da leggere il testo, mai oltre la grandezza vera
    var s = k ? W / vw : Math.max(W / vw, Math.min(.6, W / (r.width + 80)));
    var x = Math.min(0, Math.max(W - vw * s, W / 2 - (r.left + r.width / 2) * s));
    var y = r.height * s > H - 24 ? 12 - r.top * s : H / 2 - (r.top + r.height / 2) * s;
    y = Math.min(0, Math.max(H - vh * s, y));
    el.style.outline = Math.max(2, Math.round(2 / s)) + 'px dashed ' + (getComputedStyle(document.documentElement).getPropertyValue('--acc').trim() || '#c4372a');
    // nella barra (voci del menu) il tratteggio sta dentro il pulsante: fuori verrebbe tagliato dal sottomenu e coperto dalle voci vicine
    el.style.outlineOffset = (el.closest('#hdr') ? -Math.round(5 / s) : Math.round(6 / s)) + 'px';
    c.f.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')';
    fin.classList.add('pronta'); c.guasto = false; vtRiserva();
  }
  window.addEventListener('resize', function () { if (dtx.open) vtFin.forEach(function (f, k) { vtCentra(k); }); });
  $('tx-annulla').onclick = function () { dtx.close(); };
  $('f-testo').onsubmit = function (e) {
    e.preventDefault();
    if (txCoppia) {
      var g = txCoppia, cambiati = [], sb = null;
      g.voci.forEach(function (v, k) {
        if (sb) return;
        var x = g.eds[k].valore();
        if (x.errore) sb = [g.eds[k].primo, x.errore]; else if (x.testo !== v.testo) cambiati.push([v, x.testo]);
      });
      if (sb) { $('err-tx').textContent = sb[1]; sb[0].focus(); return; }
      dtx.close(); txCoppia = null;
      if (!cambiati.length) return;
      cambiati.forEach(function (c) { c[0].testo = c[1]; });
      disegna();
      salva('Modificato il menu «' + g.titolo + '» (Menu)');
      return;
    }
    var r = txEd.valore();
    if (r.errore) { $('err-tx').textContent = r.errore; txEd.primo.focus(); return; }
    var t = r.testo;
    if (t === txAperto.testo) { dtx.close(); return; }
    txAperto.testo = t;
    dtx.close(); disegna();
    var corto = t.replace(/\[([^\]\n]+)\]\([^)\s]*\)/g, '$1').replace(/\*\*|==|`/g, '').replace(/\s+/g, ' '); if (corto.length > 40) corto = corto.slice(0, 40) + '…';
    salva('Modificato il testo «' + corto + '» (' + (NOME[txAperto.pagina] || txAperto.pagina) + ' · ' + txAperto.sezione + ')');
  };

  /* ---------- guida ---------- */
  var dg = $('d-guida');
  function apriGuida() {
    if (dg.open) return;
    mem.set('ar-guida-vista', true);
    dg.showModal(); dg.scrollTop = 0; $('g-t').focus();
    dg.style.setProperty('--g-testa', dg.querySelector('.g-testa').offsetHeight + 'px');
  }
  // in alto Foto | Testi; sotto, gli argomenti di quella scheda
  var gSchede = [].slice.call(dg.querySelectorAll('.g-schede button'));
  gSchede.forEach(function (b) {
    b.onclick = function () {
      gSchede.forEach(function (x) { var su = x === b; x.setAttribute('aria-selected', su); x.setAttribute('aria-pressed', su); $(x.getAttribute('aria-controls')).hidden = !su; });
      var top = dg.querySelector('.g-schede').offsetTop - dg.querySelector('.g-testa').offsetHeight - 14;
      if (dg.scrollTop > top) dg.scrollTop = top;
    };
  });
  $('apri-guida').onclick = apriGuida;
  $('g-x').onclick = $('g-ok').onclick = function () { dg.close(); };
  dg.addEventListener('click', function (e) { if (e.target === dg) dg.close(); }); // tocco fuori dalla finestra
  var dz = $('d-zoom');
  [].forEach.call(dg.querySelectorAll('.g-zoom'), function (a) {
    a.onclick = function (e) { // ingrandisce nella stessa pagina, sopra la guida
      e.preventDefault();
      $('zoom-img').src = a.getAttribute('href'); $('zoom-img').alt = a.querySelector('img').alt;
      [].forEach.call(dz.querySelectorAll('.zoom-punto'), function (x) { x.remove(); });
      (a.dataset.punti || '').split(';').forEach(function (q) { // x,y,larghezza,altezza in % della schermata
        if (!q) return; var v = q.split(','), d = document.createElement('span');
        d.className = 'zoom-punto'; d.style.cssText = 'left:' + v[0] + '%;top:' + v[1] + '%;width:' + v[2] + '%;height:' + v[3] + '%';
        $('zoom-box').appendChild(d);
      });
      dz.showModal(); $('zoom-x').focus();
    };
  });
  dz.onclick = function () { dz.close(); }; // clic ovunque (anche sulla ×) chiude
  [].forEach.call(dg.querySelectorAll('.g-indice a'), function (a) {
    a.onclick = function (e) { e.preventDefault(); dg.querySelector(a.getAttribute('href')).scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' }); };
  });

  /* ---------- cambio password ---------- */
  var dpw = $('d-pw');
  $('apri-pw').onclick = function () {
    $('f-pw').reset(); $('err-pw').textContent = ''; mostraPw(false);
    dpw.showModal(); $('pw-att').focus(); statoCodice();
  };
  $('pw-annulla').onclick = function () { dpw.close(); };
  function mostraPw(v) { ['pw-att', 'pw-nuova', 'pw-ripeti'].forEach(function (id) { $(id).type = v ? 'text' : 'password'; }); }
  $('pw-mostra').onchange = function () { mostraPw(this.checked); };
  $('f-pw').onsubmit = function (e) {
    e.preventDefault();
    var att = $('pw-att').value, nuova = $('pw-nuova').value, rip = $('pw-ripeti').value;
    var err = !att ? ['Scrivi la password attuale', 'pw-att'] : nuova.length < 8 ? ['La password nuova deve avere almeno 8 caratteri', 'pw-nuova']
      : nuova !== rip ? ['Le due password nuove non sono uguali', 'pw-ripeti'] : nuova === att ? ['La password nuova è uguale a quella attuale', 'pw-nuova'] : null;
    if (err) { $('err-pw').textContent = err[0]; $(err[1]).focus(); return; }
    // stessa finestra del salvataggio: la barra avanza e alla fine avvisa se è andata bene
    $('err-pw').textContent = ''; dpw.close(); inizioSalva('Cambio della password in corso…');
    var T = { ok: 'Password cambiata correttamente', okP: 'Da ora entra con la password nuova. Su questo dispositivo resti dentro; sugli altri bisogna entrare di nuovo.', no: 'Password non cambiata' };
    var minimo = new Promise(function (r) { setTimeout(r, 1500); }); // la barra si vede scorrere anche se il servizio risponde subito
    Promise.all([chiama('/password', { attuale: att, nuova: nuova }), minimo]).then(function (a) {
      if (!a[0].resta) ricorda(); // con il codice attivo si resta con l'accesso di adesso
      $('f-pw').reset(); fineSalva(true, '', null, T);
    }).catch(function (er) {
      minimo.then(function () { // si torna alla finestra della password con quello che era scritto
        fineSalva(false, er.message, function () { dsv.close(); $('err-pw').textContent = er.message; dpw.showModal(); $('pw-att').focus(); }, T);
        $('sv-riprova').textContent = 'Correggi';
      });
    });
  };

  /* ---------- codice di Google Authenticator (3.98) ----------
     Si attiva dalla finestra della password: il servizio prepara il QR (Supabase, MFA TOTP), Mark lo inquadra
     con l'app e conferma con il primo codice. Da lì per entrare servono password e codice. */
  var dcod = $('d-codice'), codAttivo = false, codId = null;
  function statoCodice() {
    $('cod-stato').textContent = '…'; $('apri-codice').hidden = true;
    chiama('/mfa').then(function (d) {
      codAttivo = !!d.attivo; mem.set('ar-codice', codAttivo);
      $('cod-stato').textContent = codAttivo ? 'attivo' : 'non attivo';
      $('apri-codice').textContent = codAttivo ? 'Togli' : 'Attiva'; $('apri-codice').hidden = false;
    }).catch(function () { $('cod-stato').textContent = 'non disponibile'; });
  }
  $('apri-codice').onclick = function () {
    var b = this; $('f-codice').reset(); $('err-codice').textContent = '';
    $('cod-nuovo').hidden = codAttivo; $('cod-attivo').hidden = !codAttivo;
    $('cod-ok').textContent = codAttivo ? 'Togli il codice' : 'Attiva'; $('cod-ok').disabled = false;
    if (codAttivo) { dpw.close(); dcod.showModal(); $('cod-in').focus(); return; }
    b.disabled = true; b.textContent = 'Preparo il QR…';
    chiama('/mfa-nuova', {}).then(function (d) {
      codId = d.id; var q = String(d.qr || ''), i = q.indexOf(',');
      $('cod-qr').src = q.indexOf('<svg') > 0 ? 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(q.slice(i + 1)) : q; $('cod-segreto').textContent = d.segreto;
      dpw.close(); dcod.showModal(); $('cod-in').focus();
    }).catch(function (er) { $('err-pw').textContent = er.message; })
      .then(function () { b.disabled = false; b.textContent = 'Attiva'; });
  };
  $('cod-annulla').onclick = function () { dcod.close(); };
  dcod.addEventListener('close', function () { $('cod-qr').removeAttribute('src'); $('cod-segreto').textContent = ''; });
  $('cod-in').oninput = function () { this.value = this.value.replace(/\D/g, '').slice(0, 6); };
  $('f-codice').onsubmit = function (e) {
    e.preventDefault();
    var c = $('cod-in').value;
    if (c.length !== 6) { $('err-codice').textContent = 'Il codice ha 6 cifre'; $('cod-in').focus(); return; }
    var ok = $('cod-ok'), testo = ok.textContent; ok.disabled = true; ok.textContent = 'Controllo…'; $('err-codice').textContent = '';
    var togli = codAttivo;
    chiama(togli ? '/mfa-togli' : '/mfa-conferma', togli ? { codice: c } : { id: codId, codice: c }).then(function (d) {
      if (d.scade) ricorda(); // accesso nuovo, fatto anche con il codice
      codAttivo = !togli; mem.set('ar-codice', codAttivo); dcod.close();
      fineSalva(true, '', null, togli
        ? { ok: 'Codice tolto', okP: 'Da ora per entrare basta la password.', no: '' }
        : { ok: 'Codice attivo', okP: 'Da ora per entrare servono la password e il codice di Google Authenticator. Sugli altri dispositivi bisogna entrare di nuovo.', no: '' });
    }).catch(function (er) { $('err-codice').textContent = er.message; $('cod-in').select(); })
      .then(function () { ok.disabled = false; ok.textContent = testo; });
  };

  /* ---------- password dimenticata (3.93) ----------
     Il servizio chiede a Supabase di mandare la mail (via Resend) all'email dell'account; il link della mail
     riapre questa pagina con #access_token=…&type=recovery: si sceglie la password nuova e si entra. */
  $('dimenticata').onclick = function () {
    var b = this; b.disabled = true; $('err-login').textContent = ''; $('info-login').textContent = 'Invio della mail…';
    chiama('/recupera', {}).then(function () {
      $('info-login').textContent = 'Ti è arrivata una mail con il link per scegliere una password nuova. Se non la vedi, guarda nello spam.';
    }).catch(function (er) { $('info-login').textContent = ''; $('err-login').textContent = er.message; })
      .then(function () { setTimeout(function () { b.disabled = false; }, 60000); }); // un'altra mail solo dopo un minuto
  };
  var dnu = $('d-nuova');
  function mostraNu(v) { ['nu-pw', 'nu-ripeti'].forEach(function (id) { $(id).type = v ? 'text' : 'password'; }); }
  $('nu-mostra').onchange = function () { mostraNu(this.checked); };
  $('nu-annulla').onclick = function () { dnu.close(); esci(); };
  dnu.addEventListener('cancel', function () { esci(); });
  $('f-nuova').onsubmit = function (e) {
    e.preventDefault();
    var nuova = $('nu-pw').value, rip = $('nu-ripeti').value;
    var err = nuova.length < 8 ? ['La password nuova deve avere almeno 8 caratteri', 'nu-pw'] : nuova !== rip ? ['Le due password non sono uguali', 'nu-ripeti'] : null;
    if (err) { $('err-nuova').textContent = err[0]; $(err[1]).focus(); return; }
    $('nu-ok').disabled = true; $('nu-ok').textContent = 'Salvataggio…'; $('err-nuova').textContent = '';
    chiama('/reimposta', { nuova: nuova }).then(function (d) {
      $('f-nuova').reset(); dnu.close();
      if (d.serveCodice) { // 3.98: con il codice attivo si entra con password nuova e codice
        esci(); mem.set('ar-codice', true); $('campo-codice').hidden = false;
        $('info-login').textContent = 'Password cambiata: entra con la password nuova e il codice di Google Authenticator'; $('pw').focus(); return;
      }
      ricorda(); carica();
    }).catch(function (er) {
      if (!token) { dnu.close(); $('err-login').textContent = 'Il link della mail è scaduto: chiedine uno nuovo con «Password dimenticata?»'; return; }
      $('err-nuova').textContent = er.message;
    }).then(function () { $('nu-ok').disabled = false; $('nu-ok').textContent = 'Salva'; });
  };
  // ritorno dal link della mail
  var h = new URLSearchParams(location.hash.slice(1)), recupero = null;
  if (h.get('type') === 'recovery' && h.get('access_token')) recupero = { token: h.get('access_token') };
  var linkScaduto = h.get('error_code') === 'otp_expired' || (h.get('error') && /expired|invalid/i.test(h.get('error_description') || ''));
  if (recupero || h.get('error')) history.replaceState(null, '', location.pathname + location.search);

  /* ---------- avvio ---------- */
  if (!API || API.indexOf('INSERIRE') === 0) {
    $('err-login').textContent = 'Area riservata non ancora attivata.'; $('entra').disabled = true;
  } else if (recupero) {
    // l'accesso del link vale solo per scegliere la password (resta in memoria, non si salva)
    token = recupero.token;
    mostraVista('login'); $('f-nuova').reset(); mostraNu(false); dnu.showModal(); $('nu-pw').focus();
  } else if (linkScaduto) {
    mostraVista('login'); $('err-login').textContent = 'Il link della mail è scaduto o è già stato usato: chiedine uno nuovo con «Password dimenticata?»';
  } else {
    // fino alla 4.04 l'accesso stava nel browser (ar-token): si toglie, ora vale solo il cookie
    var vecchio = mem.get('ar-token'); mem.set('ar-token', null);
    if (mem.get('ar-dentro')) { dentro = true; carica(); } else { if (vecchio) $('info-login').textContent = 'Per sicurezza l\'accesso è cambiato: entra di nuovo.'; mostraVista('login'); }
  }
})();
