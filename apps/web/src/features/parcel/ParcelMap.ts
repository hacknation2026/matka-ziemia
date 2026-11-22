import type { ParcelPositions } from "@/features/maps/lib/parcel";
import { getParcelMeta } from "./ParcelCentroid";

export const LAYERS = [
  "meteo",
  "satellite",
  "soil",
  "terrain",
  "water",
] as const;
export type LayerName = (typeof LAYERS)[number];
export type LayerResult = { data?: unknown; error?: string };
export type ParcelLayers = Record<LayerName, LayerResult>;

// Pobiera wszystkie warstwy (/api/layers/[layer]) dla danej działki – równolegle.
// Błąd jednej warstwy nie przerywa pozostałych: trafia do pola `error`.
export async function fetchParcelLayers(
  parcel: ParcelPositions,
  signal?: AbortSignal,
): Promise<ParcelLayers> {
  const entries = await Promise.all(
    LAYERS.map(async (layer): Promise<[LayerName, LayerResult]> => {
      try {
        return [layer, { data: await fetchParcelLayer(layer, parcel, signal) }];
      } catch (err) {
        if (signal?.aborted) throw err;
        return [
          layer,
          { error: err instanceof Error ? err.message : "Błąd sieci" },
        ];
      }
    }),
  );

  return Object.fromEntries(entries) as ParcelLayers;
}

// Jedna warstwa dla działki; rzuca Error z komunikatem z API.
// `rings` (pełny obrys) potrzebuje warstwa „water” – liczy odległość od krawędzi.
export async function fetchParcelLayer(
  layer: LayerName,
  parcel: ParcelPositions,
  signal?: AbortSignal,
): Promise<unknown> {
  const { centroid, bbox_4326 } = getParcelMeta(parcel);
  const res = await fetch(`/api/layers/${layer}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ centroid, bbox_4326, rings: parcel }),
    signal,
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? `HTTP ${res.status}`);
  return body;
}
