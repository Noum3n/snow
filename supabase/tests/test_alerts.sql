-- Testy powiadomień o opadach (0004). Lokalnie, na czystym PostgreSQL:
--   psql -v ON_ERROR_STOP=1 -f local_supabase_stub.sql -f ../migrations/0001_init.sql -f ../migrations/0004_snow_alerts.sql -f test_alerts.sql
\set QUIET on
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'admin@example.com'),
  ('00000000-0000-0000-0000-00000000000b', 'ania@example.com'),
  ('00000000-0000-0000-0000-00000000000d', 'obcy@example.com');
select public.bootstrap_admin('admin@example.com');
insert into public.members (user_id, display_name) values ('00000000-0000-0000-0000-00000000000b', 'Ania');
create function pg_temp.as_user(u text) returns void language plpgsql as $$
begin perform set_config('test.uid', u, false); end $$;

-- anon: nic
set role anon;
select pg_temp.as_user('');
do $$ begin
  begin perform public.get_alert_settings(); raise exception 'FAIL: anon czyta ustawienia';
  exception when insufficient_privilege then null; end;
  begin perform public.alerts_pending(); raise exception 'FAIL: anon czyta subskrypcje';
  exception when insufficient_privilege then null; end;
end $$;

-- obcy zalogowany bez zaproszenia: forbidden
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000d');
do $$ begin
  begin perform public.save_push_subscription('https://push.example/x', 'k', 'a'); raise exception 'FAIL: obcy zapisał subskrypcję';
  exception when raise_exception then if sqlerrm <> 'forbidden' then raise; end if; end;
end $$;

-- członek: domyślne ustawienia, zapis, telefon; nie widzi tabel ani cudzych danych
select pg_temp.as_user('00000000-0000-0000-0000-00000000000b');
do $$ declare s json; begin
  s := public.get_alert_settings();
  begin perform public.alerts_keys(); raise exception 'FAIL: członek czyta klucz prywatny';
  exception when insufficient_privilege then null; end;
  assert (s->>'saved')::boolean = false and (s->>'threshold_cm')::int = 15 and (s->>'base_threshold_cm')::int = 10, 'domyślne';
  perform public.save_alert_settings('{"threshold_cm": 20, "favourites": ["Chopok", "Chopok", "Pilsko"], "area_minutes": 120, "area_places": ["A", "B", "C"]}');
  perform public.save_push_subscription('https://push.example/ania', 'key', 'auth');
  s := public.get_alert_settings();
  assert (s->>'threshold_cm')::int = 20, 'próg zapisany';
  assert json_array_length(s->'favourites') = 2, 'ulubione bez powtórzeń';
  assert (s->>'area_count')::int = 3 and (s->>'devices')::int = 1, 'okolica i telefon';
  perform public.save_alert_settings('{"area_minutes": null}');
  s := public.get_alert_settings();
  assert s->>'area_minutes' is null and (s->>'threshold_cm')::int = 20, 'czyszczenie okolicy nie zmienia progu';
  begin perform count(*) from public.push_subscriptions; raise exception 'FAIL: członek czyta tabelę subskrypcji';
  exception when insufficient_privilege then null; end;
  begin perform public.alerts_pending(); raise exception 'FAIL: członek wywołuje wysyłkę';
  exception when insufficient_privilege then null; end;
  begin perform public.save_alert_settings('{"threshold_cm": 0}'); raise exception 'FAIL: próg 0';
  exception when check_violation then null; end;
end $$;

-- admin przejmuje ten sam telefon (inne konto na tym samym iPhonie)
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
do $$ begin
  perform public.save_push_subscription('https://push.example/ania', 'key2', 'auth2');
  perform public.delete_push_subscription('https://push.example/nieistnieje');
end $$;

-- zadanie dzienne (właściciel bazy, jak klucz tajny)
reset role;
do $$ declare p json; begin
  p := public.alerts_pending();
  assert json_array_length(p) = 1, 'tylko konto z telefonem';
  assert p->0->>'user_id' = '00000000-0000-0000-0000-00000000000a', 'telefon przeszedł do admina';
  perform public.alerts_record('[{"user_id":"00000000-0000-0000-0000-00000000000a","place":"Chopok","storm_start":"2026-12-22T00:00+01","storm_end":"2026-12-23T12:00+01","cm":22}]');
  perform public.alerts_record('[{"user_id":"00000000-0000-0000-0000-00000000000a","place":"Chopok","storm_start":"2026-12-22T00:00+01","storm_end":"2026-12-23T12:00+01","cm":22}]');
  p := public.alerts_pending();
  assert (p->0->'storms'->>'Chopok')::timestamptz = '2026-12-23T12:00+01', 'ostatnia śnieżyca';
  perform public.alerts_device('https://push.example/ania', false);
  assert json_array_length(public.alerts_pending()) = 0, 'wygasły telefon usunięty';
  assert public.alerts_keys() is null, 'brak kluczy na start';
  assert public.alerts_keys('PUB', 'PRIV')->>'private' = 'PRIV', 'klucze zapisane';
  assert public.alerts_keys('PUB2', 'PRIV2')->>'public' = 'PUB', 'klucze się nie zmieniają';
  update public.members set blocked = true where user_id = '00000000-0000-0000-0000-00000000000b';
end $$;
set role authenticated;
select pg_temp.as_user('00000000-0000-0000-0000-00000000000a');
do $$ begin
  assert public.get_alert_settings()->>'vapid' = 'PUB', 'klucz publiczny dla członka';
end $$;
\echo 'test_alerts: OK'
