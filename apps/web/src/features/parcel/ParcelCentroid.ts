import type { ParcelPositions } from "@/features/maps/lib/parcel";

type LatLng = [number, number];

export type ParcelMeta = {
  centroid: { lat: number; lon: number };
  bbox_4326: [number, number, number, number]; // [minLon, minLat, maxLon, maxLat]
};

function ringAreaAndCentroid(ring: LatLng[]) {
  // Przesunięcie do (lat0, lon0) zapobiega utracie precyzji zmiennoprzecinkowej
  // dla małych działek na współrzędnych rzędu ~52 / ~21.
  const [lat0, lon0] = ring[0];
  let twiceArea = 0;
  let cx = 0;
  let cy = 0;

  for (let i = 0; i < ring.length; i++) {
    const [lat1, lon1] = ring[i];
    const [lat2, lon2] = ring[(i + 1) % ring.length];
    const x1 = lon1 - lon0;
    const y1 = lat1 - lat0;
    const x2 = lon2 - lon0;
    const y2 = lat2 - lat0;

    const cross = x1 * y2 - x2 * y1;
    twiceArea += cross;
    cx += (x1 + x2) * cross;
    cy += (y1 + y2) * cross;
  }

  const area = Math.abs(twiceArea) / 2;
  if (area === 0) return { area: 0, lat: lat0, lon: lon0 };

  return {
    area,
    lon: lon0 + cx / (3 * twiceArea),
    lat: lat0 + cy / (3 * twiceArea),
  };
}

export function getParcelMeta(parcel: ParcelPositions): ParcelMeta {
  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLon = Infinity;
  let maxLon = -Infinity;

  for (const [lat, lon] of parcel.flat(2)) {
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
  }

  let totalArea = 0;
  let weightedLat = 0;
  let weightedLon = 0;

  for (const [outer, ...holes] of parcel) {
    const o = ringAreaAndCentroid(outer);
    totalArea += o.area;
    weightedLat += o.lat * o.area;
    weightedLon += o.lon * o.area;

    for (const hole of holes) {
      const h = ringAreaAndCentroid(hole);
      totalArea -= h.area;
      weightedLat -= h.lat * h.area;
      weightedLon -= h.lon * h.area;
    }
  }

  const centroid =
    totalArea > 0
      ? { lat: weightedLat / totalArea, lon: weightedLon / totalArea }
      : { lat: (minLat + maxLat) / 2, lon: (minLon + maxLon) / 2 };

  return {
    centroid,
    bbox_4326: [minLon, minLat, maxLon, maxLat],
  };
}
