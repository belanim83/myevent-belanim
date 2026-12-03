-- ============================================================
-- My Event by BELANIM.FR — étape Spotify (recherche des titres)
-- À coller dans Supabase › SQL Editor › New query, puis « Run ».
-- Le script peut être relancé sans danger.
-- ============================================================

-- Infos du titre choisi par l'invité (pochette, lien d'écoute, source)
alter table public.song_requests add column if not exists track_url text;
alter table public.song_requests add column if not exists cover_url text;
alter table public.song_requests add column if not exists track_source text;

-- Nouvelle version de l'envoi d'une demande invité, avec le titre choisi
create or replace function public.submit_song_request(
  p_guest_code text, p_title text, p_artist text, p_guest_name text,
  p_track_id text, p_track_url text, p_cover_url text, p_source text)
returns void language plpgsql security definer set search_path = public as $$
declare ev public.events;
begin
  select * into ev from public.events where guest_code = upper(trim(p_guest_code));
  if ev.id is null then raise exception 'Soirée introuvable'; end if;
  if ev.request_policy = 'refus' then raise exception 'Les demandes ne sont pas ouvertes pour cette soirée'; end if;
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
grant execute on function public.submit_song_request(text,text,text,text,text,text,text,text) to anon, authenticated;
