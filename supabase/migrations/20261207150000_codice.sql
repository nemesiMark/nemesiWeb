-- Nemesi 3.98: codice di Google Authenticator (MFA TOTP di Supabase).
-- Se l'account ha un codice attivo, i dati si leggono e si scrivono solo con un accesso fatto anche con il codice
-- («aal2»): con la sola password (anche chiamando Supabase direttamente) non si vede e non si cambia niente.
-- Finché il codice non è attivo non cambia nulla. La lettura pubblica di «contenuti» (anon) resta com'è.

create function privato.codice_ok() returns boolean
  language sql stable security definer set search_path = '' as $$
  select coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2'
      or not exists (select 1 from auth.mfa_factors where user_id = (select auth.uid()) and status = 'verified')
$$;
revoke execute on function privato.codice_ok() from public, anon;
grant execute on function privato.codice_ok() to authenticated;

do $$ declare t text; begin
  foreach t in array array['contenuti', 'impostazioni', 'anime', 'cartelle', 'preferiti', 'note', 'amministratori'] loop
    execute format('create policy "serve il codice" on public.%I as restrictive for all to authenticated
      using ((select privato.codice_ok())) with check ((select privato.codice_ok()))', t);
  end loop;
end $$;

create policy "foto: serve il codice" on storage.objects as restrictive for all to authenticated
  using ((select privato.codice_ok())) with check ((select privato.codice_ok()));
