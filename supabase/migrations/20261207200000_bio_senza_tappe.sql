-- Nemesi 4.00: Bio senza le quattro tappe del percorso (resta solo il pulsante «Parliamo del tuo progetto»).
-- Toglie dai testi del sito index-t049…index-t056, lasciando gli altri come sono (anche se cambiati dall'area).
update public.contenuti
set valore = (
  select coalesce(jsonb_agg(e order by i), '[]'::jsonb)
  from jsonb_array_elements(valore) with ordinality as t(e, i)
  where e->>'id' not in ('index-t049','index-t050','index-t051','index-t052','index-t053','index-t054','index-t055','index-t056')
), aggiornato = now()
where chiave = 'testi';
