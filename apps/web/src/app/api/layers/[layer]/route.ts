import { NextResponse } from "next/server";
import { nearestWaters, type ParcelRings } from "@/features/parcel/water";
import { fetchWaterFeatures } from "@/features/parcel/water-tiles";
import { terrainForParcel } from "@/features/parcel/terrain-nmt";
import { parseLayerQuery, parseRings } from "./parse";

// Wody w okolicy działki (kafle OSM z OpenFreeMap) i odległość od krawędzi obrysu
// do najbliższej każdego rodzaju.
async function waterLayer(
  rings: ParcelRings,
  bbox: [number, number, number, number],
) {
  try {
    return NextResponse.json(
      nearestWaters(rings, await fetchWaterFeatures(bbox)),
    );
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Nie udało się pobrać danych o wodach.",
      },
      { status: 502 },
    );
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ layer: string }> },
) {
  try {
    const { layer } = await params;
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json(
        { error: "Niepoprawne dane zapytania (oczekiwano JSON)." },
        { status: 400 },
      );
    }
    const query = parseLayerQuery(body);
    if (typeof query === "string") {
      return NextResponse.json({ error: query }, { status: 400 });
    }
    const { lat, lon, bbox } = query;

    if (layer === "water" || layer === "terrain") {
      const rings = parseRings((body as { rings?: unknown }).rings);
      if (!rings) {
        return NextResponse.json(
          { error: "Brak lub niepoprawny obrys działki (rings)." },
          { status: 400 },
        );
      }
      if (layer === "water") return waterLayer(rings, bbox);
      // krok 11a: NMT GUGiK – nachylenie, zagłębienia, odpływ, zasięg piętrzenia na rowie
      try {
        return NextResponse.json(await terrainForParcel(rings, bbox));
      } catch (err) {
        return NextResponse.json(
          {
            error:
              err instanceof Error
                ? err.message
                : "Nie udało się pobrać ukształtowania terenu.",
          },
          { status: 502 },
        );
      }
    }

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
            bbox,
            limit: 1,
            query: { "eo:cloud_cover": { lt: 50 } },
            // najnowsza scena – bez tego kolejność zależy od domyślnego sortowania usługi
            sortby: [{ field: "properties.datetime", direction: "desc" }],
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
