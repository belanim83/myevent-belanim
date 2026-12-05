-- ============================================================
-- My Event by BELANIM.FR — votes des invités sur les titres en attente
-- À coller dans Supabase › SQL Editor › New query, puis « Run ».
-- Le script peut être relancé sans danger.
-- ============================================================

-- Réglage par soirée : votes activés (par défaut) ou non
alter table public.events add column if not exists votes_enabled boolean not null default true;

-- Compteurs sur chaque demande
alter table public.song_requests add column if not exists likes int not null default 0;
alter table public.song_requests add column if not exists dislikes int not null default 0;

-- Un vote par téléphone et par titre (modifiable : j'aime / j'aime pas / retirer)
create table if not exists public.song_votes (
  request_id uuid not null references public.song_requests(id) on delete cascade,
  device_id text not null,
  value smallint not null check (value in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (request_id, device_id)
);
alter table public.song_votes enable row level security;
drop policy if exists p_votes_dj on public.song_votes;
create policy p_votes_dj on public.song_votes for select using (public.is_dj());
grant select on public.song_votes to authenticated;
grant all on public.song_votes to service_role;

-- Une demande est « visible au vote » si elle est en attente (et, si payante, carte réservée)
create or replace function public.guest_requests(p_guest_code text, p_device_id text)
returns table (id uuid, title text, artist text, cover_url text, priority boolean, likes int, dislikes int, my_vote smallint)
language sql stable security definer set search_path = public as $$
  select r.id, r.title, r.artist, r.cover_url, r.priority, r.likes, r.dislikes,
         (select v.value from public.song_votes v where v.request_id = r.id and v.device_id = p_device_id)
  from public.song_requests r join public.events e on e.id = r.event_id
  where e.guest_code = upper(trim(p_guest_code)) and e.votes_enabled
    and r.status = 'en_attente' and r.payment_status in ('aucun', 'autorise')
  order by (r.likes - r.dislikes) desc, r.created_at desc
  limit 60;
$$;
grant execute on function public.guest_requests(text, text) to anon, authenticated;

-- Voter : p_value = 1 (j'aime), -1 (j'aime pas), 0 (retirer son vote)
create or replace function public.vote_song(p_guest_code text, p_request_id uuid, p_device_id text, p_value int)
returns void language plpgsql security definer set search_path = public as $$
declare ev public.events; rq public.song_requests;
begin
  select * into ev from public.events where guest_code = upper(trim(p_guest_code));
  if ev.id is null then raise exception 'Soirée introuvable'; end if;
  if not ev.votes_enabled then raise exception 'Les votes ne sont pas ouverts pour cette soirée'; end if;
  if ev.guests_open_from is null or now() < ev.guests_open_from or now() > ev.guests_open_to then
    raise exception 'Les votes sont fermés pour le moment';
  end if;
  if p_device_id is null or p_device_id !~ '^[A-Za-z0-9-]{16,64}$' then raise exception 'Rechargez la page puis réessayez'; end if;
  select * into rq from public.song_requests where id = p_request_id and event_id = ev.id;
  if rq.id is null or rq.status <> 'en_attente' then raise exception 'Ce titre n’est plus en attente'; end if;
  if p_value = 0 then
    delete from public.song_votes where request_id = rq.id and device_id = p_device_id;
  elsif p_value in (-1, 1) then
    insert into public.song_votes (request_id, device_id, value) values (rq.id, p_device_id, p_value)
      on conflict (request_id, device_id) do update set value = excluded.value, created_at = now();
  else raise exception 'Vote invalide'; end if;
  update public.song_requests set
    likes = (select count(*) from public.song_votes where request_id = rq.id and value = 1),
    dislikes = (select count(*) from public.song_votes where request_id = rq.id and value = -1)
  where id = rq.id;
end $$;
grant execute on function public.vote_song(text, uuid, text, int) to anon, authenticated;

-- Infos publiques de la soirée pour la page invités (+ votes oui/non)
drop function if exists public.guest_event_info(text);
create or replace function public.guest_event_info(p_guest_code text)
returns table (title text, request_policy text, request_conditions text, is_open boolean,
               payments_enabled boolean, price_simple_cents int, price_priority_cents int,
               free_requests_enabled boolean, votes_enabled boolean)
language sql stable security definer set search_path = public as $$
  select e.title, e.request_policy, e.request_conditions,
         (e.guests_open_from is not null and now() between e.guests_open_from and e.guests_open_to),
         e.payments_enabled, e.price_simple_cents, e.price_priority_cents, e.free_requests_enabled, e.votes_enabled
  from public.events e where e.guest_code = upper(trim(p_guest_code));
$$;
grant execute on function public.guest_event_info(text) to anon, authenticated;
