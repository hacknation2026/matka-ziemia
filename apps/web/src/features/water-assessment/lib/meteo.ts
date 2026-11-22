// Dane meteorologiczne – Open-Meteo Historical Weather API (reanaliza ERA5 / ERA5-Land).
// Krok 1: ET0 FAO-56 Penman–Monteith liczy Open-Meteo (et0_fao_evapotranspiration) – nie liczymy go sami.
//
// Zakres: tylko ostatnie ~10 lat (wymóg KOWR) – patrz reference.ts.
// Limity: Open-Meteo liczy długie zapytania jako wiele wywołań (dzienny limit na IP), dlatego:
// - współrzędne zaokrąglamy do siatki 0,05° (ERA5-Land ma 0,1°) – sąsiednie działki dzielą cache,
// - lata zakończone (niezmienne) cache'ujemy na stałe, bieżący rok na dobę.

import { fromDay, toDay } from "./dates";
import { type DataSource, DataSourceError, fetchJson } from "./sources";

const ARCHIVE_URL = "https://archive-api.open-meteo.com/v1/archive";
const FORECAST_URL = "https://api.open-meteo.com/v1/forecast";
const SOURCE = "Open-Meteo";

export type DailySeries = {
  /** Dzień (liczba dni od epoki) pierwszego elementu tablic. */
  startDay: number;
  precip: number[];
  et0: number[];
  /** Dni bez danych w środku szeregu (zastąpione 0 mm opadu i średnią ET0). */
  gapDays: number;
  /** Ostatnie dni uzupełnione prognozą/analizą (opóźnienie ERA5 ok. 5 dni). */
  filledFromForecast: number;
};

type OpenMeteoDaily = {
  daily?: {
    time: string[];
    precipitation_sum: (number | null)[];
    et0_fao_evapotranspiration: (number | null)[];
  };
};

// Open-Meteo: do 3 prób (timeout, 5xx, 429), łącznie ≤ 45 s – liczy się równolegle z satelitą.
export const METEO_RETRY = {
  timeoutMs: 20_000,
  attempts: 3,
  baseDelayMs: 1_000,
  deadlineMs: 45_000,
};

const roundCoord = (v: number) => Math.round(v * 20) / 20;

function archiveUrl(lat: number, lon: number, start: string, end: string) {
  const url = new URL(ARCHIVE_URL);
  url.searchParams.set("latitude", String(lat));
  url.searchParams.set("longitude", String(lon));
  url.searchParams.set("start_date", start);
  url.searchParams.set("end_date", end);
  url.searchParams.set("daily", "precipitation_sum,et0_fao_evapotranspiration");
  url.searchParams.set("timezone", "Europe/Warsaw");
  return url.toString();
}

async function fetchDaily(url: string, revalidate: number | false) {
  const body = await fetchJson<OpenMeteoDaily>(
    SOURCE,
    url,
    { next: { revalidate } },
    METEO_RETRY.timeoutMs,
    METEO_RETRY,
  );
  if (!body.daily?.time) {
    throw new DataSourceError(SOURCE, "brak danych dziennych w odpowiedzi");
  }
  return body.daily;
}

export async function fetchDailyWeather(
  lat: number,
  lon: number,
  startDate: string,
  endDate: string,
): Promise<{ series: DailySeries; sources: DataSource[] }> {
  const la = roundCoord(lat);
  const lo = roundCoord(lon);
  const endDay = toDay(endDate);
  const startDay = toDay(startDate);
  // Granica cache: koniec poprzedniego roku – starsze dane się nie zmieniają.
  const frozenEnd = toDay(`${endDate.slice(0, 4)}-01-01`) - 1;

  const requests: Promise<NonNullable<OpenMeteoDaily["daily"]>>[] = [];
  if (frozenEnd >= startDay) {
    requests.push(
      fetchDaily(
        archiveUrl(la, lo, startDate, fromDay(Math.min(endDay, frozenEnd))),
        false,
      ),
    );
  }
  if (endDay > frozenEnd) {
    requests.push(
      fetchDaily(
        archiveUrl(la, lo, fromDay(Math.max(startDay, frozenEnd + 1)), endDate),
        86_400,
      ),
    );
  }
  const chunks = await Promise.all(requests);

  const n = endDay - startDay + 1;
  const precip: (number | null)[] = new Array(n).fill(null);
  const et0: (number | null)[] = new Array(n).fill(null);
  for (const c of chunks) {
    c.time.forEach((t, i) => {
      const idx = toDay(t) - startDay;
      if (idx < 0 || idx >= n) return;
      precip[idx] = c.precipitation_sum[i];
      et0[idx] = c.et0_fao_evapotranspiration[i];
    });
  }

  // Ostatnie dni: ERA5 publikowane z opóźnieniem – uzupełniamy z API prognozy (analiza z przeszłości).
  let filledFromForecast = 0;
  let lastValid = n - 1;
  while (
    lastValid >= 0 &&
    (precip[lastValid] === null || et0[lastValid] === null)
  )
    lastValid--;
  const missingTail = n - 1 - lastValid;
  const sources: DataSource[] = [
    {
      name: "Open-Meteo Historical Weather API (ERA5/ERA5-Land): opad, ET0 FAO-56",
      url: ARCHIVE_URL,
      retrievedAt: new Date().toISOString(),
      detail: `${startDate} – ${endDate}, punkt ${la}°N ${lo}°E (siatka ~0,1°)`,
    },
  ];
  if (missingTail > 0 && missingTail <= 92) {
    const url = new URL(FORECAST_URL);
    url.searchParams.set("latitude", String(la));
    url.searchParams.set("longitude", String(lo));
    url.searchParams.set(
      "daily",
      "precipitation_sum,et0_fao_evapotranspiration",
    );
    url.searchParams.set("past_days", String(Math.min(92, missingTail + 2)));
    url.searchParams.set("forecast_days", "1");
    url.searchParams.set("timezone", "Europe/Warsaw");
    try {
      const recent = await fetchDaily(url.toString(), 3_600);
      recent.time.forEach((t, i) => {
        const idx = toDay(t) - startDay;
        if (idx <= lastValid || idx >= n) return;
        if (recent.precipitation_sum[i] === null) return;
        precip[idx] = recent.precipitation_sum[i];
        et0[idx] = recent.et0_fao_evapotranspiration[i];
        filledFromForecast++;
      });
      sources.push({
        name: "Open-Meteo Forecast API – ostatnie dni (analiza bieżąca)",
        url: FORECAST_URL,
        retrievedAt: new Date().toISOString(),
        detail: `${filledFromForecast} ostatnich dni`,
      });
    } catch {
      // brak uzupełnienia – zostaną luki, policzone niżej
    }
  }

  // Luki: opad 0 mm, ET0 = średnia z tego samego dnia roku byłaby lepsza, ale luki są rzadkie –
  // bierzemy średnią z 7 sąsiednich dni z danymi.
  let gapDays = 0;
  const p: number[] = new Array(n);
  const e: number[] = new Array(n);
  for (let i = 0; i < n; i++) {
    if (precip[i] === null || et0[i] === null) {
      gapDays++;
      p[i] = 0;
      let s = 0;
      let k = 0;
      for (let j = Math.max(0, i - 3); j <= Math.min(n - 1, i + 3); j++) {
        if (et0[j] !== null) {
          s += et0[j]!;
          k++;
        }
      }
      e[i] = k > 0 ? s / k : 0;
    } else {
      p[i] = precip[i]!;
      e[i] = et0[i]!;
    }
  }
  if (gapDays > n * 0.05) {
    throw new DataSourceError(
      SOURCE,
      `zbyt wiele brakujących dni (${gapDays} z ${n})`,
    );
  }

  return {
    series: { startDay, precip: p, et0: e, gapDays, filledFromForecast },
    sources,
  };
}

/** Indeks dnia w szeregu (lub −1, gdy poza zakresem). */
export function indexOf(series: DailySeries, day: number): number {
  const i = day - series.startDay;
  return i >= 0 && i < series.precip.length ? i : -1;
}

/** Suma (P − ET0) albo samego P w zakresie dni [start, end] włącznie; null gdy poza danymi. */
export function sumRange(
  series: DailySeries,
  start: number,
  end: number,
  what: "precip" | "kbw",
): number | null {
  const i0 = indexOf(series, start);
  const i1 = indexOf(series, end);
  if (i0 < 0 || i1 < 0) return null;
  let s = 0;
  for (let i = i0; i <= i1; i++) {
    s +=
      what === "precip" ? series.precip[i] : series.precip[i] - series.et0[i];
  }
  return s;
}
