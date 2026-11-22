// Tylko serwer: wysokości z NMT GUGiK (usługa GetHByPointList, siatka 1 m z lotniczego
// skaningu laserowego) i analiza terenu działki z kroku 11a.
import proj4 from "proj4";
import { EPSG_2180, type ParcelPositions } from "@/features/maps/lib/parcel";
import {
  analyzeTerrain,
  buildGrid,
  DAM_SEARCH_M,
  distanceToLine,
  type EN,
  type ParcelEN,
  type TerrainResult,
} from "./terrain";
import { distanceToParcel } from "./water";
import { fetchWaterFeatures } from "./water-tiles";

const NMT = "https://services.gugik.gov.pl/nmt/";
const CHUNK = 400; // punktów na zapytanie
const PARALLEL = 6;
const TIMEOUT_MS = 15_000;

const toEN = ([lat, lng]: [number, number]): EN =>
  proj4("WGS84", EPSG_2180, [lng, lat]) as EN;
const toLatLng = (p: EN): [number, number] => {
  const [lng, lat] = proj4(EPSG_2180, "WGS84", p);
  return [lat, lng];
};

// Usługa przyjmuje „x y” w kolejności geodezyjnej: x = północ, y = wschód.
async function heightsChunk(points: EN[]): Promise<number[]> {
  const list = points
    .map(([e, n]) => `${n.toFixed(2)} ${e.toFixed(2)}`)
    .join(",");
  // POST – przy setkach punktów adres GET przekracza limit długości (HTTP 414)
  const res = await fetch(NMT, {
    method: "POST",
    body: new URLSearchParams({ request: "GetHByPointList", list }),
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`NMT GUGiK HTTP ${res.status}`);
  const parts = (await res.text()).trim().split(",");
  if (parts.length !== points.length) {
    throw new Error("NMT GUGiK: niepełna odpowiedź.");
  }
  return parts.map((p) => {
    const h = Number(p.trim().split(/\s+/)[2]);
    return Number.isFinite(h) && h > -100 ? h : NaN;
  });
}

/** Wysokości NMT dla punktów (EPSG:2180), w kawałkach i równolegle. */
export async function fetchHeights(points: EN[]): Promise<Float64Array> {
  const chunks: EN[][] = [];
  for (let i = 0; i < points.length; i += CHUNK) {
    chunks.push(points.slice(i, i + CHUNK));
  }
  const out: number[][] = new Array(chunks.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(PARALLEL, chunks.length) }, async () => {
      while (next < chunks.length) {
        const k = next++;
        out[k] = await heightsChunk(chunks[k]);
      }
    }),
  );
  return Float64Array.from(out.flat());
}

// Punkty co `step` metrów wzdłuż linii.
function densify(line: EN[], step: number): EN[] {
  const out: EN[] = [line[0]];
  for (let i = 0; i + 1 < line.length; i++) {
    const [a, b] = [line[i], line[i + 1]];
    const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const k = Math.max(1, Math.ceil(len / step));
    for (let j = 1; j <= k; j++) {
      out.push([
        a[0] + ((b[0] - a[0]) * j) / k,
        a[1] + ((b[1] - a[1]) * j) / k,
      ]);
    }
  }
  return out;
}

// Najbliższy rów lub kanał w zasięgu piętrzenia i jego najniższa wysokość przy działce.
async function nearestDitch(
  parcel: ParcelPositions,
  parcelEN: ParcelEN,
  bbox: [number, number, number, number],
) {
  const features = (await fetchWaterFeatures(bbox)).filter(
    (f) => f.kind === "ditch" || f.kind === "canal",
  );
  let best: { f: (typeof features)[number]; d: number } | undefined;
  for (const f of features) {
    const d = distanceToParcel(parcel, f.line);
    if (d <= DAM_SEARCH_M && (!best || d < best.d)) best = { f, d };
  }
  if (!best) return null;
  const line = best.f.line.map(toEN);
  const rings = parcelEN.flat();
  // odcinek rowu przy działce: punkty co 10 m nie dalej niż 300 m od jej granicy
  let pts = densify(line, 10).filter((p) =>
    rings.some((r) => distanceToLine(p, r) <= DAM_SEARCH_M + 50),
  );
  if (pts.length > 200) {
    const k = Math.ceil(pts.length / 200);
    pts = pts.filter((_, i) => i % k === 0);
  }
  if (pts.length === 0) return null;
  const z = Math.min(
    ...Array.from(await fetchHeights(pts)).filter(Number.isFinite),
  );
  if (!Number.isFinite(z)) return null;
  return {
    kind: best.f.kind as "ditch" | "canal",
    name: best.f.name,
    distance_m: best.d,
    line,
    z,
  };
}

/** Krok 11a dla działki: siatka NMT, nachylenie, zagłębienia, odpływ, zasięg piętrzenia. */
export async function terrainForParcel(
  parcel: ParcelPositions,
  bbox: [number, number, number, number],
): Promise<TerrainResult> {
  const parcelEN: ParcelEN = parcel.map((poly) => poly.map((r) => r.map(toEN)));
  const grid = buildGrid(parcelEN);
  const points = Array.from({ length: grid.nx * grid.ny }, (_, i): EN => [
    grid.e0 + (i % grid.nx) * grid.step,
    grid.n0 + Math.floor(i / grid.nx) * grid.step,
  ]);
  const [z, dam] = await Promise.all([
    fetchHeights(points),
    // rów jest dodatkiem – jego brak (np. kafle OSM niedostępne) nie psuje analizy terenu
    nearestDitch(parcel, parcelEN, bbox).catch(() => null),
  ]);
  return analyzeTerrain({ ...grid, z }, toLatLng, dam);
}
