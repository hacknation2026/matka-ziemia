// Tylko serwer: pobiera kafle wektorowe OSM z OpenFreeMap (darmowe, bez klucza, CDN)
// i wyciąga z nich cieki („waterway”) oraz zbiorniki („water”) w okolicy działki.
import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { TILE_ZOOM, tilesAround, waterKind, type WaterFeature } from "./water";

const TILEJSON = "https://tiles.openfreemap.org/planet";
const TIMEOUT_MS = 10_000;

// Adres kafli zawiera wersję danych, która zmienia się co tydzień – bierzemy go z TileJSON
// i trzymamy w pamięci przez godzinę.
let template: { url: string; at: number } | undefined;
async function tileTemplate(): Promise<string> {
  if (template && Date.now() - template.at < 3_600_000) return template.url;
  const res = await fetch(TILEJSON, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!res.ok) throw new Error(`OpenFreeMap HTTP ${res.status}`);
  const url = ((await res.json()) as { tiles?: string[] }).tiles?.[0];
  if (!url) throw new Error("OpenFreeMap: brak adresu kafli");
  template = { url, at: Date.now() };
  return url;
}

type Line = [number, number][]; // [lon, lat] jak w GeoJSON

// Linie z geometrii GeoJSON; dla powierzchni – ich obwody.
function lines(g: GeoJSON.Geometry): Line[] {
  switch (g.type) {
    case "LineString":
      return [g.coordinates as Line];
    case "MultiLineString":
    case "Polygon":
      return g.coordinates as Line[];
    case "MultiPolygon":
      return g.coordinates.flat() as Line[];
    default:
      return [];
  }
}

function featuresFromTile(
  buf: ArrayBuffer,
  x: number,
  y: number,
  z: number,
): WaterFeature[] {
  const tile = new VectorTile(new PbfReader(new Uint8Array(buf)));
  const out: WaterFeature[] = [];
  for (const layerName of ["waterway", "water"] as const) {
    const layer = tile.layers[layerName];
    if (!layer) continue;
    for (let i = 0; i < layer.length; i++) {
      const f = layer.feature(i);
      // rzeki w tunelu / pod ziemią (np. skanalizowane) pomijamy
      if (f.properties.brunnel === "tunnel") continue;
      const kind = waterKind(layerName, f.properties.class);
      if (!kind) continue;
      const name =
        typeof f.properties.name === "string" && f.properties.name
          ? f.properties.name
          : undefined;
      for (const line of lines(f.toGeoJSON(x, y, z).geometry)) {
        out.push({
          kind,
          name,
          line: line.map(([lon, lat]): [number, number] => [lat, lon]),
        });
      }
    }
  }
  return out;
}

/** Wody w promieniu wokół bbox działki – z kafli OSM. Rzuca Error, gdy żaden kafel nie przyszedł. */
export async function fetchWaterFeatures(
  bbox: [number, number, number, number],
): Promise<WaterFeature[]> {
  const url = await tileTemplate();
  const tiles = tilesAround(bbox);
  const results = await Promise.allSettled(
    tiles.map(async ({ x, y }) => {
      const res = await fetch(
        url
          .replace("{z}", String(TILE_ZOOM))
          .replace("{x}", String(x))
          .replace("{y}", String(y)),
        { signal: AbortSignal.timeout(TIMEOUT_MS) },
      );
      if (res.status === 204 || res.status === 404) return []; // pusty kafel
      if (!res.ok) throw new Error(`OpenFreeMap HTTP ${res.status}`);
      return featuresFromTile(await res.arrayBuffer(), x, y, TILE_ZOOM);
    }),
  );
  const ok = results.filter((r) => r.status === "fulfilled");
  if (ok.length === 0) {
    const first = results.find((r) => r.status === "rejected");
    throw first?.reason instanceof Error
      ? first.reason
      : new Error("Nie udało się pobrać kafli z wodami.");
  }
  return ok.flatMap((r) => r.value);
}
