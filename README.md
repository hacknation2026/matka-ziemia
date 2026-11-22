# Matka Ziemia

> [!WARNING]
> **Limit zapytań Open-Meteo.** Darmowe API Open-Meteo ma limity zapytań na adres IP:
> 600 na minutę, 5 000 na godzinę i 10 000 na dobę. Raport pobiera 10 lat danych pogodowych,
> a Open-Meteo liczy takie zapytanie jako wiele wywołań. Po przekroczeniu limitu raport się nie wygeneruje
> i pokaże błąd:
>
> `Brak danych meteorologicznych (Open-Meteo: Daily API request limit exceeded. Please try again tomorrow.)`
>
> (albo `Hourly …` / `Minutely …`). Przy uruchomieniu lokalnym liczy się IP Waszej sieci.
> W sieci hackathonu wiele osób dzieli jedno IP, więc limit może być już wyczerpany.
> **Przełączcie się wtedy na hotspot z telefonu** i wygenerujcie raport ponownie.

Projekt Hacknation 2026, zadanie KOWR.

- **Zespół:** Jakub Romanowski, Kacper Trznadel, Michał Kaźmierowski, Bartosz Osowicz, Bartosz Pacyga, Dorota Kasiłowska
- **Działająca wersja:** https://matka-ziemia.vercel.app/
- **Konto testowe dla jury:** email: test@gmail.com , haslo: Test2026Test
- **Przykładowa działka:** `141201_1.0001.6509`

## Opis rozwiązania

**Problem.** Rolnik nie wie, ile wody ma jego pole i czy grozi mu susza. Dane są rozproszone
po wielu serwisach i wymagają wiedzy specjalistycznej.

**Główne funkcjonalności**

- **Raport wodny działki:** rolnik podaje numer działki, uprawę i datę analizy (dziś lub do 10 lat wstecz).
  Aplikacja liczy stan niedoboru wody, podatność działki na suszę z 10 poprzednich sezonów,
  przyczyny niedoboru i rekomendacje (retencja, agrotechnika, nawadnianie) uzasadnione danymi.
  Raport można wydrukować lub zapisać jako PDF.
- Obrys działki na mapie satelitarnej, wody w okolicy i odległość od nich.
- Pogoda dla działki: warunki teraz, bilans wody z 14 dni (opad − ET₀), prognoza na 7 dni.
- Konto (e-mail lub Google), „Moje działki”, pomocnik z samouczkiem, PWA na telefon.

**Korzyści.** Jedno miejsce na działki i ich sytuację wodną, konkretne zalecenia zamiast
surowych danych, działa na telefonie w polu.

## Jak liczona jest ocena

Metody i wzory: [`docs/teoria-wzory.pdf`](docs/teoria-wzory.pdf); kod: `apps/web/src/features/water-assessment/lib/`.

- **KBW** (klimatyczny bilans wodny, opad − ET₀ FAO-56) w oknach sześciodekadowych, porównany z progami
  suszy rolniczej IUNG-PIB dla uprawy i kategorii gleby (Rozporządzenie MRiRW z 11.04.2019).
- **SPI** (standaryzowany wskaźnik opadu) dla kilku okresów.
- **Bilans wody w glebie** dzienny, z zapasem wody zależnym od kategorii gleby i fazy rozwoju uprawy.
- **Sentinel-2:** NDVI i NDMI oraz ich odchylenie od normy z tych samych okien w poprzednich latach.
- **Podatność:** częstość suszy w 10 sezonach przed datą analizy (z przedziałem Wilsona) i miesiące największego ryzyka.
- **Rekomendacje** wynikają z oceny i przyczyn oraz z terenu (NMT) i odległości od wód.
  Brak danych z któregoś źródła jest pokazywany w raporcie wprost.

**AI w rozwiązaniu:** aplikacja nie używa modeli AI do liczenia oceny ani rekomendacji — liczą je
deterministyczne algorytmy opisane wyżej. AI (Claude Code, Gemini, Antigravity CLI, ChatGPT)
służyło zespołowi do pisania kodu i dokumentacji.

## Architektura

```
Przeglądarka / PWA (React, Leaflet)
   │  fetch
   ▼
Next.js na Vercelu (apps/web)
   ├─ GET  /api/ocena-wodna?id=…&uprawa=…&data=…  → raport (ULDK, Open-Meteo, IUNG, Sentinel-2)
   ├─ GET  /apidzialki?id=…                       → ULDK GUGiK (obrys działki)
   ├─ POST /api/layers/{meteo,terrain,satellite,soil,water} → warstwy mapy i panele
   └─ strony serwerowe                            → Supabase (Auth + Postgres z RLS)
```

- Zapytania do źródeł idą przez serwer Next.js, nie z przeglądarki.
- Obrys z ULDK (EPSG:2180) przeliczamy do WGS84 biblioteką proj4.
- Baza: `dzialki` (obrysy), `dzialki_uzytkownika`, `raporty`. RLS: użytkownik widzi tylko swoje wiersze.
  Z danych osobowych przechowujemy tylko e-mail konta.

## Źródła danych

| Dane | Źródło | Zakres | Pobieranie |
| --- | --- | --- | --- |
| Obrys działki | [ULDK GUGiK](https://uldk.gugik.gov.pl/) | cała Polska | na bieżąco |
| Pogoda historyczna: opad, temp., ET₀ FAO | [Open-Meteo Historical](https://open-meteo.com/en/docs/historical-weather-api) (ERA5-Land) | środek działki, ostatnie 10 lat | na bieżąco |
| Pogoda bieżąca i prognoza 7 dni | [Open-Meteo Forecast](https://open-meteo.com/) | środek działki | na bieżąco |
| Kategoria podatności gleby na suszę | [IUNG-PIB](https://susza.iung.pulawy.pl/mapa-kategorii/) (WCS/WMS, raster 5 m) | obrys działki | na bieżąco |
| Progi KBW suszy rolniczej | [IUNG-PIB](https://susza.iung.pulawy.pl/progi/) | tabela dla upraw i gleb | **pobrane wcześniej, 21.11.2026**, zapisane w `kbwThresholds.ts` |
| Gleba: ił, piasek, pył, pH, C org. | [ISRIC SoilGrids 2.0](https://rest.isric.org/) | środek działki, 0–15 cm | na bieżąco |
| Teren (wysokości, spadki) | [NMT GUGiK](https://services.gugik.gov.pl/nmt/) (siatka 1 m) | obrys działki | na bieżąco |
| Wysokość terenu (panel) | [Open-Meteo Elevation](https://open-meteo.com/en/docs/elevation-api) | środek działki | na bieżąco |
| NDVI, NDMI | Sentinel-2 L2A przez [Earth Search](https://earth-search.aws.element84.com/v1) | obrys działki, zachmurzenie < 50% | na bieżąco |
| Cieki i zbiorniki wodne | OpenStreetMap przez [OpenFreeMap](https://openfreemap.org/) | okolica działki | na bieżąco |
| Podkład mapy | Esri World Imagery | widoczny obszar | na bieżąco |

Wynik i rekomendacje oblicza aplikacja przy każdym raporcie. Po zapisaniu działki jej obrys
zostaje w bazie (`dzialki.geometria`, z datą `created_at`) i przy ponownym otwarciu jest brany z bazy.

## Biblioteki, usługi i licencje

| Element | Wersja | Licencja |
| --- | --- | --- |
| Next.js | 16.4.6 | MIT |
| React, React DOM | 19.3.0 | MIT |
| Tailwind CSS | 4.3.5 | MIT |
| Leaflet | 1.9.4 | BSD-2-Clause |
| react-leaflet | 5.0.0 | Hippocratic-2.1 |
| proj4 | 2.23.0 | MIT |
| @supabase/supabase-js, @supabase/ssr | 2.119.2, 0.12.7 | MIT |
| react-hot-toast | 2.6.1 | MIT |
| react-icons | 5.7.0 | MIT (ikony: licencje zestawów) |
| Jest, Testing Library | 30.5.2, 16.3.3 | MIT |

Usługi: Vercel (hosting), Supabase (Auth, Postgres) — w prototypie darmowe plany.

| Dane | Warunki |
| --- | --- |
| ULDK, NMT GUGiK | dane z państwowego zasobu geodezyjnego (PZGiK) |
| IUNG-PIB | dane publiczne, z podaniem źródła |
| Open-Meteo | CC BY 4.0; darmowe API do użytku niekomercyjnego |
| Sentinel-2 (Copernicus) | wolne i otwarte; „Contains modified Copernicus Sentinel data [rok]” |
| ISRIC SoilGrids | CC BY 4.0 |
| OpenStreetMap / OpenFreeMap | ODbL; „© OpenStreetMap contributors” |
| Esri World Imagery | warunki Esri; przypisanie pod ikoną © na mapie |

## Znane ograniczenia

- Pogoda i SoilGrids są pobierane dla **środka działki**; rozdzielczość: ERA5-Land ~9 km, prognoza ~1–11 km, SoilGrids 250 m.
- Przyczyny niedoboru są wskazywane jakościowo, bez udziałów procentowych.
- **SoilGrids** bywa niedostępne; po 8 s zapytanie jest przerywane.
- **ULDK** potrafi ograniczać zapytania z niektórych adresów IP.
- Data analizy jest walidowana w UTC — tuż po północy czasu polskiego dzisiejsza data jest odrzucana.
- Bez sieci działa tylko strona offline.

## Weryfikacja wyników

- **Testy** (`pnpm test`): KBW, SPI, bilans wody, ET, gleba, uprawy, podatność, werdykt, geometria działki, teren, wody.
- **Ocena suszy:** porównanie z [Monitoringiem Suszy Rolniczej IUNG](https://susza.iung.pulawy.pl/) dla gminy, uprawy i okresu.
- **Obrys:** porównanie z [Geoportalem](https://mapy.geoportal.gov.pl/).
- **Pogoda:** te same współrzędne w [Open-Meteo](https://open-meteo.com/) lub dane IMGW.

## Skalowanie

- **Limity źródeł.** Open-Meteo: 10 000 zapytań/dzień za darmo; współrzędne zaokrąglamy do 0,05°,
  zakończone lata trzymamy w cache na stałe, bieżący rok na dobę. SoilGrids (~5 zapytań/min) i teren
  się nie zmieniają — docelowo zapis raz na działkę. Obrys z ULDK jest zapisywany w `dzialki`.
- **Aktualizacja i czas odpowiedzi.** Docelowo nocne przeliczanie raportów zapisanych działek
  (Vercel Cron / `pg_cron`) i bufor CDN dla warstw. Pomiar 22.11.2026 bez bufora: ULDK 0,4–0,9 s,
  pogoda ~0,6 s, satelita ~0,9 s, gleba do 8 s; warstwy pobierane równolegle. Region `fra1` skróci drogę do Polski.
- **Koszty.** Prototyp: 0 zł. Przy tysiącach rolników: Vercel Pro ok. 20 USD/mies., Supabase Pro
  od ok. 25 USD/mies., plan komercyjny Open-Meteo albo własny serwer (ok. 50–150 zł/mies.). Dane publiczne: 0 zł.

## Start lokalnie

Wymagania: Node.js 24.9+, pnpm (`corepack enable`), projekt Supabase.

```bash
cp .env.example apps/web/.env.local   # URL i publishable key z Supabase
pnpm install
pnpm dev                              # http://localhost:3000
```

Konfiguracja Supabase, deploy i struktura kodu: [`docs/DEV.md`](docs/DEV.md).
