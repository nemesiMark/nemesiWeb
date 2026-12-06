-- e_amministratore() fuori dallo schema esposto dall'API; contenuti: una sola regola di lettura
create schema if not exists privato;
grant usage on schema privato to authenticated;
create function privato.e_amministratore() returns boolean
  language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.amministratori where user_id = (select auth.uid()))
$$;
revoke execute on function privato.e_amministratore() from public, anon;
grant execute on function privato.e_amministratore() to authenticated;

drop policy "l'amministratore scrive" on public.contenuti;
create policy "l'amministratore aggiunge" on public.contenuti for insert to authenticated
  with check ((select privato.e_amministratore()));
create policy "l'amministratore cambia" on public.contenuti for update to authenticated
  using ((select privato.e_amministratore())) with check ((select privato.e_amministratore()));
create policy "l'amministratore toglie" on public.contenuti for delete to authenticated
  using ((select privato.e_amministratore()));

drop policy "solo l'amministratore" on public.impostazioni;
create policy "solo l'amministratore" on public.impostazioni for all to authenticated
  using ((select privato.e_amministratore())) with check ((select privato.e_amministratore()));

drop policy "foto: l'amministratore carica" on storage.objects;
drop policy "foto: l'amministratore cambia" on storage.objects;
drop policy "foto: l'amministratore toglie" on storage.objects;
create policy "foto: l'amministratore carica" on storage.objects for insert to authenticated
  with check (bucket_id = 'foto' and (select privato.e_amministratore()));
create policy "foto: l'amministratore cambia" on storage.objects for update to authenticated
  using (bucket_id = 'foto' and (select privato.e_amministratore()));
create policy "foto: l'amministratore toglie" on storage.objects for delete to authenticated
  using (bucket_id = 'foto' and (select privato.e_amministratore()));

drop function public.e_amministratore();
