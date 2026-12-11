-- Nemesi 4.57: Accessi e API token nella sezione Note dell'area riservata.
-- accessi: email dell'account, modi di accesso (password, passkey, Google, GitHub...) e progetti di quell'account.
-- api_token: titolo, token e link alla pagina dei consumi. Le vede e le cambia solo chi le ha scritte.
create table public.accessi (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  email text not null check (length(email) between 1 and 320),
  login text[] not null default '{}' check (cardinality(login) <= 12),
  progetti text check (length(progetti) <= 4000),
  creato timestamptz not null default now(),
  aggiornato timestamptz not null default now()
);
create index accessi_user on public.accessi (user_id);
alter table public.accessi enable row level security;
create policy "solo i propri" on public.accessi for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on table public.accessi from anon;
grant select, insert, update, delete on table public.accessi to authenticated;

create table public.api_token (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  titolo text not null check (length(titolo) between 1 and 120),
  token text check (length(token) <= 4000),
  monitoraggio text check (length(monitoraggio) <= 2000),
  creato timestamptz not null default now(),
  aggiornato timestamptz not null default now()
);
create index api_token_user on public.api_token (user_id);
alter table public.api_token enable row level security;
create policy "solo i propri" on public.api_token for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on table public.api_token from anon;
grant select, insert, update, delete on table public.api_token to authenticated;
