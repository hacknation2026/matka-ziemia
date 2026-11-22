// Geometria działki w EPSG:2180 (metry) – wspólna dla satelity (krok 7) i mapy gleb (krok 5).

import type { ParcelGeometry } from "@/features/parcel/uldk";

export type Pt = [number, number];
export type Poly = Pt[][]; // obrys + otwory

export function parcelPolygons(geom: ParcelGeometry): Poly[] {
  if (geom.type === "Polygon")
    return [[geom.coordinates, ...(geom.holes ?? [])]];
  return geom.coordinates.map((outer, i) => [
    outer,
    ...(geom.holes?.[i] ?? []),
  ]);
}

function pointInRing([x, y]: Pt, ring: Pt[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function distToSegment([x, y]: Pt, [ax, ay]: Pt, [bx, by]: Pt): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t =
    len2 > 0
      ? Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / len2))
      : 0;
  return Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
}

// Czy punkt leży w działce co najmniej `buffer` m od granicy.
export function insideWithBuffer(
  pt: Pt,
  polys: Poly[],
  buffer: number,
): boolean {
  for (const [outer, ...holes] of polys) {
    if (!pointInRing(pt, outer) || holes.some((h) => pointInRing(pt, h)))
      continue;
    if (buffer <= 0) return true;
    for (const ring of [outer, ...holes]) {
      for (let i = 0; i + 1 < ring.length; i++) {
        if (distToSegment(pt, ring[i], ring[i + 1]) < buffer) return false;
      }
    }
    return true;
  }
  return false;
}
