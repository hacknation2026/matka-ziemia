"use client";

import { useEffect, useState } from "react";
import type { ParcelPositions } from "@/features/maps";
import { getParcelMeta } from "@/features/parcel/ParcelCentroid";

// Odpowiedź Open-Meteo z /api/layers/meteo (tylko pola, których używamy).
type Meteo = {
  current?: {
    temperature_2m?: number;
    relative_humidity_2m?: number;
    precipitation?: number;
  };
  daily?: {
    time: string[];
    temperature_2m_max: (number | null)[];
    temperature_2m_min: (number | null)[];
    precipitation_sum: (number | null)[];
    et0_fao_evapotranspiration: (number | null)[];
  };
};

type Props = {
  /** Obrys działki pokazanej na mapie — dla jej środka pobieramy pogodę. */
  parcel?: ParcelPositions;
  /** Numer działki do nagłówka. */
  parcelId?: string;
  /** Własna nazwa działki (jeśli ją nadano) — pokazywana zamiast numeru. */
  parcelName?: string | null;
  /** Pogoda jest dla ostatniej zapisanej działki, bo żadnej nie wybrano. */
  isFallback?: boolean;
  /** „Zmień” przy ostatniej zapisanej działce (otwiera „Moje działki”). */
  onChangeParcel?: () => void;
  /** „Wpisz numer działki” w pustym stanie (otwiera panel „Mapa”). */
  onEnterParcel?: () => void;
};

type Point = { lat: number; lon: number };

const sum = (xs: (number | null)[]) =>
  xs.reduce<number>((a, x) => a + (x ?? 0), 0);
const fmt = (n: number | null | undefined, unit: string, digits = 0) =>
  n == null
    ? "–"
    : `${n.toFixed(digits)}${unit.startsWith("°") ? "" : " "}${unit}`;

const dayLabel = (iso: string, i: number) =>
  i === 0
    ? "Dziś"
    : new Date(iso).toLocaleDateString("pl-PL", {
        weekday: "short",
        day: "numeric",
      });

export default function WeatherPanel({
  parcel,
  parcelId,
  parcelName,
  isFallback,
  onChangeParcel,
  onEnterParcel,
}: Props) {
  // Bez żadnej działki rolnik może pokazać pogodę dla miejsca, w którym jest.
  const [here, setHere] = useState<Point>();
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState("");
  // Pogoda dla działki, a gdy jej nie ma, dla lokalizacji.
  const source: ParcelPositions | Point | undefined = parcel ?? here;

  // Wynik zapamiętujemy razem ze źródłem, dla którego go pobrano — stan
  // „ładowania” wyliczamy, zamiast ustawiać go synchronicznie w efekcie.
  const [loaded, setLoaded] = useState<{
    source: ParcelPositions | Point;
    data?: Meteo;
    error?: string;
  }>();

  useEffect(() => {
    if (!source) return;
    const controller = new AbortController();
    fetch("/api/layers/meteo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(
        "lat" in source ? { centroid: source } : getParcelMeta(source),
      ),
      signal: controller.signal,
    })
      .then(async (res) => {
        const body = await res.json().catch(() => null);
        if (!res.ok) throw new Error(body?.error ?? `HTTP ${res.status}`);
        setLoaded({ source, data: body as Meteo });
      })
      .catch((err) => {
        if (controller.signal.aborted) return; // nowe źródło
        setLoaded({
          source,
          error:
            err instanceof Error ? err.message : "Nie udało się pobrać pogody.",
        });
      });
    return () => controller.abort();
  }, [source]);

  const locateMe = () => {
    if (!("geolocation" in navigator)) {
      setGeoError("Ta przeglądarka nie udostępnia lokalizacji.");
      return;
    }
    setLocating(true);
    setGeoError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        setHere({ lat: pos.coords.latitude, lon: pos.coords.longitude });
      },
      () => {
        setLocating(false);
        setGeoError(
          "Nie mam dostępu do lokalizacji. Zezwól na nią w przeglądarce albo wpisz numer działki.",
        );
      },
      { timeout: 10000 },
    );
  };

  const current = loaded?.source === source ? loaded : undefined;
  const loading = !!source && !current;
  const daily = current?.data?.daily;

  // Open-Meteo zwraca 14 dni wstecz (past_days) + 7 dni prognozy.
  const todayIdx = daily ? Math.max(daily.time.length - 7, 0) : 0;
  const past = daily
    ? {
        rain: sum(daily.precipitation_sum.slice(0, todayIdx)),
        et0: sum(daily.et0_fao_evapotranspiration.slice(0, todayIdx)),
      }
    : undefined;
  const balance = past ? past.rain - past.et0 : undefined;

  return (
    <aside className="flex h-full shrink-0 flex-col border-line bg-white md:w-[360px] md:border-r">
      {/* na telefonie tytuł jest w górnym pasku (AppBar) */}
      <header className="border-b border-line px-5 pt-5 pb-3 max-md:hidden">
        <h1 className="text-lg leading-tight font-semibold tracking-tight">
          Pogoda
        </h1>
        <p className="mt-px truncate text-[12.5px] text-muted">
          {parcelId
            ? parcelName
              ? `${parcelName} · ${parcelId}`
              : `Działka ${parcelId}`
            : here
              ? "Twoja lokalizacja"
              : "Warunki dla Twojego pola"}
        </p>
      </header>

      <div className="flex-1 p-5 max-md:px-[18px] max-md:pt-0 md:overflow-y-auto">
        {isFallback && parcel && (
          <div className="mb-4 flex items-center gap-3 rounded-2xl bg-leaf-soft px-4 py-3 text-[13px]">
            <span className="min-w-0 flex-1">
              <b className="block text-[13.5px]">Ostatnia zapisana działka</b>
              Nie wybrano działki, więc pokazuję tę.
            </span>
            {onChangeParcel && (
              <button
                type="button"
                onClick={onChangeParcel}
                className="shrink-0 font-bold text-leaf-2 hover:underline"
              >
                Zmień
              </button>
            )}
          </div>
        )}
        {!source ? (
          <div
            data-guide="pusta"
            className="flex flex-col items-center gap-3 rounded-[20px] bg-tile px-5 py-6 text-center"
          >
            <span className="grid size-14 place-items-center rounded-full bg-leaf-soft text-leaf-2">
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M7 15a4 4 0 1 1 .9-7.9A5.5 5.5 0 0 1 18.5 9 3.5 3.5 0 0 1 18 16H7zM8 19l-1 2M12 19l-1 2M16 19l-1 2" />
              </svg>
            </span>
            <p className="text-base font-semibold">
              Pokażę pogodę dla Twojego pola
            </p>
            <p className="text-sm text-muted">
              Nie masz jeszcze zapisanych działek. Wpisz numer działki albo
              sprawdź pogodę tam, gdzie jesteś.
            </p>
            <button
              type="button"
              onClick={locateMe}
              disabled={locating}
              className="btn w-full"
            >
              {locating
                ? "Szukam Twojej lokalizacji..."
                : "Użyj mojej lokalizacji"}
            </button>
            {onEnterParcel && (
              <button
                type="button"
                onClick={onEnterParcel}
                className="btn-ghost w-full"
              >
                Wpisz numer działki
              </button>
            )}
            {geoError && (
              <p role="alert" className="text-sm text-[#c8452e]">
                {geoError}
              </p>
            )}
          </div>
        ) : loading ? (
          <p className="rounded-[20px] bg-tile p-4 text-sm text-muted">
            Pobieram dane pogodowe...
          </p>
        ) : current?.error ? (
          <p
            role="alert"
            className="rounded-[20px] bg-tile p-4 text-sm text-[#c8452e]"
          >
            {current.error}
          </p>
        ) : (
          <div className="flex flex-col gap-3">
            <section data-guide="teraz" className="rounded-[20px] bg-tile p-4">
              <h2 className="text-xs font-bold tracking-[0.06em] text-muted uppercase">
                Teraz
              </h2>
              <p className="mt-2 text-4xl font-semibold tracking-tight">
                {fmt(current?.data?.current?.temperature_2m, "°C", 1)}
              </p>
              <div className="mt-3 flex gap-4 text-sm text-muted">
                <span>
                  Wilgotność{" "}
                  {fmt(current?.data?.current?.relative_humidity_2m, "%")}
                </span>
                <span>
                  Opad {fmt(current?.data?.current?.precipitation, "mm", 1)}
                </span>
              </div>
            </section>

            {past && balance !== undefined && (
              <section
                data-guide="bilans"
                className="rounded-[20px] bg-tile p-4"
              >
                <h2 className="text-xs font-bold tracking-[0.06em] text-muted uppercase">
                  Bilans wody — 14 dni
                </h2>
                <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div>
                    <dt className="text-xs text-muted">Opad</dt>
                    <dd className="font-semibold">{fmt(past.rain, "mm")}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Parowanie</dt>
                    <dd className="font-semibold">{fmt(past.et0, "mm")}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">Bilans</dt>
                    <dd
                      className={`font-semibold ${
                        balance < 0 ? "text-[#c8452e]" : "text-leaf"
                      }`}
                    >
                      {balance > 0 ? "+" : ""}
                      {fmt(balance, "mm")}
                    </dd>
                  </div>
                </dl>
                <p className="mt-3 text-xs leading-relaxed text-muted">
                  {balance < 0
                    ? "Gleba traci więcej wody, niż dostaje z opadów."
                    : "Opady pokrywają zapotrzebowanie roślin na wodę."}
                </p>
              </section>
            )}

            {daily && (
              <section
                data-guide="prognoza"
                className="rounded-[20px] bg-tile p-4"
              >
                <h2 className="text-xs font-bold tracking-[0.06em] text-muted uppercase">
                  Prognoza 7 dni
                </h2>
                <ul className="mt-3 flex flex-col divide-y divide-line text-sm">
                  {daily.time.slice(todayIdx).map((day, i) => {
                    const d = todayIdx + i;
                    return (
                      <li
                        key={day}
                        className="flex items-center justify-between py-2"
                      >
                        <span className="w-16 capitalize">
                          {dayLabel(day, i)}
                        </span>
                        <span className="flex-1 text-right text-muted tabular-nums">
                          {fmt(daily.precipitation_sum[d], "mm", 1)}
                        </span>
                        <span className="w-20 text-right tabular-nums">
                          <span className="font-semibold">
                            {fmt(daily.temperature_2m_max[d], "°")}
                          </span>{" "}
                          <span className="text-muted">
                            {fmt(daily.temperature_2m_min[d], "°")}
                          </span>
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </div>
        )}
      </div>

      <footer className="border-t border-line px-5 py-3 text-xs text-muted max-md:hidden">
        Dane: Open-Meteo
      </footer>
    </aside>
  );
}
