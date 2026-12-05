-- ============================================================
-- My Event by BELANIM.FR — demandes gratuites (au choix par soirée)
-- et demande prioritaire à 5 €
-- À coller dans Supabase › SQL Editor › New query, puis « Run ».
-- Le script peut être relancé sans danger.
-- ============================================================

-- 1. Nouveau réglage par soirée : demandes gratuites proposées ou non
--    (indépendant des demandes payantes : gratuites seules, payantes seules, ou les deux)
--    + prix prioritaire par défaut à 5 €. Ne s'exécute qu'une fois.
do $$ begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'events' and column_name = 'free_requests_enabled') then
    alter table public.events add column free_requests_enabled boolean not null default false;
    -- Les soirées déjà en mode gratuit gardent leurs demandes gratuites
    update public.events set free_requests_enabled = true where payments_enabled = false;
    -- Prix prioritaire : 10 € -> 5 €
    alter table public.events alter column price_priority_cents set default 500;
    update public.events set price_priority_cents = 500 where price_priority_cents = 1000;
  end if;
end $$;

-- 2. Une seule demande gratuite par téléphone et par soirée
alter table public.song_requests add column if not exists device_id text;
create unique index if not exists song_requests_une_gratuite_par_telephone
  on public.song_requests (event_id, device_id)
  where amount_cents is null and device_id is not null;

-- 3. Envoi d'une demande gratuite (page invités, sans compte)
drop function if exists public.submit_song_request(text,text,text,text,text,text,text,text);
create or replace function public.submit_song_request(
  p_guest_code text, p_title text, p_artist text, p_guest_name text,
  p_track_id text, p_track_url text, p_cover_url text, p_source text, p_device_id text)
returns void language plpgsql security definer set search_path = public as $$
declare ev public.events;
begin
  select * into ev from public.events where guest_code = upper(trim(p_guest_code));
  if ev.id is null then raise exception 'Soirée introuvable'; end if;
  if ev.request_policy = 'refus' then raise exception 'Les demandes ne sont pas ouvertes pour cette soirée'; end if;
  if not ev.free_requests_enabled then raise exception 'Les demandes gratuites ne sont pas proposées pour cette soirée : rechargez la page'; end if;
  if ev.guests_open_from is null or now() < ev.guests_open_from or now() > ev.guests_open_to then
    raise exception 'Les demandes sont fermées pour le moment';
  end if;
  if p_device_id is null or p_device_id !~ '^[A-Za-z0-9-]{16,64}$' then raise exception 'Rechargez la page puis réessayez'; end if;
  if exists (select 1 from public.song_requests
             where event_id = ev.id and device_id = p_device_id and amount_cents is null) then
    raise exception '%', case when ev.payments_enabled
      then 'Vous avez déjà utilisé votre demande gratuite pour cette soirée. Vous pouvez faire une demande payante.'
      else 'Vous avez déjà utilisé votre demande gratuite pour cette soirée.' end;
  end if;
  if length(trim(p_title)) = 0 or length(p_title) > 200 then raise exception 'Titre invalide'; end if;
  insert into public.song_requests (event_id, title, artist, guest_name, spotify_track_id, track_url, cover_url, track_source, device_id)
  values (ev.id, left(trim(p_title),200), left(trim(coalesce(p_artist,'')),200), left(trim(coalesce(p_guest_name,'')),60),
    case when p_source = 'spotify' and p_track_id ~ '^[A-Za-z0-9]{22}$' then p_track_id end,
    case when p_track_url ~ '^https://(open\.spotify\.com|www\.deezer\.com)/' then left(p_track_url,300) end,
    case when p_cover_url ~ '^https://' then left(p_cover_url,500) end,
    case when p_source in ('spotify','deezer') then p_source end,
    p_device_id);
end $$;
grant execute on function public.submit_song_request(text,text,text,text,text,text,text,text,text) to anon, authenticated;

-- 4. Infos publiques de la soirée pour la page invités (+ demandes gratuites oui/non)
drop function if exists public.guest_event_info(text);
create or replace function public.guest_event_info(p_guest_code text)
returns table (title text, request_policy text, request_conditions text, is_open boolean,
               payments_enabled boolean, price_simple_cents int, price_priority_cents int,
               free_requests_enabled boolean)
language sql stable security definer set search_path = public as $$
  select e.title, e.request_policy, e.request_conditions,
         (e.guests_open_from is not null and now() between e.guests_open_from and e.guests_open_to),
         e.payments_enabled, e.price_simple_cents, e.price_priority_cents, e.free_requests_enabled
  from public.events e where e.guest_code = upper(trim(p_guest_code));
$$;
grant execute on function public.guest_event_info(text) to anon, authenticated;
