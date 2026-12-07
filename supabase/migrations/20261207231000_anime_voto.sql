-- Nemesi 4.07: voto di Mark agli anime, da 0 a 100.
alter table public.anime add column voto smallint check (voto between 0 and 100);
