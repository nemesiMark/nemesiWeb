-- Nemesi 4.64: Streaming Community ha il trattino nell'indirizzo, la prima migrazione non l'aveva trovato.
update public.preferiti p set categoria_id = k.id, cartella_id = null, nome = 'Streaming Community',
  ordine = (select coalesce(max(q.ordine), 0) + 1 from public.preferiti q where q.categoria_id = k.id)
from public.categorie k
where k.user_id = p.user_id and k.nome = 'Intrattenimento' and p.url ~* 'streaming-?community';
