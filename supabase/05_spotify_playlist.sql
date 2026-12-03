-- ============================================================
-- My Event by BELANIM.FR — étape Spotify, partie 2 (playlist automatique)
-- À coller dans Supabase › SQL Editor › New query, puis « Run ».
-- Le script peut être relancé sans danger.
-- ============================================================

-- Connexion au compte Spotify BELANIM.FR (une seule ligne, lisible par le DJ uniquement)
create table if not exists public.spotify_auth (
  id int primary key default 1 check (id = 1),
  refresh_token text,
  access_token text,
  expires_at timestamptz,
  account_name text,
  updated_at timestamptz not null default now()
);
alter table public.spotify_auth enable row level security;
drop policy if exists p_spotify_dj on public.spotify_auth;
create policy p_spotify_dj on public.spotify_auth for all using (public.is_dj()) with check (public.is_dj());
grant select, insert, update, delete on public.spotify_auth to authenticated;
revoke all on public.spotify_auth from anon;

-- Titre ajouté à la playlist de la soirée ?
alter table public.song_requests add column if not exists in_playlist boolean not null default false;
