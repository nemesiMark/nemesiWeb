-- Nemesi 4.56: Note di progetto nell'area riservata (sezione Note). Per ogni lavoro: gruppo (sito, app, gioco),
-- repository GitHub, dove sta online, database e altri servizi. Le vede e le cambia solo chi le ha scritte.
create table public.progetti (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(nome) between 1 and 120),
  gruppo text not null default 'sito' check (gruppo in ('sito', 'app', 'gioco')),
  repo text check (length(repo) <= 500),
  online text check (length(online) <= 2000),
  db text check (length(db) <= 2000),
  servizi text check (length(servizi) <= 4000),
  creato timestamptz not null default now(),
  aggiornato timestamptz not null default now()
);
create index progetti_user on public.progetti (user_id);
alter table public.progetti enable row level security;
create policy "solo i propri" on public.progetti for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on table public.progetti from anon;
grant select, insert, update, delete on table public.progetti to authenticated;
