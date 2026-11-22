"use client";

import { useEffect, useState } from "react";
import type { ParcelPositions } from "@/features/maps";
import { fetchParcelLayer } from "@/features/parcel/ParcelMap";
import {
  WATER_KINDS,
  WATER_LABELS,
  type WaterResult,
} from "@/features/parcel/water";

const formatDistance = (m: number) =>
  m === 0
    ? "na działce"
    : m < 1000
      ? `${m} m`
      : `${(m / 1000).toFixed(1).replace(".", ",")} km`;

// Odległość od krawędzi działki do najbliższej rzeki, rowu, jeziora itd. (dane OSM).
export default function WaterDistanceCard({
  parcel,
  onLoaded,
}: {
  parcel?: ParcelPositions;
  /** Wynik dla działki (null – błąd); z niego liczymy rekomendacje retencyjne. Musi być stabilny (np. setState). */
  onLoaded?: (r: { parcel: ParcelPositions; data: WaterResult | null }) => void;
}) {
  // Wynik zapamiętujemy razem z działką – „ładowanie” wyliczamy,
  // zamiast ustawiać stan synchronicznie w efekcie.
  const [loaded, setLoaded] = useState<{
    parcel: ParcelPositions;
    data?: WaterResult;
    error?: string;
  }>();

  useEffect(() => {
    if (!parcel) return;
    const controller = new AbortController();
    fetchParcelLayer("water", parcel, controller.signal)
      .then((data) => {
        setLoaded({ parcel, data: data as WaterResult });
        onLoaded?.({ parcel, data: data as WaterResult });
      })
      .catch((err) => {
        if (controller.signal.aborted) return; // nowa działka
        onLoaded?.({ parcel, data: null });
        setLoaded({
          parcel,
          error:
            err instanceof Error ? err.message : "Nie udało się pobrać wód.",
        });
      });
    return () => controller.abort();
  }, [parcel, onLoaded]);

  if (!parcel) return null;
  const current = loaded?.parcel === parcel ? loaded : undefined;
  const found = current?.data
    ? WATER_KINDS.flatMap((k) => {
        const w = current.data?.nearest[k];
        return w ? [{ kind: k, ...w }] : [];
      })
    : [];

  return (
    <section className="mt-3 rounded-[20px] bg-tile p-4">
      <h2 className="text-xs font-bold tracking-[0.06em] text-muted uppercase">
        Odległość od wody
      </h2>
      {!current ? (
        <p className="mt-2 text-sm text-muted">
          Szukam rzek i rowów w okolicy...
        </p>
      ) : current.error ? (
        <p role="alert" className="mt-2 text-sm text-[#c8452e]">
          {current.error}
        </p>
      ) : found.length === 0 ? (
        <p className="mt-2 text-sm text-muted">
          Brak wód w promieniu {formatDistance(current.data?.radius_m ?? 0)} od
          działki.
        </p>
      ) : (
        <ul className="mt-2 flex flex-col divide-y divide-line text-sm">
          {found.map((w) => (
            <li key={w.kind} className="flex items-baseline gap-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="font-semibold">{WATER_LABELS[w.kind]}</span>
                {w.name && (
                  <span className="block truncate text-[12.5px] text-muted">
                    {w.name}
                  </span>
                )}
              </span>
              <span
                className={`shrink-0 font-semibold tabular-nums ${
                  w.distance_m === 0 ? "text-leaf" : ""
                }`}
              >
                {formatDistance(w.distance_m)}
              </span>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-2 text-[11px] text-muted">
        Od krawędzi działki · dane © OpenStreetMap, OpenFreeMap
      </p>
    </section>
  );
}
