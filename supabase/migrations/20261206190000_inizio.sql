-- Nemesi 3.81: dati dell'area riservata su Supabase.
-- Un solo account (Mark, in «amministratori»). Testi e foto del sito: li leggono tutti, li cambia solo lui.
-- Anime, preferiti e cartelle: li vede e li cambia solo chi li ha creati.

create table public.amministratori (
  user_id uuid primary key references auth.users on delete cascade
);
alter table public.amministratori enable row level security;
create policy "ognuno vede se stesso" on public.amministratori for select to authenticated
  using (user_id = (select auth.uid()));

create function public.e_amministratore() returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.amministratori where user_id = (select auth.uid()))
$$;
revoke execute on function public.e_amministratore() from public, anon;
grant execute on function public.e_amministratore() to authenticated;

-- testi e foto del sito: una riga «testi» e una «immagini» (stesso formato di data/testi.json e data/immagini.json)
create table public.contenuti (
  chiave text primary key check (chiave in ('testi', 'immagini', 'gallerie')),
  valore jsonb not null,
  aggiornato timestamptz not null default now()
);
alter table public.contenuti enable row level security;
create policy "tutti leggono" on public.contenuti for select to anon, authenticated using (true);
create policy "l'amministratore scrive" on public.contenuti for all to authenticated
  using ((select public.e_amministratore())) with check ((select public.e_amministratore()));

-- impostazioni private (es. indirizzo del Deploy Hook di Vercel)
create table public.impostazioni (
  chiave text primary key,
  valore text not null
);
alter table public.impostazioni enable row level security;
create policy "solo l'amministratore" on public.impostazioni for all to authenticated
  using ((select public.e_amministratore())) with check ((select public.e_amministratore()));

-- ANIME
create table public.anime (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  titolo text not null check (length(titolo) between 1 and 200),
  stato text not null default 'in_corso' check (stato in ('in_corso', 'finito', 'pausa', 'da_iniziare')),
  uscita text not null default 'settimanale' check (uscita in ('settimanale', 'data')),
  giorno smallint check (giorno between 1 and 7),          -- 1 = lunedì … 7 = domenica
  data date,                                              -- per «data precisa»
  ora time,                                               -- ora italiana
  piattaforma text check (length(piattaforma) <= 80),
  ep_visti integer check (ep_visti >= 0),
  ep_totali integer check (ep_totali >= 0),
  note text check (length(note) <= 2000),
  creato timestamptz not null default now(),
  aggiornato timestamptz not null default now()
);
create index anime_user on public.anime (user_id);

-- PREFERITI
create table public.cartelle (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(nome) between 1 and 60),
  ordine integer not null default 0
);
create index cartelle_user on public.cartelle (user_id);

create table public.preferiti (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(nome) between 1 and 80),
  url text not null check (url ~* '^https?://' and length(url) <= 2000),
  cartella_id uuid references public.cartelle on delete set null,
  ordine integer not null default 0
);
create index preferiti_user on public.preferiti (user_id);
create index preferiti_cartella on public.preferiti (cartella_id);

do $$ declare t text; begin
  foreach t in array array['anime', 'cartelle', 'preferiti'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "solo i propri" on public.%I for all to authenticated
      using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))', t);
  end loop;
end $$;

-- FOTO del sito: cartella pubblica in lettura, scrive solo l'amministratore
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('foto', 'foto', true, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif']);
create policy "foto: l'amministratore carica" on storage.objects for insert to authenticated
  with check (bucket_id = 'foto' and (select public.e_amministratore()));
create policy "foto: l'amministratore cambia" on storage.objects for update to authenticated
  using (bucket_id = 'foto' and (select public.e_amministratore()));
create policy "foto: l'amministratore toglie" on storage.objects for delete to authenticated
  using (bucket_id = 'foto' and (select public.e_amministratore()));
