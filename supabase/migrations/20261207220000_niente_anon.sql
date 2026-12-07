-- Nemesi 4.05: i visitatori senza accesso (ruolo «anon») non hanno più nessun permesso sui dati privati.
-- Le regole RLS li fermavano già; adesso non arrivano neanche alle tabelle. «contenuti» resta leggibile da tutti
-- (sono i testi e le foto del sito), ma anon non può più provare a scriverci.
revoke all on table public.anime, public.cartelle, public.preferiti, public.note,
  public.impostazioni, public.amministratori from anon;
revoke insert, update, delete, truncate, references, trigger on table public.contenuti from anon;
-- anche le tabelle che verranno: anon non riceve più permessi in automatico (si danno a mano, se servono)
alter default privileges in schema public revoke all on tables from anon;
alter default privileges in schema public revoke all on sequences from anon;
alter default privileges in schema public revoke all on functions from anon;
