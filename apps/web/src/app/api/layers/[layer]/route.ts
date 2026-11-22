import { NextResponse } from "next/server";
import {
  nearestWaters,
  overpassQuery,
  parseOverpass,
  type ParcelRings,
} from "@/features/parcel/water";

// Publiczne instancje Overpass (OSM) – druga na wypadek przeciążenia pierwszej.
const OVERPASS = [
  "https://overpass-api.de/api/interpreter",
  "https://overpass.kumi.systems/api/interpreter",
];

// Wody w okolicy działki z OSM i odległość od krawędzi obrysu do najbliższej każdego rodzaju.
async function waterLayer(
  rings: ParcelRings,
  bbox: [number, number, number, number],
) {
  const body = new URLSearchParams({ data: overpassQuery(bbox) });
  let lastError = "Overpass nie odpowiada";
  for (const url of OVERPASS) {
    try {
      const res = await fetch(url, {
        method: "POST",
        body,
        signal: AbortSignal.timeout(15000),
      });
      if (!res.ok) {
        lastError = `Overpass HTTP ${res.status}`;
        continue;
      }
      return NextResponse.json(
        nearestWaters(rings, parseOverpass(await res.json())),
      );
    } catch (err) {
      lastError = err instanceof Error ? err.message : lastError;
    }
  }
  return NextResponse.json({ error: lastError }, { status: 502 });
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ layer: string }> },
) {
  try {
    const { layer } = await params;
    const { centroid, bbox_4326, rings } = await req.json();

    if (layer === "water") {
      if (!Array.isArray(rings) || !Array.isArray(bbox_4326)) {
        return NextResponse.json(
          { error: "Brak obrysu działki (rings, bbox_4326)." },
          { status: 400 },
        );
      }
      return waterLayer(rings, bbox_4326 as [number, number, number, number]);
    }

    const lat = centroid?.lat ?? 52.23;
    const lon = centroid?.lon ?? 21.01;

    let res: Response;

    switch (layer) {
      case "meteo":
        res = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum,et0_fao_evapotranspiration&current=temperature_2m,relative_humidity_2m,precipitation&past_days=14&forecast_days=7&timezone=auto`,
          { signal: AbortSignal.timeout(8000) },
        );
        break;

      case "satellite":
        res = await fetch("https://earth-search.aws.element84.com/v1/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            collections: ["sentinel-2-c1-l2a"],
            bbox: bbox_4326 || [lon - 0.01, lat - 0.01, lon + 0.01, lat + 0.01],
            limit: 1,
            query: { "eo:cloud_cover": { lt: 50 } },
          }),
          signal: AbortSignal.timeout(8000),
        });
        break;

      case "soil":
        res = await fetch(
          `https://rest.isric.org/soilgrids/v2.0/properties/query?lon=${lon}&lat=${lat}&property=clay&property=sand&property=silt&property=phh2o&property=soc&depth=0-5cm&depth=5-15cm&value=mean`,
          { signal: AbortSignal.timeout(8000) },
        );
        break;

      case "terrain":
        res = await fetch(
          `https://api.open-meteo.com/v1/elevation?latitude=${lat}&longitude=${lon}`,
          { signal: AbortSignal.timeout(6000) },
        );
        break;

      default:
        return NextResponse.json(
          { error: `Nieznana warstwa: ${layer}` },
          { status: 400 },
        );
    }

    if (!res.ok) {
      return NextResponse.json(
        { error: `Upstream HTTP ${res.status}` },
        { status: res.status },
      );
    }

    const data = await res.json();
    return NextResponse.json(data);
  } catch (err: unknown) {
    const message =
      err instanceof Error ? err.message : "Błąd przetwarzania warstwy";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
