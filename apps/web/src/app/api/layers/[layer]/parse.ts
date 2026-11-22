// Walidacja ciała POST /api/layers/[layer]: { centroid: {lat, lon}, bbox_4326?: [minLon, minLat, maxLon, maxLat] }.
// Współrzędne trafiają do adresów usług zewnętrznych, więc przepuszczamy tylko liczby w zakresie.

export type LayerQuery = {
  lat: number;
  lon: number;
  bbox: [number, number, number, number];
};

const inRange = (v: unknown, min: number, max: number): v is number =>
  typeof v === "number" && Number.isFinite(v) && v >= min && v <= max;

export function parseLayerQuery(body: unknown): LayerQuery | string {
  const { centroid, bbox_4326 } = (body ?? {}) as {
    centroid?: { lat?: unknown; lon?: unknown };
    bbox_4326?: unknown;
  };
  const lat = centroid?.lat;
  const lon = centroid?.lon;
  if (!inRange(lat, -90, 90) || !inRange(lon, -180, 180)) {
    return "Brak lub niepoprawne współrzędne działki (centroid.lat, centroid.lon).";
  }
  const b = bbox_4326;
  const validBbox =
    Array.isArray(b) &&
    b.length === 4 &&
    inRange(b[0], -180, 180) &&
    inRange(b[1], -90, 90) &&
    inRange(b[2], -180, 180) &&
    inRange(b[3], -90, 90) &&
    b[0] <= b[2] &&
    b[1] <= b[3];
  return {
    lat,
    lon,
    bbox: validBbox
      ? (b as LayerQuery["bbox"])
      : [lon - 0.01, lat - 0.01, lon + 0.01, lat + 0.01],
  };
}
