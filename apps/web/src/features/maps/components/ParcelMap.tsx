"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  fetchParcelLayers,
  LAYERS,
  type ParcelLayers,
} from "@/features/parcel/ParcelMap";
import { parseParcel, type ParcelPositions } from "../lib/parcel";
import PolandMap from "./PolandMap";

// Mapa z polem na identyfikator działki; obrys pobiera z /apidzialki.
type Props = {
  // Identyfikator z URL – jeśli podany, obrys pobierany jest automatycznie.
  initialId?: string;
  crop?: string;
  analysisDate?: string;
};

async function requestParcel(id: string, signal: AbortSignal) {
  const res = await fetch(`/apidzialki?id=${encodeURIComponent(id)}`, {
    signal,
  });
  if (!res.ok) {
    const body = await res.json().catch(() => null);
    throw new Error(body?.error ?? "Nie udało się pobrać działki.");
  }
  return parseParcel(await res.text());
}

export default function ParcelMap({ initialId, crop, analysisDate }: Props) {
  const [parcel, setParcel] = useState<ParcelPositions>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(!!initialId);
  const controllerRef = useRef<AbortController | null>(null);

  const run = useCallback((id: string) => {
    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;
    return requestParcel(id, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setParcel(result);
        setError("");
      })
      .catch((err) => {
        if (controller.signal.aborted) return;
        setError(
          err instanceof TypeError
            ? "Problem z połączeniem. Spróbuj ponownie."
            : err instanceof Error
              ? err.message
              : "Nie udało się pobrać działki.",
        );
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
  }, []);

  // Automatyczne pobranie działki z parametru `id` w URL.
  useEffect(() => {
    if (!initialId) return;
    run(initialId);
    return () => controllerRef.current?.abort();
  }, [initialId, run]);

  // Warstwy zapamiętujemy razem z działką, dla której je pobrano – dzięki temu
  // stan „ładowania” wyliczamy, zamiast ustawiać go synchronicznie w efekcie.
  const [loaded, setLoaded] = useState<{
    parcel: ParcelPositions;
    layers?: ParcelLayers;
  }>();
  const layersLoading = !!parcel && loaded?.parcel !== parcel;
  const layers = layersLoading ? undefined : loaded?.layers;

  // Za każdym razem, gdy rysowany jest nowy obrys działki, pobieramy dla niej
  // warstwy (meteo, satelita, gleba, teren). Poprzednie zapytania są anulowane.
  useEffect(() => {
    if (!parcel) return;
    const controller = new AbortController();
    fetchParcelLayers(parcel, controller.signal)
      .then((layers) => setLoaded({ parcel, layers }))
      .catch(() => {
        // anulowane – nowa działka; przy innym błędzie kończymy ładowanie
        if (!controller.signal.aborted) setLoaded({ parcel });
      });
    return () => controller.abort();
  }, [parcel]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const id = String(new FormData(e.currentTarget).get("id")).trim();
    setLoading(true);
    setError("");
    await run(id);
  };

  return (
    <div className="flex h-screen flex-col">
      <form onSubmit={handleSubmit} className="flex flex-col gap-2 p-4">
        <label htmlFor="id" className="text-sm font-medium text-gray-700">
          Identyfikator działki
        </label>
        <div className="flex gap-2">
          <input
            id="id"
            name="id"
            key={initialId}
            defaultValue={initialId}
            required
            placeholder="141201_1.0001.6509"
            className="w-full max-w-md rounded-2xl border border-gray-300 bg-white px-4 py-3 text-black outline-none transition placeholder:text-gray-400 focus:border-black"
          />
          <button
            disabled={loading}
            className="rounded-2xl bg-black px-6 py-3 text-sm font-medium whitespace-nowrap text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {loading ? "Szukam..." : "Pokaż na mapie"}
          </button>
        </div>
        {error && (
          <p role="alert" className="text-sm text-red-600">
            {error}
          </p>
        )}
        {(crop || analysisDate) && (
          <p className="text-sm text-gray-600">
            {[
              crop && `Uprawa: ${crop}`,
              analysisDate && `Data analizy: ${analysisDate}`,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        )}
        {parcel && (
          <p className="text-sm text-gray-600">
            {layersLoading
              ? "Pobieram dane warstw..."
              : LAYERS.map(
                  (l) => `${l}: ${layers?.[l]?.error ? "błąd" : "ok"}`,
                ).join(" · ")}
          </p>
        )}
      </form>
      <PolandMap parcel={parcel} className="w-full flex-1" />
    </div>
  );
}
