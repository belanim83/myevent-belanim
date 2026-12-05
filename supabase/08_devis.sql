-- ============================================================
-- My Event by BELANIM.FR — devis (création, envoi, signature, acompte)
-- À coller dans Supabase › SQL Editor › New query, puis « Run ».
-- Le script peut être relancé sans danger. Il n'ajoute que des éléments
-- nouveaux : rien ne change pour les événements existants.
-- ============================================================

create extension if not exists pgcrypto;

create table if not exists public.quotes (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  number text unique not null,                       -- ex. 20261205-01
  status text not null default 'brouillon',
  data jsonb not null default '{}'::jsonb,           -- essentiel, client, lignes, observations
  total_cents int not null default 0,                -- total sans les options
  public_token text unique not null default encode(gen_random_bytes(18), 'hex'),  -- lien client (sans compte)
  sent_at timestamptz,
  signed_at timestamptz,
  signed_by text,
  sign_method text,                                  -- appli | pdf
  client_choices jsonb not null default '{}'::jsonb, -- options choisies, photo, CGV
  signed_total_cents int,                            -- total avec les options choisies
  deposit_cents int,
  deposit_status text not null default 'aucun',      -- aucun | en_cours | paye | virement
  deposit_payment_intent text,
  deposit_paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
do $$ begin
  alter table public.quotes add constraint quotes_status_check check (status in ('brouillon','envoye','signe','refuse'));
exception when duplicate_object then null; end $$;
do $$ begin
  alter table public.quotes add constraint quotes_deposit_check check (deposit_status in ('aucun','en_cours','paye','virement'));
exception when duplicate_object then null; end $$;
create index if not exists quotes_event_idx on public.quotes (event_id);

alter table public.quotes enable row level security;
drop policy if exists p_quotes_dj on public.quotes;
create policy p_quotes_dj on public.quotes for all using (public.is_dj()) with check (public.is_dj());
grant select, insert, update, delete on public.quotes to authenticated;

-- Numéro de devis automatique : AAAAMMJJ-NN (heure de Paris), NN = rang du devis dans la journée
create or replace function public.next_quote_number()
returns text language plpgsql security definer set search_path = public as $$
declare p text := to_char(now() at time zone 'Europe/Paris', 'YYYYMMDD'); n int;
begin
  if not public.is_dj() then raise exception 'Réservé au DJ'; end if;
  select coalesce(max(substring(number from 10)::int), 0) + 1 into n
    from public.quotes where number like p || '-%';
  return p || '-' || lpad(n::text, 2, '0');
end $$;
grant execute on function public.next_quote_number() to authenticated;

-- Total d'un devis : lignes incluses non offertes (+ options choisies par le client)
create or replace function public.quote_total(p_data jsonb, p_options text[])
returns int language sql immutable as $$
  select coalesce(sum(round(coalesce(l->>'cpu', l->>'pu')::numeric * 100) * greatest(coalesce(nullif(coalesce(l->>'cqty', l->>'qty'), '')::numeric, 1), 0)), 0)::int
  from jsonb_array_elements(coalesce(p_data->'lines', '[]'::jsonb)) l
  where coalesce((l->>'on')::boolean, false)
    and not coalesce((l->>'offert')::boolean, false)
    and (not coalesce((l->>'option')::boolean, false) or (l->>'id') = any(coalesce(p_options, '{}')));
$$;

-- Lecture du devis par le client, avec son lien (sans compte)
create or replace function public.quote_public(p_token text)
returns jsonb language plpgsql stable security definer set search_path = public as $$
declare q public.quotes; ev public.events;
begin
  select * into q from public.quotes where public_token = p_token and status <> 'brouillon';
  if q.id is null then raise exception 'Devis introuvable'; end if;
  select * into ev from public.events where id = q.event_id;
  return jsonb_build_object(
    'number', q.number, 'status', q.status, 'data', q.data, 'total_cents', q.total_cents,
    'sent_at', q.sent_at, 'signed_at', q.signed_at, 'signed_by', q.signed_by,
    'client_choices', q.client_choices, 'signed_total_cents', q.signed_total_cents,
    'deposit_cents', q.deposit_cents, 'deposit_status', q.deposit_status, 'created_at', q.created_at,
    -- le code de l'espace client n'est donné qu'une fois le devis signé
    'access_code', case when q.status = 'signe' then ev.access_code end);
end $$;
grant execute on function public.quote_public(text) to anon, authenticated;

-- Signature dans l'appli : « Bon pour accord » + options + photo + CGV
create or replace function public.sign_quote(p_token text, p_name text, p_options text[], p_photo boolean, p_cgv boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare q public.quotes; tot int;
begin
  select * into q from public.quotes where public_token = p_token for update;
  if q.id is null or q.status = 'brouillon' then raise exception 'Devis introuvable'; end if;
  if q.status = 'signe' then raise exception 'Ce devis est déjà signé'; end if;
  if q.status <> 'envoye' then raise exception 'Ce devis n’est plus valable : contactez BELANIM.FR'; end if;
  if not coalesce(p_cgv, false) then raise exception 'Merci d’accepter les conditions générales de vente'; end if;
  if length(trim(coalesce(p_name, ''))) < 3 then raise exception 'Indiquez vos nom et prénom'; end if;
  tot := public.quote_total(q.data, p_options);
  update public.quotes set
    status = 'signe', signed_at = now(), signed_by = left(trim(p_name), 120), sign_method = 'appli',
    client_choices = jsonb_build_object('options', coalesce(to_jsonb(p_options), '[]'::jsonb), 'photo', coalesce(p_photo, false), 'cgv', true),
    signed_total_cents = tot,
    deposit_cents = round(tot * coalesce((q.data->>'deposit_pct')::numeric, 30) / 100),
    updated_at = now()
  where id = q.id;
  -- Devis signé = matériel verrouillé (déclencheur existant)
  update public.events set quote_signed_at = now() where id = q.event_id and quote_signed_at is null;
  return public.quote_public(p_token);
end $$;
grant execute on function public.sign_quote(text, text, text[], boolean, boolean) to anon, authenticated;

-- Droits du serveur (fonctions Netlify avec la clé secrète) sur toutes les tables
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
grant execute on all functions in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;
