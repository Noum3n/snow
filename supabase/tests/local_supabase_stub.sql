-- Atrapa elementów Supabase do testów lokalnych na czystym PostgreSQL (NIE uruchamiać w Supabase).
-- Role anon/authenticated, schemat auth z tabelą users i funkcją auth.uid() czytającą „zalogowanego” z ustawienia sesji.
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon nologin; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated nologin; end if;
end $$;
create schema auth;
create schema extensions;
create extension pgcrypto with schema extensions;
create table auth.users (id uuid primary key default gen_random_uuid(), email text unique not null,
  encrypted_password text, updated_at timestamptz);
create table auth.identities (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users (id) on delete cascade, provider text, identity_data jsonb);
create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users (id) on delete cascade);
create table auth.refresh_tokens (id bigserial primary key, token text, user_id varchar(255), session_id uuid references auth.sessions (id) on delete cascade);
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('test.uid', true), '')::uuid
$$;
grant usage on schema auth, extensions to anon, authenticated;
grant execute on function auth.uid() to anon, authenticated;
grant usage on schema public to anon, authenticated;
-- Supabase domyślnie nadaje anon/authenticated prawa do tabel w public (chroni je RLS) — odtwarzamy to
alter default privileges in schema public grant all on tables to anon, authenticated;
-- Gdzie śnieg: atrapa Storage (buckets + objects z RLS)
create schema storage;
create table storage.buckets (id text primary key, name text not null, public boolean default false);
create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id), name text);
alter table storage.objects enable row level security;
grant usage on schema storage to anon, authenticated;
grant select on storage.objects, storage.buckets to anon, authenticated;
