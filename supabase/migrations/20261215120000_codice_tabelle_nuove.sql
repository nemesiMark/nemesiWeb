-- Nemesi 4.92: «serve il codice» anche sulle tabelle nate dopo il codice di Google Authenticator (20261207150000).
-- Avevano solo «user_id = auth.uid()»: con la sola password, chiamando Supabase direttamente, si leggevano
-- e si cambiavano. Ogni tabella nuova con dati personali deve avere questa regola nella sua migrazione.

do $$ declare t text; begin
  foreach t in array array['comandi', 'comandi_chiave', 'progetti', 'accessi', 'api_token', 'categorie'] loop
    execute format('create policy "serve il codice" on public.%I as restrictive for all to authenticated
      using ((select privato.codice_ok())) with check ((select privato.codice_ok()))', t);
  end loop;
end $$;
