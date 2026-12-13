-- Ce que Supabase met en place avant nos migrations, réduit au strict
-- nécessaire pour les tests de droits sans Docker (lancer.mjs, PGlite).
--
-- La référence reste `supabase test db` sur une base locale Supabase : ce
-- fichier ne sert qu'à faire tourner les MÊMES tests quand Docker manque.
-- Il reproduit : les rôles du site (anon, authenticated, service_role), les
-- droits donnés par défaut aux nouvelles tables et fonctions de « public »,
-- auth.users et auth.uid(), storage.buckets et storage.objects, et le
-- sous-ensemble de pgTAP utilisé par supabase/tests.

create role anon nologin noinherit;
create role authenticated nologin noinherit;
create role service_role nologin noinherit bypassrls;

-- Droits par défaut de Supabase : tout objet créé dans public est ouvert aux
-- rôles du site, sauf retrait explicite par une migration.
grant usage on schema public to anon, authenticated, service_role;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;

-- ---------- auth ----------
create schema auth;
grant usage on schema auth to anon, authenticated, service_role;

create table auth.users (
  id                 uuid primary key,
  email              text,
  raw_user_meta_data jsonb default '{}'::jsonb,
  email_confirmed_at timestamptz,
  invited_at         timestamptz,
  recovery_sent_at   timestamptz,
  last_sign_in_at    timestamptz,
  created_at         timestamptz default now()
);

-- Même lecture du jeton que Supabase.
create function auth.uid() returns uuid language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid
$$;
create function auth.role() returns text language sql stable as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.role', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role')
  )
$$;
create function auth.jwt() returns jsonb language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb
$$;

-- ---------- storage ----------
create schema storage;
grant usage on schema storage to anon, authenticated, service_role;

create table storage.buckets (
  id                 text primary key,
  name               text not null,
  owner              uuid,
  public             boolean default false,
  file_size_limit    bigint,
  allowed_mime_types text[],
  created_at         timestamptz default now(),
  updated_at         timestamptz default now()
);

create table storage.objects (
  id         uuid primary key default gen_random_uuid(),
  bucket_id  text references storage.buckets (id),
  name       text,
  owner      uuid,
  owner_id   text,
  metadata   jsonb,
  created_at timestamptz default now(),
  updated_at timestamptz default now(),
  unique (bucket_id, name)
);

alter table storage.buckets enable row level security;
alter table storage.objects enable row level security;
grant all on storage.objects to anon, authenticated, service_role;
grant select on storage.buckets to anon, authenticated, service_role;

-- ---------- pgTAP (sous-ensemble) ----------
-- plan, no_plan, ok, is, isnt, diag, finish : de quoi lire supabase/tests.
create schema extensions;
create table extensions.tap (numero integer not null, echecs integer not null, prevu integer);
grant all on extensions.tap to public;

create function extensions.no_plan() returns setof boolean language sql as $$
  delete from extensions.tap;
  insert into extensions.tap values (0, 0, null);
  select true where false;
$$;

create function extensions.plan(integer) returns text language sql as $$
  delete from extensions.tap;
  insert into extensions.tap values (0, 0, $1);
  select '1..' || $1;
$$;

create function extensions.ok(boolean, text default '') returns text language plpgsql as $$
declare v_n integer;
begin
  update extensions.tap set numero = numero + 1,
    echecs = echecs + case when coalesce($1, false) then 0 else 1 end
  returning numero into v_n;
  return case when coalesce($1, false) then 'ok ' else 'not ok ' end || v_n || ' - ' || $2;
end $$;

create function extensions.is(anyelement, anyelement, text default '') returns text language plpgsql as $$
declare v_ligne text := extensions.ok($1 is not distinct from $2, $3);
begin
  if $1 is distinct from $2 then
    v_ligne := v_ligne || E'\n#         have: ' || coalesce($1::text, 'NULL')
                       || E'\n#         want: ' || coalesce($2::text, 'NULL');
  end if;
  return v_ligne;
end $$;

create function extensions.isnt(anyelement, anyelement, text default '') returns text language sql as $$
  select extensions.ok($1 is distinct from $2, $3);
$$;

create function extensions.diag(text) returns text language sql as $$ select '# ' || $1 $$;

create function extensions.finish() returns setof text language plpgsql as $$
declare v extensions.tap;
begin
  select * into v from extensions.tap;
  if v.prevu is null then return next '1..' || v.numero; end if;
  if v.prevu is not null and v.prevu <> v.numero then
    return next '# Looks like you planned ' || v.prevu || ' tests but ran ' || v.numero;
  end if;
  if v.echecs > 0 then
    return next '# Looks like you failed ' || v.echecs || ' test of ' || v.numero;
  end if;
end $$;

grant usage on schema extensions to public;
set search_path = "$user", public, extensions;
