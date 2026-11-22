"use client";

import { useEffect, useState } from "react";
import type { ParcelPositions } from "@/features/maps";
import { fetchParcelLayer } from "@/features/parcel/ParcelMap";
import {
  directionPl,
  type SlopeClass,
  type TerrainResult,
} from "@/features/parcel/terrain";

const SLOPE_LABELS: Record<SlopeClass, string> = {
  plaski: "teren płaski",
  umiarkowany: "umiarkowany spadek",
  stok: "stok",
};

const num = (x: number) =>
  x.toLocaleString("pl-PL", { maximumFractionDigits: 1 });

// Krok 11a: ukształtowanie terenu działki z NMT GUGiK (nachylenie, położenie, zagłębienia).
export default function TerrainCard({
  parcel,
  onLoaded,
}: {
  parcel?: ParcelPositions;
  /** Wynik dla działki (null – błąd); z niego liczymy rekomendacje terenowe. Musi być stabilny (np. setState). */
  onLoaded?: (r: {
    parcel: ParcelPositions;
    data: TerrainResult | null;
  }) => void;
}) {
  // Wynik zapamiętujemy razem z działką – „ładowanie” wyliczamy,
  // zamiast ustawiać stan synchronicznie w efekcie.
  const [loaded, setLoaded] = useState<{
    parcel: ParcelPositions;
    data?: TerrainResult;
    error?: string;
  }>();

  useEffect(() => {
    if (!parcel) return;
    const controller = new AbortController();
    fetchParcelLayer("terrain", parcel, controller.signal)
      .then((data) => {
        setLoaded({ parcel, data: data as TerrainResult });
        onLoaded?.({ parcel, data: data as TerrainResult });
      })
      .catch((err) => {
        if (controller.signal.aborted) return; // nowa działka
        onLoaded?.({ parcel, data: null });
        setLoaded({
          parcel,
          error:
            err instanceof Error
              ? err.message
              : "Nie udało się pobrać ukształtowania terenu.",
        });
      });
    return () => controller.abort();
  }, [parcel, onLoaded]);

  if (!parcel) return null;
  const current = loaded?.parcel === parcel ? loaded : undefined;
  const t = current?.data;

  const rows: [string, string][] = t
    ? [
        [
          "Wysokość",
          `${num(t.elevation.min)}–${num(t.elevation.max)} m n.p.m. (różnica ${num(t.elevation.max - t.elevation.min)} m)`,
        ],
        [
          "Spadek",
          `${num(t.slope.median_pct)}% · ${SLOPE_LABELS[t.slope.class]}${t.slope.share_over_6 > 0 ? ` · ${Math.round(t.slope.share_over_6 * 100)}% pow. > 6%` : ""}`,
        ],
        [
          "Opada na",
          t.downslope_deg === null ? "–" : directionPl(t.downslope_deg),
        ],
        [
          "Względem otoczenia",
          Math.abs(t.relative_m) < 0.3
            ? "na tym samym poziomie"
            : t.relative_m < 0
              ? `${num(-t.relative_m)} m niżej (obniżenie)`
              : `${num(t.relative_m)} m wyżej (wyniesienie)`,
        ],
        [
          "Zagłębienia",
          t.depressions.length
            ? t.depressions
                .map((d) => `${num(d.area_m2)} m², ${num(d.volume_m3)} m³`)
                .join("; ")
            : "brak",
        ],
      ]
    : [];

  return (
    <section className="mt-3 rounded-[20px] bg-tile p-4">
      <h2 className="text-xs font-bold tracking-[0.06em] text-muted uppercase">
        Ukształtowanie terenu
      </h2>
      {!current ? (
        <p className="mt-2 text-sm text-muted">Pobieram model terenu...</p>
      ) : current.error ? (
        <p role="alert" className="mt-2 text-sm text-[#c8452e]">
          {current.error}
        </p>
      ) : (
        <dl className="mt-2 flex flex-col divide-y divide-line text-sm">
          {rows.map(([label, value]) => (
            <div key={label} className="flex gap-3 py-2">
              <dt className="w-32 shrink-0 text-muted">{label}</dt>
              <dd className="min-w-0 flex-1 font-semibold">{value}</dd>
            </div>
          ))}
        </dl>
      )}
      <p className="mt-2 text-[11px] text-muted">
        {t ? `Siatka ${num(t.step_m)} m · ` : ""}NMT © GUGiK (Geoportal)
      </p>
    </section>
  );
}
