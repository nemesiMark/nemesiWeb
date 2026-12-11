-- Nemesi 4.55: «contenuti» non si legge più senza accesso (report di sicurezza dell'11/12/2026, F1).
-- La build di Vercel la legge con la chiave segreta (SUPABASE_SECRET); l'area la legge con l'accesso di Mark.
drop policy "tutti leggono" on public.contenuti;
create policy "l'amministratore legge" on public.contenuti for select to authenticated
  using ((select privato.e_amministratore()));
revoke all on table public.contenuti from anon;
