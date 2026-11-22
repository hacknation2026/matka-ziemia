# matka-ziemia

Projekt Hacknation 2026.

- **Zespół:** Jakub Romanowski, Kacper Trznadel, Michał Kaźmierowski, Bartosz Osowicz, Bartosz Pacyga, Dorota Kasiłowska
- **Tytuł rozwiązania:** Matka Ziemia
- **Działająca wersja:** https://matka-ziemia.vercel.app/
- **Konto testowe dla jury:** email: test@gmail.com , haslo: Test2026Test

## Opis rozwiązania

**Problem.** Rolnik nie wie, ile wody ma jego pole i czy grozi mu susza. Wyszukuje działkę przy pomocy jej numeru i generuje raport. Na podstawie raportu jest w stanie określić aktualne warunki i zagrożenia związane z jego działką.

**Główne funkcjonalności**

- logowanie i rejestracja: e-mail + hasło albo konto Google; zmiana hasła i usunięcie konta w Ustawieniach,
- wyszukiwanie działki po numerze ewidencyjnym (np. `141201_1.0001.6509`) i jej obrys na mapie satelitarnej,
- „Moje działki”: zapisywanie, otwieranie i usuwanie działek przypisanych do konta,
- „Pogoda” dla wybranej działki (albo ostatniej zapisanej, albo lokalizacji telefonu):
  warunki teraz, bilans wody z 14 dni (opad − parowanie ET₀) i prognoza na 7 dni,
- pomocnik „Matka Ziemia” i samouczek przy pierwszym wejściu,
- PWA: instalacja na telefonie, strona offline przy braku sieci.

**Sposób wykorzystania danych.** Obrys działki z ULDK (GUGiK) wyznacza jej środek i zasięg;
dla tego punktu i prostokąta aplikacja pobiera pogodę, wysokość terenu, dane glebowe
i ostatnią scenę Sentinel-2. Szczegóły w sekcji [Źródła danych](#źródła-danych).

**Korzyści dla użytkownika.** jedno miejsce na działki i warunki wodne bez
szukania po wielu serwisach, działa na telefonie w polu.

## Funkcjonalności — gdzie w kodzie

| Funkcja                       | Ścieżka / plik                                                       |
| ----------------------------- | -------------------------------------------------------------------- |
| Logowanie, rejestracja, OAuth | `/login`, `/register`, `/auth/callback`, `src/features/auth`         |
| Dashboard (mapa + panele)     | `/dashboard`, `src/app/dashboard/DashboardView.tsx`                  |
| Wyszukiwanie działki          | `src/features/parcel-analysis`, `src/features/maps/lib/parcel.ts`    |
| Moje działki                  | `src/features/dashboard/components/SavedParcelsPanel.tsx` + Supabase |
| Pogoda                        | `src/features/dashboard/components/WeatherPanel.tsx`                 |
| Ustawienia konta              | `/dashboard/settings`                                                |
| Mapa z warstwami (podgląd)    | `/map-parcel?id=<numer działki>`                                     |

## Architektura

```
Przeglądarka / PWA (React, Leaflet)
   │  fetch
   ▼
Next.js na Vercelu (apps/web)
   ├─ GET  /apidzialki?id=…         → ULDK GUGiK (obrys działki, EPSG:2180)
   ├─ POST /api/layers/meteo        → Open-Meteo Forecast
   ├─ POST /api/layers/terrain      → Open-Meteo Elevation
   ├─ POST /api/layers/satellite    → Element84 Earth Search (STAC, Sentinel-2 L2A)
   ├─ POST /api/layers/soil         → ISRIC SoilGrids 2.0
   └─ strony serwerowe              → Supabase (Auth + Postgres z RLS)
```

- Zapytania do usług zewnętrznych idą przez serwer Next.js (route handlers), nie wprost z przeglądarki.
- Obrys z ULDK jest w układzie PUWG 1992 (EPSG:2180); w przeglądarce przeliczamy go do WGS84
  biblioteką proj4 i liczymy środek ciężkości działki (z uwzględnieniem otworów).
- Baza (`supabase/migrations/`):
  - `dzialki` — wspólny słownik obrysów (id ULDK → geometria),
  - `dzialki_uzytkownika` — działki zapisane przez użytkownika,
  - `raporty` — raporty dla działek użytkownika.
  RLS: użytkownik widzi i zmienia tylko własne wiersze.

## Źródła danych

| Dane                                                           | Źródło                                                | Zakres                                    |
| -------------------------------------------------------------- | ----------------------------------------------------- | ----------------------------------------- |
| Obrys działki ewidencyjnej                                     | [ULDK GUGiK](https://uldk.gugik.gov.pl/)              | cała Polska, EPSG:2180                    |
| Pogoda: temp. min/max, opad, ET₀ FAO, warunki bieżące          | [Open-Meteo Forecast](https://open-meteo.com/)        | środek działki; 14 dni wstecz + 7 dni     |
| Wysokość terenu                                                | [Open-Meteo Elevation](https://open-meteo.com/en/docs/elevation-api) | środek działki             |
| Zdjęcia satelitarne (metadane ostatniej sceny)                 | Sentinel-2 L2A przez [Earth Search](https://earth-search.aws.element84.com/v1) | prostokąt działki, zachmurzenie < 50% |
| Gleba: ił, piasek, pył, pH, węgiel organiczny                  | [ISRIC SoilGrids 2.0](https://rest.isric.org/)        | środek działki; głębokość 0–5 i 5–15 cm   |
| Podkład mapy                                                   | Esri World Imagery                                    | kafelki dla widocznego obszaru            |

### Dane bieżące i pobrane wcześniej

- **Wszystkie powyższe dane są pobierane na bieżąco**, w chwili wyszukania lub otwarcia działki.
  Aplikacja nie korzysta z żadnych zbiorów pobranych lub przetworzonych wcześniej.
- Wyjątek: po zapisaniu działki jej obrys z ULDK zostaje w bazie (`dzialki.geometria`, z datą
  `created_at`) i przy otwieraniu z „Moich działek” jest brany z bazy, a nie z ULDK.
- Wyniki i rekomendacje oblicza aplikacja na podstawie danych pobranych w danej chwili.

## Biblioteki, usługi i narzędzia

| Element                                           | Wersja    | Licencja        |
| ------------------------------------------------- | --------- | --------------- |
| Next.js                                           | 16.4.6    | MIT             |
| React, React DOM                                  | 19.3.0    | MIT             |
| Tailwind CSS                                      | 4.3.5     | MIT             |
| Leaflet                                           | 1.9.4     | BSD-2-Clause    |
| react-leaflet                                     | 5.0.0     | Hippocratic-2.1 |
| proj4                                             | 2.23.0    | MIT             |
| @supabase/supabase-js, @supabase/ssr              | 2.119.2, 0.12.7 | MIT       |
| react-hot-toast                                   | 2.6.1     | MIT             |
| react-icons                                       | 5.7.0     | MIT (ikony: licencje poszczególnych zestawów) |
| Jest, Testing Library                             | 30.5.2, 16.3.3 | MIT        |

Usługi: Vercel (hosting), Supabase (Auth, Postgres), usługi danych z sekcji wyżej.

**Narzędzia AI:** Claude Code, Gemini, Antigravity CLI, ChatGPT


## Licencje i warunki korzystania z danych

| Źródło                     | Warunki                                                                                       |
| -------------------------- | --------------------------------------------------------------------------------------------- |
| ULDK GUGiK                 | dane z państwowego zasobu geodezyjnego (PZGiK),                                               |
| Open-Meteo                 | dane CC BY 4.0; darmowe API do użytku niekomercyjnego                                         |
| Sentinel-2 (Copernicus)    | wolne i otwarte; wymagany dopisek „Contains modified Copernicus Sentinel data [rok]”          |
| ISRIC SoilGrids            | CC BY 4.0                                                                                     |
| Esri World Imagery         | warunki Esri; wymagane widoczne przypisanie źródła (w aplikacji pod ikoną © na mapie)         |
| Biblioteki                 | licencje w tabeli wyżej                                                                       |

## Znane ograniczenia

- Pogoda, gleba i wysokość są pobierane dla **jednego punktu** (środka działki), nie dla całej powierzchni.
- **SoilGrids** bywa niedostępne lub bardzo wolne; po 8 s zapytanie jest przerywane i warstwa gleby zwraca błąd.
- **ULDK** potrafi blokować lub ograniczać zapytania z niektórych adresów IP (lokalnie zdarza się odpowiedź-przekierowanie zamiast danych).
- Rozdzielczość danych: prognoza Open-Meteo ~1–11 km zależnie od modelu, SoilGrids 250 m.
- Darmowe API (Open-Meteo, SoilGrids) mają limity zapytań; aplikacja nie cache'uje odpowiedzi.
- Walidacja daty analizy liczy „dziś” w UTC — tuż po północy czasu polskiego dzisiejsza data jest odrzucana.
- Bez sieci działa tylko strona offline (PWA nie przechowuje danych działek).

## Weryfikacja wyników

- **Testy automatyczne** (`pnpm test`, Jest): przeliczanie obrysu EPSG:2180 → WGS84, wyliczanie
  zoomu mapy, walidacja formularza, komunikaty błędów logowania.
- **Obrys działki:** porównanie z obrysem w [Geoportalu](https://mapy.geoportal.gov.pl/) dla tego samego numeru.
- **Pogoda:** te same współrzędne w [Open-Meteo](https://open-meteo.com/) lub porównanie z danymi IMGW.

## Skalowanie na wielu rolników w całej Polsce

Prototyp pobiera wszystko na bieżąco i niczego nie buforuje — to wystarcza na pokaz, ale nie
na tysiące użytkowników. Poniżej: jak jest teraz i co byłoby potrzebne.

### Limity i dostępność zewnętrznych źródeł

| Źródło            | Limit / ryzyko (stan na 11.2026)                                 | Jak to rozwiązać                                                                                                                            |
| ----------------- | ---------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Open-Meteo        | darmowo do 10 000 zapytań dziennie, tylko użytek niekomercyjny   | bufor po zaokrąglonych współrzędnych (komórka ~1–2 km, ważność 1 h — tyle trwa aktualizacja modeli); dalej plan komercyjny albo własna instancja (Open-Meteo jest open source) |
| ISRIC SoilGrids   | „fair use” ok. 5 zapytań/min, częste niedostępności              | gleba się nie zmienia: pobrać raz na działkę i zapisać w bazie; docelowo jednorazowo pobrać rastry SoilGrids dla Polski i serwować je z własnej bazy (z datą pobrania) |
| Open-Meteo Elevation | jak Open-Meteo                                                | wysokość jest stała: zapisać raz przy działce                                                                                               |
| Earth Search (STAC) | bez gwarantowanego SLA                                         | Sentinel-2 przelatuje co ~5 dni: bufor na działkę ważny 1 dzień                                                                              |
| ULDK GUGiK        | bez publicznego limitu, ale blokuje nadmiar zapytań z jednego IP | obrys już jest zapisywany we wspólnej tabeli `dzialki` — przed zapytaniem do ULDK sprawdzać bazę; obrysy zmieniają się rzadko                |

Zasady ogólne:

- **Buforowanie:** zamiana `POST /api/layers/*` na `GET` z zaokrąglonymi współrzędnymi w adresie
  pozwala buforować odpowiedzi w CDN Vercela (`Cache-Control: s-maxage`, `stale-while-revalidate`)
  — wielu rolników z tej samej okolicy dostaje jedną odpowiedź.
- **Zapis wyników:** dane stałe (gleba, wysokość, obrys) i policzone wyniki trafiają do bazy
  (`dzialki`, `raporty`), więc ponowne otwarcie działki nie odpytuje źródeł.
- **Ograniczanie zapytań:** limit zapytań na użytkownika w route handlerach (np. Upstash Ratelimit
  albo reguły Vercel Firewall), anulowanie zbędnych zapytań w przeglądarce (już jest — `AbortController`).
- **Awarie źródeł:** przy błędzie pokazujemy ostatni zapisany wynik z datą zamiast pustego panelu;
  krótszy timeout dla źródeł, które często nie odpowiadają.

### Aktualizacja danych i czas odpowiedzi

| Dane                 | Jak często się zmieniają | Proponowana aktualizacja                                    |
| -------------------- | ------------------------ | ----------------------------------------------------------- |
| Prognoza pogody      | co 1–3 h                 | bufor 1 h; nocne przeliczenie dla zapisanych działek        |
| Pogoda historyczna   | raz dziennie             | raz dziennie                                                |
| Sentinel-2           | co ~5 dni                | raz dziennie                                                |
| Gleba, wysokość      | praktycznie stałe        | raz, przy zapisie działki                                   |
| Obrys działki        | rzadko (podziały, scalenia) | przy zapisie; odświeżanie np. raz na kwartał             |

- **Przeliczanie w tle:** zadanie cykliczne (Vercel Cron albo `pg_cron` w Supabase) w nocy liczy
  ocenę i raporty dla zapisanych działek i zapisuje je w `raporty`. Rano rolnik dostaje gotowy wynik
  z bazy, a zapytania do źródeł rozkładają się w czasie zamiast w szczycie.
- **Czas odpowiedzi teraz** (pomiar 22.11.2026, bez bufora): ULDK 0,4–0,9 s, pogoda ~0,6 s,
  satelita ~0,9 s, wysokość ~0,3 s, gleba do 8 s (timeout). Warstwy pobierane są równolegle,
  więc czas to najwolniejsza z nich.
- **Z buforem:** odpowiedź z CDN lub z bazy to dziesiątki milisekund i nie zależy od liczby
  użytkowników ani od dostępności źródeł.
- **Region serwera:** funkcje Vercela domyślnie działają w USA; ustawienie regionu `fra1`
  (Frankfurt) skraca drogę do użytkowników w Polsce i do europejskich źródeł danych.
- Next.js na Vercelu i Supabase skalują się automatycznie; przy dużym ruchu wąskim gardłem
  są źródła danych, dlatego kluczowe jest buforowanie.

### Koszty infrastruktury

Orientacyjne ceny publiczne (11.2026, do weryfikacji przed wdrożeniem):

| Pozycja                    | Prototyp | Rozwój (tysiące rolników)                                      |
| -------------------------- | -------- | -------------------------------------------------------------- |
| Vercel (hosting, CDN, cron) | 0 zł (Hobby) | plan Pro ok. 20 USD/mies. na członka zespołu + opłaty za ruch ponad limit |
| Supabase (Auth, Postgres)  | 0 zł (Free) | plan Pro od ok. 25 USD/mies.; więcej przy dużej bazie i ruchu |
| Open-Meteo                 | 0 zł     | plan komercyjny (opłata miesięczna zależna od liczby zapytań) albo własny serwer |
| SoilGrids                  | 0 zł     | 0 zł przy własnej kopii rastrów; koszt miejsca w bazie / storage |
| ULDK, Sentinel-2, Earth Search | 0 zł | 0 zł (dane publiczne)                                          |
| Bufor / limitowanie (np. Upstash Redis) | — | od 0 zł (darmowy próg), potem płatność za zapytania  |
| Własny serwer Open-Meteo (opcjonalnie) | — | VPS ok. 50–150 zł/mies. + miejsce na dane modeli            |

Największy wpływ na koszty ma liczba zapytań do źródeł danych — buforowanie i nocne
przeliczanie zmniejszają ją wielokrotnie, więc koszt rośnie wolniej niż liczba użytkowników.

## Stack

| Część          | Technologia                                          | Katalog           |
| -------------- | ---------------------------------------------------- | ----------------- |
| Frontend + API | Next.js 16 (App Router), TypeScript, Tailwind CSS    | `apps/web`        |
| Kod wspólny    | typy/stałe TypeScript                                | `packages/shared` |
| Auth + baza    | Supabase (Auth: e-mail + hasło, Google)              | –                 |
| Hosting        | Vercel                                               | –                 |

## Wymagania

- Node.js 24.9+ (`.nvmrc`)
- pnpm z pola `packageManager` – najprościej `corepack enable`
- projekt w [Supabase](https://supabase.com)

## Start lokalnie

```bash
cp .env.example apps/web/.env.local   # uzupełnij URL i publishable key z Supabase
pnpm install
pnpm dev                              # http://localhost:3000
```

Skrypty z katalogu głównego: `pnpm dev | build | lint | test | format`.

## Konfiguracja Supabase

1. **Project Settings → API**: skopiuj `Project URL` i `Publishable key` do `.env.local`.
2. **Authentication → URL Configuration**:
   - Site URL: adres produkcyjny z Vercela,
   - Redirect URLs: `http://localhost:3000/auth/callback` oraz `https://<twoja-domena>/auth/callback`
     (dla preview deployów: `https://*-<team>.vercel.app/auth/callback`).
3. **Authentication → Providers**:
   - Email – domyślnie włączony (potwierdzanie e-maila można wyłączyć na czas hackathonu),
   - Google – Client ID/Secret z Google Cloud Console; jako redirect URI w Google wpisz
     `https://<projekt>.supabase.co/auth/v1/callback`,
4. **SQL Editor**: uruchom migracje z `supabase/migrations/` (po kolei, wg nazwy pliku)
   albo `npx supabase link --project-ref <id> && npx supabase db push`.

## Deploy na Vercel

1. Import repo w Vercelu, **Root Directory: `apps/web`** (framework wykryje się sam;
   `apps/web/vercel.json` buduje najpierw `packages/shared`).
2. Environment Variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.

## Jak działa logowanie

- `src/lib/supabase/client.ts` / `server.ts` – klienci Supabase dla przeglądarki i serwera (`@supabase/ssr`, sesja w cookies).
- `src/proxy.ts` – odświeża sesję przy każdym żądaniu i przekierowuje niezalogowanych z `/dashboard` na `/login`.
  Nowe chronione ścieżki dopisz do `PROTECTED`.
- `src/app/auth/callback/route.ts` – powrót z OAuth i z linku potwierdzającego e-mail.

## Struktura (feature-based)

```
apps/web/src/
  app/              # tylko routing — cienkie strony importujące z features
  features/<nazwa>/ # wszystko danego feature'a: components/, actions/, hooks/…
    index.ts        # publiczne API — importuj tylko przez "@/features/<nazwa>"
  lib/              # infrastruktura współdzielona (np. supabase)
```
