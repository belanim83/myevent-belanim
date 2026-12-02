-- ============================================================
-- My Event by BELANIM.FR — base de données (étape 4.1)
-- À coller dans Supabase › SQL Editor › New query, puis « Run ».
-- Le script peut être relancé sans danger.
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- Profils (1 par compte) ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  role text not null default 'client' check (role in ('client','dj')),
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email) values (new.id, new.email)
  on conflict (id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.is_dj()
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and role = 'dj');
$$;

-- ---------- Codes lisibles (sans 0/O/1/I) ----------
create or replace function public.gen_code(n int default 4)
returns text language plpgsql as $$
declare chars text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; res text := ''; i int;
begin
  for i in 1..n loop
    res := res || substr(chars, 1 + floor(random() * length(chars))::int, 1);
  end loop;
  return res;
end $$;

-- ---------- Événements ----------
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,                       -- ex. « Julie & Thomas »
  event_type text not null default 'Mariage',
  event_date date not null,
  venue text,
  client_email text,                         -- e-mail du client invité
  client_user_id uuid references auth.users(id) on delete set null,
  access_code text unique not null default (public.gen_code(4) || '-' || public.gen_code(4)),  -- code client
  guest_code text unique not null default (public.gen_code(6)),                            -- QR invités
  guests_open_from timestamptz,              -- ouverture des demandes invités
  guests_open_to timestamptz,                -- fermeture des demandes invités
  request_policy text not null default 'conditions' check (request_policy in ('refus','accord','conditions')),
  request_conditions text,
  quote_signed_at timestamptz,               -- signature du devis
  material_locked boolean not null default false,
  spotify_playlist_id text,
  created_at timestamptz not null default now()
);

-- Verrouillage automatique du matériel à la signature du devis
create or replace function public.lock_material_on_signature()
returns trigger language plpgsql as $$
begin
  if new.quote_signed_at is not null and (old.quote_signed_at is null) then
    new.material_locked := true;
  end if;
  return new;
end $$;
drop trigger if exists trg_lock_material on public.events;
create trigger trg_lock_material before update on public.events
  for each row execute function public.lock_material_on_signature();

-- Le client rattache l'événement à son compte avec son code d'accès
create or replace function public.claim_event(p_code text)
returns uuid language plpgsql security definer set search_path = public as $$
declare ev uuid;
begin
  update public.events
     set client_user_id = auth.uid()
   where upper(access_code) = upper(trim(p_code))
     and (client_user_id is null or client_user_id = auth.uid())
  returning id into ev;
  if ev is null then raise exception 'Code invalide ou déjà utilisé'; end if;
  return ev;
end $$;

-- ---------- Rubriques de la fiche (1 ligne par rubrique) ----------
create table if not exists public.event_sections (
  event_id uuid references public.events(id) on delete cascade,
  section text not null check (section in ('general','logistique','animations','deroule','musique')),
  data jsonb not null default '{}'::jsonb,
  status text not null default 'a_remplir' check (status in ('a_remplir','envoye','valide')),
  locked_fields text[] not null default '{}',   -- champs verrouillés par le DJ
  updated_at timestamptz not null default now(),
  primary key (event_id, section)
);

-- Création automatique des 5 rubriques pour chaque nouvel événement
create or replace function public.create_sections()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.event_sections (event_id, section)
  select new.id, s from unnest(array['general','logistique','animations','deroule','musique']) s
  on conflict do nothing;
  return new;
end $$;
drop trigger if exists trg_create_sections on public.events;
create trigger trg_create_sections after insert on public.events
  for each row execute function public.create_sections();

-- ---------- Échanges (main courante) ----------
create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  author_id uuid references auth.users(id) on delete set null,
  author_role text not null check (author_role in ('client','dj','systeme')),
  body text not null,
  created_at timestamptz not null default now()
);

-- ---------- Documents ----------
create table if not exists public.documents (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  kind text not null check (kind in ('devis','devis_modifie','contrat','facture_acompte','facture_solde','autre')),
  title text not null,
  status text not null default 'a_signer' check (status in ('a_signer','signe','paye','a_venir','info')),
  file_path text,                            -- chemin dans le stockage Supabase
  created_at timestamptz not null default now()
);

-- ---------- Demandes de modification du matériel ----------
create table if not exists public.material_requests (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  body text not null,
  status text not null default 'en_attente' check (status in ('en_attente','devis_envoye','acceptee','refusee')),
  created_at timestamptz not null default now()
);

-- ---------- Demandes des invités (QR code) ----------
create table if not exists public.song_requests (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  title text not null,
  artist text,
  guest_name text,
  spotify_track_id text,
  status text not null default 'en_attente' check (status in ('en_attente','accepte','refuse','joue')),
  created_at timestamptz not null default now()
);

-- Les invités n'ont pas de compte : ils passent par cette fonction,
-- qui vérifie le code de la soirée et la plage horaire.
create or replace function public.submit_song_request(p_guest_code text, p_title text, p_artist text, p_guest_name text)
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
  insert into public.song_requests (event_id, title, artist, guest_name)
  values (ev.id, left(trim(p_title),200), left(trim(coalesce(p_artist,'')),200), left(trim(coalesce(p_guest_name,'')),60));
end $$;
grant execute on function public.submit_song_request(text,text,text,text) to anon, authenticated;

-- ============================================================
-- Sécurité : chacun ne voit que ce qui le concerne (RLS)
-- ============================================================
alter table public.profiles          enable row level security;
alter table public.events            enable row level security;
alter table public.event_sections    enable row level security;
alter table public.messages          enable row level security;
alter table public.documents         enable row level security;
alter table public.material_requests enable row level security;
alter table public.song_requests     enable row level security;

create or replace function public.is_event_client(e uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.events where id = e and client_user_id = auth.uid());
$$;

-- profiles
drop policy if exists p_profiles_self on public.profiles;
create policy p_profiles_self on public.profiles for select using (id = auth.uid() or public.is_dj());

-- events : le DJ gère tout, le client voit le sien
drop policy if exists p_events_dj on public.events;
create policy p_events_dj on public.events for all using (public.is_dj()) with check (public.is_dj());
drop policy if exists p_events_client on public.events;
create policy p_events_client on public.events for select using (client_user_id = auth.uid());

-- sections : le client modifie tant que la rubrique n'est pas validée
-- et que le matériel n'est pas verrouillé (rubrique « animations »)
drop policy if exists p_sections_dj on public.event_sections;
create policy p_sections_dj on public.event_sections for all using (public.is_dj()) with check (public.is_dj());
drop policy if exists p_sections_client_read on public.event_sections;
create policy p_sections_client_read on public.event_sections for select using (public.is_event_client(event_id));
drop policy if exists p_sections_client_write on public.event_sections;
create policy p_sections_client_write on public.event_sections for update
  using (public.is_event_client(event_id) and status <> 'valide'
         and not (section = 'animations' and exists (select 1 from public.events e where e.id = event_id and e.material_locked)))
  with check (public.is_event_client(event_id) and status in ('a_remplir','envoye'));

-- Protection : un client ne peut ni déverrouiller un champ, ni modifier un champ verrouillé
create or replace function public.guard_section_update()
returns trigger language plpgsql security definer set search_path = public as $$
declare k text;
begin
  if not public.is_dj() then
    new.locked_fields := old.locked_fields;
    foreach k in array old.locked_fields loop
      if old.data ? k then new.data := jsonb_set(new.data, array[k], old.data -> k);
      else new.data := new.data - k; end if;
    end loop;
  end if;
  new.updated_at := now();
  return new;
end $$;
drop trigger if exists trg_guard_section on public.event_sections;
create trigger trg_guard_section before update on public.event_sections
  for each row execute function public.guard_section_update();

-- messages
drop policy if exists p_messages_read on public.messages;
create policy p_messages_read on public.messages for select using (public.is_dj() or public.is_event_client(event_id));
drop policy if exists p_messages_write on public.messages;
create policy p_messages_write on public.messages for insert with check (
  author_id = auth.uid() and (
    (author_role = 'dj' and public.is_dj()) or
    (author_role = 'client' and public.is_event_client(event_id))));

-- documents : le DJ dépose, le client consulte
drop policy if exists p_docs_dj on public.documents;
create policy p_docs_dj on public.documents for all using (public.is_dj()) with check (public.is_dj());
drop policy if exists p_docs_client on public.documents;
create policy p_docs_client on public.documents for select using (public.is_event_client(event_id));

-- demandes de modification du matériel
drop policy if exists p_mat_dj on public.material_requests;
create policy p_mat_dj on public.material_requests for all using (public.is_dj()) with check (public.is_dj());
drop policy if exists p_mat_client_read on public.material_requests;
create policy p_mat_client_read on public.material_requests for select using (public.is_event_client(event_id));
drop policy if exists p_mat_client_write on public.material_requests;
create policy p_mat_client_write on public.material_requests for insert with check (public.is_event_client(event_id) and status = 'en_attente');

-- demandes des invités : écriture uniquement via submit_song_request
drop policy if exists p_songs_dj on public.song_requests;
create policy p_songs_dj on public.song_requests for all using (public.is_dj()) with check (public.is_dj());
drop policy if exists p_songs_client on public.song_requests;
create policy p_songs_client on public.song_requests for select using (public.is_event_client(event_id));

-- Mises à jour en direct (échanges et demandes invités)
do $$ begin
  begin alter publication supabase_realtime add table public.messages; exception when others then null; end;
  begin alter publication supabase_realtime add table public.song_requests; exception when others then null; end;
end $$;
