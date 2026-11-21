// Krok 5 (dane) – kategoria podatności gleby na suszę z mapy IUNG-PIB (usługa WMS, GetFeatureInfo).
// Warstwa Susza:katgl_landuse2024 – raster, wartość w GRAY_INDEX:
// 1–4 = kategorie I–IV, 5 = gleby organiczne, 11–14 = lasy, wody, zabudowa, drogi.

import { type DataSource, DataSourceError, fetchJson } from "./sources";

const WMS_URL = "https://sgeo.iung.pl/geoserver/Susza/wms";
const LAYER = "Susza:katgl_landuse2024";
const SOURCE = "IUNG-PIB WMS";

type FeatureInfo = {
  features?: { properties?: { GRAY_INDEX?: number } }[];
};

export async function fetchIungSoilCode(
  lat: number,
  lon: number,
): Promise<{ code: number | null; source: DataSource }> {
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

  const body = await fetchJson<FeatureInfo>(
    SOURCE,
    url.toString(),
    { next: { revalidate: 30 * 86_400 } },
    10_000,
  );
  if (!Array.isArray(body.features)) {
    throw new DataSourceError(SOURCE, "niepoprawna odpowiedź GetFeatureInfo");
  }
  const raw = body.features[0]?.properties?.GRAY_INDEX;
  const code = typeof raw === "number" && raw > 0 ? raw : null;

  return {
    code,
    source: {
      name: "IUNG-PIB – mapa kategorii podatności gleb na suszę (katgl_landuse2024)",
      url: WMS_URL,
      retrievedAt: new Date().toISOString(),
      detail: `punkt ${lat.toFixed(5)}°N ${lon.toFixed(5)}°E, kod ${code ?? "brak"}`,
    },
  };
}
