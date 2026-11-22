// Odległość działki od wód (rzeki, kanały, strumienie, rowy, jeziora/stawy).
// Czysta geometria – bez zależności, żeby dało się ją testować i liczyć na serwerze.

type LatLng = [number, number];
/** Obrys działki jak w ParcelPositions: poligony → pierścienie → punkty [lat, lng]. */
export type ParcelRings = LatLng[][][];

export const WATER_KINDS = [
  "river",
  "canal",
  "stream",
  "ditch",
  "lake",
] as const;
export type WaterKind = (typeof WATER_KINDS)[number];

export const WATER_LABELS: Record<WaterKind, string> = {
  river: "Rzeka",
  canal: "Kanał",
  stream: "Strumień",
  ditch: "Rów melioracyjny",
  lake: "Jezioro / staw",
};

/** Do ilu metrów dalej szukamy nazwy dla bezimiennego najbliższego obiektu. */
const NAME_MAX_GAP_M = 1000;

/** Promień wyszukiwania wód od krawędzi działki. */
export const WATER_RADIUS_M = 3000;

export type WaterFeature = {
  kind: WaterKind;
  name?: string;
  /** Linia cieku albo obwód zbiornika, punkty [lat, lng]. */
  line: LatLng[];
};

export type NearestWater = { name?: string; distance_m: number };
export type WaterResult = {
  radius_m: number;
  nearest: Record<WaterKind, NearestWater | null>;
};

// Klasy OpenMapTiles (warstwy „waterway” i „water” z kafli OSM) → nasz rodzaj wody.
export function waterKind(
  layer: "waterway" | "water",
  cls: unknown,
): WaterKind | null {
  if (layer === "waterway") {
    switch (cls) {
      case "river":
        return "river";
      case "canal":
        return "canal";
      case "stream":
        return "stream";
      case "ditch":
      case "drain":
        return "ditch";
    }
    return null;
  }
  switch (cls) {
    case "river": // szeroka rzeka narysowana jako powierzchnia
      return "river";
    case "lake":
    case "pond":
    case "reservoir":
    case "basin":
      return "lake";
  }
  return null;
}

/** Zoom kafli z pełną siecią cieków (rowy są dopiero od z14). */
export const TILE_ZOOM = 14;

// Kafle {x, y} (schemat XYZ) pokrywające bbox [minLon, minLat, maxLon, maxLat] powiększony o promień.
export function tilesAround(
  bbox: [number, number, number, number],
  radius_m = WATER_RADIUS_M,
  z = TILE_ZOOM,
): { x: number; y: number }[] {
  const [minLon, minLat, maxLon, maxLat] = bbox;
  const midLat = (minLat + maxLat) / 2;
  const dLat = radius_m / 110_540;
  const dLon = radius_m / (111_320 * Math.cos((midLat * Math.PI) / 180));
  const n = 2 ** z;
  const tx = (lon: number) => Math.floor(((lon + 180) / 360) * n);
  const ty = (lat: number) => {
    const r = (lat * Math.PI) / 180;
    return Math.floor(
      ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n,
    );
  };
  const tiles: { x: number; y: number }[] = [];
  for (let x = tx(minLon - dLon); x <= tx(maxLon + dLon); x++) {
    for (let y = ty(maxLat + dLat); y <= ty(minLat - dLat); y++) {
      tiles.push({ x, y });
    }
  }
  return tiles;
}

// --- geometria w lokalnym układzie metrycznym (wystarczająco dokładne do kilku km) ---

type XY = [number, number];

function projector(lat0: number, lon0: number) {
  const kx = 111_320 * Math.cos((lat0 * Math.PI) / 180);
  const ky = 110_540;
  return ([lat, lon]: LatLng): XY => [(lon - lon0) * kx, (lat - lat0) * ky];
}

function pointSegment([px, py]: XY, [ax, ay]: XY, [bx, by]: XY): number {
  const dx = bx - ax;
  const dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2
    ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2))
    : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

function cross(o: XY, a: XY, b: XY) {
  return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
}

function segmentsIntersect(a: XY, b: XY, c: XY, d: XY): boolean {
  const d1 = cross(c, d, a);
  const d2 = cross(c, d, b);
  const d3 = cross(a, b, c);
  const d4 = cross(a, b, d);
  return d1 * d2 < 0 && d3 * d4 < 0;
}

function segmentSegment(a: XY, b: XY, c: XY, d: XY): number {
  if (segmentsIntersect(a, b, c, d)) return 0;
  return Math.min(
    pointSegment(a, c, d),
    pointSegment(b, c, d),
    pointSegment(c, a, b),
    pointSegment(d, a, b),
  );
}

function insideRing([x, y]: XY, ring: XY[]): boolean {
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

/** Najkrótsza odległość (m) od krawędzi działki do linii; 0, gdy linia przecina działkę. */
export function distanceToParcel(parcel: ParcelRings, line: LatLng[]): number {
  const [lat0, lon0] = parcel[0][0][0];
  const p = projector(lat0, lon0);
  const polygons = parcel.map((rings) => rings.map((r) => r.map(p)));
  const pts = line.map(p);

  // ciek wpada do środka działki (do obrysu zewnętrznego, poza otwory)
  for (const [outer, ...holes] of polygons) {
    if (
      pts.some(
        (pt) => insideRing(pt, outer) && !holes.some((h) => insideRing(pt, h)),
      )
    ) {
      return 0;
    }
  }

  let best = Infinity;
  for (const rings of polygons) {
    for (const ring of rings) {
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i];
        const b = ring[(i + 1) % ring.length];
        for (let j = 0; j < pts.length; j++) {
          const c = pts[j];
          const d = pts[j + 1] ?? c; // pojedynczy punkt = odcinek zerowy
          best = Math.min(best, segmentSegment(a, b, c, d));
          if (best === 0) return 0;
        }
      }
    }
  }
  return best;
}

/** Najbliższa woda każdego rodzaju w promieniu `radius_m` (dalsze → null). */
export function nearestWaters(
  parcel: ParcelRings,
  features: WaterFeature[],
  radius_m = WATER_RADIUS_M,
): WaterResult {
  const nearest = Object.fromEntries(
    WATER_KINDS.map((k) => [k, null]),
  ) as Record<WaterKind, NearestWater | null>;
  // najbliższy obiekt z nazwą – szeroka rzeka ma bez nazwy brzeg (powierzchnię),
  // a nazwę dopiero jej oś, kilkaset metrów dalej
  const named: Partial<Record<WaterKind, NearestWater>> = {};
  for (const f of features) {
    const distance_m = Math.round(distanceToParcel(parcel, f.line));
    if (distance_m > radius_m) continue;
    const cur = nearest[f.kind];
    if (!cur || distance_m < cur.distance_m) {
      nearest[f.kind] = { name: f.name, distance_m };
    }
    const n = named[f.kind];
    if (f.name && (!n || distance_m < n.distance_m)) {
      named[f.kind] = { name: f.name, distance_m };
    }
  }
  for (const k of WATER_KINDS) {
    const cur = nearest[k];
    const n = named[k];
    if (
      cur &&
      !cur.name &&
      n &&
      n.distance_m - cur.distance_m <= NAME_MAX_GAP_M
    ) {
      cur.name = n.name;
    }
  }
  return { radius_m, nearest };
}
