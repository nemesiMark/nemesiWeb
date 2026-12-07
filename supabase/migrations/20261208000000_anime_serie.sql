-- Nemesi 4.09: serie a cui appartiene una stagione (nell'elenco «Tutti» le stagioni della stessa serie stanno insieme).
alter table public.anime add column serie text check (length(serie) between 1 and 120);
