# Aplikacja śniegowa PL / SK / CZ (projekt prywatny)

Karta projektu (źródło prawdy o celu, zakresie i etapach): Notion, PRIVATE / PROJECTS / "Project - Gdzie śnieg (PL/SK/CZ)", wersja z 12.12.2026. Sprinty i backlog: Notion Tasks, projekt Gdzie śnieg. Research rynku i danych: docs/research/. Start: 11.12.2026; MVP ok. 18.12.2026.

Ten plik to kontekst projektu dla Claude Code. Umieść go w głównym folderze projektu.

## O mnie i sposobie pracy
- Mam na imię Pablo. Nie jestem programistą: prowadź mnie krok po kroku i tłumacz zwięźle.
- Instrukcje: najpierw plan ogólny, potem kroki szczegółowe.
- Zanim zarekomendujesz rozwiązanie, zadaj pytania.
- W polskich tekstach nie używaj pauz ani półpauz (tylko krótki dywiz, przecinki, dwukropki, nawiasy).

## Cel
Aplikacja na własny użytek pokazująca warunki śniegowe dla skitur i nart zjazdowych
w Polsce, na Słowacji i w Czechach. Nie tylko Tatry: wszystkie góry w tych krajach
(Karkonosze/Krkonoše, Beskidy, Bieszczady, Fatra, Niżne Tatry, Jeseníky, Šumava itd.).

## Produkt i zakres MVP (ustalenia 12.12.2026)
Główny ekran odpowiada na pytanie „Gdzie i kiedy warto jechać w ciągu najbliższych 72 godzin?”. Ranking dla wybranego dnia, po kliknięciu dashboard miejsca. Horyzont rozszerzalny do 7 dni.
- Zjazdowe: celem jest katalog wszystkich ośrodków w PL, SK i CZ, także małych. Domyślnie bez limitu dojazdu. Oddzielać pokrywę modelowaną, pomiar i raport ośrodka. Pokazać świeży śnieg, prognozę i dostępność tras, gdy potwierdzona.
- Skitury: wszystkie typy terenu i pasma w trzech krajach, od leśnych po wysokogórskie. Preset „Jeden dzień” do 120 minut samochodem. Widok „Wszystkie” na dłuższe wyjazdy. Pokazać śnieg, prognozę, profil trasy, ekspozycję, nachylenie i osobno oficjalny komunikat lawinowy z okresem ważności i linkiem. Rozróżniać brak zasięgu, komunikat wygasły i błąd pobrania. Ranking nie ocenia bezpieczeństwa.
- Obie zakładki: dowolny limit czasu lub brak limitu. Start konfigurowalny, domyślnie Węgrzce Wielkie. Preferencje lokalnie, bez adresu domowego w publikowanych plikach. Dojazd liczony do parkingu lub startu trasy. Nieznany czas pokazywać osobno przy aktywnym limicie.
- Każda wartość ma źródło, czas i rodzaj danych. Brak danych nie jest zerem. Miejsca bez danych pozostają dostępne w katalogu.
- Wagi do testów (procenty, kolejno skitury/zjazdowe): świeży śnieg 30/20, pokrywa 25/15, temperatura 10/15, wiatr 15/10, widoczność 5/15, dojazd 15/10, dostępność tras 0/15. Przetestować wyłączenie wpływu dojazdu w widoku bez limitu.
- MVP: wydzielić reguły alertów. Kolejna iteracja: push dla opadów, warunków weekendowych i nowych komunikatów. Mapa i dowolny punkt później.

## Decyzje (12.12.2026)
1. Budowa: krok po kroku z Claude Code.
2. Miejsca: katalog niezależny od filtrów. Pięć miejsc do testu integracji, bez ograniczania docelowego katalogu.
3. Pokrywa w ośrodkach: na start model pogodowy + najbliższa stacja. Przez 2-3 tygodnie
   porównujemy model z raportami ośrodków (ze stron ośrodków) w 4-5 miejscach.
   Równolegle pytam Skiresort.info o cenę feedu XML. Jeśli brak istotnej różnicy, rezygnujemy z feedu.
4. Forma: aplikacja webowa (PWA) zamiast natywnej. Bez konta Apple Developer i bez Maca.
   Instalacja na iPhonie: Safari > Udostępnij > Do ekranu początkowego.
   Web push działa od iOS 16.4 dla PWA dodanych do ekranu początkowego.

5. Prywatna PWA z możliwością późniejszego udostępnienia. Przed komercjalizacją sprawdzić popyt, skłonność do płacenia, koszty, licencje i próg rentowności.

## Architektura proponowana do testów
- Repozytorium na GitHub (konto prywatne).
- GitHub Actions raz dziennie uruchamia skrypt (Python), który pobiera dane i zapisuje `data.json` (decyzja 12.12.2026; częściej później, jeśli będzie potrzebne).
- Statyczna strona (PWA) czyta `data.json` i wyświetla dwie zakładki.
- Hosting: Cloudflare Pages (darmowy, działa też z prywatnym repo).
- Nachylenie i ekspozycja: liczone jednorazowo z modelu terenu dla odcinków tras skiturowych
  i zapisane w pliku z listą miejsc.

## Źródła danych
| Funkcja | Źródło | Uwagi |
|---|---|---|
| Prognoza, świeży opad, pokrywa (model) | Open-Meteo `https://api.open-meteo.com/v1/forecast` (zmienne m.in. `snowfall`, `snow_depth`) | Darmowe niekomercyjnie, CC BY 4.0, limit ok. 10 000 zapytań/dzień |
| Alternatywna prognoza | MET Norway `https://api.met.no` | CC BY 4.0, wymaga nagłówka User-Agent z identyfikacją |
| Stacje PL | IMGW przez OGIMET (depesze SYNOP, grupa 4E'sss o 06 UTC), `stations.py` | API IMGW nie podaje grubości pokrywy (sprawdzone 13.12.2026). Współrzędne w `data/stations.json` |
| Stacje CZ | ČHMÚ `opendata.chmi.cz/meteorology/climate/recent/data/daily/` | SCE (pokrywa), SNO (świeży) dziennie o 06 UTC, opóźnienie 1-2 dni. Pliki 10-min nie mają śniegu |
| Stacje SK | SHMÚ `opendata.shmu.sk/meteorology/climate/now/data/` | CC BY 4.0. Stacje automatyczne co minutę, pole `sneh_pokr`. Współrzędne (WMO OSCAR) w `data/stations.json` |
| Lawiny SK | EAWS JSON `https://static.avalanche.report/eaws_bulletins/{data}/{data}-SK.json` | Format zgodny z CAAML v6, regiony SK-01..SK-08 |
| Lawiny PL | EAWS JSON `{data}-PL.json` (GOPR: PL-01 Karkonosze, PL-02 Babia Góra, PL-03 Bieszczady) | Sprawdzone 12.12.2026. TOPR (Tatry) nie ma w archiwum EAWS: w aplikacji link do https://lawiny.topr.pl (region `manual`) |
| Lawiny CZ | EAWS JSON `{data}-CZ.json` (Horská služba: CZ-04 Krkonoše, CZ-06 Jeseníky) | Sprawdzone 12.12.2026 |
| Teren (nachylenie, ekspozycja) | Copernicus DEM GLO-30 (30 m, darmowy) | Liczone raz |
| Stan ośrodków (opcjonalnie) | Feed XML Skiresort.info | Płatny, cena niepubliczna |

Brak publicznego API: TOPR, Horská služba ČR, Holiday Info (raporty ośrodków CZ/SK).
Komunikatów lawinowych nie ma dla części gór (np. Beskidy, Šumava): wtedy aplikacja pokazuje „brak komunikatu”.

## Co już istnieje na rynku (skrót z researchu)
Żadna aplikacja na iOS nie łączy dla PL/SK/CZ śniegu, lawin i prognozy w jednym miejscu.
- SnowSafe: komunikaty lawinowe PL/SK/CZ, push przy progu, warstwa nachylenia.
- Avarisk: komunikaty TOPR, SK i Alpy, push w Premium, bez Czech.
- Snow-Forecast: alerty świeżego śniegu dla ośrodków SK/CZ (dane z modelu).
- Windy: alert świeżego śniegu dla dowolnego punktu (model).
- HZS (SK), Záchranka (CZ): oficjalne aplikacje ratownicze z komunikatami lawinowymi.
- Mapy.com: dobra mapa zimowa CZ/SK, bez warstwy nachylenia.
- WebCameraSKI (PL), Gopass (SK): stan wyciągów.
Luka: jeden ekran śnieg + lawiny + prognoza; alerty świeżego śniegu dla polskich ośrodków;
alert łączący warunki śniegowe i lawinowe.

## Koszty i praca agentów
- Proponowany budżet początkowy: 0 zł dodatkowych opłat. Oddzielić zużycie abonamentów od kosztów API, hostingu, automatyzacji i routingu. Bez płatnych integracji do decyzji właściciela.
- Przed automatyzacją wdrożyć licznik zużycia dziennego i miesięcznego, prognozę na koniec miesiąca, ostrzeżenia 70/90% i blokadę przed przekroczeniem limitu. Jeśli brak telemetrii, oznaczyć koszt jako nieznany. Przy wstrzymaniu pobierania oznaczyć wiek danych.
- Role eksperymentalne: research, integracje, frontend, QA, niezależny przegląd. Mierzyć koszt i rezultat zadania. Ranking, pobieranie i alerty realizować zwykłym kodem bez cyklicznych wywołań LLM.

## Testy
- Python: `python3 -m unittest discover -s tests`
- JavaScript (funkcje rankingu i komunikatów): `node tests/run_js.js`
- Pomiary: `stations.py` (najbliższa stacja do 40 km, ostrożnie powyżej 25 km lub 400 m różnicy wysokości), pary model/pomiar w `pairs.json` (Supabase). Pomiar nie wpływa na ranking (13.12.2026).
- `places.json`: 9. pole to region EAWS (np. `SK-05`), `manual` (komunikat tylko na stronie źródła) albo `null` (brak komunikatu dla rejonu).
- Dół i góra ośrodka (25.12.2026): 11. pole `places.json` to `[dół m, góra m]` z OpenSkiData (5. pole to środek). `forecast.py` pobiera obie wysokości dla ośrodków w rankingu z różnicą od 100 m i zapisuje w `data.json` pole `levels` (świeży śnieg, pokrywa, temperatura o 9:00 na dzień). To dodatek: pomijany, gdy przekroczyłby `LIMIT_DAY`, a jego błąd nie blokuje prognozy. Wynik i ranking liczone są dalej dla środka. Open-Meteo dobiera do wysokości inne pole siatki (nawet kilka km dalej), stąd różnice opadu między dołem, środkiem i górą. Sprawdzone 26.12.2026 na 40 ośrodkach: góra o co najmniej 1 cm niżej od dołu w 3 z 68 śnieżnych dni. `cell_selection=nearest` tego nie usuwa.
- Pokrywa na trasach (28.12.2026): `resorts.py` raz dziennie czyta raporty 25 ośrodków z ich własnych stron (z reguły pokrywa każdej trasy, razem ze sztucznym śniegiem) i zapisuje `data.json` pole `resorts` (`cm`: najmniej, najwięcej, typowo). Dla nart zjazdowych raport zastępuje w wyniku pokrywę z modelu, bez raportu zostaje model z podpisem „śnieg naturalny”. Ostatni raport trzymany do 3 dni w `resorts.json` (Supabase). Nowe źródło: najpierw robots.txt i regulamin strony. Świadomie pominięte: Czarna Góra, Zieleniec i Tylicz (robots.txt wyklucza narzędzia AI), Harrachov (zapora strony blokuje skrypty, nie obchodzić), skionline.pl i skiinfo.pl (zakaz kopiowania). Pilsko i Karpacz podają tylko otwarte trasy, bez centymetrów.
- `data/nazwassl-dv-g2-e29.pem`: publiczny certyfikat pośredni, którego nie wysyła www.pkl.pl (ważny do 14.08.2029). To nie jest sekret.

## Sprint 0 i kolejność prac
- [ ] 1. Sprawdzić katalog https://openskidata.org/ (CSV/GeoJSON, automatyczne pobranie najwyżej raz dziennie). Policzyć ośrodki zjazdowe dla PL/SK/CZ, duplikaty, braki i statusy. Zweryfikować kompletność względem drugiego źródła i warunki atrybucji. Status katalogowy nie potwierdza otwarcia dziś.
- [ ] 2. Osobno zinwentaryzować rejony i starty skiturowe. Zweryfikować źródła tras, ograniczenia i czas dojazdu. Sprawdzić zmianę punktu startowego.
- [ ] 3. Zweryfikować IMGW, ČHMÚ, SHMÚ, komunikaty PL/SK/CZ i limity https://open-meteo.com/en/pricing. Porównać koszt pełnego odświeżania z rzadszym pobieraniem dla całego katalogu i częstszym dla wybranych miejsc.
- [ ] 4. Przetestować pięć miejsc obejmujących trzy kraje i oba tryby. Rozpocząć porównanie raportów ośrodków z pomiarami i modelem przez 2-3 tygodnie.
- [ ] 5. Zbudować i sprawdzić licznik kosztów, testy braków danych, ważności komunikatów, filtrów i rankingu.
- [ ] 6. Prototyp PWA, test na iPhonie, repozytorium prywatne, kontrola dostępu do strony, automatyzacja i wdrożenie.

## Logowanie tylko dla zaproszonych (decyzja 13.12.2026)
Wzór: apka siłka (Noum3n/gym-tracker). Pełna blokada, osobny projekt Supabase `gdzie-snieg` (Frankfurt, Free).
- Baza: `supabase/migrations/0001_init.sql` (konta, zaproszenia, kody zmiany hasła, prywatny magazyn `data`). Testy lokalne: `supabase/tests/` (PostgreSQL, nie jako root). Migracje uruchamia właściciel w SQL Editorze.
- Strona: `public/auth.js` (logowanie, konto, panel admina, PL/EN), `public/config.js` (url i klucz publishable; pusty = wersja otwarta), `public/supabase.js` (supabase-js z `vendor/`). Test: `DATA_DIR=<folder z data.json i places.json> node tests/web/test_login.js`.
- Dane: `.github/workflows/daily-supabase.yml` w tym repo (sekrety SUPABASE_URL, SUPABASE_SECRET_KEY) wgrywa `data.json.gz`, `places.json.gz`, `usage.json`, `status.json` przez `scripts/supabase_store.py`.
- Publikacja: `deploy/supabase.json` pole `mode`: open (jak dotąd), preview (logowanie pod /preview/), locked (logowanie wszędzie, publiczne repo bez danych, `deploy/pages.yml` zamiast daily.yml).
- Od 17.12.2026 jedno publiczne repo: `.github/workflows/pages.yml` w tym repo buduje stronę przez `deploy/publish.sh` i publikuje na GitHub Pages (tylko gdy repo jest publiczne). Repo Noum3n/snow do archiwizacji.
- Faza 2 (później): publiczny link z obowiązkową rejestracją.

## Powiadomienia o opadach (21.12.2026, Notion GS-12)
- Web Push dla PWA z ekranu początkowego (iOS 16.4+), dla wszystkich zaproszonych. Ustawienia na koncie: ulubione miejsca, okolica wg czasu dojazdu (telefon wysyła tylko listę nazw miejsc, bez adresu startu), rodzaj, próg.
- Próg: domyślnie 15 cm w 48 h, przy pokrywie od 30 cm wystarczy 10 cm (archiwum Open-Meteo 2019-2026: 10 cm ok. 3-9 razy na zimę w jednym miejscu, 15 cm 1,5-4, 20 cm 1-2).
- Baza: `supabase/migrations/0004_snow_alerts.sql` (alert_settings, push_subscriptions, alert_log, push_keys). Klucze VAPID tworzy `scripts/alerts.py` przy pierwszym uruchomieniu i trzyma w push_keys (tylko klucz tajny). Testy: `supabase/tests/test_alerts.sql`, `tests/test_alerts.py`, sekcja 6 w `tests/web/test_login.js`.
- Wysyłka: krok „Powiadomienia o opadach” w `daily-supabase.yml`, tylko 6:30-21:00, raz na śnieżycę, jedno powiadomienie na osobę. Test: workflow_dispatch z `test=true`.
- Strona: `public/alerts.js` (dzwonek w nagłówku, przycisk w szczegółach miejsca), `public/sw.js` (tylko powiadomienia, bez pamięci podręcznej). Link `?miejsce=<nazwa>&dzien=<data>` otwiera miejsce.

## Bezpieczeństwo (repo publiczne, 17.12.2026)
- Nigdy nie commitować kluczy tajnych, tokenów ani haseł. Sekrety tylko w Settings > Secrets (GitHub) i w Vault (Supabase).
- Każda nowa tabela w schemacie `public`: `enable row level security` i `revoke ... from anon`. Nowe funkcje `security definer`: jawny `revoke ... from public, anon, authenticated`, potem tylko potrzebne `grant`.
- Workflowy: bez `pull_request_target`, wartości `${{ inputs.* }}` przekazywać przez `env`, nie wklejać do `run`.
- Bez adresów e-mail, list zaproszeń i adresu domowego w plikach repo.
