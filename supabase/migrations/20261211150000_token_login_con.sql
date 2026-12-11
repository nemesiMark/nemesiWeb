-- Nemesi 4.58: campo «Log in with» negli API token (testo libero: con quale account si entra nel servizio).
alter table public.api_token add column login_con text check (length(login_con) <= 300);
