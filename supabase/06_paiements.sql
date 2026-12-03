-- ============================================================
-- My Event by BELANIM.FR — demandes payantes (Stripe)
-- À coller dans Supabase › SQL Editor › New query, puis « Run ».
-- Le script peut être relancé sans danger.
-- ============================================================

-- Réglages de paiement par soirée (activés par défaut)
alter table public.events add column if not exists payments_enabled boolean not null default true;
alter table public.events add column if not exists price_simple_cents int not null default 100 check (price_simple_cents >= 50);
alter table public.events add column if not exists price_priority_cents int not null default 1000 check (price_priority_cents >= 50);

-- Paiement de chaque demande
alter table public.song_requests add column if not exists priority boolean not null default false;
alter table public.song_requests add column if not exists amount_cents int;
alter table public.song_requests add column if not exists payment_intent_id text;
alter table public.song_requests add column if not exists payment_status text not null default 'aucun';
do $$ begin
  alter table public.song_requests add constraint song_requests_payment_status_check
    check (payment_status in ('aucun','en_cours','autorise','debite','annule','echec'));
exception when duplicate_object then null; end $$;

-- Demande gratuite : refusée si la soirée est en mode payant
-- (les demandes payantes passent par la fonction Netlify « paiement »)
create or replace function public.submit_song_request(
  p_guest_code text, p_title text, p_artist text, p_guest_name text,
  p_track_id text, p_track_url text, p_cover_url text, p_source text)
returns void language plpgsql security definer set search_path = public as $$
declare ev public.events;
begin
  select * into ev from public.events where guest_code = upper(trim(p_guest_code));
  if ev.id is null then raise exception 'Soirée introuvable'; end if;
  if ev.request_policy = 'refus' then raise exception 'Les demandes ne sont pas ouvertes pour cette soirée'; end if;
  if ev.payments_enabled then raise exception 'Les demandes de cette soirée sont payantes : rechargez la page'; end if;
  if ev.guests_open_from is null or now() < ev.guests_open_from or now() > ev.guests_open_to then
    raise exception 'Les demandes sont fermées pour le moment';
  end if;
  if length(trim(p_title)) = 0 or length(p_title) > 200 then raise exception 'Titre invalide'; end if;
  insert into public.song_requests (event_id, title, artist, guest_name, spotify_track_id, track_url, cover_url, track_source)
  values (ev.id, left(trim(p_title),200), left(trim(coalesce(p_artist,'')),200), left(trim(coalesce(p_guest_name,'')),60),
    case when p_source = 'spotify' and p_track_id ~ '^[A-Za-z0-9]{22}$' then p_track_id end,
    case when p_track_url ~ '^https://(open\.spotify\.com|www\.deezer\.com)/' then left(p_track_url,300) end,
    case when p_cover_url ~ '^https://' then left(p_cover_url,500) end,
    case when p_source in ('spotify','deezer') then p_source end);
end $$;
-- L'ancienne version (4 paramètres) permettait de contourner le paiement : on la retire
drop function if exists public.submit_song_request(text,text,text,text);

-- Infos publiques de la soirée pour la page invités (sans compte)
create or replace function public.guest_event_info(p_guest_code text)
returns table (title text, request_policy text, request_conditions text, is_open boolean,
               payments_enabled boolean, price_simple_cents int, price_priority_cents int)
language sql stable security definer set search_path = public as $$
  select e.title, e.request_policy, e.request_conditions,
         (e.guests_open_from is not null and now() between e.guests_open_from and e.guests_open_to),
         e.payments_enabled, e.price_simple_cents, e.price_priority_cents
  from public.events e where e.guest_code = upper(trim(p_guest_code));
$$;
grant execute on function public.guest_event_info(text) to anon, authenticated;
