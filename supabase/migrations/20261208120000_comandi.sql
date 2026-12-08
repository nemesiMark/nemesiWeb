-- Nemesi 4.20: Comandi nell'area riservata. Ogni comando ha un nome, l'app da portare davanti e i tasti da premere;
-- li preme sul Mac il comando rapido «Nemesi Comandi» (Comandi Rapidi + AppleScript), che accetta solo la chiave di Mark.
create table public.comandi (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(nome) between 1 and 80),
  app text check (length(app) <= 80),
  tasti text not null check (length(tasti) between 1 and 300),
  creato timestamptz not null default now()
);
create index comandi_user on public.comandi (user_id);
alter table public.comandi enable row level security;
create policy "solo i propri" on public.comandi for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- la chiave che il comando rapido controlla prima di premere i tasti (un'altra pagina non la conosce)
create table public.comandi_chiave (
  user_id uuid primary key default auth.uid() references auth.users on delete cascade,
  chiave text not null default replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '')
);
alter table public.comandi_chiave enable row level security;
create policy "solo la propria" on public.comandi_chiave for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

revoke all on table public.comandi, public.comandi_chiave from anon;
grant select, insert, update, delete on table public.comandi, public.comandi_chiave to authenticated;
