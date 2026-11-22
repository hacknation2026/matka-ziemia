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

**Korzyści dla użytkownika.** TODO — np. jedno miejsce na działki i warunki wodne bez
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
| ULDK GUGiK                 | dane z państwowego zasobu geodezyjnego (PZGiK), udostępniane bezpłatnie — TODO: potwierdzić warunki |
| Open-Meteo                 | dane CC BY 4.0; darmowe API do użytku niekomercyjnego                                         |
| Sentinel-2 (Copernicus)    | wolne i otwarte; wymagany dopisek „Contains modified Copernicus Sentinel data [rok]”           |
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
- **Wyniki i rekomendacje:** TODO — opis sposobu weryfikacji oceny ryzyka i raportów.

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
