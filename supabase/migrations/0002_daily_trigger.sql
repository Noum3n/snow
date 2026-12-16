-- Gdzie śnieg? - niezawodny poranny start pobierania danych (16.12.2026)
-- Harmonogram GitHuba ("schedule") w tym repo startuje z opóźnieniem do ~20 godzin, więc zadanie
-- uruchamia teraz harmonogram Supabase (pg_cron, dokładny co do minuty). O 04:09 i 05:39 UTC
-- (05:09 i 06:39 w Warszawie zimą) wysyła do GitHuba polecenie "uruchom daily-supabase".
-- Drugie wywołanie to zapas: zadanie samo sprawdza, czy dzisiejsze dane już są, i wtedy nic nie robi.
--
-- Uruchomienie (raz):
-- 1. GitHub > Settings > Developer settings > Fine-grained tokens > Generate new token:
--    Repository access: Only select repositories > Noum3n/snow-app; Permissions: Actions = Read and write.
-- 2. Supabase > SQL Editor, najpierw (wstaw swój token w miejsce github_pat_...):
--      select vault.create_secret('github_pat_...', 'github_dispatch_token');
-- 3. Potem w SQL Editorze wklej całość tego pliku > Run.
-- Sprawdzenie: select * from cron.job_run_details order by start_time desc limit 5;
--              select status_code, content from net._http_response order by id desc limit 5;  (204 = OK)
-- Nowy token po wygaśnięciu: select vault.update_secret(
--   (select id from vault.secrets where name = 'github_dispatch_token'), 'github_pat_...');

create extension if not exists pg_cron;
create extension if not exists pg_net;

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
    url := 'https://api.github.com/repos/Noum3n/snow-app/actions/workflows/daily-supabase.yml/dispatches',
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

select cron.schedule('gdzie-snieg-daily', '9 4 * * *', 'select public.dispatch_daily()');
select cron.schedule('gdzie-snieg-daily-zapas', '39 5 * * *', 'select public.dispatch_daily()');
