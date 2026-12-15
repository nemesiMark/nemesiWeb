/* Area riservata di Nemesi: sezioni personali (dalla 3.81).
   Menu a sinistra (Sito / Personale), Anime (oggi, settimana, elenco), Preferiti (categorie con quadrati e cartelle)
   e, dalla 3.95, Note (fogli con titolo e testo, le fissate in cima; dalla 4.56 anche i progetti, dalla 4.57 accessi e API token, dalla 4.58 con «Log in with»); dalla 4.20 Comandi (un clic preme i tasti sul Mac).
   I dati stanno su Supabase (tabelle anime, cartelle, preferiti, note, progetti, accessi, api_token): li legge e li cambia solo l'account di Mark
   (regole RLS). Le chiamate passano da window.__area.sb, che aggiunge il token e lo rinnova. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var mem = { get: function (k) { try { return JSON.parse(localStorage.getItem('nemesiweb-' + k)); } catch (e) { return null; } },
              set: function (k, v) { try { localStorage.setItem('nemesiweb-' + k, JSON.stringify(v)); } catch (e) {} } };
  function sb() { return window.__area.sb.apply(null, arguments); }
  function esc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function stato(el, tipo, testo) { el.className = 'stato' + (tipo ? ' ' + tipo : ''); el.textContent = testo || ''; }

  /* 4.61: i campi di una riga della sezione Note (textarea.campo1 nell'HTML) diventano riquadri modificabili
     (contenteditable): il Portachiavi di iCloud non si aggancia, né ai campi input né alle textarea.
     Hanno .value come i campi veri; Invio salva il modulo, gli a capo diventano spazi, Esc svuota la ricerca. */
  [].forEach.call(document.querySelectorAll('textarea.campo1'), function (t) {
    var d = document.createElement('div'), max = +t.getAttribute('maxlength') || 0;
    d.id = t.id; d.className = t.className; d.tabIndex = 0;
    d.setAttribute('contenteditable', 'plaintext-only'); d.setAttribute('role', 'textbox'); d.setAttribute('aria-multiline', 'false');
    d.setAttribute('spellcheck', 'false'); d.setAttribute('autocapitalize', 'off'); d.setAttribute('autocorrect', 'off');
    if (t.placeholder) d.dataset.ph = t.placeholder;
    if (t.getAttribute('inputmode')) d.setAttribute('inputmode', t.getAttribute('inputmode'));
    var et = document.querySelector('label[for="' + t.id + '"]');
    d.setAttribute('aria-label', t.getAttribute('aria-label') || (et ? et.textContent.replace(/\u200b/g, '').trim() : t.placeholder));
    if (et) et.addEventListener('click', function (e) { e.preventDefault(); d.focus(); });
    Object.defineProperty(d, 'value', {
      get: function () { return d.textContent.replace(/\u00a0/g, ' '); },
      set: function (v) { d.textContent = v == null ? '' : String(v); }
    });
    function fine() { var r = document.createRange(), s = getSelection(); r.selectNodeContents(d); r.collapse(false); s.removeAllRanges(); s.addRange(r); }
    d.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); var f = d.closest('form'); if (f) f.requestSubmit(); }
      else if (e.key === 'Escape' && d.id === 'no-cerca' && d.value) { e.preventDefault(); d.value = ''; d.dispatchEvent(new Event('input')); }
    });
    d.addEventListener('input', function () {
      var v = d.value, n = v.replace(/\s*[\r\n]+\s*/g, ' ');
      if (max && n.length > max) n = n.slice(0, max);
      if (n !== v || (!n && d.firstChild)) { d.value = n; if (n) fine(); }
    });
    t.parentNode.replaceChild(d, t);
  });

  /* ---------- menu delle sezioni ---------- */
  var SEZ = { sito: 'vista-lavori', anime: 'vista-anime', preferiti: 'vista-preferiti', note: 'vista-note', tool: 'vista-tool', comandi: 'vista-comandi' };
  var dentro = false, sezione = mem.get('sezione') || 'sito', caricati = {};
  if (!SEZ[sezione]) sezione = 'sito';

  function vista(nome) { // chiamata da mostraVista() dell'area: 'login' o 'lavori' (= dentro)
    dentro = nome === 'lavori';
    $('menu-sez').hidden = !dentro; $('apri-menu').hidden = !dentro;
    document.body.classList.toggle('con-menu', dentro);
    if (!dentro) { chiudiMenu(); $('vista-anime').hidden = $('vista-preferiti').hidden = $('vista-note').hidden = $('vista-tool').hidden = $('vista-comandi').hidden = true; return; }
    vai(sezione, true);
  }
  function vai(s, subito) {
    sezione = s; mem.set('sezione', s);
    Object.keys(SEZ).forEach(function (k) { $(SEZ[k]).hidden = k !== s; });
    [].forEach.call(document.querySelectorAll('#menu-sez [data-sez]'), function (b) {
      if (b.dataset.sez === s) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    $('apri-guida').hidden = s !== 'sito';
    chiudiMenu();
    if (!subito) window.scrollTo(0, 0);
    // 4.15: i dati già letti si mostrano subito; si rileggono in silenzio solo se sono di più di un minuto fa
    if (s === 'anime' && vecchio('anime')) caricaAnime(caricati.anime);
    if (s === 'preferiti' && vecchio('pref')) caricaPreferiti();
    if (s === 'note' && vecchio('note')) caricaNote(caricati.note);
    if (s === 'note' && vecchio('progetti')) caricaProgetti(caricati.progetti);
    if (s === 'note' && vecchio('accessi')) caricaAccessi(caricati.accessi);
    if (s === 'note' && vecchio('token')) caricaToken(caricati.token);
    if (s === 'comandi' && vecchio('comandi')) caricaComandi(caricati.comandi);
    if (!caricati.anime && s !== 'anime') caricaAnime(true); // per il numero di oggi accanto ad «Anime»
    if (s === 'preferiti' && caricati.pref) colonne(); // 4.81: letti di nascosto, le colonne si misurano ora
    if (!precaricato) { precaricato = true; setTimeout(precarica, 1200); }
  }
  // 4.81: dopo l'entrata legge in silenzio anche le altre sezioni, così al cambio i contenuti ci sono già
  var precaricato = false;
  function precarica() {
    if (!dentro) return;
    [['anime', caricaAnime], ['pref', caricaPreferiti], ['note', caricaNote], ['progetti', caricaProgetti], ['accessi', caricaAccessi], ['token', caricaToken], ['comandi', caricaComandi]]
      .forEach(function (x) { if (!caricati[x[0]]) x[1](true); });
  }
  var letti = {}, impronta = {};
  function vecchio(k) { return !caricati[k] || Date.now() - (letti[k] || 0) > 60000; }
  function cambiati(k, d) { letti[k] = Date.now(); var j = JSON.stringify(d); if (caricati[k] && impronta[k] === j) return false; impronta[k] = j; return true; }
  [].forEach.call(document.querySelectorAll('#menu-sez [data-sez]'), function (b) { b.onclick = function () { vai(b.dataset.sez); }; });
  function chiudiMenu() { document.body.classList.remove('menu-aperto'); $('apri-menu').setAttribute('aria-expanded', 'false'); }
  $('apri-menu').onclick = function () {
    var a = !document.body.classList.contains('menu-aperto');
    document.body.classList.toggle('menu-aperto', a); this.setAttribute('aria-expanded', String(a));
  };
  document.addEventListener('click', function (e) {
    if (document.body.classList.contains('menu-aperto') && !e.target.closest('#menu-sez,#apri-menu')) chiudiMenu();
  });

  // 4.78: tasto Salva fermo mentre salva (un doppio clic creava due link uguali)
  function salvando(f, p) {
    var b = f.querySelector('[type=submit]'); b.disabled = true;
    return p.then(function (x) { b.disabled = false; return x; }, function (e) { b.disabled = false; throw e; });
  }
  // due tocchi per eliminare (come nel resto dell'area)
  function dueTocchi(btn, fai) {
    btn.classList.remove('conf'); btn.textContent = 'Elimina';
    btn.onclick = function () {
      if (!btn.classList.contains('conf')) { btn.classList.add('conf'); btn.textContent = 'Sicuro? Elimina'; return; }
      fai();
    };
  }

  /* ==================== ANIME ==================== */
  // 4.06: «−» e «+» grandi ai lati dei numeri degli episodi (al posto delle freccette piccole del browser)
  [].forEach.call(document.querySelectorAll('#an-visti,#an-totali'), function (inp) {
    var box = document.createElement('div'); box.className = 'passi';
    inp.parentNode.insertBefore(box, inp); box.appendChild(inp);
    [['meno', -1, 'Uno in meno', 'M5 12h14'], ['piu', 1, 'Uno in più', 'M12 5v14M5 12h14']].forEach(function (b) {
      var bt = document.createElement('button'); bt.type = 'button'; bt.className = 'passo ' + b[0]; bt.setAttribute('aria-label', b[2]);
      bt.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="' + b[3] + '"/></svg>';
      bt.onclick = function () {
        var v = Math.min(9999, Math.max(0, (parseInt(inp.value, 10) || 0) + b[1]));
        inp.value = v; inp.dispatchEvent(new Event('input', { bubbles: true }));
      };
      b[1] < 0 ? box.insertBefore(bt, inp) : box.appendChild(bt);
    });
  });
  var anime = [], vistaA = mem.get('anime-vista') || 'oggi', filtroA = 'in_corso';
  var GIORNI = ['Lunedì', 'Martedì', 'Mercoledì', 'Giovedì', 'Venerdì', 'Sabato', 'Domenica'];
  var STATI = { in_corso: 'In corso', da_iniziare: 'Da iniziare', pausa: 'In pausa', finito: 'Finito' };

  // giorno (1 = lunedì), data AAAA-MM-GG e minuti dalla mezzanotte, sempre in ora italiana
  function adesso() {
    var p = {}; new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Rome', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', weekday: 'short', hourCycle: 'h23' })
      .formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    return { giorno: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].indexOf(p.weekday) + 1, data: p.year + '-' + p.month + '-' + p.day, min: +p.hour * 60 + +p.minute };
  }
  function minuti(ora) { if (!ora) return null; var m = /^(\d\d):(\d\d)/.exec(ora); return m ? +m[1] * 60 + +m[2] : null; }
  function hhmm(ora) { return ora ? ora.slice(0, 5) : '--:--'; }
  function dataIt(d) { var x = d.split('-'); return new Date(+x[0], +x[1] - 1, +x[2]).toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short' }); }
  // 4.13: il voto (0-100) come 10 tacche da 10 punti, ognuna riempita per la sua parte; colore secondo il voto (4.12)
  function stelle(v) {
    if (v == null) return '';
    var h = '';
    for (var i = 0; i < 10; i++) {
      var f = Math.max(0, Math.min(1, (v - i * 10) / 10));
      h += '<span class="tc"><span class="pieno" style="width:' + Math.round(f * 100) + '%"></span></span>';
    }
    var fascia = v >= 90 ? 'oro' : v >= 80 ? 'verde' : v >= 70 ? 'giallo' : 'basso';
    return '<span class="tacche ' + fascia + '" role="img" aria-label="Voto ' + v + ' su 100" title="' + v + '/100">' + h + '</span>';
  }
  function episodi(a) {
    if (a.ep_visti == null && a.ep_totali == null) return '';
    return 'visti ' + (a.ep_visti || 0) + (a.ep_totali ? ' di ' + a.ep_totali : '');
  }
  function escono(a, t) { // esce oggi?
    if (a.stato === 'finito') return false;
    return a.uscita === 'data' ? a.data === t.data : a.stato === 'in_corso' && a.giorno === t.giorno;
  }
  function diOggi() {
    var t = adesso();
    return anime.filter(function (a) { return escono(a, t); }).sort(function (a, b) { return (minuti(a.ora) || 0) - (minuti(b.ora) || 0); });
  }

  function caricaAnime(silenzioso) {
    if (!silenzioso && !caricati.anime) stato($('an-stato'), 'lav', 'Caricamento…');
    return sb('/rest/v1/anime?select=*&order=titolo.asc').then(function (d) {
      stato($('an-stato'), '', ''); if (!cambiati('anime', d)) return;
      anime = d || []; caricati.anime = true; disegnaAnime();
    }).catch(function (e) { if (!silenzioso) stato($('an-stato'), 'err', e.message); });
  }

  function disegnaAnime() {
    var oggi = diOggi(), t = adesso();
    var n = oggi.filter(function (a) { var m = minuti(a.ora); return m == null || m > t.min; }).length;
    $('num-anime').hidden = !n; $('num-anime').textContent = n;
    [].forEach.call(document.querySelectorAll('#vista-anime [role=tab]'), function (b) { b.setAttribute('aria-selected', String(b.dataset.v === vistaA)); });
    $('an-oggi').hidden = vistaA !== 'oggi'; $('an-settimana').hidden = vistaA !== 'settimana'; $('an-elenco').hidden = vistaA !== 'elenco';
    if (vistaA === 'oggi') disegnaOggi(oggi, t);
    if (vistaA === 'settimana') disegnaSettimana(t);
    if (vistaA === 'elenco') disegnaElenco();
  }
  [].forEach.call(document.querySelectorAll('#vista-anime [role=tab]'), function (b) {
    b.onclick = function () { vistaA = b.dataset.v; mem.set('anime-vista', vistaA); disegnaAnime(); };
  });

  function quando(a, t) {
    var m = minuti(a.ora); if (m == null) return ['', ''];
    var d = m - t.min;
    if (d <= 0) return ['uscito', 'Uscito ✓'];
    var h = Math.floor(d / 60), r = d % 60;
    return [d <= 60 ? 'presto' : '', 'tra ' + (h ? h + ' h ' : '') + r + ' min'];
  }
  function disegnaOggi(oggi, t) {
    var data = new Date().toLocaleDateString('it-IT', { timeZone: 'Europe/Rome', weekday: 'long', day: 'numeric', month: 'long' });
    var h = '<h2>Oggi · <b>' + esc(data) + '</b></h2>';
    if (!oggi.length) h += '<div class="riquadro vuoto">' + (anime.length ? 'Oggi non esce niente.' : 'Non hai ancora aggiunto anime: tocca «+ Anime».') + '</div>';
    else h += '<ul class="riquadro oggi">' + oggi.map(function (a) {
      var q = quando(a, t), det = [a.piattaforma, episodi(a)].filter(Boolean).join(' · ');
      return '<li class="' + (q[0] === 'uscito' ? 'passato' : '') + '" data-id="' + a.id + '"><span class="ora">' + hhmm(a.ora) + '</span><span class="tit">' + esc(a.titolo) + '</span>' +
        '<span class="quando ' + q[0] + '">' + q[1] + '</span>' + (det ? '<span class="det">' + esc(det) + '</span>' : '') + '</li>';
    }).join('') + '</ul>';
    var prossimi = speciali(t);
    if (prossimi) h += '<p class="speciali">' + prossimi + '</p>';
    $('an-oggi').innerHTML = h;
    [].forEach.call($('an-oggi').querySelectorAll('li[data-id]'), function (li) { li.style.cursor = 'pointer'; li.onclick = function () { apriAnime(li.dataset.id); }; });
  }
  function speciali(t) {
    var s = anime.filter(function (a) { return a.uscita === 'data' && a.data && a.data > t.data && a.stato !== 'finito'; })
      .sort(function (a, b) { return a.data < b.data ? -1 : a.data > b.data ? 1 : (minuti(a.ora) || 0) - (minuti(b.ora) || 0); }).slice(0, 5);
    if (!s.length) return '';
    return 'Uscite con data in arrivo: ' + s.map(function (a) { return '<b>' + esc(dataIt(a.data)) + '</b> ' + esc(a.titolo) + (a.ora ? ' alle ' + hhmm(a.ora) : ''); }).join(' · ');
  }
  function disegnaSettimana(t) {
    var h = '<div class="settimana"><div class="giorno intest" aria-hidden="true"><h3>Giorno</h3><div class="titoli"><p><span class="t">Anime</span><span class="ep">Episodi</span><b>Ora</b></p></div></div>';
    for (var g = 1; g <= 7; g++) {
      var di = anime.filter(function (a) { return a.uscita === 'settimanale' && a.stato === 'in_corso' && a.giorno === g; })
        .sort(function (a, b) { return (minuti(a.ora) || 0) - (minuti(b.ora) || 0); });
      h += '<div class="giorno' + (g === t.giorno ? ' oggi-g' : '') + '"><h3>' + GIORNI[g - 1] + (g === t.giorno ? ' <span>· oggi</span>' : '') + '</h3><div class="titoli">' +
        (di.length ? di.map(function (a) { return '<button type="button" data-id="' + a.id + '"><span class="t">' + esc(a.titolo) + '</span><span class="ep' + (a.ep_totali == null && !a.ep_visti ? ' nulla' : '') + '">' + (a.ep_visti || 0) + ' / ' + (a.ep_totali == null ? '?' : a.ep_totali) + '</span><b>' + hhmm(a.ora) + '</b></button>'; }).join('') : '<p class="vuoto-g">–</p>') + '</div></div>';
    }
    h += '</div>';
    var prossimi = speciali(t);
    if (prossimi) h += '<p class="speciali">' + prossimi + '</p>';
    $('an-settimana').innerHTML = h;
    [].forEach.call($('an-settimana').querySelectorAll('button[data-id]'), function (b) { b.onclick = function () { apriAnime(b.dataset.id); }; });
  }
  var FILTRI = [['tutti', 'Tutti'], ['in_corso', 'In corso'], ['da_iniziare', 'Da iniziare'], ['pausa', 'In pausa'], ['finito', 'Finiti']];
  $('an-filtri').innerHTML = FILTRI.map(function (f) { return '<button type="button" data-f="' + f[0] + '">' + f[1] + '</button>'; }).join('');
  [].forEach.call($('an-filtri').querySelectorAll('button'), function (b) { b.onclick = function () { filtroA = b.dataset.f; disegnaElenco(); }; });
  $('an-cerca').oninput = function () { disegnaElenco(); };
  // 4.14: filtro (fascia di voto, anno) e ordine (nome, voto, anno, ultimo modificato), ricordati sul dispositivo
  var ORDINI = [['nome', 'Nome'], ['voto', 'Voto'], ['anno', 'Anno'], ['agg', 'Ultimo modificato']];
  var VERSO0 = { nome: 1, voto: -1, anno: -1, agg: -1 };
  var FVOTO = [['', 'Tutti'], ['oro', '90+'], ['verde', '80-89'], ['giallo', '70-79'], ['basso', 'Sotto 70'], ['senza', 'Senza voto']];
  var FANNO = [['', 'Tutti'], ['p2000', 'Prima del 2000'], ['2000', '2000-2009'], ['2010', '2010-2019'], ['2020', 'Dal 2020'], ['senza', 'Senza anno']];
  var fo = mem.get('anime-filtro2') || {}; // 4.15: chiave nuova, così l'ordine di base torna il voto
  var ordA = VERSO0[fo.ord] ? fo.ord : 'voto', versoA = fo.verso === 1 || fo.verso === -1 ? fo.verso : VERSO0[ordA], fVoto = fo.voto || '', fAnno = fo.anno || '';
  function schede(id, voci, attivo, scegli) {
    var el = $(id);
    el.innerHTML = voci.map(function (v) { return '<button type="button" data-k="' + v[0] + '" aria-pressed="' + (v[0] === attivo) + '" aria-selected="' + (v[0] === attivo) + '">' + v[1] + '</button>'; }).join('');
    [].forEach.call(el.querySelectorAll('button'), function (b) { b.onclick = function () { scegli(b.dataset.k); aggiornaFiltro(); }; });
  }
  function aggiornaFiltro() {
    mem.set('anime-filtro2', { ord: ordA, verso: versoA, voto: fVoto, anno: fAnno });
    schede('an-ordina', ORDINI, ordA, function (k) { if (k === ordA) versoA = -versoA; else { ordA = k; versoA = VERSO0[k]; } });
    schede('an-fvoto', FVOTO, fVoto, function (k) { fVoto = k; });
    schede('an-fanno', FANNO, fAnno, function (k) { fAnno = k; });
    $('an-verso').textContent = ordA === 'nome' ? (versoA > 0 ? 'A → Z' : 'Z → A') : ordA === 'agg' ? (versoA < 0 ? '↓ Più recenti' : '↑ Meno recenti') : (versoA < 0 ? '↓ Dal più alto' : '↑ Dal più basso');
    var attivo = fVoto || fAnno || ordA !== 'voto' || versoA !== -1;
    $('an-fbtn').classList.toggle('attivo', !!attivo);
    $('an-fbtn').querySelector('.pallino').hidden = !attivo;
    disegnaElenco();
  }
  function passaFiltro(a) {
    var v = a.voto, n = a.anno;
    if (fVoto && (fVoto === 'senza' ? v != null : v == null || fVoto !== (v >= 90 ? 'oro' : v >= 80 ? 'verde' : v >= 70 ? 'giallo' : 'basso'))) return false;
    if (fAnno && (fAnno === 'senza' ? n : !n || fAnno !== (n < 2000 ? 'p2000' : n < 2010 ? '2000' : n < 2020 ? '2010' : '2020'))) return false;
    return true;
  }
  function chiave(x) { // valore per l'ordine; per le serie: media dei voti, prima uscita, ultima modifica
    var st = x.a ? [x.a] : x.st;
    if (ordA === 'voto') { var vv = st.filter(function (a) { return a.voto != null; }); return vv.length ? vv.reduce(function (t, a) { return t + a.voto; }, 0) / vv.length : null; }
    if (ordA === 'anno') { var aa = st.map(function (a) { return a.anno; }).filter(Boolean); return aa.length ? Math.min.apply(null, aa) : null; }
    if (ordA === 'agg') { var tt = st.map(function (a) { return Date.parse(a.aggiornato || a.creato) || 0; }); return Math.max.apply(null, tt) || null; }
    return null;
  }
  function ordina(voci) {
    voci.forEach(function (x) { x.k = chiave(x); });
    voci.sort(function (x, y) {
      if (ordA !== 'nome') {
        if (x.k == null && y.k != null) return 1;
        if (y.k == null && x.k != null) return -1;
        if (x.k !== y.k) return (x.k - y.k) * versoA;
        return x.nome.localeCompare(y.nome, 'it');
      }
      return x.nome.localeCompare(y.nome, 'it') * versoA;
    });
  }
  $('an-verso').onclick = function () { versoA = -versoA; aggiornaFiltro(); };
  $('an-azzera').onclick = function () { ordA = 'voto'; versoA = -1; fVoto = ''; fAnno = ''; aggiornaFiltro(); };
  $('an-fbtn').onclick = function () { var ap = $('an-fpan').hidden; $('an-fpan').hidden = !ap; this.setAttribute('aria-expanded', String(ap)); };
  aggiornaFiltro();
  // 4.09: le stagioni con la stessa «serie» stanno in una riga sola che si apre al clic
  var serieAperte = {};
  function rigaAnime(a, cl, nascosta) {
    // 4.16: giorno e ora solo per quelli in corso (e la data per quelli da iniziare); per i finiti e in pausa non servono
    var usc = a.stato === 'in_corso' ? (a.uscita === 'data' ? (a.data ? dataIt(a.data) : 'data da decidere') : (a.giorno ? GIORNI[a.giorno - 1] : '')) + (a.ora ? ' ' + hhmm(a.ora) : '')
      : a.stato === 'da_iniziare' && a.uscita === 'data' && a.data ? 'dal ' + dataIt(a.data) : '';
    var det = [a.anno, usc, a.piattaforma, episodi(a)].filter(Boolean).join(' · ');
    return '<li' + (cl ? ' class="' + cl + '"' : '') + (nascosta ? ' hidden' : '') + '><span class="tit"><span class="etich ' + a.stato + '">' + STATI[a.stato] + '</span>' + esc(a.titolo) + '</span>' +
      '<span class="det">' + stelle(a.voto) + esc(det) + '</span><span class="az">' +
      '<button class="btn" type="button" data-mod="' + a.id + '">Modifica</button></span></li>';
  }
  function perAnno(a, b) { return (a.anno || 9999) - (b.anno || 9999) || a.titolo.localeCompare(b.titolo, 'it'); }
  function rigaSerie(nome, st, aperta) {
    var conta = {}; st.forEach(function (a) { conta[a.stato] = (conta[a.stato] || 0) + 1; });
    var stati = Object.keys(conta);
    var et = stati.length === 1 ? stati[0] : conta.in_corso ? 'in_corso' : conta.pausa ? 'pausa' : conta.finito ? 'finito' : 'da_iniziare';
    var anni = st.map(function (a) { return a.anno; }).filter(Boolean), v = 0, tv = 0, voti = st.filter(function (a) { return a.voto != null; });
    st.forEach(function (a) { v += a.ep_visti || 0; tv += a.ep_totali || 0; });
    var parti = [];
    if (anni.length) parti.push(Math.min.apply(null, anni) + (Math.max.apply(null, anni) > Math.min.apply(null, anni) ? '-' + Math.max.apply(null, anni) : ''));
    if (stati.length > 1) parti.push(['in_corso', 'pausa', 'finito', 'da_iniziare'].filter(function (k) { return conta[k]; }).map(function (k) { return conta[k] + ' ' + { in_corso: 'in corso', pausa: 'in pausa', finito: conta[k] > 1 ? 'finiti' : 'finito', da_iniziare: 'da iniziare' }[k]; }).join(', '));
    if (v || tv) parti.push('visti ' + v + (tv ? ' di ' + tv : ''));
    var media = voti.length ? Math.round(voti.reduce(function (x, a) { return x + a.voto; }, 0) / voti.length) : null;
    return '<li class="gruppo" data-serie="' + esc(nome) + '"><span class="tit"><span class="etich ' + et + '">' + STATI[et] + '</span>' +
      '<button type="button" class="apri-s" aria-expanded="' + aperta + '"><span class="freccia" aria-hidden="true"></span>' + esc(nome) + '</button></span>' +
      '<span class="det">' + stelle(media) + esc(parti.join(' · ')) + '</span><span class="az"></span></li>';
  }
  function disegnaElenco() {
    [].forEach.call($('an-filtri').querySelectorAll('button'), function (b) { b.setAttribute('aria-selected', String(b.dataset.f === filtroA)); });
    var q = $('an-cerca').value.trim().toLowerCase();
    var l = anime.filter(function (a) { return (filtroA === 'tutti' || a.stato === filtroA) && passaFiltro(a) && (!q || a.titolo.toLowerCase().indexOf(q) >= 0 || (a.serie || '').toLowerCase().indexOf(q) >= 0); });
    if (!l.length) { $('an-lista').innerHTML = '<li class="vuoto">' + (anime.length ? 'Nessun anime qui.' : 'Non hai ancora aggiunto anime: tocca «+ Anime».') + '</li>'; return; }
    // raggruppa: una serie con almeno due stagioni nell'elenco diventa una riga sola
    var gruppi = {}, voci = [];
    l.forEach(function (a) { var k = a.serie && a.serie.trim(); if (k) (gruppi[k] = gruppi[k] || []).push(a); });
    l.forEach(function (a) {
      var k = a.serie && a.serie.trim();
      if (k && gruppi[k].length > 1) { if (gruppi[k].vista) return; gruppi[k].vista = true; voci.push({ nome: k, st: gruppi[k].sort(perAnno) }); }
      else voci.push({ nome: a.titolo, a: a });
    });
    ordina(voci);
    $('an-lista').innerHTML = voci.map(function (x) {
      if (x.a) return rigaAnime(x.a);
      var ap = !!(q || serieAperte[x.nome]);
      return rigaSerie(x.nome, x.st, ap) + x.st.map(function (a) { return rigaAnime(a, 'stag', !ap); }).join('');
    }).join('');
    [].forEach.call($('an-lista').querySelectorAll('[data-mod]'), function (b) { b.onclick = function () { apriAnime(b.dataset.mod); }; });
    [].forEach.call($('an-lista').querySelectorAll('li.gruppo'), function (li) {
      li.onclick = function () {
        var b = li.querySelector('.apri-s'), ap = b.getAttribute('aria-expanded') !== 'true';
        b.setAttribute('aria-expanded', String(ap)); serieAperte[li.dataset.serie] = ap;
        for (var n = li.nextElementSibling; n && n.classList.contains('stag'); n = n.nextElementSibling) n.hidden = !ap;
      };
    });
  }
  // il conto alla rovescia si aggiorna da solo
  setInterval(function () { if (dentro && caricati.anime) disegnaAnimeSeServe(); }, 30000);
  function disegnaAnimeSeServe() { if (!$('d-anime').open && document.activeElement !== $('an-cerca')) disegnaAnime(); }

  /* scheda di un anime */
  var dA = $('d-anime'), aperto = null;
  function campiUscita() { var d = $('an-uscita').value === 'data'; $('an-campo-data').hidden = !d; $('an-campo-giorno').hidden = d; }
  $('an-uscita').onchange = campiUscita;
  function apriAnime(id) {
    aperto = id ? anime.filter(function (a) { return a.id === id; })[0] : null;
    var a = aperto || { stato: 'in_corso', uscita: 'settimanale', giorno: adesso().giorno };
    $('an-t').textContent = aperto ? aperto.titolo : 'Nuovo anime';
    $('an-titolo').value = a.titolo || ''; $('an-serie').value = a.serie || '';
    $('an-serie-l').innerHTML = Object.keys(anime.reduce(function (o, x) { if (x.serie) o[x.serie] = 1; return o; }, {})).sort().map(function (k) { return '<option value="' + esc(k) + '">'; }).join('');
    $('an-stato-s').value = a.stato; $('an-uscita').value = a.uscita;
    $('an-giorno').value = String(a.giorno || 1); $('an-data').value = a.data || ''; $('an-ora').value = a.ora ? a.ora.slice(0, 5) : '';
    $('an-visti').value = a.ep_visti == null ? '' : a.ep_visti; $('an-totali').value = a.ep_totali == null ? '' : a.ep_totali;
    $('an-anno').value = a.anno || ''; $('an-voto').value = a.voto == null ? '' : a.voto; stelleVoto(); $('an-dove').value = a.piattaforma || ''; $('an-note').value = a.note || ''; $('an-err').textContent = '';
    campiUscita();
    $('an-elimina').hidden = !aperto;
    if (aperto) dueTocchi($('an-elimina'), function () {
      sb('/rest/v1/anime?id=eq.' + aperto.id, 'DELETE').then(function () {
        anime = anime.filter(function (x) { return x !== aperto; }); dA.close(); disegnaAnime(); stato($('an-stato'), 'ok', 'Eliminato');
      }).catch(function (e) { $('an-err').textContent = e.message; });
    });
    dA.showModal(); if (!aperto) $('an-titolo').focus();
  }
  function stelleVoto() { var v = String($('an-voto').value).trim(); $('an-stelle').innerHTML = v === '' ? '' : stelle(Math.max(0, Math.min(100, parseInt(v, 10) || 0))); }
  $('an-voto').oninput = stelleVoto;
  $('an-nuovo').onclick = function () { apriAnime(null); };
  $('an-annulla').onclick = function () { dA.close(); };
  function numero(v) { v = String(v).trim(); return v === '' ? null : Math.max(0, Math.min(9999, parseInt(v, 10) || 0)); }
  $('f-anime').onsubmit = function (e) {
    e.preventDefault();
    var o = {
      titolo: $('an-titolo').value.trim(), serie: $('an-serie').value.trim() || null, stato: $('an-stato-s').value, uscita: $('an-uscita').value,
      giorno: +$('an-giorno').value, data: $('an-data').value || null, ora: $('an-ora').value || null,
      ep_visti: numero($('an-visti').value), ep_totali: numero($('an-totali').value),
      anno: numero($('an-anno').value), voto: numero($('an-voto').value), piattaforma: $('an-dove').value.trim() || null, note: $('an-note').value.trim() || null
    };
    if (!o.titolo) { $('an-err').textContent = 'Scrivi il titolo'; $('an-titolo').focus(); return; }
    if (o.anno !== null && (o.anno < 1900 || o.anno > 2100)) { $('an-err').textContent = 'Scrivi l\'anno con quattro cifre, es. 2023'; $('an-anno').focus(); return; }
    if (o.voto !== null && o.voto > 100) { $('an-err').textContent = 'Il voto va da 0 a 100'; $('an-voto').focus(); return; }
    if (o.uscita === 'data' && !o.data) { $('an-err').textContent = 'Scegli la data'; $('an-data').focus(); return; }
    if (o.uscita === 'data') o.giorno = null; else o.data = null;
    $('an-salva').disabled = true;
    var fatto = aperto
      ? sb('/rest/v1/anime?id=eq.' + aperto.id, 'PATCH', Object.assign(o, { aggiornato: new Date().toISOString() }), { Prefer: 'return=representation' })
      : sb('/rest/v1/anime', 'POST', o, { Prefer: 'return=representation' });
    fatto.then(function (d) {
      var r = d && d[0]; if (!r) throw new Error('Non salvato, riprova');
      if (aperto) Object.assign(aperto, r); else anime.push(r);
      anime.sort(function (a, b) { return a.titolo.localeCompare(b.titolo, 'it'); });
      dA.close(); disegnaAnime(); stato($('an-stato'), 'ok', 'Salvato');
    }).catch(function (er) { $('an-err').textContent = er.message; })
      .then(function () { $('an-salva').disabled = false; });
  };

  /* ==================== PREFERITI ==================== */
  // 4.64: i preferiti si dividono in categorie (gruppi con un titolo, uno sotto l'altro); quelli senza categoria vanno in «Altro», in fondo
  var pref = [], cartelle = [], categorie = [], aperta = null, sortable = [];
  function caricaPreferiti() {
    if (!caricati.pref) stato($('pr-stato'), 'lav', 'Caricamento…');
    return Promise.all([sb('/rest/v1/preferiti?select=*&order=ordine.asc,nome.asc'), sb('/rest/v1/cartelle?select=*&order=ordine.asc,nome.asc'), sb('/rest/v1/categorie?select=*&order=ordine.asc,nome.asc')])
      .then(function (r) { stato($('pr-stato'), '', ''); if (!cambiati('pref', r)) return; pref = r[0] || []; cartelle = r[1] || []; categorie = r[2] || []; caricati.pref = true; disegnaPref(); })
      .catch(function (e) { stato($('pr-stato'), 'err', e.message); });
  }
  function host(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } }
  // icone vere dei lavori di Mark (le pagine su github.io e sul Mac non hanno un'icona che Google conosca)
  var ICONE = [[/github\.io\/olimp|\/Sites\/olimp\//i, 'olimp.svg'], [/github\.io\/rainink|\/Sites\/rainInk\//i, 'rainink.svg'],
    [/\/Sites\/nemesiWeb(-film)?\/|^https?:\/\/(www\.)?nemesiweb\.it/i, '../logo/icona.svg'], [/\/excel\//i, 'excel.svg'], [/\/metalgear\//i, 'metalgear.svg'],
    [/\/radente\//i, 'radente.svg'], [/\/turni\//i, 'turni.png'], [/\/word\//i, 'word.svg?v=2'], [/flow\.google\.com|labs\.google\/fx\/tools\/flow/i, 'flow.png'],
    [/streaming-?community/i, 'streamingcommunity.svg'], [/fctv33/i, 'fctv33.svg']]; // 4.74: Google non ha le loro icone (il dominio cambia spesso)
  function icona(p) { // icona del sito (dal servizio di Google); se non arriva, l'iniziale
    var h = host(p.url), iniz = esc(p.nome.charAt(0).toUpperCase()).replace(/'/g, '');
    var mia = ICONE.filter(function (x) { return x[0].test(p.url); })[0];
    var src = mia ? 'images/preferiti/' + mia[1] : /^(localhost|127\.0\.0\.1)$/.test(h) ? '' : 'https://www.google.com/s2/favicons?domain=' + encodeURIComponent(h) + '&sz=128';
    if (!src) return '<span class="ico-l" aria-hidden="true">' + iniz + '</span>';
    return '<img class="ico" draggable="false" src="' + src + '" alt="" loading="lazy" referrerpolicy="no-referrer" data-iniz="' + iniz + '">';
  }
  // icona che non arriva → l'iniziale (4.05: niente onerror scritto nell'HTML, le regole della pagina lo vietano)
  document.addEventListener('error', function (e) {
    var im = e.target;
    if (!im || im.tagName !== 'IMG' || !im.classList.contains('ico') || !im.dataset.iniz) return;
    var s = document.createElement('span'); s.className = 'ico-l'; s.setAttribute('aria-hidden', 'true'); s.textContent = im.dataset.iniz;
    im.replaceWith(s);
  }, true);
  // 3.97: solo indirizzi web (il database accetta già solo http e https)
  function linkA(p) { var u = /^https?:\/\//i.test(p.url) ? p.url : '#'; return '<a href="' + esc(u) + '" data-id="' + p.id + '" draggable="false" target="_blank" rel="noopener noreferrer" title="' + esc(p.url) + '">' + icona(p) + '<span>' + esc(p.nome) + '</span></a>'; }
  function quadroCart(c) { return '<button class="cart" type="button" data-c="' + c.id + '" aria-expanded="false"><span class="ico-l cartella" aria-hidden="true"><svg viewBox="0 0 24 24" width="60%" height="60%" fill="currentColor"><path d="M3 6.5A2.5 2.5 0 0 1 5.5 4h3.6c.7 0 1.3.3 1.8.8L12.2 6h6.3A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/></svg></span><span>' + esc(c.nome) + '</span></button>'; }
  // categoria di un link o di una cartella ('' = «Altro», anche se la sua categoria non c'è più)
  function catDi(x) { return x.categoria_id && categorie.some(function (c) { return c.id === x.categoria_id; }) ? x.categoria_id : ''; }
  function perOrdine(a, b) { return a.ordine - b.ordine; }

  // tutte le categorie hanno lo stesso numero di colonne, così i quadrati sono uguali e allineati
  function colonne() {
    var b = $('pr-barra'), W = b.clientWidth - 28, gap = W < 560 ? 8 : 12, min = W < 560 ? 72 : 92;
    if (W > 0) b.style.setProperty('--col', Math.max(2, Math.floor((W + gap) / (min + gap))));
  }
  window.addEventListener('resize', function () { if (!$('vista-preferiti').hidden) colonne(); });

  var modifica = false, trascinato = false; // 4.03: in modifica i quadrati si trascinano col mouse (o col dito)
  $('pr-modifica').onclick = function () {
    modifica = !modifica; chiudiTendina();
    this.setAttribute('aria-pressed', String(modifica)); this.textContent = modifica ? 'Fatto' : '✎ Modifica';
    $('pr-aiuto').hidden = !modifica;
    disegnaPref();
  };
  $('pr-barra').addEventListener('click', function (e) { // in modifica il tocco apre la scheda invece del sito
    if (!modifica) return;
    if (trascinato) { e.preventDefault(); e.stopPropagation(); return; } // fine di un trascinamento: niente scheda
    var k = e.target.closest('.cat-mod'); if (k) { e.preventDefault(); e.stopPropagation(); apriCategoria(k.dataset.cat); return; }
    var a = e.target.closest('a[data-id]'); if (!a) return;
    e.preventDefault(); e.stopPropagation(); chiudiTendina(); apriPref(a.dataset.id);
  }, true);

  function disegnaPref() {
    var b = $('pr-barra');
    chiudiTendina();
    sortable.forEach(function (s) { s.destroy(); }); sortable = [];
    b.classList.toggle('in-modifica', modifica);
    if (!pref.length && !cartelle.length && !categorie.length) { $('pr-filtri').hidden = true; b.innerHTML = '<span class="vuoto">Nessun link: tocca «+ Link» per aggiungere il primo.</span>'; return; }
    var gruppi = categorie.slice().sort(perOrdine).concat([{ id: '', nome: 'Altro' }]);
    disegnaFiltri(gruppi);
    b.innerHTML = gruppi.map(function (g) {
      var dentro = pref.filter(function (p) { return !p.cartella_id && catDi(p) === g.id; })
        .concat(cartelle.filter(function (c) { return catDi(c) === g.id; })).sort(perOrdine);
      if (!g.id && !dentro.length && !modifica) return ''; // «Altro» vuoto si vede solo in modifica, per trascinarci dentro
      var titolo = '<h2 class="titolo-cat"><span>' + esc(g.nome) + '</span>' +
        (g.id ? '<button class="cat-mod" type="button" data-cat="' + g.id + '" aria-label="Modifica la categoria ' + esc(g.nome) + '">✎</button>' : '') + '</h2>';
      return '<section class="gruppo-pref" data-cat="' + g.id + '"' + (nascosta(g.id) ? ' hidden' : '') + '>' + titolo + '<div class="barra-pref">' +
        (dentro.length ? dentro.map(function (x) { return x.url ? linkA(x) : quadroCart(x); }).join('') : '<span class="vuoto niente">Vuota</span>') + '</div></section>';
    }).join('');
    [].forEach.call(b.querySelectorAll('.cart'), function (btn) { btn.onclick = function (e) { e.stopPropagation(); if (modifica) apriCart(btn.dataset.c); else apriTendina(btn); }; });
    colonne();
    if (!modifica || !window.Sortable) return;
    var opz = { group: 'pref', draggable: 'a[data-id],.cart', filter: '.tendina', preventOnFilter: false, ignore: '.niente', forceFallback: true, fallbackTolerance: 4, animation: 150,
      ghostClass: 'sortable-ghost', chosenClass: 'sortable-chosen', fallbackClass: 'sortable-drag',
      onStart: function () { trascinato = true; chiudiTendina(); },
      onEnd: function () { setTimeout(function () { trascinato = false; }, 60); riordina(); } };
    [].forEach.call(b.querySelectorAll('.barra-pref'), function (g) { sortable.push(window.Sortable.create(g, opz)); });
    // anche le categorie si spostano, prendendole dal titolo («Altro» resta in fondo)
    sortable.push(window.Sortable.create(b, { draggable: '.gruppo-pref:not([data-cat=""])', handle: '.titolo-cat', filter: '.cat-mod', preventOnFilter: false,
      forceFallback: true, fallbackTolerance: 4, animation: 150, ghostClass: 'sortable-ghost', fallbackClass: 'sortable-drag',
      onStart: function () { trascinato = true; }, onEnd: function () { setTimeout(function () { trascinato = false; }, 60); riordina(); } }));
  }

  // 4.68: filtro in alto come quello delle Note, ma con più categorie insieme; nessuna scelta = Tutte. Ricordato nel browser
  var filtroP = mem.get('filtro-pref2') || [];
  function nascosta(id) { return filtroP.length && filtroP.indexOf(id || 'altro') < 0; }
  function disegnaFiltri(gruppi) {
    var f = $('pr-filtri');
    var visibili = gruppi.filter(function (g) { return g.id || pref.concat(cartelle).some(function (x) { return !x.cartella_id && !catDi(x); }); });
    filtroP = filtroP.filter(function (k) { return visibili.some(function (g) { return (g.id || 'altro') === k; }); }); // categorie sparite
    f.hidden = visibili.length < 2;
    f.innerHTML = '<button type="button" class="tab" data-f="" aria-pressed="' + !filtroP.length + '">Tutte</button>' + visibili.map(function (g) {
      var k = g.id || 'altro';
      return '<button type="button" class="tab" data-f="' + k + '" aria-pressed="' + (filtroP.indexOf(k) >= 0) + '">' + esc(g.nome) + '</button>';
    }).join('');
  }
  $('pr-filtri').addEventListener('click', function (e) {
    var bt = e.target.closest('.tab'); if (!bt) return;
    var k = bt.dataset.f;
    filtroP = !k ? [] : filtroP.indexOf(k) >= 0 ? filtroP.filter(function (x) { return x !== k; }) : filtroP.concat([k]);
    mem.set('filtro-pref2', filtroP);
    disegnaPref();
  });

  var tendina = null;
  function chiudiTendina() { if (tendina) { tendina.btn.setAttribute('aria-expanded', 'false'); tendina.el.remove(); tendina = null; } }
  function apriTendina(btn) {
    var stessa = tendina && tendina.btn === btn; chiudiTendina(); if (stessa) return;
    var dentro = pref.filter(function (p) { return p.cartella_id === btn.dataset.c; });
    var el = document.createElement('div'); el.className = 'tendina';
    el.innerHTML = dentro.length ? dentro.map(function (p) { return linkA(p); }).join('') : '<div class="vuoto">Cartella vuota</div>';
    var barra = btn.parentNode; barra.appendChild(el);
    var x = btn.offsetLeft, max = barra.clientWidth - el.offsetWidth - 6;
    el.style.left = Math.max(6, Math.min(x, max)) + 'px'; el.style.top = (btn.offsetTop + btn.offsetHeight + 4) + 'px';
    btn.setAttribute('aria-expanded', 'true'); tendina = { btn: btn, el: el };
  }
  document.addEventListener('click', function (e) { if (tendina && !e.target.closest('.tendina')) chiudiTendina(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') chiudiTendina(); });

  // link e cartelle condividono la stessa numerazione (come la barra di Chrome): una cartella viene subito prima dei suoi link
  function maxOrdine() { return pref.concat(cartelle).reduce(function (m, x) { return Math.max(m, x.ordine + 1); }, 0); }
  function riordina() { // ordine e categoria dei quadrati trascinati; i link di una cartella la seguono, nel loro ordine
    var cambiP = [], cambiC = [], cambiK = [], n = 0;
    function metti(x, lista, cat) {
      var giu = x.ordine !== n || (cat !== undefined && (x.categoria_id || null) !== cat);
      x.ordine = n; if (cat !== undefined) x.categoria_id = cat;
      if (giu) lista.push(x); n++;
    }
    [].forEach.call($('pr-barra').querySelectorAll('.gruppo-pref'), function (sez, i) {
      var cat = sez.dataset.cat || null;
      if (cat) { var k = categorie.filter(function (c) { return c.id === cat; })[0]; if (k && k.ordine !== i) { k.ordine = i; cambiK.push(k); } }
      [].forEach.call(sez.querySelectorAll('.barra-pref>a[data-id],.barra-pref>.cart'), function (el) {
        if (el.dataset.c) {
          var c = cartelle.filter(function (x) { return x.id === el.dataset.c; })[0]; if (!c) return;
          metti(c, cambiC, cat);
          pref.filter(function (p) { return p.cartella_id === c.id; }).sort(perOrdine).forEach(function (p) { metti(p, cambiP); });
        } else { var p = pref.filter(function (x) { return x.id === el.dataset.id; })[0]; if (p) metti(p, cambiP, cat); }
      });
    });
    pref.filter(function (p) { return p.cartella_id && !cartelle.some(function (c) { return c.id === p.cartella_id; }); }).forEach(function (p) { metti(p, cambiP); });
    pref.sort(perOrdine); cartelle.sort(perOrdine); categorie.sort(perOrdine);
    disegnaPref();
    if (!cambiP.length && !cambiC.length && !cambiK.length) return;
    stato($('pr-stato'), 'lav', 'Salvo l\'ordine…');
    function salva(tab, x, o) { return sb('/rest/v1/' + tab + '?id=eq.' + x.id, 'PATCH', o, { Prefer: 'return=minimal' }); }
    Promise.all(cambiP.map(function (p) { return salva('preferiti', p, { ordine: p.ordine, categoria_id: p.categoria_id || null }); })
      .concat(cambiC.map(function (c) { return salva('cartelle', c, { ordine: c.ordine, categoria_id: c.categoria_id || null }); }))
      .concat(cambiK.map(function (k) { return salva('categorie', k, { ordine: k.ordine }); })))
      .then(function () { stato($('pr-stato'), 'ok', 'Ordine salvato'); })
      .catch(function (e) { stato($('pr-stato'), 'err', e.message); caricaPreferiti(); });
  }

  // menu «Categoria» delle schede di link e cartelle
  function sceltaCat(sel, val) {
    sel.innerHTML = categorie.slice().sort(perOrdine).map(function (c) { return '<option value="' + c.id + '">' + esc(c.nome) + '</option>'; }).join('') + '<option value="">Altro</option>';
    sel.value = val || '';
  }

  /* scheda di un link */
  var dP = $('d-pref'), apertoP = null, nomeAuto = true;
  function sistemaUrl(u) { u = u.trim(); if (u && !/^[a-z][a-z0-9+.-]*:/i.test(u)) u = 'https://' + u; return u; }
  function nomeDa(u) { var h = host(sistemaUrl(u)).split('.'); return h.length > 1 ? h[h.length - 2].charAt(0).toUpperCase() + h[h.length - 2].slice(1) : h[0]; }
  $('pr-url').oninput = function () { if (nomeAuto) $('pr-nome').value = this.value.trim() ? nomeDa(this.value) : ''; };
  $('pr-nome').oninput = function () { nomeAuto = !this.value.trim(); };
  function apriPref(id) {
    apertoP = id ? pref.filter(function (p) { return p.id === id; })[0] : null;
    $('pr-t').textContent = apertoP ? 'Modifica link' : 'Nuovo link';
    $('pr-url').value = apertoP ? apertoP.url : ''; $('pr-nome').value = apertoP ? apertoP.nome : ''; nomeAuto = !apertoP;
    sceltaCat($('pr-categ'), apertoP ? catDi(apertoP) : '');
    $('pr-cart').innerHTML = '<option value="">Nessuna</option>' + cartelle.map(function (c) { return '<option value="' + c.id + '">' + esc(c.nome) + '</option>'; }).join('');
    $('pr-cart').value = apertoP && apertoP.cartella_id || '';
    $('pr-err').textContent = ''; $('pr-elimina').hidden = !apertoP;
    if (apertoP) dueTocchi($('pr-elimina'), function () {
      sb('/rest/v1/preferiti?id=eq.' + apertoP.id, 'DELETE').then(function () {
        pref = pref.filter(function (p) { return p !== apertoP; }); dP.close(); disegnaPref(); stato($('pr-stato'), 'ok', 'Link eliminato');
      }).catch(function (e) { $('pr-err').textContent = e.message; });
    });
    dP.showModal(); $('pr-url').focus();
  }
  $('pr-nuovo').onclick = function () { apriPref(null); };
  $('pr-annulla').onclick = function () { dP.close(); };
  $('f-pref').onsubmit = function (e) {
    e.preventDefault();
    var url = sistemaUrl($('pr-url').value), nome = $('pr-nome').value.trim();
    if (!/^https?:\/\/[^\s<>"']+\.[^\s<>"']+/i.test(url)) { $('pr-err').textContent = 'L\'indirizzo non sembra giusto: scrivilo come https://www.sito.it'; $('pr-url').focus(); return; }
    if (!nome) { $('pr-err').textContent = 'Scrivi un nome'; $('pr-nome').focus(); return; }
    var o = { url: url, nome: nome, cartella_id: $('pr-cart').value || null, categoria_id: $('pr-categ').value || null };
    if (!apertoP || (apertoP.categoria_id || null) !== o.categoria_id) o.ordine = maxOrdine(); // in una categoria nuova va in fondo
    var fatto = salvando(this, apertoP ? sb('/rest/v1/preferiti?id=eq.' + apertoP.id, 'PATCH', o, { Prefer: 'return=representation' }) : sb('/rest/v1/preferiti', 'POST', o, { Prefer: 'return=representation' }));
    fatto.then(function (d) {
      var r = d && d[0]; if (!r) throw new Error('Non salvato, riprova');
      if (apertoP) Object.assign(apertoP, r); else pref.push(r);
      dP.close(); disegnaPref(); stato($('pr-stato'), 'ok', 'Salvato');
    }).catch(function (er) { $('pr-err').textContent = er.message; });
  };

  /* scheda di una cartella */
  var dC = $('d-cart'), apertaC = null;
  function apriCart(id) {
    apertaC = id ? cartelle.filter(function (c) { return c.id === id; })[0] : null;
    $('ca-t').textContent = apertaC ? 'Cartella «' + apertaC.nome + '»' : 'Nuova cartella';
    $('ca-nome').value = apertaC ? apertaC.nome : ''; $('ca-err').textContent = '';
    sceltaCat($('ca-categ'), apertaC ? catDi(apertaC) : '');
    $('ca-elimina').hidden = $('ca-nota').hidden = !apertaC;
    if (apertaC) dueTocchi($('ca-elimina'), function () {
      sb('/rest/v1/cartelle?id=eq.' + apertaC.id, 'DELETE').then(function () {
        cartelle = cartelle.filter(function (c) { return c !== apertaC; });
        pref.forEach(function (p) { if (p.cartella_id === apertaC.id) p.cartella_id = null; });
        dC.close(); disegnaPref(); stato($('pr-stato'), 'ok', 'Cartella eliminata');
      }).catch(function (e) { $('ca-err').textContent = e.message; });
    });
    dC.showModal(); $('ca-nome').focus();
  }
  $('pr-nuova-cart').onclick = function () { apriCart(null); };
  $('ca-annulla').onclick = function () { dC.close(); };
  $('f-cart').onsubmit = function (e) {
    e.preventDefault();
    var nome = $('ca-nome').value.trim();
    if (!nome) { $('ca-err').textContent = 'Scrivi un nome'; $('ca-nome').focus(); return; }
    var o = { nome: nome, categoria_id: $('ca-categ').value || null };
    if (!apertaC || (apertaC.categoria_id || null) !== o.categoria_id) o.ordine = maxOrdine();
    var fatto = salvando(this, apertaC ? sb('/rest/v1/cartelle?id=eq.' + apertaC.id, 'PATCH', o, { Prefer: 'return=representation' }) : sb('/rest/v1/cartelle', 'POST', o, { Prefer: 'return=representation' }));
    fatto.then(function (d) {
      var r = d && d[0]; if (!r) throw new Error('Non salvato, riprova');
      if (apertaC) Object.assign(apertaC, r); else cartelle.push(r);
      dC.close(); disegnaPref(); stato($('pr-stato'), 'ok', 'Salvato');
    }).catch(function (er) { $('ca-err').textContent = er.message; });
  };

  /* scheda di una categoria (4.64) */
  var dK = $('d-categ'), apertaK = null;
  function apriCategoria(id) {
    apertaK = id ? categorie.filter(function (c) { return c.id === id; })[0] : null;
    $('ct-t').textContent = apertaK ? 'Categoria «' + apertaK.nome + '»' : 'Nuova categoria';
    $('ct-nome').value = apertaK ? apertaK.nome : ''; $('ct-err').textContent = '';
    $('ct-elimina').hidden = $('ct-nota').hidden = !apertaK;
    if (apertaK) dueTocchi($('ct-elimina'), function () {
      sb('/rest/v1/categorie?id=eq.' + apertaK.id, 'DELETE').then(function () {
        categorie = categorie.filter(function (c) { return c !== apertaK; });
        pref.concat(cartelle).forEach(function (x) { if (x.categoria_id === apertaK.id) x.categoria_id = null; });
        dK.close(); disegnaPref(); stato($('pr-stato'), 'ok', 'Categoria eliminata');
      }).catch(function (e) { $('ct-err').textContent = e.message; });
    });
    dK.showModal(); $('ct-nome').focus();
  }
  $('pr-nuova-categ').onclick = function () { apriCategoria(null); };
  $('ct-annulla').onclick = function () { dK.close(); };
  $('f-categ').onsubmit = function (e) {
    e.preventDefault();
    var nome = $('ct-nome').value.trim();
    if (!nome) { $('ct-err').textContent = 'Scrivi un nome'; $('ct-nome').focus(); return; }
    var o = { nome: nome };
    if (!apertaK) o.ordine = categorie.reduce(function (m, c) { return Math.max(m, c.ordine + 1); }, 0);
    var fatto = salvando(this, apertaK ? sb('/rest/v1/categorie?id=eq.' + apertaK.id, 'PATCH', o, { Prefer: 'return=representation' }) : sb('/rest/v1/categorie', 'POST', o, { Prefer: 'return=representation' }));
    fatto.then(function (d) {
      var r = d && d[0]; if (!r) throw new Error('Non salvato, riprova');
      if (apertaK) Object.assign(apertaK, r); else categorie.push(r);
      dK.close(); disegnaPref(); stato($('pr-stato'), 'ok', 'Salvato');
    }).catch(function (er) { $('ct-err').textContent = er.message; });
  };

  /* ==================== NOTE (3.95) ==================== */
  var note = [], apertaN = null;
  function ordinaNote() { note.sort(function (a, b) { return (b.fissata - a.fissata) || (a.aggiornato < b.aggiornato ? 1 : a.aggiornato > b.aggiornato ? -1 : 0); }); }
  function caricaNote(silenzioso) {
    if (!silenzioso && !caricati.note) stato($('no-stato'), 'lav', 'Caricamento…');
    return sb('/rest/v1/note?select=*&order=aggiornato.desc').then(function (d) {
      stato($('no-stato'), '', ''); if (!cambiati('note', d)) return;
      note = d || []; ordinaNote(); caricati.note = true; disegnaNote();
    }).catch(function (e) { if (!silenzioso) stato($('no-stato'), 'err', e.message); });
  }
  function quandoN(t) {
    var d = new Date(t), oggi = new Date(), ieri = new Date(Date.now() - 864e5), z = { timeZone: 'Europe/Rome' };
    function g(x) { return x.toLocaleDateString('it-IT', z); }
    var ora = d.toLocaleTimeString('it-IT', { timeZone: 'Europe/Rome', hour: '2-digit', minute: '2-digit' });
    if (g(d) === g(oggi)) return 'oggi alle ' + ora;
    if (g(d) === g(ieri)) return 'ieri alle ' + ora;
    return d.toLocaleDateString('it-IT', { timeZone: 'Europe/Rome', day: 'numeric', month: 'short', year: d.getFullYear() === oggi.getFullYear() ? undefined : 'numeric' });
  }
  function evidenzia(t, q) { // parola cercata evidenziata (si cerca nel testo vero, poi si mette in sicurezza a pezzi)
    if (!q) return esc(t);
    var tl = t.toLowerCase(), ql = q.toLowerCase(), h = '', i = 0, j;
    while ((j = tl.indexOf(ql, i)) >= 0) { h += esc(t.slice(i, j)) + '<mark>' + esc(t.slice(j, j + q.length)) + '</mark>'; i = j + q.length; }
    return h + esc(t.slice(i));
  }
  function disegnaNote() {
    $('blocco-note').hidden = !mostra('note');
    var q = $('no-cerca').value.trim(), ql = q.toLowerCase();
    var l = note.filter(function (n) { return !ql || ((n.titolo || '') + '\n' + n.testo).toLowerCase().indexOf(ql) >= 0; });
    if (!l.length) { $('no-lista').innerHTML = '<div class="vuoto">' + (note.length ? 'Nessuna nota con «' + esc(q) + '».' : 'Non hai ancora note: tocca «+ Nota» per scrivere la prima.') + '</div>'; return; }
    $('no-lista').innerHTML = l.map(function (n) {
      return '<button type="button" class="nota' + (n.fissata ? ' fissata' : '') + '" data-id="' + n.id + '">' +
        (n.titolo ? '<b>' + evidenzia(n.titolo, q) + '</b>' : '') + (n.testo ? '<span class="tx">' + evidenzia(n.testo, q) + '</span>' : '') +
        '<small>' + (n.fissata ? 'In cima · ' : '') + esc(quandoN(n.aggiornato)) + '</small></button>';
    }).join('');
    [].forEach.call($('no-lista').querySelectorAll('.nota'), function (b) { b.onclick = function () { apriNota(b.dataset.id); }; });
  }
  $('no-cerca').oninput = disegnaNote;

  var dN = $('d-nota');
  function apriNota(id) {
    apertaN = id ? note.filter(function (n) { return n.id === id; })[0] : null;
    $('no-t').textContent = apertaN ? (apertaN.titolo || 'Nota') : 'Nuova nota';
    $('no-titolo').value = apertaN && apertaN.titolo || ''; $('no-testo').value = apertaN ? apertaN.testo : '';
    $('no-fissa').checked = !!(apertaN && apertaN.fissata); $('no-err').textContent = '';
    $('no-quando').hidden = !apertaN;
    if (apertaN) $('no-quando').textContent = 'Scritta ' + quandoN(apertaN.creato) + (apertaN.aggiornato !== apertaN.creato ? ', cambiata ' + quandoN(apertaN.aggiornato) : '');
    $('no-elimina').hidden = !apertaN;
    if (apertaN) dueTocchi($('no-elimina'), function () {
      sb('/rest/v1/note?id=eq.' + apertaN.id, 'DELETE').then(function () {
        note = note.filter(function (n) { return n !== apertaN; }); dN.close(); disegnaNote(); stato($('no-stato'), 'ok', 'Nota eliminata');
      }).catch(function (e) { $('no-err').textContent = e.message; });
    });
    dN.showModal(); (apertaN ? $('no-testo') : $('no-titolo')).focus();
  }
  $('no-nuova').onclick = function () { apriNota(null); };
  $('no-annulla').onclick = function () { dN.close(); };
  $('no-testo').addEventListener('keydown', function (e) { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); $('f-nota').requestSubmit(); } });
  $('f-nota').onsubmit = function (e) {
    e.preventDefault();
    var o = { titolo: $('no-titolo').value.trim() || null, testo: $('no-testo').value.replace(/\s+$/, ''), fissata: $('no-fissa').checked };
    if (!o.titolo && !o.testo.trim()) { $('no-err').textContent = 'Scrivi qualcosa nella nota'; $('no-testo').focus(); return; }
    if (apertaN && o.titolo === apertaN.titolo && o.testo === apertaN.testo && o.fissata === apertaN.fissata) { dN.close(); return; }
    $('no-salva').disabled = true;
    var fatto = apertaN
      ? sb('/rest/v1/note?id=eq.' + apertaN.id, 'PATCH', Object.assign(o, { aggiornato: new Date().toISOString() }), { Prefer: 'return=representation' })
      : sb('/rest/v1/note', 'POST', o, { Prefer: 'return=representation' });
    fatto.then(function (d) {
      var r = d && d[0]; if (!r) throw new Error('Non salvata, riprova');
      if (apertaN) Object.assign(apertaN, r); else note.push(r);
      ordinaNote(); dN.close(); disegnaNote(); stato($('no-stato'), 'ok', 'Salvata');
    }).catch(function (er) { $('no-err').textContent = er.message; })
      .then(function () { $('no-salva').disabled = false; });
  };

  /* ==================== PROGETTI (4.56) ====================
     Note di progetto nella sezione Note: per ogni lavoro gruppo (sito, app, gioco), repo GitHub, online/deploy,
     database e altri servizi. Tabella progetti su Supabase; una tabella per gruppo, filtro Tutti/Siti/App/Giochi. */
  var progetti = [], apertoPg = null, gruppoP = 'sito';

  /* 4.57: un filtro solo per tutta la sezione. 4.72: scelta multipla. 4.75: la sezione si chiama Info,
     una scelta sola (Note, Siti, App, Giochi, Accessi, API token), niente «Tutto», di base Note. Ricordato nel browser. */
  var CHIAVI_N = ['note', 'sito', 'app', 'gioco', 'accessi', 'token'];
  var filtroN = mem.get('filtro-info'); if (CHIAVI_N.indexOf(filtroN) < 0) filtroN = 'note';
  function gruppiScelti() { return /^(sito|app|gioco)$/.test(filtroN) ? [filtroN] : []; }
  function mostra(b) {
    if (b === 'progetti') return gruppiScelti().length > 0;
    return filtroN === b;
  }
  function disegnaTutto() {
    [].forEach.call(document.querySelectorAll('.no-filtri .tab'), function (b) {
      b.setAttribute('aria-pressed', String(b.dataset.f === filtroN));
    });
    // 4.78: in alto solo il «+» di quello che si vede
    $('no-nuova').hidden = filtroN !== 'note'; $('pg-nuovo').hidden = !gruppiScelti().length;
    $('ac-nuovo').hidden = filtroN !== 'accessi'; $('tk-nuovo').hidden = filtroN !== 'token';
    disegnaNote(); disegnaProgetti(); disegnaAccessi(); disegnaToken();
  }
  [].forEach.call(document.querySelectorAll('.no-filtri .tab'), function (b) {
    b.onclick = function () { filtroN = b.dataset.f; mem.set('filtro-info', filtroN); disegnaTutto(); };
  });
  var GRUPPI = [['sito', 'Siti'], ['app', 'App'], ['gioco', 'Giochi']];
  function caricaProgetti(silenzioso) {
    return sb('/rest/v1/progetti?select=*&order=nome.asc').then(function (d) {
      if (!cambiati('progetti', d)) return;
      progetti = d || []; caricati.progetti = true; disegnaProgetti();
    }).catch(function (e) { if (!silenzioso) stato($('no-stato'), 'err', e.message); });
  }
  function ordinaProgetti() { progetti.sort(function (a, b) { return a.nome.localeCompare(b.nome, 'it', { sensitivity: 'base' }); }); }
  function cellaP(v, q, l) { return '<td data-l="' + l + '">' + (v ? evidenzia(v, q) : '<span class="no">—</span>') + '</td>'; }
  /* 4.78: nei progetti gli indirizzi (https://…, github.com/…, sito.it) diventano link; il resto resta testo */
  function conLink(t, q) {
    var re = /https?:\/\/[^\s<>"'()]+|\b(?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s<>"'()]*)?/gi, h = '', i = 0, m;
    while ((m = re.exec(t))) {
      var u = m[0].replace(/[.,;:]+$/, ''), prima = t.charAt(m.index - 1);
      if (prima === '@' || /[\w.-]/.test(prima)) continue; // parte di un'email o di una parola
      h += evidenzia(t.slice(i, m.index), q) + '<a href="' + esc(/^https?:/i.test(u) ? u : 'https://' + u) + '" target="_blank" rel="noopener noreferrer">' + evidenzia(u, q) + '</a>';
      i = m.index + u.length; re.lastIndex = i;
    }
    return h + evidenzia(t.slice(i), q);
  }
  function cellaL(v, q, l) { return '<td data-l="' + l + '">' + (v ? conLink(v, q) : '<span class="no">—</span>') + '</td>'; }
  function disegnaProgetti() {
    $('blocco-progetti').hidden = !mostra('progetti');
    var q = $('no-cerca').value.trim(), ql = q.toLowerCase(), gs = gruppiScelti();
    var l = progetti.filter(function (p) {
      return (!gs.length || gs.indexOf(p.gruppo) >= 0) && (!ql || [p.nome, p.repo, p.online, p.db, p.servizi].join('\n').toLowerCase().indexOf(ql) >= 0);
    });
    if (!l.length) {
      $('pg-lista').innerHTML = '<div class="vuoto">' + (progetti.length ? 'Nessun progetto da mostrare.' : 'Non hai ancora progetti: tocca «+ Progetto» per aggiungere il primo.') + '</div>';
      return;
    }
    $('pg-lista').innerHTML = GRUPPI.map(function (g) {
      var r = l.filter(function (p) { return p.gruppo === g[0]; });
      if (!r.length) return '';
      return '<section class="pg-grp"><h3>' + g[1] + ' · ' + r.length + '</h3><table class="pg-tab"><thead><tr>' +
        '<th>Progetto</th><th>Repo GitHub</th><th>Online / deploy</th><th>Database</th><th>Altri servizi</th></tr></thead><tbody>' +
        r.map(function (p) {
          return '<tr tabindex="0" data-id="' + p.id + '">' + '<td>' + evidenzia(p.nome, q) + '</td>' +
            (p.repo ? cellaL(p.repo, q, 'Repo') : '<td data-l="Repo"><span class="no">Nessun repo</span></td>') +
            cellaL(p.online, q, 'Online') + cellaL(p.db, q, 'Database') + cellaL(p.servizi, q, 'Altro') + '</tr>';
        }).join('') + '</tbody></table></section>';
    }).join('');
    righeCliccabili($('pg-lista'), apriProgetto); // il clic su un link apre il link, non la scheda
  }
  $('no-cerca').addEventListener('input', disegnaProgetti);

  function scegliGruppo(g) {
    gruppoP = g;
    [].forEach.call(document.querySelectorAll('.pg-gruppo .tab'), function (b) { b.setAttribute('aria-checked', String(b.dataset.g === g)); b.tabIndex = b.dataset.g === g ? 0 : -1; });
  }
  [].forEach.call(document.querySelectorAll('.pg-gruppo .tab'), function (b, i, tutti) {
    b.onclick = function () { scegliGruppo(b.dataset.g); };
    b.onkeydown = function (e) { // frecce come in un gruppo di scelte
      var d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (!d) return; e.preventDefault(); var n = tutti[(i + d + tutti.length) % tutti.length]; scegliGruppo(n.dataset.g); n.focus();
    };
  });
  var dPg = $('d-progetto'), CAMPI_P = { nome: 'pg-nome', repo: 'pg-repo', online: 'pg-online', db: 'pg-db', servizi: 'pg-servizi' };
  function apriProgetto(id) {
    apertoPg = id ? progetti.filter(function (p) { return p.id === id; })[0] : null;
    $('pg-t').textContent = apertoPg ? apertoPg.nome : 'Nuovo progetto';
    Object.keys(CAMPI_P).forEach(function (k) { $(CAMPI_P[k]).value = apertoPg && apertoPg[k] || ''; });
    scegliGruppo(apertoPg ? apertoPg.gruppo : (gruppiScelti()[0] || 'sito')); $('pg-err').textContent = '';
    $('pg-elimina').hidden = !apertoPg;
    if (apertoPg) dueTocchi($('pg-elimina'), function () {
      sb('/rest/v1/progetti?id=eq.' + apertoPg.id, 'DELETE').then(function () {
        progetti = progetti.filter(function (p) { return p !== apertoPg; }); dPg.close(); disegnaProgetti(); stato($('no-stato'), 'ok', 'Progetto eliminato');
      }).catch(function (e) { $('pg-err').textContent = e.message; });
    });
    dPg.showModal(); $('pg-nome').focus();
  }
  $('pg-nuovo').onclick = function () { apriProgetto(null); };
  $('pg-annulla').onclick = function () { dPg.close(); };
  $('f-progetto').onsubmit = function (e) {
    e.preventDefault();
    var o = { gruppo: gruppoP };
    Object.keys(CAMPI_P).forEach(function (k) { o[k] = $(CAMPI_P[k]).value.trim() || null; });
    if (!o.nome) { $('pg-err').textContent = 'Scrivi il nome del progetto'; $('pg-nome').focus(); return; }
    if (apertoPg && Object.keys(o).every(function (k) { return o[k] === apertoPg[k]; })) { dPg.close(); return; }
    $('pg-salva').disabled = true;
    var fatto = apertoPg
      ? sb('/rest/v1/progetti?id=eq.' + apertoPg.id, 'PATCH', Object.assign(o, { aggiornato: new Date().toISOString() }), { Prefer: 'return=representation' })
      : sb('/rest/v1/progetti', 'POST', o, { Prefer: 'return=representation' });
    fatto.then(function (d) {
      var r = d && d[0]; if (!r) throw new Error('Non salvato, riprova');
      if (apertoPg) Object.assign(apertoPg, r); else progetti.push(r);
      ordinaProgetti(); dPg.close(); stato($('no-stato'), 'ok', 'Salvato');
      if (r.gruppo !== filtroN) { filtroN = r.gruppo; mem.set('filtro-info', filtroN); disegnaTutto(); } else disegnaProgetti(); // 4.78: si vede subito dove è finito
    }).catch(function (er) { $('pg-err').textContent = er.message; })
      .then(function () { $('pg-salva').disabled = false; });
  };

  /* ==================== ACCESSI (4.57) ====================
     Per ogni account: titolo e note (dalla 4.62), email, modi di accesso (più di uno) e progetti che lo usano. Tabella accessi su Supabase. */
  var LOGIN = [['password', 'Password'], ['passkey', 'Passkey'], ['google', 'Google'], ['github', 'GitHub'], ['apple', 'Apple'],
    ['microsoft', 'Microsoft'], ['facebook', 'Facebook'], ['email', 'Codice via email'], ['sms', 'SMS'], ['authenticator', 'Google Authenticator']];
  var NOME_L = {}; LOGIN.forEach(function (x) { NOME_L[x[0]] = x[1]; });
  var accessi = [], apertoA = null, filtroL = mem.get('filtro-login') || '';
  if (filtroL && !NOME_L[filtroL]) filtroL = '';
  function caricaAccessi(silenzioso) {
    return sb('/rest/v1/accessi?select=*&order=email.asc').then(function (d) {
      if (!cambiati('accessi', d)) return;
      accessi = d || []; caricati.accessi = true; ordinaAccessi(); disegnaAccessi();
    }).catch(function (e) { if (!silenzioso) stato($('no-stato'), 'err', e.message); });
  }
  function ordinaAccessi() { /* 4.69: per titolo (senza titolo vale l'email) */ accessi.sort(function (a, b) { return (a.titolo || a.email || '').localeCompare(b.titolo || b.email || '', 'it', { sensitivity: 'base', numeric: true }); }); }
  function badge(k) { return '<span class="lg lg-' + esc(k) + '">' + esc(NOME_L[k] || k) + '</span>'; }
  // filtro per modo di accesso, sopra la tabella
  $('ac-filtri').innerHTML = '<button type="button" class="tab" data-l="">Tutti</button>' +
    LOGIN.map(function (x) { return '<button type="button" class="tab" data-l="' + x[0] + '">' + esc(x[1]) + '</button>'; }).join('');
  [].forEach.call($('ac-filtri').querySelectorAll('.tab'), function (b) {
    b.onclick = function () { filtroL = b.dataset.l; mem.set('filtro-login', filtroL); disegnaAccessi(); };
  });
  function disegnaAccessi() {
    $('blocco-accessi').hidden = !mostra('accessi');
    [].forEach.call($('ac-filtri').querySelectorAll('.tab'), function (b) { b.setAttribute('aria-pressed', String(b.dataset.l === filtroL)); });
    var q = $('no-cerca').value.trim(), ql = q.toLowerCase();
    var l = accessi.filter(function (a) {
      var nomi = (a.login || []).map(function (k) { return NOME_L[k] || k; }).join(' ');
      return (!filtroL || (a.login || []).indexOf(filtroL) >= 0) && (!ql || [a.titolo, a.email, nomi, a.progetti, a.note].join('\n').toLowerCase().indexOf(ql) >= 0);
    });
    if (!l.length) {
      $('ac-lista').innerHTML = '<div class="vuoto">' + (accessi.length ? 'Nessun accesso da mostrare.' : 'Non hai ancora accessi: tocca «+ Accesso» per aggiungere il primo.') + '</div>';
      return;
    }
    $('ac-lista').innerHTML = '<table class="pg-tab ac-tab"><thead><tr><th>Titolo</th><th>Email</th><th>Login</th><th>Progetti</th><th>Note</th></tr></thead><tbody>' +
      l.map(function (a) {
        return '<tr tabindex="0" data-id="' + a.id + '">' + (a.titolo ? '<td>' + evidenzia(a.titolo, q) + '</td>' : '<td class="vuota"><span class="no">—</span></td>') +
          '<td data-l="Email">' + evidenzia(a.email, q) + '</td>' +
          '<td data-l="Login">' + ((a.login || []).length ? '<span class="lg-riga">' + a.login.map(badge).join('') + '</span>' : '<span class="no">—</span>') + '</td>' +
          cellaP(a.progetti, q, 'Progetti') + cellaP(a.note, q, 'Note') + '</tr>';
      }).join('') + '</tbody></table>';
    righeCliccabili($('ac-lista'), apriAccesso);
  }
  $('no-cerca').addEventListener('input', disegnaAccessi);
  function righeCliccabili(box, apri) {
    [].forEach.call(box.querySelectorAll('tr[data-id]'), function (tr) {
      tr.onclick = function (e) { if (!e.target.closest('a,button')) apri(tr.dataset.id); };
      tr.onkeydown = function (e) { if (e.target === tr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); apri(tr.dataset.id); } };
    });
  }

  $('ac-login').innerHTML = LOGIN.map(function (x) { return '<button type="button" class="tab" data-l="' + x[0] + '" aria-pressed="false">' + esc(x[1]) + '</button>'; }).join('');
  [].forEach.call($('ac-login').querySelectorAll('.tab'), function (b) {
    b.onclick = function () { b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); };
  });
  function loginScelti() { return [].filter.call($('ac-login').querySelectorAll('.tab'), function (b) { return b.getAttribute('aria-pressed') === 'true'; }).map(function (b) { return b.dataset.l; }); }
  var dAc = $('d-accesso');
  function apriAccesso(id) {
    apertoA = id ? accessi.filter(function (a) { return a.id === id; })[0] : null;
    $('ac-t').textContent = apertoA ? apertoA.titolo || apertoA.email : 'Nuovo accesso';
    $('ac-tit').value = apertoA && apertoA.titolo || ''; $('ac-note').value = apertoA && apertoA.note || '';
    mettiEmail(apertoA ? apertoA.email : ''); $('ac-progetti').value = apertoA && apertoA.progetti || '';
    var sc = apertoA ? apertoA.login || [] : (filtroL ? [filtroL] : []);
    [].forEach.call($('ac-login').querySelectorAll('.tab'), function (b) { b.setAttribute('aria-pressed', String(sc.indexOf(b.dataset.l) >= 0)); });
    $('ac-err').textContent = ''; $('ac-elimina').hidden = !apertoA;
    if (apertoA) dueTocchi($('ac-elimina'), function () {
      sb('/rest/v1/accessi?id=eq.' + apertoA.id, 'DELETE').then(function () {
        accessi = accessi.filter(function (a) { return a !== apertoA; }); dAc.close(); disegnaAccessi(); stato($('no-stato'), 'ok', 'Accesso eliminato');
      }).catch(function (e) { $('ac-err').textContent = e.message; });
    });
    dAc.showModal(); $('ac-tit').focus();
  }
  /* 4.76: email a scelta fra le tre più usate o «Altro» (si scrive a mano).
     4.94: l'elenco nasce dagli accessi letti dopo il login, mai scritto in questo file pubblico. */
  var emailAc = [];
  function proponiEmail() {
    var conta = {};
    accessi.forEach(function (a) {
      var k = String(a.email || '').toLowerCase();
      if (!k) return;
      conta[k] = conta[k] || { m: a.email, n: 0 }; conta[k].n++;
    });
    emailAc = Object.keys(conta).sort(function (x, y) { return conta[y].n - conta[x].n || x.localeCompare(y); }).slice(0, 3).map(function (k) { return conta[k].m; });
    $('ac-scelta').innerHTML = emailAc.map(function (m) { return '<option>' + esc(m) + '</option>'; }).join('') + '<option value="">Altro</option>';
  }
  function sceltaEmail() { var altro = !$('ac-scelta').value; $('ac-ind-c').hidden = !altro; return altro; }
  $('ac-scelta').onchange = function () { if (sceltaEmail()) $('ac-ind').focus(); };
  function mettiEmail(m) {
    proponiEmail();
    var nota = emailAc.indexOf(m) >= 0;
    $('ac-scelta').value = nota ? m : (m ? '' : emailAc[0] || ''); $('ac-ind').value = nota ? '' : m; sceltaEmail();
  }
  function leggiEmail() { return $('ac-scelta').value || $('ac-ind').value.trim(); }
  $('ac-nuovo').onclick = function () { apriAccesso(null); };
  $('ac-annulla').onclick = function () { dAc.close(); };
  $('f-accesso').onsubmit = function (e) {
    e.preventDefault();
    var o = { titolo: $('ac-tit').value.trim() || null, email: leggiEmail(), login: loginScelti(), progetti: $('ac-progetti').value.trim() || null, note: $('ac-note').value.trim() || null };
    if (!o.email) { $('ac-err').textContent = 'Scrivi l’email dell’account'; $('ac-ind').focus(); return; }
    if (apertoA && o.titolo === (apertoA.titolo || null) && o.note === (apertoA.note || null) && o.email === apertoA.email && o.progetti === apertoA.progetti && o.login.join() === (apertoA.login || []).join()) { dAc.close(); return; }
    $('ac-salva').disabled = true;
    var fatto = apertoA
      ? sb('/rest/v1/accessi?id=eq.' + apertoA.id, 'PATCH', Object.assign(o, { aggiornato: new Date().toISOString() }), { Prefer: 'return=representation' })
      : sb('/rest/v1/accessi', 'POST', o, { Prefer: 'return=representation' });
    fatto.then(function (d) {
      var r = d && d[0]; if (!r) throw new Error('Non salvato, riprova');
      if (apertoA) Object.assign(apertoA, r); else accessi.push(r);
      ordinaAccessi(); dAc.close(); disegnaAccessi(); stato($('no-stato'), 'ok', 'Salvato');
    }).catch(function (er) { $('ac-err').textContent = er.message; })
      .then(function () { $('ac-salva').disabled = false; });
  };

  /* ==================== API TOKEN (4.57) ====================
     Titolo, Log in with (testo libero, dalla 4.58), token (nascosto nella tabella, tasto «Copia») e link al monitoraggio dei consumi. Tabella api_token.
     Il filtro «Monitoraggio attività» mostra solo i titoli con accanto il link. */
  var tokens = [], apertoT = null;
  function caricaToken(silenzioso) {
    return sb('/rest/v1/api_token?select=*&order=titolo.asc').then(function (d) {
      if (!cambiati('token', d)) return;
      tokens = d || []; caricati.token = true; ordinaToken(); disegnaToken();
    }).catch(function (e) { if (!silenzioso) stato($('no-stato'), 'err', e.message); });
  }
  function ordinaToken() { tokens.sort(function (a, b) { return a.titolo.localeCompare(b.titolo, 'it', { sensitivity: 'base' }); }); }
  function linkSicuro(u) { // solo http e https; senza schema si aggiunge https://
    u = (u || '').trim(); if (!u) return '';
    if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) u = 'https://' + u;
    return /^https?:\/\//i.test(u) ? u : '';
  }
  function link(u, q) {
    var h = linkSicuro(u); if (!h) return u ? evidenzia(u, q) : '<span class="no">—</span>';
    return '<a href="' + esc(h) + '" target="_blank" rel="noopener noreferrer">' + evidenzia(u.replace(/^https?:\/\//i, '').replace(/\/$/, ''), q) + '</a>';
  }
  function nascosto(t) { return t ? '••••••' + esc(t.length > 8 ? t.slice(-4) : '') : ''; }
  function disegnaToken() {
    var q = $('no-cerca').value.trim(), ql = q.toLowerCase();
    $('blocco-token').hidden = !mostra('token'); $('blocco-monitoraggio').hidden = !mostra('monitoraggio');
    var l = tokens.filter(function (t) { return !ql || [t.titolo, t.monitoraggio].join('\n').toLowerCase().indexOf(ql) >= 0; });
    var vuoto = '<div class="vuoto">' + (tokens.length ? 'Nessun API token da mostrare.' : 'Non hai ancora API token: tocca «+ API token» per aggiungere il primo.') + '</div>';
    if (!l.length) { $('tk-lista').innerHTML = $('mo-lista').innerHTML = vuoto; return; }
    $('tk-lista').innerHTML = '<table class="pg-tab tk-tab"><thead><tr><th>Titolo</th><th>API token</th><th>Monitoraggio attività</th></tr></thead><tbody>' +
      l.map(function (t) {
        return '<tr tabindex="0" data-id="' + t.id + '"><td>' + evidenzia(t.titolo, q) + '</td>' +
          '<td data-l="Token">' + (t.token ? '<span class="tk-cella"><span class="tk-val">' + nascosto(t.token) + '</span><button type="button" class="copia" data-id="' + t.id + '">Copia</button></span>' : '<span class="no">—</span>') + '</td>' +
          '<td data-l="Consumi">' + link(t.monitoraggio, q) + '</td></tr>';
      }).join('') + '</tbody></table>';
    righeCliccabili($('tk-lista'), apriToken);
    [].forEach.call($('tk-lista').querySelectorAll('.copia'), function (b) {
      b.onclick = function () {
        var t = tokens.filter(function (x) { return x.id === b.dataset.id; })[0]; if (!t || !navigator.clipboard) return;
        navigator.clipboard.writeText(t.token).then(function () { b.textContent = 'Copiato ✓'; setTimeout(function () { b.textContent = 'Copia'; }, 1800); });
      };
    });
    $('mo-lista').innerHTML = '<ul class="mo-lista">' + l.map(function (t) {
      return '<li class="mo-riga"><b>' + evidenzia(t.titolo, q) + '</b>' + link(t.monitoraggio, q) + '</li>';
    }).join('') + '</ul>';
  }
  $('no-cerca').addEventListener('input', disegnaToken);

  var dT = $('d-token');
  function vediToken(si) { $('tk-token').classList.toggle('celato', !si); $('tk-mostra').textContent = si ? 'Nascondi' : 'Mostra'; $('tk-mostra').setAttribute('aria-pressed', String(si)); }
  $('tk-mostra').onclick = function () { vediToken($('tk-token').classList.contains('celato')); };
  function apriToken(id) {
    apertoT = id ? tokens.filter(function (t) { return t.id === id; })[0] : null;
    $('tk-t').textContent = apertoT ? apertoT.titolo : 'Nuovo API token';
    $('tk-titolo').value = apertoT ? apertoT.titolo : ''; $('tk-token').value = apertoT && apertoT.token || ''; $('tk-mon').value = apertoT && apertoT.monitoraggio || '';
    vediToken(false); $('tk-err').textContent = ''; $('tk-elimina').hidden = !apertoT;
    if (apertoT) dueTocchi($('tk-elimina'), function () {
      sb('/rest/v1/api_token?id=eq.' + apertoT.id, 'DELETE').then(function () {
        tokens = tokens.filter(function (t) { return t !== apertoT; }); dT.close(); disegnaToken(); stato($('no-stato'), 'ok', 'API token eliminato');
      }).catch(function (e) { $('tk-err').textContent = e.message; });
    });
    dT.showModal(); $('tk-titolo').focus();
  }
  $('tk-nuovo').onclick = function () { apriToken(null); };
  $('tk-annulla').onclick = function () { dT.close(); };
  dT.addEventListener('close', function () { $('tk-token').value = ''; vediToken(false); });
  $('f-token').onsubmit = function (e) {
    e.preventDefault();
    var o = { titolo: $('tk-titolo').value.trim(), token: $('tk-token').value.trim() || null, monitoraggio: $('tk-mon').value.trim() || null };
    if (!o.titolo) { $('tk-err').textContent = 'Scrivi il titolo'; $('tk-titolo').focus(); return; }
    if (o.monitoraggio && !linkSicuro(o.monitoraggio)) { $('tk-err').textContent = 'Il link deve iniziare con https://'; $('tk-mon').focus(); return; }
    if (o.monitoraggio) o.monitoraggio = linkSicuro(o.monitoraggio);
    if (apertoT && o.titolo === apertoT.titolo && o.token === apertoT.token && o.monitoraggio === apertoT.monitoraggio) { dT.close(); return; }
    $('tk-salva').disabled = true;
    var fatto = apertoT
      ? sb('/rest/v1/api_token?id=eq.' + apertoT.id, 'PATCH', Object.assign(o, { aggiornato: new Date().toISOString() }), { Prefer: 'return=representation' })
      : sb('/rest/v1/api_token', 'POST', o, { Prefer: 'return=representation' });
    fatto.then(function (d) {
      var r = d && d[0]; if (!r) throw new Error('Non salvato, riprova');
      if (apertoT) Object.assign(apertoT, r); else tokens.push(r);
      ordinaToken(); dT.close(); disegnaToken(); stato($('no-stato'), 'ok', 'Salvato');
    }).catch(function (er) { $('tk-err').textContent = er.message; })
      .then(function () { $('tk-salva').disabled = false; });
  };
  disegnaTutto();

  /* ==================== COMANDI (4.20) ====================
     Ogni comando: nome, app da portare davanti (facoltativa) e tasti («cmd+shift+4», più passi separati da spazi).
     Il clic apre shortcuts://run-shortcut con il comando rapido «Nemesi Comandi», che riceve tre righe:
     chiave, app, passi («cs/4 c/k /#36»: modificatori c s o t, poi / e il carattere o # e il codice del tasto). */
  var NOME_CR = 'Nemesi Comandi';
  var MOD = { cmd: 'c', command: 'c', comando: 'c', '⌘': 'c', shift: 's', maiusc: 's', '⇧': 's', alt: 'o', opt: 'o', option: 'o', opzione: 'o', '⌥': 'o', ctrl: 't', control: 't', controllo: 't', '⌃': 't' };
  var SPEC = { invio: 36, enter: 36, return: 36, '↩': 36, tab: 48, '⇥': 48, spazio: 49, space: 49, esc: 53, escape: 53, canc: 51, backspace: 51, delete: 51, '⌫': 51, del: 117, '⌦': 117,
    su: 126, up: 126, '↑': 126, giu: 125, 'giù': 125, down: 125, '↓': 125, sinistra: 123, left: 123, '←': 123, destra: 124, right: 124, '→': 124,
    home: 115, inizio: 115, fine: 119, end: 119, pagsu: 116, pageup: 116, paggiu: 121, 'paggiù': 121, pagedown: 121 };
  [122, 120, 99, 118, 96, 97, 98, 100, 101, 109, 103, 111].forEach(function (c, i) { SPEC['f' + (i + 1)] = c; });
  var VEDI = { 36: '↩', 48: '⇥', 49: 'Spazio', 53: 'Esc', 51: '⌫', 117: '⌦', 126: '↑', 125: '↓', 123: '←', 124: '→', 115: 'Inizio', 119: 'Fine', 116: 'Pag ↑', 121: 'Pag ↓' };
  Object.keys(SPEC).forEach(function (k) { if (/^f\d+$/.test(k)) VEDI[SPEC[k]] = k.toUpperCase(); });
  var SIMBOLI = { c: '⌘', s: '⇧', o: '⌥', t: '⌃' }, ORDINE_M = 'tosc'; // come sul Mac: ⌃ ⌥ ⇧ ⌘

  // «cmd+shift+4 cmd+k» → [{m:'cs', k:'4'}, {m:'c', k:'k'}]; lancia un errore se qualcosa non si capisce
  function leggiTasti(testo) {
    var t = String(testo || '').replace(/[⌘⇧⌥⌃]/g, function (x) { return x + '+'; }).replace(/\s*\+\s*/g, '+').trim();
    if (!t) throw new Error('Scrivi o registra i tasti');
    return t.split(/[\s,]+/).filter(Boolean).map(function (passo) {
      var pz = passo.split('+'), tasto;
      if (passo === '+') pz = ['', ''];
      if (pz.length > 1 && pz[pz.length - 1] === '' && pz[pz.length - 2] === '') { pz = pz.slice(0, -2); tasto = '+'; } else tasto = pz.pop();
      var m = '';
      pz.forEach(function (x) {
        var v = MOD[x.toLowerCase()]; if (!v) throw new Error('Non capisco «' + x + '» in «' + passo + '»');
        if (m.indexOf(v) < 0) m += v;
      });
      m = ORDINE_M.split('').filter(function (c) { return m.indexOf(c) >= 0; }).join('');
      var basso = tasto.toLowerCase();
      if (SPEC[basso] != null) return { m: m, c: SPEC[basso] };
      if (MOD[basso]) throw new Error('In «' + passo + '» manca il tasto da premere insieme a ' + tasto);
      if (Array.from(tasto).length !== 1) throw new Error('Tasto sconosciuto: «' + tasto + '»');
      return { m: m, k: /^[A-Z]$/.test(tasto) ? basso : tasto };
    });
  }
  function htmlTasti(passi) {
    return '<span class="tasti">' + passi.map(function (p) {
      var k = p.c != null ? VEDI[p.c] : p.k.toUpperCase();
      return '<span class="passo-t">' + p.m.split('').map(function (c) { return '<kbd>' + SIMBOLI[c] + '</kbd>'; }).join('') + '<kbd>' + esc(k) + '</kbd></span>';
    }).join('<span class="poi" aria-hidden="true">poi</span>') + '</span>';
  }
  function perMac(passi) { return passi.map(function (p) { return p.m + '/' + (p.c != null ? '#' + p.c : p.k); }).join(' '); }

  var SCRIPT = [
    '-- Nemesi Comandi: preme i tasti dei comandi dell\'area riservata di nemesiweb.it',
    'on run {input, parameters}',
    '\tset CHIAVE to "@@CHIAVE@@"',
    '\tif class of input is list then',
    '\t\tif (count of input) is 0 then return',
    '\t\tset t to (item 1 of input) as text',
    '\telse',
    '\t\tset t to input as text',
    '\tend if',
    '\tset AppleScript\'s text item delimiters to linefeed',
    '\tset parti to text items of t',
    '\tset AppleScript\'s text item delimiters to " "',
    '\tif (count of parti) is not 3 then return',
    '\tconsidering case',
    '\t\tif (item 1 of parti) is not CHIAVE then return',
    '\tend considering',
    '\tset nomeApp to item 2 of parti',
    '\tset passi to text items of (item 3 of parti)',
    '\tset AppleScript\'s text item delimiters to ""',
    '\tif nomeApp is not "" then',
    '\t\ttell application nomeApp to activate',
    '\telse',
    '\t\ttell application "System Events"',
    '\t\t\tif exists process "Shortcuts" then',
    '\t\t\t\tif frontmost of process "Shortcuts" then set visible of process "Shortcuts" to false',
    '\t\t\tend if',
    '\t\tend tell',
    '\tend if',
    '\tdelay 0.5',
    '\trepeat with p in passi',
    '\t\tset p to p as text',
    '\t\tset i to offset of "/" in p',
    '\t\tif i > 0 and (length of p) > i then',
    '\t\t\tif i > 1 then',
    '\t\t\t\tset m to text 1 thru (i - 1) of p',
    '\t\t\telse',
    '\t\t\t\tset m to ""',
    '\t\t\tend if',
    '\t\t\tset k to text (i + 1) thru -1 of p',
    '\t\t\tset mods to {}',
    '\t\t\tif m contains "c" then set end of mods to command down',
    '\t\t\tif m contains "s" then set end of mods to shift down',
    '\t\t\tif m contains "o" then set end of mods to option down',
    '\t\t\tif m contains "t" then set end of mods to control down',
    '\t\t\ttell application "System Events"',
    '\t\t\t\tif k starts with "#" and (length of k) > 1 then',
    '\t\t\t\t\tkey code ((text 2 thru -1 of k) as integer) using mods',
    '\t\t\t\telse',
    '\t\t\t\t\tkeystroke k using mods',
    '\t\t\t\tend if',
    '\t\t\tend tell',
    '\t\t\tdelay 0.15',
    '\t\tend if',
    '\tend repeat',
    'end run'
  ].join('\n');

  var comandi = [], apertoC = null, chiaveMac = null, inAttesa = null;
  function caricaComandi(silenzioso) {
    if (!silenzioso && !caricati.comandi) stato($('co-stato'), 'lav', 'Caricamento…');
    if (!chiaveMac) leggiChiave().catch(function () {});
    return sb('/rest/v1/comandi?select=*&order=nome.asc').then(function (d) {
      stato($('co-stato'), '', ''); if (!cambiati('comandi', d)) return;
      comandi = d || []; caricati.comandi = true; disegnaComandi();
    }).catch(function (e) { if (!silenzioso) stato($('co-stato'), 'err', e.message); });
  }
  function leggiChiave() { // la prima volta Supabase la crea a caso
    return sb('/rest/v1/comandi_chiave?select=chiave').then(function (d) {
      if (d && d[0]) return d;
      return sb('/rest/v1/comandi_chiave', 'POST', {}, { Prefer: 'return=representation' });
    }).then(function (d) { chiaveMac = d && d[0] && d[0].chiave; if (!chiaveMac) throw new Error('Chiave non trovata, riprova'); return chiaveMac; });
  }
  function confronta(a, b) { return a.localeCompare(b, 'it', { sensitivity: 'base' }); }
  function disegnaComandi() {
    var q = $('co-cerca').value.trim().toLowerCase();
    var l = comandi.filter(function (c) { return !q || (c.nome + '\n' + (c.app || '') + '\n' + c.tasti).toLowerCase().indexOf(q) >= 0; });
    if (!l.length) { $('co-lista').innerHTML = '<div class="vuoto">' + (comandi.length ? 'Nessun comando con «' + esc($('co-cerca').value.trim()) + '».' : 'Non hai ancora comandi: tocca «+ Comando» per aggiungere il primo.') + '</div>'; return; }
    var gruppi = {};
    l.forEach(function (c) { (gruppi[c.app || ''] = gruppi[c.app || ''] || []).push(c); });
    var nomi = Object.keys(gruppi).sort(function (a, b) { return !a ? 1 : !b ? -1 : confronta(a, b); });
    var matita = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16v4z"/><path d="M14 6l4 4"/></svg>';
    $('co-lista').innerHTML = nomi.map(function (g) {
      return '<section class="gruppo-c"><h2>' + esc(g || 'App che hai davanti') + '</h2><ul>' + gruppi[g].sort(function (a, b) { return confronta(a.nome, b.nome); }).map(function (c) {
        var t; try { t = htmlTasti(leggiTasti(c.tasti)); } catch (e) { t = '<span class="poi">' + esc(e.message) + '</span>'; }
        return '<li class="comando" data-id="' + c.id + '"><button type="button" class="premi" title="Premi i tasti sul Mac"><b>' + esc(c.nome) + '</b>' + t + '</button>' +
          '<button type="button" class="modifica" aria-label="Modifica «' + esc(c.nome) + '»">' + matita + '</button></li>';
      }).join('') + '</ul></section>';
    }).join('');
    [].forEach.call($('co-lista').querySelectorAll('.comando'), function (li) {
      var c = comandi.filter(function (x) { return x.id === li.dataset.id; })[0];
      li.querySelector('.premi').onclick = function () { premi(c, li); };
      li.querySelector('.modifica').onclick = function () { apriComando(c.id); };
    });
  }
  $('co-cerca').oninput = disegnaComandi;

  function premi(c, li) {
    var passi;
    try { passi = leggiTasti(c.tasti); } catch (e) { stato($('co-stato'), 'err', e.message); return; }
    if (!mem.get('comandi-collegati')) { inAttesa = [c, li]; apriCollega(); return; }
    (chiaveMac ? Promise.resolve(chiaveMac) : leggiChiave()).then(function (k) {
      var testo = k + '\n' + (c.app || '') + '\n' + perMac(passi);
      location.href = 'shortcuts://run-shortcut?name=' + encodeURIComponent(NOME_CR) + '&input=text&text=' + encodeURIComponent(testo);
      stato($('co-stato'), 'ok', '«' + c.nome + '» mandato al Mac');
      if (li) { li.classList.add('via'); setTimeout(function () { li.classList.remove('via'); }, 700); }
    }).catch(function (e) { stato($('co-stato'), 'err', e.message); });
  }

  // collegare il Mac: istruzioni e script con la chiave
  var dL = $('d-collega');
  function apriCollega() {
    $('cl-err').textContent = ''; $('cl-script').textContent = 'Caricamento…'; $('cl-copia').disabled = true;
    dL.showModal();
    (chiaveMac ? Promise.resolve(chiaveMac) : leggiChiave()).then(function (k) {
      $('cl-script').textContent = SCRIPT.replace('@@CHIAVE@@', k); $('cl-copia').disabled = false;
    }).catch(function (e) { $('cl-err').textContent = e.message; });
  }
  $('co-collega').onclick = function () { inAttesa = null; apriCollega(); };
  $('cl-copia').onclick = function () {
    var b = this;
    navigator.clipboard.writeText($('cl-script').textContent).then(function () {
      b.textContent = 'Copiato ✓'; setTimeout(function () { b.textContent = 'Copia lo script'; }, 1800);
    }, function () { $('cl-err').textContent = 'Non riesco a copiare: apri «Vedi lo script» e copialo a mano'; });
  };
  $('cl-fatto').onclick = function () {
    mem.set('comandi-collegati', true); dL.close();
    if (inAttesa) { var a = inAttesa; inAttesa = null; premi(a[0], a[1]); }
  };

  // aggiungere, cambiare, eliminare
  var dC2 = $('d-comando'), registra = false;
  var APP = ['Visual Studio Code', 'Google Chrome', 'Safari', 'Finder', 'Terminal', 'Blender', 'Mail', 'Notes'];
  function apriComando(id) {
    apertoC = id ? comandi.filter(function (c) { return c.id === id; })[0] : null;
    fermaRegistra();
    $('co-t').textContent = apertoC ? apertoC.nome : 'Nuovo comando';
    $('co-nome').value = apertoC ? apertoC.nome : ''; $('co-app').value = apertoC && apertoC.app || ''; $('co-tasti').value = apertoC ? apertoC.tasti : '';
    var app = APP.slice(); comandi.forEach(function (c) { if (c.app && app.indexOf(c.app) < 0) app.push(c.app); });
    $('co-app-l').innerHTML = app.sort(confronta).map(function (a) { return '<option value="' + esc(a) + '">'; }).join('');
    $('co-err').textContent = ''; vediTasti();
    $('co-elimina').hidden = !apertoC;
    if (apertoC) dueTocchi($('co-elimina'), function () {
      sb('/rest/v1/comandi?id=eq.' + apertoC.id, 'DELETE').then(function () {
        comandi = comandi.filter(function (c) { return c !== apertoC; }); dC2.close(); disegnaComandi(); stato($('co-stato'), 'ok', 'Comando eliminato');
      }).catch(function (e) { $('co-err').textContent = e.message; });
    });
    dC2.showModal(); $('co-nome').focus();
  }
  function vediTasti() {
    var v = $('co-tasti').value.trim();
    if (!v) { $('co-vedi').innerHTML = ''; return; }
    try { $('co-vedi').innerHTML = htmlTasti(leggiTasti(v)); } catch (e) { $('co-vedi').innerHTML = '<span class="poi">' + esc(e.message) + '</span>'; }
  }
  $('co-tasti').oninput = vediTasti;
  $('co-nuovo').onclick = function () { apriComando(null); };
  $('co-annulla').onclick = function () { fermaRegistra(); dC2.close(); };
  dC2.addEventListener('close', fermaRegistra);
  dC2.addEventListener('cancel', function (e) { if (registra) e.preventDefault(); });

  // registrare i tasti premuti (tutto tranne quelli che il browser si tiene, come ⌘W)
  var DAL_TASTO = { Enter: 'invio', Tab: 'tab', ' ': 'spazio', Escape: 'esc', Backspace: 'canc', Delete: 'del', ArrowUp: 'su', ArrowDown: 'giu', ArrowLeft: 'sinistra', ArrowRight: 'destra', Home: 'inizio', End: 'fine', PageUp: 'pagsu', PageDown: 'paggiu' };
  function fermaRegistra() { registra = false; $('co-registra').setAttribute('aria-pressed', 'false'); $('co-registra').textContent = 'Registra'; }
  $('co-registra').onclick = function () {
    if (registra) { fermaRegistra(); return; }
    registra = true; this.setAttribute('aria-pressed', 'true'); this.textContent = 'Fine';
  };
  document.addEventListener('keydown', function (e) {
    if (!registra || !dC2.open) return;
    if (/^(Meta|Shift|Alt|Control|CapsLock|Fn|OS)$/.test(e.key)) { inPresa(e); return; } // 4.26: si vedono subito, aspettano il tasto
    e.preventDefault(); e.stopPropagation();
    var k = DAL_TASTO[e.key] || (/^F([1-9]|1[0-2])$/.test(e.key) ? e.key.toLowerCase() : null);
    if (!k) {
      if (/^Key[A-Z]$/.test(e.code)) k = e.code.slice(3).toLowerCase();
      else if (/^Digit\d$/.test(e.code)) k = e.code.slice(5);
      else if (e.key.length === 1) k = e.key;
      else return;
    }
    var p = (e.ctrlKey ? 'ctrl+' : '') + (e.altKey ? 'alt+' : '') + (e.shiftKey ? 'shift+' : '') + (e.metaKey ? 'cmd+' : '') + k;
    var v = $('co-tasti').value.trim();
    $('co-tasti').value = (v ? v + ' ' : '') + p; vediTasti();
  }, true);

  // 4.26: ⌘ ⇧ ⌥ ⌃ tenuti premuti compaiono subito nell'anteprima, in attesa del tasto da premere insieme
  function inPresa(e) {
    var m = (e.ctrlKey ? 't' : '') + (e.altKey ? 'o' : '') + (e.shiftKey ? 's' : '') + (e.metaKey ? 'c' : '');
    if (!m) { vediTasti(); return; }
    var v = $('co-tasti').value.trim(), prima = '';
    if (v) { try { prima = htmlTasti(leggiTasti(v)).replace(/<\/span>$/, '') + '<span class="poi" aria-hidden="true">poi</span>'; } catch (er) { prima = ''; } }
    $('co-vedi').innerHTML = (prima || '<span class="tasti">') + '<span class="passo-t">' + m.split('').map(function (c) { return '<kbd>' + SIMBOLI[c] + '</kbd>'; }).join('') +
      '<kbd class="attesa">…</kbd></span></span><span class="poi">premi il tasto da usare insieme</span>';
  }
  document.addEventListener('keyup', function (e) {
    if (registra && dC2.open && /^(Meta|Shift|Alt|Control)$/.test(e.key)) inPresa(e);
  }, true);

  $('f-comando').onsubmit = function (e) {
    e.preventDefault(); fermaRegistra();
    var o = { nome: $('co-nome').value.trim(), app: $('co-app').value.trim() || null, tasti: $('co-tasti').value.trim().replace(/\s+/g, ' ') };
    if (!o.nome) { $('co-err').textContent = 'Dai un nome al comando'; $('co-nome').focus(); return; }
    try { leggiTasti(o.tasti); } catch (er) { $('co-err').textContent = er.message; $('co-tasti').focus(); return; }
    if (apertoC && o.nome === apertoC.nome && o.app === apertoC.app && o.tasti === apertoC.tasti) { dC2.close(); return; }
    $('co-salva').disabled = true;
    var fatto = apertoC
      ? sb('/rest/v1/comandi?id=eq.' + apertoC.id, 'PATCH', o, { Prefer: 'return=representation' })
      : sb('/rest/v1/comandi', 'POST', o, { Prefer: 'return=representation' });
    fatto.then(function (d) {
      var r = d && d[0]; if (!r) throw new Error('Non salvato, riprova');
      if (apertoC) Object.assign(apertoC, r); else comandi.push(r);
      dC2.close(); disegnaComandi(); stato($('co-stato'), 'ok', 'Salvato');
    }).catch(function (er) { $('co-err').textContent = er.message; })
      .then(function () { $('co-salva').disabled = false; });
  };

  /* ---------- collegamento con l'area ---------- */
  window.__personale = {
    vista: vista,
    esci: function () { anime = []; pref = []; cartelle = []; note = []; progetti = []; accessi = []; tokens = []; comandi = []; chiaveMac = null; caricati = {}; letti = {}; impronta = {}; chiudiTendina(); }
  };
  // l'area può essere già entrata prima che questo file arrivasse
  if (!$('vista-lavori').hidden || !$('esci').hidden) vista('lavori');
  // tornando sulla pagina si rileggono anime e preferiti
  document.addEventListener('visibilitychange', function () {
    if (document.hidden || !dentro) return;
    if (sezione === 'anime' && !document.querySelector('dialog[open]')) caricaAnime(true);
    if (sezione === 'preferiti' && !document.querySelector('dialog[open]')) caricaPreferiti();
    if (sezione === 'note' && !document.querySelector('dialog[open]')) caricaNote(true);
    if (sezione === 'note' && !document.querySelector('dialog[open]')) caricaProgetti(true);
    if (sezione === 'note' && !document.querySelector('dialog[open]')) { caricaAccessi(true); caricaToken(true); }
    if (sezione === 'comandi' && !document.querySelector('dialog[open]')) caricaComandi(true);
  });
})();
