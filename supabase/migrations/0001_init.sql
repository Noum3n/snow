-- Gdzie śnieg? - baza w Supabase: dostęp tylko dla zaproszonych
-- Wzór: apka siłka (Noum3n/gym-tracker, migracje 0001-0005), połączone w jeden skrypt.
-- Konta: e-mail + hasło (Supabase Auth, "Confirm email" wyłączone, bez maili).
-- Aplikację widzą tylko członkowie, którzy zrealizowali zaproszenie od admina.
-- Prognoza i katalog miejsc leżą w prywatnym magazynie "data" (Storage). Czytać mogą tylko aktywni członkowie.
-- Wgrywa je codzienne zadanie GitHub Actions kluczem tajnym (secret key), który omija reguły dostępu.
-- Zapomniane hasło: admin tworzy w panelu jednorazowy kod (24 h), osoba wpisuje go w aplikacji.
--
-- Uruchomienie: Supabase > SQL Editor > wklej całość > Run. Tylko raz, na pustym projekcie.
-- Potem pierwsze konto (admin): Authentication > Users > Add user > Create new user
-- (e-mail + hasło, zaznacz "Auto Confirm User"), a następnie w SQL Editorze:
--   select public.bootstrap_admin('twoj@email');

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------- ustawienia aplikacji
create table public.app_settings (
  id int primary key default 1 check (id = 1),
  max_members int not null default 25 check (max_members between 1 and 1000),
  invite_days int not null default 7 check (invite_days between 1 and 60)
);
insert into public.app_settings default values;

-- ---------------------------------------------------------------- członkowie i zaproszenia
create table public.members (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (length(display_name) <= 60),
  admin_label text not null default '' check (length(admin_label) <= 60),   -- widoczna tylko dla admina
  is_admin boolean not null default false,
  blocked boolean not null default false,
  invited_by uuid references public.members (user_id) on delete set null,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz
);

create table public.invites (
  code text primary key,
  created_by uuid references public.members (user_id) on delete set null,
  note text not null default '' check (length(note) <= 100),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_by uuid references auth.users (id) on delete set null,
  used_at timestamptz,                    -- o wykorzystaniu decyduje used_at (used_by znika po usunięciu konta)
  revoked boolean not null default false
);

create table public.password_resets (
  code text primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_by uuid references public.members (user_id) on delete set null,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default now() + interval '24 hours',
  used_at timestamptz
);

-- ---------------------------------------------------------------- pomocnicze
create function public.is_active_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where user_id = auth.uid() and not blocked)
$$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.members where user_id = auth.uid() and is_admin and not blocked)
$$;

-- czytelny kod: 10 znaków bez mylących (0/O, 1/I/L)
create function public.new_invite_code() returns text
language plpgsql volatile set search_path = public, extensions as $$
declare
  alphabet constant text := 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  b bytea := extensions.gen_random_bytes(10);
  out text := '';
begin
  for i in 0..9 loop
    out := out || substr(alphabet, 1 + (get_byte(b, i) % length(alphabet)), 1);
  end loop;
  return out;
end $$;

-- ---------------------------------------------------------------- RLS
alter table public.app_settings    enable row level security;
alter table public.members         enable row level security;
alter table public.invites         enable row level security;
alter table public.password_resets enable row level security;

create policy members_read_own on public.members for select to authenticated
  using (user_id = auth.uid());
-- app_settings, invites, password_resets: brak polityk = brak bezpośredniego dostępu; tylko przez funkcje poniżej.

revoke all on all tables in schema public from anon;
revoke all on public.app_settings, public.invites, public.password_resets from authenticated;
revoke all on public.members from authenticated;
grant select (user_id, display_name, is_admin, blocked, invited_by, created_at, last_seen_at)
  on public.members to authenticated;

-- ---------------------------------------------------------------- magazyn danych (prognoza, katalog)
insert into storage.buckets (id, name, public) values ('data', 'data', false)
  on conflict (id) do update set public = false;
create policy data_read_members on storage.objects for select to authenticated
  using (bucket_id = 'data' and public.is_active_member());
-- zapis: tylko klucz tajny (GitHub Actions), który omija RLS; brak polityk insert/update/delete

-- ---------------------------------------------------------------- zaproszenia
-- przed zalogowaniem: valid | expired | used | revoked | invalid | full
create function public.check_invite(p_code text) returns text
language plpgsql stable security definer set search_path = public as $$
declare i public.invites; s public.app_settings;
begin
  select * into i from public.invites where code = upper(trim(p_code));
  if not found then return 'invalid'; end if;
  if i.revoked then return 'revoked'; end if;
  if i.used_at is not null then return 'used'; end if;
  if i.expires_at < now() then return 'expired'; end if;
  select * into s from public.app_settings where id = 1;
  if (select count(*) from public.members) >= s.max_members then return 'full'; end if;
  return 'valid';
end $$;

-- po założeniu konta: ok | already | invalid | revoked | used | expired | full
create function public.redeem_invite(p_code text, p_name text default '') returns text
language plpgsql volatile security definer set search_path = public as $$
declare i public.invites; s public.app_settings; uid uuid := auth.uid();
begin
  if uid is null then raise exception 'not_authenticated'; end if;
  if exists (select 1 from public.members where user_id = uid) then return 'already'; end if;
  select * into s from public.app_settings where id = 1 for update;          -- serializacja limitu kont
  select * into i from public.invites where code = upper(trim(p_code)) for update;
  if not found then return 'invalid'; end if;
  if i.revoked then return 'revoked'; end if;
  if i.used_at is not null then return 'used'; end if;
  if i.expires_at < now() then return 'expired'; end if;
  if (select count(*) from public.members) >= s.max_members then return 'full'; end if;
  insert into public.members (user_id, display_name, invited_by, last_seen_at)
    values (uid, left(coalesce(trim(p_name), ''), 60), i.created_by, now());
  update public.invites set used_by = uid, used_at = now() where code = i.code;
  return 'ok';
end $$;

-- nowe zaproszenie: tylko admin (faza 1)
create function public.create_invite(p_note text default '') returns text
language plpgsql volatile security definer set search_path = public as $$
declare s public.app_settings; c text;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  select * into s from public.app_settings where id = 1;
  loop
    c := public.new_invite_code();
    exit when not exists (select 1 from public.invites where code = c);
  end loop;
  insert into public.invites (code, created_by, note, expires_at)
    values (c, auth.uid(), left(coalesce(trim(p_note), ''), 100), now() + make_interval(days => s.invite_days));
  return c;
end $$;

create function public.revoke_invite(p_code text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update public.invites set revoked = true
    where code = upper(trim(p_code)) and used_at is null and not revoked;
end $$;

-- ---------------------------------------------------------------- konto
create function public.touch() returns void
language sql volatile security definer set search_path = public as $$
  update public.members set last_seen_at = now() where user_id = auth.uid()
$$;

create function public.set_display_name(p_name text) returns void
language sql volatile security definer set search_path = public as $$
  update public.members set display_name = left(coalesce(trim(p_name), ''), 60) where user_id = auth.uid()
$$;

create function public.delete_my_account() returns void
language plpgsql volatile security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  if public.is_admin() then raise exception 'admin_cannot_delete'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ---------------------------------------------------------------- zmiana hasła kodem od admina (bez maili)
create function public.admin_create_password_reset(p_user uuid) returns text
language plpgsql volatile security definer set search_path = public as $$
declare c text;
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if not exists (select 1 from public.members where user_id = p_user) then raise exception 'not_a_member'; end if;
  update public.password_resets set used_at = now() where user_id = p_user and used_at is null;
  loop
    c := public.new_invite_code();
    exit when not exists (select 1 from public.password_resets where code = c);
  end loop;
  insert into public.password_resets (code, user_id, created_by) values (c, p_user, auth.uid());
  return c;
end $$;

-- bez logowania: ok | invalid | expired | used | weak; kończy sesje konta na innych urządzeniach
create function public.reset_password_with_code(p_email text, p_code text, p_password text) returns text
language plpgsql volatile security definer set search_path = public, auth, extensions as $$
declare r public.password_resets; uid uuid;
begin
  if p_password is null or length(p_password) < 8 then return 'weak'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  select * into r from public.password_resets where code = upper(trim(p_code)) for update;
  if not found or uid is null or r.user_id <> uid then return 'invalid'; end if;
  if r.used_at is not null then return 'used'; end if;
  if r.expires_at < now() then return 'expired'; end if;
  update auth.users set encrypted_password = extensions.crypt(p_password, extensions.gen_salt('bf', 10)), updated_at = now()
    where id = uid;
  delete from auth.sessions where user_id = uid;
  update public.password_resets set used_at = now() where code = r.code;
  return 'ok';
end $$;

-- ---------------------------------------------------------------- panel admina
create function public.admin_overview() returns json
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  return json_build_object(
    'settings', (select row_to_json(s) from public.app_settings s where id = 1),
    'member_count', (select count(*) from public.members),
    'members', coalesce((select json_agg(json_build_object(
        'user_id', m.user_id, 'email', u.email, 'display_name', m.display_name, 'admin_label', m.admin_label,
        'invite_note', (select i.note from public.invites i where i.used_by = m.user_id order by i.used_at desc limit 1),
        'is_admin', m.is_admin, 'blocked', m.blocked, 'created_at', m.created_at, 'last_seen_at', m.last_seen_at)
        order by m.created_at)
      from public.members m join auth.users u on u.id = m.user_id), '[]'::json),
    'invites', coalesce((select json_agg(json_build_object(
        'code', i.code, 'note', i.note, 'created_at', i.created_at, 'expires_at', i.expires_at,
        'used_at', i.used_at, 'used_by_email', (select u.email from auth.users u where u.id = i.used_by),
        'status', case when i.revoked then 'revoked' when i.used_at is not null then 'used'
                       when i.expires_at < now() then 'expired' else 'pending' end) order by i.created_at desc)
      from public.invites i), '[]'::json)
  );
end $$;

create function public.admin_set_blocked(p_user uuid, p_blocked boolean) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  if p_user = auth.uid() then raise exception 'cannot_block_self'; end if;
  update public.members set blocked = p_blocked where user_id = p_user;
  if p_blocked then delete from auth.sessions where user_id = p_user; end if;
end $$;

create function public.admin_set_label(p_user uuid, p_label text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update public.members set admin_label = left(coalesce(trim(p_label), ''), 60) where user_id = p_user;
end $$;

create function public.admin_set_limits(p_max_members int, p_invite_days int) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_admin() then raise exception 'forbidden'; end if;
  update public.app_settings set max_members = p_max_members, invite_days = p_invite_days where id = 1;
end $$;

-- jednorazowo, z SQL Editora (nie z aplikacji): pierwsze konto staje się adminem
create function public.bootstrap_admin(p_email text) returns text
language plpgsql volatile security definer set search_path = public, auth as $$
declare uid uuid;
begin
  if exists (select 1 from public.members where is_admin) then return 'admin_exists'; end if;
  select id into uid from auth.users where lower(email) = lower(trim(p_email));
  if uid is null then return 'no_such_user'; end if;
  insert into public.members (user_id, display_name, is_admin, last_seen_at) values (uid, 'Admin', true, now())
    on conflict (user_id) do update set is_admin = true, blocked = false;
  return 'ok';
end $$;

-- ---------------------------------------------------------------- uprawnienia do funkcji
revoke all on function public.is_active_member(), public.is_admin(), public.new_invite_code(),
  public.check_invite(text), public.redeem_invite(text, text), public.create_invite(text), public.revoke_invite(text),
  public.touch(), public.set_display_name(text), public.delete_my_account(),
  public.admin_create_password_reset(uuid), public.reset_password_with_code(text, text, text),
  public.admin_overview(), public.admin_set_blocked(uuid, boolean), public.admin_set_label(uuid, text),
  public.admin_set_limits(int, int), public.bootstrap_admin(text)
  from public, anon, authenticated;

grant execute on function public.check_invite(text), public.reset_password_with_code(text, text, text)
  to anon, authenticated;
grant execute on function public.is_active_member(), public.is_admin(), public.redeem_invite(text, text),
  public.create_invite(text), public.revoke_invite(text), public.touch(), public.set_display_name(text),
  public.delete_my_account(), public.admin_create_password_reset(uuid), public.admin_overview(),
  public.admin_set_blocked(uuid, boolean), public.admin_set_label(uuid, text), public.admin_set_limits(int, int)
  to authenticated;
-- bootstrap_admin i new_invite_code: tylko właściciel bazy (SQL Editor)

-- sprawdzenie: wszystkie kolumny powinny mieć "true"
select has_table_privilege('auth.users', 'UPDATE') as zmiana_hasla,
       has_table_privilege('auth.sessions', 'DELETE') as konczenie_sesji,
       exists (select 1 from storage.buckets where id = 'data' and not public) as magazyn_prywatny;
