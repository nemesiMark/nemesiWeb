/* Nemesi: aperta da file:// (senza server) la pagina non può leggere i caratteri, che allora arrivano da caratteri-dati.js.
   Dalla 4.05 in un file a parte (prima era dentro index.html), per le regole della pagina. */
if (location.protocol === 'file:') document.write('<script src="js/caratteri-dati.js"><\/script>');
