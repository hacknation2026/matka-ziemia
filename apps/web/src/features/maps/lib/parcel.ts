import proj4 from "proj4";

// PUWG 1992 (EPSG:2180) – układ, w którym /apidzialki zwraca obrys działki.
export const EPSG_2180 =
  "+proj=tmerc +lat_0=0 +lon_0=19 +k=0.9993 +x_0=500000 +y_0=-5300000 +ellps=GRS80 +units=m +no_defs";

type LatLng = [number, number];
// poligony → pierścienie (obrys zewnętrzny, potem otwory) → punkty [lat, lng]
export type ParcelPositions = LatLng[][][];

function toRing(value: unknown): LatLng[] {
  if (!Array.isArray(value) || value.length < 4) {
    throw new Error("Obrys musi być listą co najmniej 4 punktów.");
  }
  return value.map((pt) => {
    if (!Array.isArray(pt) || pt.length !== 2 || !pt.every(Number.isFinite)) {
      throw new Error("Każdy punkt musi mieć postać [x, y] z liczbami.");
    }
    const [lng, lat] = proj4(EPSG_2180, "WGS84", pt as [number, number]);
    return [lat, lng];
  });
}

function toRings(value: unknown): LatLng[][] {
  if (!Array.isArray(value)) throw new Error("Oczekiwano listy obrysów.");
  return value.map(toRing);
}

// Zamienia JSON w formacie odpowiedzi /apidzialki na pozycje dla Leafleta.
export function parseParcel(json: string): ParcelPositions {
  let data;
  try {
    data = JSON.parse(json);
  } catch {
    throw new Error("To nie jest poprawny JSON.");
  }

  if (data?.type === "Polygon") {
    return [[toRing(data.coordinates), ...toRings(data.holes ?? [])]];
  }
  if (data?.type === "MultiPolygon") {
    const outers = toRings(data.coordinates);
    if (outers.length === 0) throw new Error("Pusta lista obrysów.");
    return outers.map((outer, i) => [outer, ...toRings(data.holes?.[i] ?? [])]);
  }
  throw new Error(
    'Pole "type" musi mieć wartość "Polygon" lub "MultiPolygon".',
  );
}
