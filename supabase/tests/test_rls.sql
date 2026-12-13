-- Testy reguł dostępu, zaproszeń i magazynu danych. Lokalnie, na czystym PostgreSQL:
--   psql -v ON_ERROR_STOP=1 -f local_supabase_stub.sql -f ../migrations/0001_init.sql -f test_rls.sql
-- Każdy blok DO kończy się błędem, jeśli coś działa niezgodnie z założeniami.
\set QUIET on
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'ania@example.com'),
  ('00000000-0000-0000-0000-00000000000d', 'obcy@example.com');
insert into storage.objects (bucket_id, name) values ('data', 'data.json.gz'), ('data', 'places.json.gz');

do $$ begin
  assert public.bootstrap_admin('admin@example.com') = 'ok', 'bootstrap ok';
  assert public.bootstrap_admin('ania@example.com') = 'admin_exists', 'drugi admin niemożliwy';
end $$;
create function pg_temp.as_user(u text) returns void language plpgsql as $$
begin perform set_config('test.uid', u, false); end $$;

-- anon: nie czyta danych ani członków, może sprawdzić kod
set role anon;
select pg_temp.as_user('');
do $$ begin
  assert (select count(*) from storage.objects) = 0, 'FAIL: anon widzi dane';
  assert public.check_invite('NIEMA') = 'invalid', 'check_invite dla anon';
  begin perform count(*) from public.members; raise exception 'FAIL: anon czyta members';
  exception when insufficient_privilege then null; end;
end $$;

-- obcy zalogowany bez zaproszenia: brak danych, brak zaproszeń, brak panelu
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
do $$ begin
  assert (select count(*) from storage.objects) = 0, 'FAIL: obcy widzi dane';
  begin perform public.create_invite('x'); raise exception 'FAIL: obcy utworzył zaproszenie';
  exception when raise_exception then if sqlerrm <> 'forbidden' then raise; end if; end;
  begin perform public.admin_overview(); raise exception 'FAIL: obcy widzi panel';
  exception when raise_exception then if sqlerrm <> 'forbidden' then raise; end if; end;
  begin perform public.bootstrap_admin('obcy@example.com'); raise exception 'FAIL: bootstrap dostępny';
  exception when insufficient_privilege then null; end;
  assert public.redeem_invite('NIEMA', 'x') = 'invalid', 'zły kod';
end $$;

-- admin: widzi dane, tworzy zaproszenie
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
create temp table t_code (c text);
grant all on t_code to authenticated, anon;
do $$ declare c text; begin
  assert (select count(*) from storage.objects) = 2, 'FAIL: admin nie widzi danych';
  c := public.create_invite('dla Ani');
  assert length(c) = 10, 'kod 10 znaków';
  insert into t_code values (c);
  assert public.check_invite(lower(c)) = 'valid', 'kod ważny (bez względu na wielkość liter)';
end $$;

-- Ania realizuje zaproszenie i widzi dane; drugi raz kod nie działa
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ declare c text := (select c from t_code); begin
  assert public.redeem_invite(c, 'Ania') = 'ok', 'redeem ok';
  assert public.redeem_invite(c, 'Ania') = 'already', 'już członek';
  assert (select count(*) from storage.objects) = 2, 'FAIL: członek nie widzi danych';
  assert (select count(*) from public.members) = 1, 'członek widzi tylko siebie';
  begin perform public.admin_overview(); raise exception 'FAIL: członek widzi panel';
  exception when raise_exception then if sqlerrm <> 'forbidden' then raise; end if; end;
  begin update public.members set is_admin = true where user_id = auth.uid(); raise exception 'FAIL: członek nadał sobie admina';
  exception when insufficient_privilege then null; end;
  begin perform admin_label from public.members; raise exception 'FAIL: członek czyta etykietę admina';
  exception when insufficient_privilege then null; end;
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
do $$ begin
  assert public.redeem_invite((select c from t_code), 'obcy') = 'used', 'FAIL: kod użyty drugi raz';
end $$;

-- admin blokuje Anię: Ania traci dostęp do danych; reset hasła kodem
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
create temp table t_reset (c text);
grant all on t_reset to authenticated, anon;
do $$ declare o json; begin
  o := public.admin_overview();
  assert json_array_length(o->'members') = 2, 'dwa konta';
  assert (o->'invites'->0->>'status') = 'used', 'status zaproszenia';
  perform public.admin_set_blocked('00000000-0000-0000-0000-00000000000b', true);
  insert into t_reset values (public.admin_create_password_reset('00000000-0000-0000-0000-00000000000b'));
  begin perform public.admin_set_blocked('00000000-0000-0000-0000-00000000000a', true); raise exception 'FAIL: admin zablokował siebie';
  exception when raise_exception then if sqlerrm <> 'cannot_block_self' then raise; end if; end;
end $$;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ begin
  assert (select count(*) from storage.objects) = 0, 'FAIL: zablokowany widzi dane';
end $$;
set role anon;
select pg_temp.as_user('');
do $$ declare c text := (select c from t_reset); begin
  assert public.reset_password_with_code('ania@example.com', c, 'krotkie') = 'weak', 'słabe hasło';
  assert public.reset_password_with_code('obcy@example.com', c, 'dlugiehaslo') = 'invalid', 'zły e-mail';
  assert public.reset_password_with_code('ania@example.com', c, 'dlugiehaslo') = 'ok', 'reset ok';
  assert public.reset_password_with_code('ania@example.com', c, 'dlugiehaslo2') = 'used', 'kod jednorazowy';
end $$;

-- wygasłe i anulowane zaproszenia, limit kont
reset role;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
set role authenticated;
do $$ declare c text; c2 text; begin
  c := public.create_invite('x');
  perform public.revoke_invite(c);
  assert public.check_invite(c) = 'revoked', 'anulowane';
  perform public.admin_set_limits(2, 7);
  c2 := public.create_invite('y');
  assert public.check_invite(c2) = 'full', 'limit kont';
end $$;
reset role;
update public.invites set expires_at = now() - interval '1 day', revoked = false where note = 'x';
do $$ begin assert public.check_invite((select code from public.invites where note = 'x')) = 'expired', 'wygasłe'; end $$;
\echo OK: wszystkie testy SQL przeszły
