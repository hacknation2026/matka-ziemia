import { NextResponse } from "next/server";

// Pobiera geometrię (obrys w EPSG:2180) działki ewidencyjnej z usługi ULDK GUGiK.
// GET /apidzialki?id=141201_1.0001.6509

const ULDK_URL = "https://uldk.gugik.gov.pl/";
const ULDK_TIMEOUT_MS = 10_000;

// WWPPGG_R.OOOO.NR – TERYT gminy, obręb, numer działki (np. 6509, 12/3, AR_1.45).
const PARCEL_ID_RE = /^\d{6}_\d\.[0-9A-Za-z]{4}\.[0-9A-Za-z_./-]+$/;

type Ring = [number, number][];
type Polygon = Ring[]; // pierwszy pierścień – obrys zewnętrzny, kolejne – otwory

class UldkError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

function errorResponse(status: number, message: string) {
  return NextResponse.json({ error: message }, { status });
}

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id")?.trim();

  if (!id) return errorResponse(400, "Brak wymaganego parametru 'id'.");
  if (id.length > 100 || !PARCEL_ID_RE.test(id)) {
    return errorResponse(
      400,
      "Niepoprawny identyfikator działki. Oczekiwany format: WWPPGG_R.OOOO.NR, np. 141201_1.0001.6509.",
    );
  }

  try {
    const wkt = await fetchParcelGeometry(id);
    return NextResponse.json({ id, ...toParcelGeometry(parseWkt(wkt)) });
  } catch (err) {
    if (err instanceof UldkError) return errorResponse(err.status, err.message);
    console.error("apidzialki:", err);
    return errorResponse(500, "Wewnętrzny błąd serwera.");
  }
}

async function fetchParcelGeometry(id: string): Promise<string> {
  const url = new URL(ULDK_URL);
  url.searchParams.set("request", "GetParcelById");
  url.searchParams.set("id", id);
  url.searchParams.set("result", "geom_wkt");
  url.searchParams.set("srid", "2180");

  let res: Response;
  try {
    res = await fetch(url, {
      signal: AbortSignal.timeout(ULDK_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (err) {
    if (err instanceof Error && err.name === "TimeoutError") {
      throw new UldkError(
        "Przekroczono czas oczekiwania na odpowiedź ULDK.",
        504,
      );
    }
    throw new UldkError("Usługa ULDK jest niedostępna.", 503);
  }

  if (!res.ok) {
    throw new UldkError(`Usługa ULDK zwróciła błąd HTTP ${res.status}.`, 502);
  }

  // Odpowiedź: pierwsza linia to status ("0" – OK, "-1 ..." – błąd), druga – wynik.
  const [status = "", result = ""] = (await res.text())
    .trim()
    .split(/\r?\n/)
    .map((l) => l.trim());

  if (status.startsWith("-1")) {
    if (/brak wynik/i.test(status)) {
      throw new UldkError(
        "Nie znaleziono działki o podanym identyfikatorze.",
        404,
      );
    }
    throw new UldkError(
      `Błąd usługi ULDK: ${status.replace(/^-1\s*/, "")}`,
      502,
    );
  }
  if (status !== "0" && !/^\d+$/.test(status)) {
    throw new UldkError("Nieoczekiwana odpowiedź usługi ULDK.", 502);
  }

  const match = /^SRID=(\d+);(.+)$/i.exec(result.split("|")[0]);
  if (!match) throw new UldkError("Nieoczekiwana odpowiedź usługi ULDK.", 502);
  if (match[1] !== "2180") {
    throw new UldkError(
      `ULDK zwróciło geometrię w układzie EPSG:${match[1]} zamiast EPSG:2180.`,
      502,
    );
  }
  return match[2];
}

function parseWkt(wkt: string): Polygon[] {
  const m = /^\s*(MULTIPOLYGON|POLYGON)\s*\((.*)\)\s*$/i.exec(wkt);
  if (!m)
    throw new UldkError(
      "Nieobsługiwany typ geometrii działki w odpowiedzi ULDK.",
      502,
    );

  const parseRing = (s: string): Ring =>
    s.split(",").map((pt) => {
      const [x, y] = pt.trim().split(/\s+/).map(Number);
      if (!Number.isFinite(x) || !Number.isFinite(y)) {
        throw new UldkError("Niepoprawne współrzędne w geometrii ULDK.", 502);
      }
      return [x, y];
    });
  const parsePolygon = (s: string): Polygon =>
    [...s.matchAll(/\(([^()]+)\)/g)].map((r) => parseRing(r[1]));

  const body = m[2];
  if (m[1].toUpperCase() === "POLYGON") return [parsePolygon(body)];
  // MULTIPOLYGON(((...),(...)),((...))) – rozdziel na poszczególne poligony
  return [...body.matchAll(/\(((?:\s*\([^()]+\)\s*,?)+)\)/g)].map((p) =>
    parsePolygon(p[1]),
  );
}

// Sprawdza, czy pierścień jest poprawnym, zamkniętym obrysem (min. 4 punkty, pierwszy = ostatni).
function assertValidRing(ring: Ring) {
  const first = ring[0];
  const last = ring[ring.length - 1];
  if (ring.length < 4 || first[0] !== last[0] || first[1] !== last[1]) {
    throw new UldkError("Niepoprawny obrys działki w odpowiedzi ULDK.", 502);
  }
}

// Zaokrąglenie do centymetrów – wystarczające do rysowania granic na mapie.
const roundRing = (ring: Ring): Ring =>
  ring.map(([x, y]) => [Math.round(x * 100) / 100, Math.round(y * 100) / 100]);

type ParcelGeometry =
  | { type: "Polygon"; coordinates: Ring; holes?: Ring[] }
  | { type: "MultiPolygon"; coordinates: Ring[]; holes?: Ring[][] };

// Polygon:      coordinates = obrys zewnętrzny [[x, y], ...]
// MultiPolygon: coordinates = lista obrysów zewnętrznych, po jednym na każdą część
// holes (opcjonalnie) – otwory w działce; dla MultiPolygon holes[i] należą do części i.
function toParcelGeometry(polygons: Polygon[]): ParcelGeometry {
  if (polygons.length === 0 || polygons.some((p) => p.length === 0)) {
    throw new UldkError("Pusta geometria działki w odpowiedzi ULDK.", 502);
  }
  polygons.flat().forEach(assertValidRing);

  const outers = polygons.map((p) => roundRing(p[0]));
  const holes = polygons.map((p) => p.slice(1).map(roundRing));
  const hasHoles = holes.some((h) => h.length > 0);

  if (polygons.length === 1) {
    return {
      type: "Polygon",
      coordinates: outers[0],
      ...(hasHoles && { holes: holes[0] }),
    };
  }
  return {
    type: "MultiPolygon",
    coordinates: outers,
    ...(hasHoles && { holes }),
  };
}
