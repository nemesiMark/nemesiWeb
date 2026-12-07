-- Nemesi 4.07: anno di uscita degli anime (per le serie a cavallo di due anni, quello d'inizio).
alter table public.anime add column anno smallint check (anno between 1900 and 2100);
