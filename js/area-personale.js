/* Area riservata di Nemesi: sezioni personali (dalla 3.81).
   Menu a sinistra (Sito / Personale), Anime (oggi, settimana, elenco), Preferiti (barra stile Chrome con cartelle)
   e, dalla 3.95, Note (fogli con titolo e testo, le fissate in cima).
   I dati stanno su Supabase (tabelle anime, cartelle, preferiti, note): li legge e li cambia solo l'account di Mark
   (regole RLS). Le chiamate passano da window.__area.sb, che aggiunge il token e lo rinnova. */
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var mem = { get: function (k) { try { return JSON.parse(localStorage.getItem('nemesiweb-' + k)); } catch (e) { return null; } },
              set: function (k, v) { try { localStorage.setItem('nemesiweb-' + k, JSON.stringify(v)); } catch (e) {} } };
  function sb() { return window.__area.sb.apply(null, arguments); }
  function esc(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function stato(el, tipo, testo) { el.className = 'stato' + (tipo ? ' ' + tipo : ''); el.textContent = testo || ''; }

  /* ---------- menu delle sezioni ---------- */
  var SEZ = { sito: 'vista-lavori', anime: 'vista-anime', preferiti: 'vista-preferiti', note: 'vista-note', tool: 'vista-tool' };
  var dentro = false, sezione = mem.get('sezione') || 'sito', caricati = {};
  if (!SEZ[sezione]) sezione = 'sito';

  function vista(nome) { // chiamata da mostraVista() dell'area: 'login' o 'lavori' (= dentro)
    dentro = nome === 'lavori';
    $('menu-sez').hidden = !dentro; $('apri-menu').hidden = !dentro;
    document.body.classList.toggle('con-menu', dentro);
    if (!dentro) { chiudiMenu(); $('vista-anime').hidden = $('vista-preferiti').hidden = $('vista-note').hidden = $('vista-tool').hidden = true; return; }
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
    if (!caricati.anime && s !== 'anime') caricaAnime(true); // per il numero di oggi accanto ad «Anime»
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
  var pref = [], cartelle = [], aperta = null, sortable = null;
  function caricaPreferiti() {
    if (!caricati.pref) stato($('pr-stato'), 'lav', 'Caricamento…');
    return Promise.all([sb('/rest/v1/preferiti?select=*&order=ordine.asc,nome.asc'), sb('/rest/v1/cartelle?select=*&order=ordine.asc,nome.asc')])
      .then(function (r) { stato($('pr-stato'), '', ''); if (!cambiati('pref', r)) return; pref = r[0] || []; cartelle = r[1] || []; caricati.pref = true; disegnaPref(); })
      .catch(function (e) { stato($('pr-stato'), 'err', e.message); });
  }
  function host(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } }
  // icone vere dei lavori di Mark (le pagine su github.io e sul Mac non hanno un'icona che Google conosca)
  var ICONE = [[/github\.io\/olimp|\/Sites\/olimp\//i, 'olimp.svg'], [/github\.io\/rainink|\/Sites\/rainInk\//i, 'rainink.svg'],
    [/\/Sites\/nemesiWeb(-film)?\//i, '../logo/icona.svg'], [/\/excel\//i, 'excel.svg'], [/\/metalgear\//i, 'metalgear.svg'],
    [/\/radente\//i, 'radente.svg'], [/\/turni\//i, 'turni.png'], [/\/word\//i, 'word.svg?v=2'], [/flow\.google\.com|labs\.google\/fx\/tools\/flow/i, 'flow.png']];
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

  // i quadrati riempiono tutto il riquadro: si sceglie il numero di colonne che lascia meno buchi nell'ultima riga
  function colonne() {
    var b = $('pr-barra'), n = b.querySelectorAll(':scope>a,:scope>.cart').length; if (!n) return;
    var W = b.clientWidth - 24, gap = W < 560 ? 8 : 12, min = W < 560 ? 96 : 150;
    var maxc = Math.max(2, Math.min(n, Math.floor((W + gap) / (min + gap)))), best = maxc, buchi = 99;
    for (var c = maxc; c >= Math.max(2, Math.ceil(maxc / 2)); c--) { var v = (c - n % c) % c; if (v < buchi) { buchi = v; best = c; } }
    b.style.gridTemplateColumns = 'repeat(' + best + ',minmax(0,1fr))';
  }
  window.addEventListener('resize', function () { if (!$('vista-preferiti').hidden) colonne(); });

  var modifica = false, trascinato = false; // 4.03: in modifica i quadrati si trascinano col mouse (o col dito)
  $('pr-modifica').onclick = function () {
    modifica = !modifica; chiudiTendina();
    this.setAttribute('aria-pressed', String(modifica)); this.textContent = modifica ? 'Fatto' : '✎ Modifica';
    $('pr-barra').classList.toggle('in-modifica', modifica); $('pr-aiuto').hidden = !modifica;
    if (sortable) sortable.option('disabled', !modifica);
  };
  $('pr-barra').addEventListener('click', function (e) { // in modifica il tocco apre la scheda invece del sito
    if (!modifica) return;
    if (trascinato) { e.preventDefault(); e.stopPropagation(); return; } // fine di un trascinamento: niente scheda
    var a = e.target.closest('a[data-id]'); if (!a) return;
    e.preventDefault(); e.stopPropagation(); chiudiTendina(); apriPref(a.dataset.id);
  }, true);

  function disegnaPref() {
    var b = $('pr-barra'), sciolti = pref.filter(function (p) { return !p.cartella_id; });
    chiudiTendina();
    if (!pref.length && !cartelle.length) b.innerHTML = '<span class="vuoto">Nessun link: tocca «+ Link» per aggiungere il primo.</span>';
    else b.innerHTML = sciolti.concat(cartelle).sort(function (x, y) { return x.ordine - y.ordine; }).map(function (x) {
      return x.url ? linkA(x) : '<button class="cart" type="button" data-c="' + x.id + '" aria-expanded="false"><span class="ico-l cartella" aria-hidden="true"><svg viewBox="0 0 24 24" width="60%" height="60%" fill="currentColor"><path d="M3 6.5A2.5 2.5 0 0 1 5.5 4h3.6c.7 0 1.3.3 1.8.8L12.2 6h6.3A2.5 2.5 0 0 1 21 8.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 17.5z"/></svg></span><span>' + esc(x.nome) + '</span></button>';
    }).join('');
    [].forEach.call(b.querySelectorAll('.cart'), function (btn) { btn.onclick = function (e) { e.stopPropagation(); if (modifica) apriCart(btn.dataset.c); else apriTendina(btn); }; });
    colonne();
    if (sortable) sortable.destroy();
    sortable = window.Sortable && b.children.length > 1 ? window.Sortable.create(b, { draggable: 'a[data-id],.cart', filter: '.tendina', preventOnFilter: false, ignore: '.niente', forceFallback: true, fallbackTolerance: 4, animation: 150, disabled: !modifica,
      ghostClass: 'sortable-ghost', chosenClass: 'sortable-chosen', fallbackClass: 'sortable-drag',
      onStart: function () { trascinato = true; chiudiTendina(); },
      onEnd: function () { setTimeout(function () { trascinato = false; }, 60); riordina(); } }) : null;
  }

  var tendina = null;
  function chiudiTendina() { if (tendina) { tendina.btn.setAttribute('aria-expanded', 'false'); tendina.el.remove(); tendina = null; } }
  function apriTendina(btn) {
    var stessa = tendina && tendina.btn === btn; chiudiTendina(); if (stessa) return;
    var dentro = pref.filter(function (p) { return p.cartella_id === btn.dataset.c; });
    var el = document.createElement('div'); el.className = 'tendina';
    el.innerHTML = dentro.length ? dentro.map(function (p) { return linkA(p); }).join('') : '<div class="vuoto">Cartella vuota</div>';
    var barra = $('pr-barra'); barra.appendChild(el);
    var x = btn.offsetLeft, max = barra.clientWidth - el.offsetWidth - 6;
    el.style.left = Math.max(6, Math.min(x, max)) + 'px'; el.style.top = (btn.offsetTop + btn.offsetHeight + 4) + 'px';
    btn.setAttribute('aria-expanded', 'true'); tendina = { btn: btn, el: el };
  }
  document.addEventListener('click', function (e) { if (tendina && !e.target.closest('.tendina')) chiudiTendina(); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') chiudiTendina(); });

  // link e cartelle condividono la stessa numerazione (come la barra di Chrome): una cartella viene subito prima dei suoi link
  function maxOrdine() { return pref.concat(cartelle).reduce(function (m, x) { return Math.max(m, x.ordine + 1); }, 0); }
  function riordina() { // ordine dei quadrati trascinati; i link di una cartella la seguono, nel loro ordine
    var cambiP = [], cambiC = [], n = 0;
    function metti(x, lista) { if (x.ordine !== n) { x.ordine = n; lista.push(x); } n++; }
    [].forEach.call($('pr-barra').querySelectorAll(':scope>a[data-id],:scope>.cart'), function (el) {
      if (el.dataset.c) {
        var c = cartelle.filter(function (x) { return x.id === el.dataset.c; })[0]; if (!c) return;
        metti(c, cambiC);
        pref.filter(function (p) { return p.cartella_id === c.id; }).sort(function (a, b) { return a.ordine - b.ordine; }).forEach(function (p) { metti(p, cambiP); });
      } else { var p = pref.filter(function (x) { return x.id === el.dataset.id; })[0]; if (p) metti(p, cambiP); }
    });
    pref.filter(function (p) { return p.cartella_id && !cartelle.some(function (c) { return c.id === p.cartella_id; }); }).forEach(function (p) { metti(p, cambiP); });
    pref.sort(function (a, b) { return a.ordine - b.ordine; }); cartelle.sort(function (a, b) { return a.ordine - b.ordine; });
    disegnaPref();
    if (!cambiP.length && !cambiC.length) return;
    stato($('pr-stato'), 'lav', 'Salvo l\'ordine…');
    Promise.all(cambiP.map(function (p) { return sb('/rest/v1/preferiti?id=eq.' + p.id, 'PATCH', { ordine: p.ordine }, { Prefer: 'return=minimal' }); })
      .concat(cambiC.map(function (c) { return sb('/rest/v1/cartelle?id=eq.' + c.id, 'PATCH', { ordine: c.ordine }, { Prefer: 'return=minimal' }); })))
      .then(function () { stato($('pr-stato'), 'ok', 'Ordine salvato'); })
      .catch(function (e) { stato($('pr-stato'), 'err', e.message); caricaPreferiti(); });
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
    $('pr-cart').innerHTML = '<option value="">Nessuna (nella barra)</option>' + cartelle.map(function (c) { return '<option value="' + c.id + '">' + esc(c.nome) + '</option>'; }).join('');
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
    var o = { url: url, nome: nome, cartella_id: $('pr-cart').value || null };
    if (!apertoP) o.ordine = maxOrdine();
    var fatto = apertoP ? sb('/rest/v1/preferiti?id=eq.' + apertoP.id, 'PATCH', o, { Prefer: 'return=representation' }) : sb('/rest/v1/preferiti', 'POST', o, { Prefer: 'return=representation' });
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
    var o = { nome: nome };
    if (!apertaC) o.ordine = maxOrdine();
    var fatto = apertaC ? sb('/rest/v1/cartelle?id=eq.' + apertaC.id, 'PATCH', o, { Prefer: 'return=representation' }) : sb('/rest/v1/cartelle', 'POST', o, { Prefer: 'return=representation' });
    fatto.then(function (d) {
      var r = d && d[0]; if (!r) throw new Error('Non salvato, riprova');
      if (apertaC) Object.assign(apertaC, r); else cartelle.push(r);
      dC.close(); disegnaPref(); stato($('pr-stato'), 'ok', 'Salvato');
    }).catch(function (er) { $('ca-err').textContent = er.message; });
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

  /* ---------- collegamento con l'area ---------- */
  window.__personale = {
    vista: vista,
    esci: function () { anime = []; pref = []; cartelle = []; note = []; caricati = {}; letti = {}; impronta = {}; chiudiTendina(); }
  };
  // l'area può essere già entrata prima che questo file arrivasse
  if (!$('vista-lavori').hidden || !$('esci').hidden) vista('lavori');
  // tornando sulla pagina si rileggono anime e preferiti
  document.addEventListener('visibilitychange', function () {
    if (document.hidden || !dentro) return;
    if (sezione === 'anime' && !document.querySelector('dialog[open]')) caricaAnime(true);
    if (sezione === 'preferiti' && !document.querySelector('dialog[open]')) caricaPreferiti();
    if (sezione === 'note' && !document.querySelector('dialog[open]')) caricaNote(true);
  });
})();
