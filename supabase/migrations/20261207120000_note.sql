-- Nemesi 3.95: Note personali nell'area riservata. Le vede e le cambia solo chi le ha scritte (come Anime e Preferiti).
create table public.note (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  titolo text check (length(titolo) <= 200),
  testo text not null default '' check (length(testo) <= 20000),
  fissata boolean not null default false,
  creato timestamptz not null default now(),
  aggiornato timestamptz not null default now(),
  check (coalesce(length(titolo), 0) + length(testo) > 0)
);
create index note_user on public.note (user_id);
alter table public.note enable row level security;
create policy "solo i propri" on public.note for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
