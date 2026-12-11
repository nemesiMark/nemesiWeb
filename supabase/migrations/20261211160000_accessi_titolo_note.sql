-- Nemesi 4.62: campi «Titolo» e «Note» negli accessi (testo libero, facoltativi).
alter table public.accessi add column titolo text check (length(titolo) <= 200);
alter table public.accessi add column note text check (length(note) <= 4000);
