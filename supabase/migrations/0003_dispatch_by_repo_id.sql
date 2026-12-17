-- Gdzie śnieg? - poranny start pobierania danych niezależny od nazwy repo (17.12.2026)
-- 0002 wysyłało polecenie na adres z nazwą repo (Noum3n/snow-app). Po zmianie nazwy repo ten adres
-- przestałby działać, więc teraz używamy stałego numeru repo (1493996262), który nie zmienia się przy
-- zmianie nazwy ani widoczności. Token w Vault zostaje ten sam.
--
-- Uruchomienie: Supabase > SQL Editor > wklej całość > Run.
-- Sprawdzenie (oba wyniki muszą być "false", czyli użytkownicy aplikacji nie mogą tego wywołać):
--   select has_function_privilege('anon', 'public.dispatch_daily()', 'execute') as anon,
--          has_function_privilege('authenticated', 'public.dispatch_daily()', 'execute') as zalogowani;

create or replace function public.dispatch_daily()
returns bigint
language plpgsql
security definer
set search_path = ''
as $$
declare
  tok text;
begin
  select decrypted_secret into tok from vault.decrypted_secrets where name = 'github_dispatch_token';
  if tok is null then
    raise warning 'Brak tokenu github_dispatch_token w Vault';
    return null;
  end if;
  return net.http_post(
    url := 'https://api.github.com/repositories/1493996262/actions/workflows/daily-supabase.yml/dispatches',
    headers := jsonb_build_object(
      'Authorization', 'Bearer ' || tok,
      'Accept', 'application/vnd.github+json',
      'X-GitHub-Api-Version', '2022-11-28',
      'User-Agent', 'gdzie-snieg-cron'),
    body := jsonb_build_object('ref', 'main', 'inputs', jsonb_build_object('auto', 'true'))
  );
end;
$$;

-- Tylko harmonogram (rola postgres) może to wywołać, nie użytkownicy aplikacji.
revoke all on function public.dispatch_daily() from public, anon, authenticated;

select has_function_privilege('anon', 'public.dispatch_daily()', 'execute') as anon,
       has_function_privilege('authenticated', 'public.dispatch_daily()', 'execute') as zalogowani;
