// Krok 5 (dane) – kategoria podatności gleby na suszę z mapy IUNG-PIB.
// Warstwa Susza:katgl_landuse2024 – raster 5 m (EPSG:2180), wartości:
// 1–4 = kategorie I–IV, 5 = gleby organiczne, 11–14 = lasy, wody, zabudowa, drogi, 0 = brak danych.
//
// Główna ścieżka: WCS GetCoverage – raster pod całą działką, liczymy udział każdej kategorii
// w obrysie i bierzemy dominującą [P]. Zapasowa: WMS GetFeatureInfo w środku działki.

import { fromArrayBuffer } from "geotiff";
import type { ParcelGeometry } from "@/features/parcel/uldk";
import {
  insideWithBuffer,
  parcelPolygons,
  type Poly,
  type Pt,
} from "./geometry";
import {
  type DataSource,
  DataSourceError,
  fetchJson,
  retrySource,
} from "./sources";

const WMS_URL = "https://sgeo.iung.pl/geoserver/Susza/wms";
const WCS_URL = "https://sgeo.iung.pl/geoserver/Susza/wcs";
// Link w raporcie: strona mapy dla ludzi, a nie adres usługi (WCS/WMS bez parametrów zwraca błąd).
const SOURCE_PAGE = "https://susza.iung.pulawy.pl/mapa-kategorii/";
const LAYER = "Susza:katgl_landuse2024";
const COVERAGE_ID = "Susza__katgl_landuse2024";
const SOURCE = "IUNG-PIB";
const SOURCE_NAME =
  "IUNG-PIB – mapa kategorii podatności gleb na suszę (katgl_landuse2024)";

export const SOIL_PARAMS = {
  /** Rozdzielczość rastra IUNG [m]. */
  pixelM: 5,
  /** Maks. liczba pikseli w zapytaniu – większe działki pobieramy z mniejszą rozdzielczością. */
  maxPixels: 250_000,
  /** Gleby rolne (kody 1–5) muszą pokrywać co najmniej tyle działki, żeby wygrały z lasem/drogą [P]. */
  minAgriShare: 0.25,
  timeoutMs: 15_000,
  /** Ponowienia WCS i WMS (IUNG bywa niedostępny – walidacja 2026-11-22). */
  retry: { attempts: 3, baseDelayMs: 1_000, deadlineMs: 30_000 },
};

export type SoilCoverage = {
  /** Udział kodów w obrysie działki (0–1), np. { "2": 0.7, "3": 0.25, "14": 0.05 }. */
  shares: Record<string, number>;
  pixels: number;
  method: "wcs" | "punkt";
};

export type SoilReading = {
  code: number | null;
  coverage: SoilCoverage;
  source: DataSource;
};

const isAgri = (code: number) => code >= 1 && code <= 5;

/** Kod dominujący: najczęstsza gleba rolna (1–5), jeśli pokrywa ≥ minAgriShare działki; inaczej najczęstszy kod. */
export function dominantCode(counts: Map<number, number>): number | null {
  let total = 0;
  let agriTotal = 0;
  let best: [number, number] | null = null;
  let bestAgri: [number, number] | null = null;
  for (const [code, n] of counts) {
    if (code <= 0) continue;
    total += n;
    if (!best || n > best[1]) best = [code, n];
    if (isAgri(code)) {
      agriTotal += n;
      if (!bestAgri || n > bestAgri[1]) bestAgri = [code, n];
    }
  }
  if (!best) return null;
  if (bestAgri && agriTotal / total >= SOIL_PARAMS.minAgriShare)
    return bestAgri[0];
  return best[0];
}

export type Raster = {
  values: ArrayLike<number>;
  width: number;
  height: number;
  /** Środek piksela (kolumna, wiersz) w EPSG:2180 [x = wschód, y = północ]. */
  center: (c: number, r: number) => Pt;
};

/** Zlicza kody pikseli, których środek leży w działce; dla bardzo małych działek – piksel pod centroidem. */
export function countInParcel(
  raster: Raster,
  polys: Poly[],
  fallbackPt: Pt,
): Map<number, number> {
  const counts = new Map<number, number>();
  for (let r = 0; r < raster.height; r++) {
    for (let c = 0; c < raster.width; c++) {
      if (!insideWithBuffer(raster.center(c, r), polys, 0)) continue;
      const v = raster.values[r * raster.width + c];
      counts.set(v, (counts.get(v) ?? 0) + 1);
    }
  }
  if (counts.size > 0) return counts;
  let bestD = Infinity;
  let bestV = 0;
  for (let r = 0; r < raster.height; r++) {
    for (let c = 0; c < raster.width; c++) {
      const [x, y] = raster.center(c, r);
      const d = Math.hypot(x - fallbackPt[0], y - fallbackPt[1]);
      if (d < bestD) {
        bestD = d;
        bestV = raster.values[r * raster.width + c];
      }
    }
  }
  if (bestD < Infinity) counts.set(bestV, 1);
  return counts;
}

function centroid2180(polys: Poly[]): Pt {
  const pts = polys.map((p) => p[0]).flat();
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  return [
    (Math.min(...xs) + Math.max(...xs)) / 2,
    (Math.min(...ys) + Math.max(...ys)) / 2,
  ];
}

async function fetchCoverage(polys: Poly[]): Promise<Raster> {
  const pts = polys.flat(2);
  const pad = SOIL_PARAMS.pixelM;
  const x0 = Math.min(...pts.map((p) => p[0])) - pad;
  const x1 = Math.max(...pts.map((p) => p[0])) + pad;
  const y0 = Math.min(...pts.map((p) => p[1])) - pad;
  const y1 = Math.max(...pts.map((p) => p[1])) + pad;
  const px = ((x1 - x0) * (y1 - y0)) / SOIL_PARAMS.pixelM ** 2;
  const scale =
    px > SOIL_PARAMS.maxPixels ? Math.sqrt(SOIL_PARAMS.maxPixels / px) : 1;

  // GeoServer IUNG trzyma polską konwencję osi EPSG:2180: SUBSET x = północ, y = wschód
  // (sprawdzone z WMS GetFeatureInfo: 48/49 punktów zgodnych). Zwrócony GeoTIFF ma zwykłą
  // orientację (kolumny = wschód, wiersze od północy); na wszelki wypadek wykrywamy zamianę z bbox.
  const url = new URL(WCS_URL);
  for (const [k, v] of Object.entries({
    SERVICE: "WCS",
    VERSION: "2.0.1",
    REQUEST: "GetCoverage",
    COVERAGEID: COVERAGE_ID,
    FORMAT: "image/tiff",
  })) {
    url.searchParams.set(k, v);
  }
  url.searchParams.append("SUBSET", `x(${y0.toFixed(1)},${y1.toFixed(1)})`);
  url.searchParams.append("SUBSET", `y(${x0.toFixed(1)},${x1.toFixed(1)})`);
  if (scale < 1) url.searchParams.set("SCALEFACTOR", scale.toFixed(4));

  let res: Response;
  try {
    res = await fetch(url, {
      signal: AbortSignal.timeout(SOIL_PARAMS.timeoutMs),
      next: { revalidate: 30 * 86_400 },
    } as RequestInit);
  } catch (err) {
    const timeout = err instanceof Error && err.name === "TimeoutError";
    throw new DataSourceError(
      SOURCE,
      timeout
        ? "przekroczono czas oczekiwania (WCS)"
        : "usługa niedostępna (WCS)",
      true,
    );
  }
  if (!res.ok || !res.headers.get("content-type")?.includes("tiff")) {
    throw new DataSourceError(
      SOURCE,
      `WCS: HTTP ${res.status}`,
      res.status >= 500 || res.status === 429,
    );
  }
  const image = await (
    await fromArrayBuffer(await res.arrayBuffer())
  ).getImage();
  const [values] = (await image.readRasters({ samples: [0] })) as unknown as [
    ArrayLike<number>,
  ];
  const width = image.getWidth();
  const height = image.getHeight();
  const [bx0, by0, bx1, by1] = image.getBoundingBox();
  // Osie zamienione, gdy „x” obrazu leży w zakresie północy, a nie wschodu.
  const swapped =
    Math.abs(bx0 - y0) + Math.abs(bx1 - y1) <
    Math.abs(bx0 - x0) + Math.abs(bx1 - x1);
  const resC = (bx1 - bx0) / width;
  const resR = (by1 - by0) / height;
  const center = (c: number, r: number): Pt => {
    const a = bx0 + (c + 0.5) * resC; // wzdłuż kolumn
    const b = by1 - (r + 0.5) * resR; // wiersze od góry
    return swapped ? [b, a] : [a, b];
  };
  return { values, width, height, center };
}

async function fetchPointCode(
  lat: number,
  lon: number,
): Promise<number | null> {
  const d = 0.0005; // ~50 m – okno 3×3 piksele wokół punktu
  const url = new URL(WMS_URL);
  for (const [k, v] of Object.entries({
    SERVICE: "WMS",
    VERSION: "1.1.1",
    REQUEST: "GetFeatureInfo",
    LAYERS: LAYER,
    QUERY_LAYERS: LAYER,
    SRS: "EPSG:4326",
    BBOX: [lon - d, lat - d, lon + d, lat + d].join(","),
    WIDTH: "3",
    HEIGHT: "3",
    X: "1",
    Y: "1",
    INFO_FORMAT: "application/json",
  })) {
    url.searchParams.set(k, v);
  }
  const body = await fetchJson<{
    features?: { properties?: { GRAY_INDEX?: number } }[];
  }>(
    SOURCE,
    url.toString(),
    { next: { revalidate: 30 * 86_400 } },
    SOIL_PARAMS.timeoutMs,
    // zapasowa ścieżka po nieudanym WCS – krócej, żeby nie przedłużać oceny
    { attempts: 2, baseDelayMs: 1_000, deadlineMs: 15_000 },
  );
  if (!Array.isArray(body.features)) {
    throw new DataSourceError(SOURCE, "niepoprawna odpowiedź GetFeatureInfo");
  }
  const raw = body.features[0]?.properties?.GRAY_INDEX;
  return typeof raw === "number" && raw > 0 ? raw : null;
}

function toShares(counts: Map<number, number>) {
  let total = 0;
  for (const [code, n] of counts) if (code > 0) total += n;
  const shares: Record<string, number> = {};
  for (const [code, n] of [...counts].sort((a, b) => b[1] - a[1])) {
    if (code > 0 && total > 0)
      shares[String(code)] = Math.round((n / total) * 100) / 100;
  }
  return { shares, pixels: total };
}

export async function fetchIungSoil(
  geom: ParcelGeometry,
  centroid: { lat: number; lon: number },
): Promise<SoilReading> {
  const polys = parcelPolygons(geom);
  const retrievedAt = new Date().toISOString();
  try {
    const raster = await retrySource(
      () => fetchCoverage(polys),
      SOIL_PARAMS.retry,
    );
    const counts = countInParcel(raster, polys, centroid2180(polys));
    const code = dominantCode(counts);
    const { shares, pixels } = toShares(counts);
    return {
      code,
      coverage: { shares, pixels, method: "wcs" },
      source: {
        name: SOURCE_NAME,
        url: SOURCE_PAGE,
        retrievedAt,
        detail: `cała działka (WCS, ${pixels} pikseli): kod dominujący ${code ?? "brak"}, udziały ${JSON.stringify(shares)}`,
      },
    };
  } catch {
    // Zapasowo – odczyt punktowy w środku działki (WMS).
    const code = await fetchPointCode(centroid.lat, centroid.lon);
    return {
      code,
      coverage: {
        shares: code ? { [String(code)]: 1 } : {},
        pixels: code ? 1 : 0,
        method: "punkt",
      },
      source: {
        name: SOURCE_NAME,
        url: SOURCE_PAGE,
        retrievedAt,
        detail: `punkt ${centroid.lat.toFixed(5)}°N ${centroid.lon.toFixed(5)}°E (WCS niedostępny), kod ${code ?? "brak"}`,
      },
    };
  }
}
