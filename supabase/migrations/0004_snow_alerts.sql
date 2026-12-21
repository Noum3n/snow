-- Gdzie śnieg? - powiadomienia o opadach śniegu (Web Push), 21.12.2026, Notion GS-12
-- Każdy członek wybiera ulubione miejsca i/lub okolicę (czas dojazdu) oraz próg opadu w 48 h.
-- Codzienne zadanie (scripts/alerts.py, klucz tajny) czyta ustawienia, wysyła jedno powiadomienie
-- na śnieżycę i zapisuje, co wysłało. Adresu domowego nie zapisujemy: telefon sam liczy listę
-- miejsc w okolicy i przysyła tylko ich nazwy.
--
-- Klucze powiadomień (VAPID) tworzy samo codzienne zadanie przy pierwszym uruchomieniu i trzyma je w tabeli
-- push_keys, dostępnej tylko dla klucza tajnego. Nikt nie musi ich kopiować ani wklejać.
--
-- Uruchomienie: Supabase > SQL Editor > New query > wklej całość > Run.
-- Na końcu plik uruchamia raz codzienne zadanie (dispatch_daily z 0003), żeby od razu powstały klucze.
-- Na końcu wynik sprawdzenia: wszystkie kolumny muszą mieć "true".

-- ---------------------------------------------------------------- tabele
create table public.alert_settings (
  user_id uuid primary key references public.members (user_id) on delete cascade,
  enabled boolean not null default true,
  threshold_cm int not null default 15 check (threshold_cm between 1 and 100),
  base_threshold_cm int not null default 10 check (base_threshold_cm between 1 and 100),
  base_depth_cm int not null default 30 check (base_depth_cm between 0 and 500),
  kinds text not null default 'both' check (kinds in ('both', 'Zjazdowe', 'Skitury')),
  lang text not null default 'pl' check (lang in ('pl', 'en')),
  favourites text[] not null default '{}' check (cardinality(favourites) <= 200),
  area_minutes int check (area_minutes between 10 and 1440),
  area_places text[] not null default '{}' check (cardinality(area_places) <= 2000),
  updated_at timestamptz not null default now()
);

create table public.push_subscriptions (
  endpoint text primary key check (endpoint like 'https://%' and length(endpoint) <= 1000),
  user_id uuid not null references public.members (user_id) on delete cascade,
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  created_at timestamptz not null default now(),
  last_ok_at timestamptz
);
create index push_subscriptions_user on public.push_subscriptions (user_id);

-- jedna pozycja na śnieżycę w danym miejscu: nowe powiadomienie dopiero, gdy okno opadu zaczyna się po końcu poprzedniego
create table public.alert_log (
  user_id uuid not null references public.members (user_id) on delete cascade,
  place text not null,
  storm_start timestamptz not null,
  storm_end timestamptz not null,
  cm numeric not null,
  sent_at timestamptz not null default now(),
  primary key (user_id, place, storm_start)
);

create table public.push_keys (
  id int primary key default 1 check (id = 1),
  public_key text not null,
  private_key text not null,
  created_at timestamptz not null default now()
);

alter table public.alert_settings     enable row level security;
alter table public.push_keys          enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.alert_log          enable row level security;
-- brak polityk = brak bezpośredniego dostępu; tylko przez funkcje poniżej
revoke all on public.alert_settings, public.push_subscriptions, public.alert_log, public.push_keys from anon, authenticated;

-- ---------------------------------------------------------------- funkcje dla członków (telefon)
create function public.get_alert_settings() returns json
language plpgsql stable security definer set search_path = public as $$
declare s public.alert_settings;
begin
  if not public.is_active_member() then raise exception 'forbidden'; end if;
  select * into s from public.alert_settings where user_id = auth.uid();
  return json_build_object(
    'saved', s.user_id is not null,
    'enabled', coalesce(s.enabled, true),
    'threshold_cm', coalesce(s.threshold_cm, 15),
    'base_threshold_cm', coalesce(s.base_threshold_cm, 10),
    'base_depth_cm', coalesce(s.base_depth_cm, 30),
    'kinds', coalesce(s.kinds, 'both'),
    'lang', coalesce(s.lang, 'pl'),
    'favourites', coalesce(s.favourites, '{}'),
    'area_minutes', s.area_minutes,
    'area_count', coalesce(cardinality(s.area_places), 0),
    'devices', (select count(*) from public.push_subscriptions where user_id = auth.uid()),
    'vapid', (select public_key from public.push_keys where id = 1));
end $$;

-- p: {enabled, threshold_cm, base_threshold_cm, base_depth_cm, kinds, lang, favourites[], area_minutes, area_places[]}
-- pola pominięte zostają bez zmian
create function public.save_alert_settings(p jsonb) returns void
language plpgsql volatile security definer set search_path = public as $$
declare arr text[];
begin
  if not public.is_active_member() then raise exception 'forbidden'; end if;
  insert into public.alert_settings (user_id) values (auth.uid()) on conflict (user_id) do nothing;
  update public.alert_settings set
    enabled = coalesce((p->>'enabled')::boolean, enabled),
    threshold_cm = coalesce((p->>'threshold_cm')::int, threshold_cm),
    base_threshold_cm = coalesce((p->>'base_threshold_cm')::int, base_threshold_cm),
    base_depth_cm = coalesce((p->>'base_depth_cm')::int, base_depth_cm),
    kinds = coalesce(p->>'kinds', kinds),
    lang = coalesce(p->>'lang', lang),
    area_minutes = case when p ? 'area_minutes' then (p->>'area_minutes')::int else area_minutes end,
    updated_at = now()
  where user_id = auth.uid();
  if jsonb_typeof(p->'favourites') = 'array' then
    select coalesce(array_agg(distinct left(x, 200)), '{}') into arr from jsonb_array_elements_text(p->'favourites') x;
    update public.alert_settings set favourites = arr where user_id = auth.uid();
  end if;
  if jsonb_typeof(p->'area_places') = 'array' then
    select coalesce(array_agg(distinct left(x, 200)), '{}') into arr from jsonb_array_elements_text(p->'area_places') x;
    update public.alert_settings set area_places = arr where user_id = auth.uid();
  end if;
end $$;

create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if not public.is_active_member() then raise exception 'forbidden'; end if;
  insert into public.push_subscriptions (endpoint, user_id, p256dh, auth) values (p_endpoint, auth.uid(), p_p256dh, p_auth)
    on conflict (endpoint) do update set user_id = auth.uid(), p256dh = excluded.p256dh, auth = excluded.auth, created_at = now();
  insert into public.alert_settings (user_id) values (auth.uid()) on conflict (user_id) do nothing;
end $$;

create function public.delete_push_subscription(p_endpoint text) returns void
language sql volatile security definer set search_path = public as $$
  delete from public.push_subscriptions where endpoint = p_endpoint and user_id = auth.uid()
$$;

-- ---------------------------------------------------------------- funkcje dla codziennego zadania (tylko klucz tajny)
-- aktywni członkowie z włączonymi powiadomieniami i co najmniej jednym telefonem, z ostatnimi śnieżycami
create function public.alerts_pending() returns json
language sql stable security definer set search_path = public as $$
  select coalesce(json_agg(json_build_object(
    'user_id', s.user_id, 'threshold_cm', s.threshold_cm, 'base_threshold_cm', s.base_threshold_cm,
    'base_depth_cm', s.base_depth_cm, 'kinds', s.kinds, 'lang', s.lang, 'favourites', s.favourites, 'area_places', s.area_places,
    'subscriptions', (select json_agg(json_build_object('endpoint', x.endpoint, 'keys', json_build_object('p256dh', x.p256dh, 'auth', x.auth)))
                      from public.push_subscriptions x where x.user_id = s.user_id),
    'storms', (select coalesce(json_object_agg(l.place, l.storm_end), '{}') from
                 (select distinct on (place) place, storm_end from public.alert_log
                   where user_id = s.user_id and storm_end > now() - interval '10 days' order by place, storm_end desc) l))), '[]')
  from public.alert_settings s join public.members m on m.user_id = s.user_id
  where s.enabled and not m.blocked and exists (select 1 from public.push_subscriptions x where x.user_id = s.user_id)
$$;

-- p: [{user_id, place, storm_start, storm_end, cm}]
create function public.alerts_record(p jsonb) returns void
language sql volatile security definer set search_path = public as $$
  insert into public.alert_log (user_id, place, storm_start, storm_end, cm)
  select (x->>'user_id')::uuid, x->>'place', (x->>'storm_start')::timestamptz, (x->>'storm_end')::timestamptz, (x->>'cm')::numeric
  from jsonb_array_elements(p) x
  on conflict do nothing;
  delete from public.alert_log where storm_end < now() - interval '60 days';
$$;

-- klucze powiadomień: zadanie pyta o nie; przy pierwszym uruchomieniu tworzy je i zapisuje (drugie wywołanie nic nie zmienia)
create function public.alerts_keys(p_public text default null, p_private text default null) returns json
language plpgsql volatile security definer set search_path = public as $$
declare k public.push_keys;
begin
  if p_public is not null and p_private is not null then
    insert into public.push_keys (id, public_key, private_key) values (1, p_public, p_private) on conflict (id) do nothing;
  end if;
  select * into k from public.push_keys where id = 1;
  if k.id is null then return null; end if;
  return json_build_object('public', k.public_key, 'private', k.private_key);
end $$;

-- ok = true: telefon przyjął; ok = false: subskrypcja wygasła (HTTP 404/410), usuwamy ją
create function public.alerts_device(p_endpoint text, p_ok boolean) returns void
language plpgsql volatile security definer set search_path = public as $$
begin
  if p_ok then update public.push_subscriptions set last_ok_at = now() where endpoint = p_endpoint;
  else delete from public.push_subscriptions where endpoint = p_endpoint; end if;
end $$;

-- ---------------------------------------------------------------- uprawnienia
revoke all on function public.get_alert_settings(), public.save_alert_settings(jsonb),
  public.save_push_subscription(text, text, text), public.delete_push_subscription(text),
  public.alerts_pending(), public.alerts_record(jsonb), public.alerts_device(text, boolean), public.alerts_keys(text, text)
  from public, anon, authenticated;
grant execute on function public.get_alert_settings(), public.save_alert_settings(jsonb),
  public.save_push_subscription(text, text, text), public.delete_push_subscription(text)
  to authenticated;
do $$ begin
  if exists (select 1 from pg_roles where rolname = 'service_role') then
    grant execute on function public.alerts_pending(), public.alerts_record(jsonb), public.alerts_device(text, boolean),
      public.alerts_keys(text, text) to service_role;
  end if;
end $$;

-- sprawdzenie: wszystkie kolumny powinny mieć "true"
select not has_function_privilege('anon', 'public.alerts_pending()', 'execute') as anon_bez_wysylki,
       not has_function_privilege('authenticated', 'public.alerts_pending()', 'execute') as zalogowani_bez_wysylki,
       not has_table_privilege('authenticated', 'public.push_subscriptions', 'select') as subskrypcje_prywatne,
       not has_function_privilege('authenticated', 'public.alerts_keys(text, text)', 'execute') as klucze_prywatne,
       has_function_privilege('authenticated', 'public.save_alert_settings(jsonb)', 'execute') as ustawienia_dla_czlonkow;

-- pierwsze uruchomienie zadania: tworzy klucze powiadomień (funkcja z 0003; bez niej ten krok nic nie robi)
do $$ begin
  if to_regprocedure('public.dispatch_daily()') is not null then perform public.dispatch_daily(); end if;
end $$;
