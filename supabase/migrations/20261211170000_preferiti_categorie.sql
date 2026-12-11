-- Nemesi 4.64: i Preferiti si dividono in categorie (gruppi con un titolo, uno sotto l'altro).
-- Link e cartelle senza categoria finiscono nel gruppo «Altro», in fondo (non è una riga della tabella).
create table public.categorie (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  nome text not null check (length(nome) between 1 and 60),
  ordine integer not null default 0
);
create index categorie_user on public.categorie (user_id);
alter table public.categorie enable row level security;
create policy "solo i propri" on public.categorie for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on table public.categorie from anon;
grant select, insert, update, delete on table public.categorie to authenticated;

alter table public.preferiti add column categoria_id uuid references public.categorie on delete set null;
alter table public.cartelle add column categoria_id uuid references public.categorie on delete set null;
create index preferiti_categoria on public.preferiti (categoria_id);
create index cartelle_categoria on public.cartelle (categoria_id);

-- Prima sistemazione voluta da Mark (11/12/2026). Un link che c'è già si sposta (esce dalla sua cartella),
-- uno che manca si aggiunge. AnimeWorld e Streaming Community si spostano solo se ci sono già:
-- i loro indirizzi cambiano spesso e li aggiunge Mark.
do $$
declare
  u uuid; c uuid; p uuid; n integer := 0; r record;
  cat text[] := array['Siti', 'Sviluppo', 'News', 'Strumenti', 'Intrattenimento'];
begin
  select id into u from auth.users order by created_at limit 1;
  if u is null then return; end if;
  for r in select * from (values
    (1, 'Nemesi', 'https://nemesiweb.it/', '^https?://(www\.)?nemesiweb\.it'),
    (1, 'Olimp', 'https://nemesimark.github.io/olimp/', 'github\.io/olimp'),
    (1, 'Rain Ink', 'https://nemesimark.github.io/rainInk/', 'github\.io/rainink'),
    (2, 'GitHub', 'https://github.com/', '^https?://(www\.)?github\.com(/[^/]*)?/?$'),
    (2, 'Claude', 'https://claude.ai/', '^https?://(www\.)?claude\.ai'),
    (2, 'ChatGPT', 'https://chatgpt.com/', '^https?://(www\.)?(chatgpt\.com|chat\.openai\.com)'),
    (2, 'Gemini', 'https://gemini.google.com/', '^https?://gemini\.google\.com'),
    (2, 'Google Flow', 'https://labs.google/fx/tools/flow', 'flow\.google\.com|labs\.google/fx/tools/flow'),
    (3, 'ANSA', 'https://www.ansa.it/', '^https?://(www\.)?ansa\.it'),
    (3, 'Il Post', 'https://www.ilpost.it/', '^https?://(www\.)?ilpost\.it'),
    (3, 'HDblog', 'https://www.hdblog.it/', '^https?://(www\.)?hdblog\.it'),
    (3, 'Gazzetta', 'https://www.gazzetta.it/', '^https?://(www\.)?gazzetta\.it'),
    (4, 'Vercel', 'https://vercel.com/', '^https?://(www\.)?vercel\.com'),
    (4, 'Supabase', 'https://supabase.com/dashboard', '^https?://(www\.)?supabase\.com'),
    (4, 'Cloudflare', 'https://dash.cloudflare.com/', '^https?://(www\.|dash\.)?cloudflare\.com'),
    (4, 'Netlify', 'https://app.netlify.com/', '^https?://(www\.|app\.)?netlify\.com'),
    (5, 'YouTube', 'https://www.youtube.com/', '^https?://(www\.|m\.)?youtube\.com'),
    (5, 'AnimeWorld', null, 'animeworld'),
    (5, 'Streaming Community', null, 'streamingcommunity')
  ) as t(k, nome, url, cerca) order by k loop
    -- la categoria si crea al primo link che le appartiene
    select id into c from public.categorie where user_id = u and nome = cat[r.k];
    if c is null then
      insert into public.categorie (user_id, nome, ordine) values (u, cat[r.k], r.k) returning id into c;
    end if;
    select id into p from public.preferiti where user_id = u and url ~* r.cerca order by ordine limit 1;
    if p is not null then
      update public.preferiti set categoria_id = c, cartella_id = null, nome = r.nome, ordine = n where id = p;
    elsif r.url is not null then
      insert into public.preferiti (user_id, nome, url, categoria_id, ordine) values (u, r.nome, r.url, c, n);
    end if;
    n := n + 1;
  end loop;
  -- tutto il resto (cartella «Lavori», Word, Excel…) va in «Altro», dopo, nel suo ordine di prima
  update public.cartelle set ordine = ordine + n where user_id = u and categoria_id is null;
  update public.preferiti set ordine = ordine + n where user_id = u and categoria_id is null;
end $$;
