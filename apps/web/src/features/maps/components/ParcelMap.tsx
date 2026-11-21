"use client";

import { useEffect, useState } from "react";
import {
  fetchParcelLayers,
  LAYERS,
  type ParcelLayers,
} from "@/features/parcel/ParcelMap";
import { parseParcel, type ParcelPositions } from "../lib/parcel";
import PolandMap from "./PolandMap";

// Mapa z polem na identyfikator działki; obrys pobiera z /apidzialki.
export default function ParcelMap() {
  const [parcel, setParcel] = useState<ParcelPositions>();
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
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
    try {
      const res = await fetch(`/apidzialki?id=${encodeURIComponent(id)}`);
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(body?.error ?? "Nie udało się pobrać działki.");
      }
      setParcel(parseParcel(await res.text()));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Nie udało się pobrać działki.",
      );
    } finally {
      setLoading(false);
    }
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
