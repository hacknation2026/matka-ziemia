import type { ParcelPositions } from "@/features/maps/lib/parcel";
import { getParcelMeta } from "./ParcelCentroid";

export const LAYERS = ["meteo", "satellite", "soil", "terrain"] as const;
export type LayerName = (typeof LAYERS)[number];
export type LayerResult = { data?: unknown; error?: string };
export type ParcelLayers = Record<LayerName, LayerResult>;

// Pobiera wszystkie warstwy (/api/layers/[layer]) dla danej działki – równolegle.
// Błąd jednej warstwy nie przerywa pozostałych: trafia do pola `error`.
export async function fetchParcelLayers(
  parcel: ParcelPositions,
  signal?: AbortSignal,
): Promise<ParcelLayers> {
  const { centroid, bbox_4326 } = getParcelMeta(parcel);

  const entries = await Promise.all(
    LAYERS.map(async (layer): Promise<[LayerName, LayerResult]> => {
      try {
        const res = await fetch(`/api/layers/${layer}`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ centroid, bbox_4326 }),
          signal,
        });
        const body = await res.json().catch(() => null);
        if (!res.ok) {
          return [layer, { error: body?.error ?? `HTTP ${res.status}` }];
        }
        return [layer, { data: body }];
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
