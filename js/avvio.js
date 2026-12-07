/* Nemesi: avvio della home (dalla 4.05 in un file a parte, prima era dentro index.html, per le regole della pagina). */
/* Prima del disegno: con WebGL la pagina diventa la scena 3D dei mondi; il video dell'apertura (spento dalla 3.81) partiva subito,
   tranne con ?salta, con un indirizzo #sezione, con «riduci movimento» o tornando indietro (per esempio dall'area
   riservata). Dentro un riquadro (anteprima dell'area riservata) la pagina resta ferma: sezioni una sotto l'altra, come senza WebGL. */
(function(){ var d=document.documentElement, ok=false; d.classList.add('js');
  try { if (window.self !== window.top){ d.classList.add('senza-gl'); return; } } catch(e){ d.classList.add('senza-gl'); return; }
  try { var c=document.createElement('canvas'); ok=!!(c.getContext('webgl2')||c.getContext('webgl')); } catch(e){}
  if (!ok){ d.classList.add('senza-gl'); return; }
  d.classList.add('gl');
  var rid=matchMedia('(prefers-reduced-motion: reduce)').matches, nav=null;
  try { nav=performance.getEntriesByType('navigation')[0]; } catch(e){}
  if (rid || /[?&](salta|subito)/.test(location.search) || location.hash.length > 1 || (nav && nav.type === 'back_forward')) return;
  /* dalla 3.81 il video dell'apertura non si mostra (i file video/apertura*.mp4 e js/apertura.js restano):
     per rimetterlo, VIDEO = true e di nuovo <script src="js/apertura.js"> in fondo alla pagina */
  var VIDEO = false; if (!VIDEO) return;
  d.classList.add('avvio');
  var v=document.createElement('video'); v.muted=true; v.defaultMuted=true; v.playsInline=true; v.setAttribute('muted',''); v.setAttribute('playsinline','');
  v.preload='auto'; v.src=innerWidth<innerHeight?'video/apertura-m.mp4?v=4':'video/apertura.mp4?v=4'; window.__videoApertura=v; try { v.load(); } catch(e){} })();
