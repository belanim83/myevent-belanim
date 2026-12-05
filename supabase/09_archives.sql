-- ============================================================
-- My Event by BELANIM.FR — archives des événements
-- À coller dans Supabase › SQL Editor › New query, puis « Run ».
-- Le script peut être relancé sans danger.
-- ============================================================

-- Un événement archivé disparaît des listes du DJ mais reste consultable (et restaurable)
alter table public.events add column if not exists archived_at timestamptz;

-- Sécurité : un événement dont le devis est signé ou l'acompte réglé ne peut pas être supprimé
-- (il peut seulement être archivé, pour garder une trace de la vente)
create or replace function public.guard_event_delete()
returns trigger language plpgsql as $$
begin
  if exists (select 1 from public.quotes
             where event_id = old.id and (status = 'signe' or deposit_status in ('paye','virement'))) then
    raise exception 'Devis signé ou acompte reçu : archivez cet événement au lieu de le supprimer';
  end if;
  return old;
end $$;
drop trigger if exists trg_guard_event_delete on public.events;
create trigger trg_guard_event_delete before delete on public.events
  for each row execute function public.guard_event_delete();
