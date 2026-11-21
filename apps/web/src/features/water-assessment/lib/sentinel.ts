// Krok 7 – reakcja roślin z Sentinel-2 L2A [M] POLSA 6.3.4: NDVI = (B08−B04)/(B08+B04),
// NDMI = (B8A−B11)/(B8A+B11), odchylenie od normy Z_VI = (VI − μ)/σ z tego samego okna w poprzednich latach [P].
// Dane: katalog STAC Earth Search (sentinel-2-c1-l2a, bez konta), pliki COG czytane fragmentami (HTTP range).
//
// Na działce: bufor wewnętrzny (piksele na granicy mieszają pole z drogą/rowem), maska chmur SCL,
// odczyt w siatce 20 m (B04/B08 10 m uśredniane 2×2).

import { fromUrl } from "geotiff";
import proj4 from "proj4";
import { EPSG_2180 } from "@/features/maps/lib/parcel";
import type { ParcelGeometry } from "@/features/parcel/uldk";
import type { CropParams, MonthDay } from "./crops";
import { dayOf, fromDay, partsOf, sameDateInYear } from "./dates";
import { type DataSource, fetchJson } from "./sources";
import { mean, stdDev } from "./stats";

const STAC_URL = "https://earth-search.aws.element84.com/v1/search";
const COLLECTION = "sentinel-2-c1-l2a";

export const SENTINEL_PARAMS = {
  /** Bufor wewnętrzny [m] (teoria: 10–20 m). */
  bufferM: 15,
  /** Najstarsze zdjęcie bieżące [dni] – starsze pomijamy (krok 14). */
  maxAgeDays: 20,
  /** Okno ± [dni] wokół tej samej daty w poprzednich latach. */
  historyWindowDays: 10,
  historyYears: 10,
  /** Minimalny udział bezchmurnych pikseli na działce. */
  minClearShare: 0.6,
  minClearPixels: 3,
  /** Maks. liczba scen sprawdzanych w jednym roku (pierwsze mogą być zachmurzone nad działką). */
  maxCandidates: 3,
  /** Dolne ograniczenie σ – przy bardzo stabilnym wskaźniku Z rośnie bez sensu [P]. */
  minSigma: 0.02,
};

// SCL: 4 – roślinność, 5 – gleba odsłonięta. Reszta (chmury, cienie, woda, śnieg, brak danych) odpada.
const SCL_CLEAR = new Set([4, 5]);

type StacAsset = {
  href: string;
  "proj:transform"?: number[];
  "proj:shape"?: number[];
  "raster:bands"?: { scale?: number; offset?: number }[];
};
type StacItem = {
  id: string;
  properties: {
    datetime: string;
    "eo:cloud_cover"?: number;
    "proj:epsg"?: number;
    "proj:code"?: string;
  };
  assets: Record<string, StacAsset>;
};

export type SceneIndices = {
  date: string;
  sceneId: string;
  ndvi: number;
  ndmi: number;
  clearPixels: number;
  /** Udział bezchmurnych pikseli wewnątrz działki (po buforze). */
  clearShare: number;
  bufferM: number;
};

export type VegetationResult = {
  current: SceneIndices | null;
  history: SceneIndices[];
  zNdvi: number | null;
  zNdmi: number | null;
  /** Data analizy w oknie pełnego pokrycia uprawy – tylko wtedy Z_VI liczy się do werdyktu. */
  inCropWindow: boolean;
  /** NDVI nieinterpretowalne (np. kwitnienie rzepaku) – używamy tylko NDMI. */
  ndviExcluded: boolean;
  caveat: string;
  notes: string[];
  source: DataSource;
};

type Pt = [number, number];
type Poly = Pt[][]; // obrys + otwory

function parcelPolygons(geom: ParcelGeometry): Poly[] {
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
function insideWithBuffer(pt: Pt, polys: Poly[], buffer: number): boolean {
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

function utmDef(item: StacItem): string | null {
  const epsg =
    item.properties["proj:epsg"] ??
    Number(item.properties["proj:code"]?.replace(/^EPSG:/, ""));
  if (!epsg || epsg < 32601 || epsg > 32660) return null;
  return `+proj=utm +zone=${epsg - 32600} +datum=WGS84 +units=m +no_defs`;
}

async function readWindow(
  asset: StacAsset,
  window: [number, number, number, number],
) {
  const tiff = await fromUrl(asset.href);
  const image = await tiff.getImage();
  const rasters = await image.readRasters({ window, samples: [0] });
  return rasters[0] as ArrayLike<number>;
}

const reflectance = (asset: StacAsset) => {
  const b = asset["raster:bands"]?.[0];
  const scale = b?.scale ?? 0.0001;
  const offset = b?.offset ?? 0;
  return (dn: number) => dn * scale + offset;
};

// Średnie NDVI/NDMI dla jednej sceny; null gdy działka zachmurzona / poza sceną.
async function measureScene(
  item: StacItem,
  geom2180: Poly[],
): Promise<SceneIndices | null> {
  const def = utmDef(item);
  const { scl, red, nir, nir08, swir16 } = item.assets;
  const t = scl?.["proj:transform"];
  const shape = scl?.["proj:shape"];
  if (!def || !scl || !red || !nir || !nir08 || !swir16 || !t || !shape)
    return null;

  const polys = geom2180.map((rings) =>
    rings.map((ring) => ring.map((p) => proj4(EPSG_2180, def, p) as Pt)),
  );
  const xs = polys.flat(2).map((p) => p[0]);
  const ys = polys.flat(2).map((p) => p[1]);
  const [res, , x0, , , y0] = t; // [20, 0, x0, 0, -20, y0]
  const c0 = Math.max(0, Math.floor((Math.min(...xs) - x0) / res));
  const c1 = Math.min(shape[1], Math.ceil((Math.max(...xs) - x0) / res));
  const r0 = Math.max(0, Math.floor((y0 - Math.max(...ys)) / res));
  const r1 = Math.min(shape[0], Math.ceil((y0 - Math.min(...ys)) / res));
  if (c1 <= c0 || r1 <= r0) return null;
  const w = c1 - c0;
  const h = r1 - r0;

  const center = (c: number, r: number): Pt => [
    x0 + (c0 + c + 0.5) * res,
    y0 - (r0 + r + 0.5) * res,
  ];
  let bufferM = SENTINEL_PARAMS.bufferM;
  let interior: number[] = [];
  for (const b of [bufferM, 0]) {
    interior = [];
    for (let r = 0; r < h; r++) {
      for (let c = 0; c < w; c++) {
        if (insideWithBuffer(center(c, r), polys, b)) interior.push(r * w + c);
      }
    }
    bufferM = b;
    if (interior.length >= SENTINEL_PARAMS.minClearPixels) break;
  }
  if (interior.length === 0) return null;

  const sclData = await readWindow(scl, [c0, r0, c1, r1]);
  const clear = interior.filter((i) => SCL_CLEAR.has(sclData[i]));
  const clearShare = clear.length / interior.length;
  if (
    clearShare < SENTINEL_PARAMS.minClearShare ||
    clear.length < SENTINEL_PARAMS.minClearPixels
  ) {
    return null;
  }

  const win10: [number, number, number, number] = [
    2 * c0,
    2 * r0,
    2 * c1,
    2 * r1,
  ];
  const [redD, nirD, n8aD, swirD] = await Promise.all([
    readWindow(red, win10),
    readWindow(nir, win10),
    readWindow(nir08, [c0, r0, c1, r1]),
    readWindow(swir16, [c0, r0, c1, r1]),
  ]);
  const toRed = reflectance(red);
  const toNir = reflectance(nir);
  const toN8a = reflectance(nir08);
  const toSwir = reflectance(swir16);

  const ndvis: number[] = [];
  const ndmis: number[] = [];
  for (const i of clear) {
    const r = Math.floor(i / w);
    const c = i % w;
    let rs = 0;
    let ns = 0;
    let k = 0;
    for (const [dr, dc] of [
      [0, 0],
      [0, 1],
      [1, 0],
      [1, 1],
    ]) {
      const j = (2 * r + dr) * (2 * w) + (2 * c + dc);
      if (redD[j] === 0 || nirD[j] === 0) continue; // nodata
      rs += toRed(redD[j]);
      ns += toNir(nirD[j]);
      k++;
    }
    if (k > 0 && rs + ns > 0) ndvis.push((ns - rs) / (ns + rs));
    if (n8aD[i] !== 0 && swirD[i] !== 0) {
      const a = toN8a(n8aD[i]);
      const s = toSwir(swirD[i]);
      if (a + s > 0) ndmis.push((a - s) / (a + s));
    }
  }
  if (ndvis.length < SENTINEL_PARAMS.minClearPixels || ndmis.length === 0)
    return null;

  return {
    date: item.properties.datetime.slice(0, 10),
    sceneId: item.id,
    ndvi: Math.round(mean(ndvis) * 1000) / 1000,
    ndmi: Math.round(mean(ndmis) * 1000) / 1000,
    clearPixels: clear.length,
    clearShare: Math.round(clearShare * 100) / 100,
    bufferM,
  };
}

async function searchScenes(
  bbox: [number, number, number, number],
  from: number,
  to: number,
): Promise<StacItem[]> {
  const body = await fetchJson<{ features?: StacItem[] }>(
    "Earth Search STAC",
    STAC_URL,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        collections: [COLLECTION],
        bbox,
        datetime: `${fromDay(from)}T00:00:00Z/${fromDay(to)}T23:59:59Z`,
        query: { "eo:cloud_cover": { lt: 80 } },
        sortby: [{ field: "properties.datetime", direction: "desc" }],
        limit: 30,
      }),
      next: { revalidate: 86_400 },
    },
    10_000,
  );
  return body.features ?? [];
}

// Najlepsza scena w oknie: kolejne kandydatki wg bliskości do `target` (lub najnowsze), aż któraś będzie czysta.
async function bestScene(
  bbox: [number, number, number, number],
  polys: Poly[],
  from: number,
  to: number,
  target: number,
): Promise<SceneIndices | null> {
  const items = await searchScenes(bbox, from, to);
  const dayOfItem = (it: StacItem) =>
    Math.floor(Date.parse(it.properties.datetime) / 86_400_000);
  items.sort(
    (a, b) =>
      Math.abs(dayOfItem(a) - target) - Math.abs(dayOfItem(b) - target) ||
      (a.properties["eo:cloud_cover"] ?? 100) -
        (b.properties["eo:cloud_cover"] ?? 100),
  );
  for (const item of items.slice(0, SENTINEL_PARAMS.maxCandidates)) {
    try {
      const r = await measureScene(item, polys);
      if (r) return r;
    } catch {
      // pojedynczy plik niedostępny – próbujemy następnej sceny
    }
  }
  return null;
}

const inRange = (day: number, start: MonthDay, end: MonthDay) => {
  const { year } = partsOf(day);
  return day >= dayOf(year, start) && day <= dayOf(year, end);
};

function zScore(current: number, past: number[]): number | null {
  if (past.length < 3) return null;
  const sigma = Math.max(stdDev(past), SENTINEL_PARAMS.minSigma);
  return Math.round(((current - mean(past)) / sigma) * 100) / 100;
}

export async function fetchVegetationIndices(
  geom: ParcelGeometry,
  bbox4326: [number, number, number, number],
  analysisDay: number,
  crop: CropParams,
): Promise<VegetationResult> {
  const polys = parcelPolygons(geom);
  const { year } = partsOf(analysisDay);
  const notes: string[] = [];

  const currentP = bestScene(
    bbox4326,
    polys,
    analysisDay - SENTINEL_PARAMS.maxAgeDays,
    analysisDay,
    analysisDay,
  ).catch(() => null);
  const historyP = Array.from(
    { length: SENTINEL_PARAMS.historyYears },
    (_, i) => {
      const same = sameDateInYear(analysisDay, year - 1 - i);
      return bestScene(
        bbox4326,
        polys,
        same - SENTINEL_PARAMS.historyWindowDays,
        same + SENTINEL_PARAMS.historyWindowDays,
        same,
      ).catch(() => null);
    },
  );
  const [current, ...historyRaw] = await Promise.all([currentP, ...historyP]);
  const history = historyRaw.filter((h): h is SceneIndices => h !== null);

  if (!current) {
    notes.push(
      `Brak bezchmurnego zdjęcia działki z ostatnich ${SENTINEL_PARAMS.maxAgeDays} dni przed datą analizy – stan roślin nieoceniony.`,
    );
  }
  if (history.length < 3) {
    notes.push(
      `Za mało bezchmurnych zdjęć z poprzednich lat (${history.length}) – brak odniesienia do normy (Z_VI).`,
    );
  }
  const inCropWindow = inRange(
    analysisDay,
    crop.satelliteWindow.start,
    crop.satelliteWindow.end,
  );
  const ndviExcluded = (crop.ndviExcluded ?? []).some((r) =>
    inRange(analysisDay, r.start, r.end),
  );
  if (!inCropWindow) {
    notes.push(
      "Data analizy poza oknem pełnego pokrycia dla tej uprawy – wskaźniki roślinne nie wchodzą do werdyktu.",
    );
  }
  notes.push(
    "W poprzednich latach na działce mogła rosnąć inna uprawa (płodozmian) – norma Z_VI jest przybliżona.",
  );

  return {
    current,
    history,
    zNdvi:
      current && !ndviExcluded
        ? zScore(
            current.ndvi,
            history.map((h) => h.ndvi),
          )
        : null,
    zNdmi: current
      ? zScore(
          current.ndmi,
          history.map((h) => h.ndmi),
        )
      : null,
    inCropWindow,
    ndviExcluded,
    caveat: crop.satelliteCaveat,
    notes,
    source: {
      name: "Sentinel-2 L2A (Copernicus) – Earth Search STAC (Element 84), pasma B04, B08, B8A, B11, SCL",
      url: STAC_URL,
      retrievedAt: new Date().toISOString(),
      detail: `zdjęcie bieżące: ${current?.date ?? "brak"}; lata odniesienia: ${history.map((h) => h.date.slice(0, 4)).join(", ") || "brak"}`,
    },
  };
}
