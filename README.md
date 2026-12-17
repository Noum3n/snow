# Gdzie śnieg?

Aplikacja (PWA) z warunkami śniegowymi dla skitur i nart zjazdowych w Polsce, na Słowacji i w Czechach.
Strona: https://noum3n.github.io/snow/ (dostęp tylko z zaproszeniem).

Kod jest publiczny, dane nie: prognoza i katalog miejsc leżą w prywatnym magazynie Supabase,
który czytają tylko zalogowani członkowie (reguły w `supabase/migrations/`). W repo nie ma żadnych
kluczy tajnych. Klucz `publishable` w `deploy/supabase.json` jest jawny z założenia.

- `public/` aplikacja (strona), `deploy/publish.sh` buduje z niej stronę, `.github/workflows/pages.yml` publikuje ją na GitHub Pages
- `forecast.py`, `stations.py`, `scripts/` pobieranie danych, `.github/workflows/daily-supabase.yml` codzienne wgranie do Supabase
- `supabase/migrations/` baza: konta tylko z zaproszenia, panel admina
- Testy: `python3 -m unittest discover -s tests` oraz `node tests/run_js.js`

Dane: [Open-Meteo](https://open-meteo.com/) (CC BY 4.0), komunikaty lawinowe EAWS
([avalanche.report](https://avalanche.report/)): SLP HZS, GOPR, Horská služba ČR, katalog ośrodków
[OpenSkiData](https://openskidata.org/). Aplikacja nie ocenia bezpieczeństwa w terenie lawinowym.
