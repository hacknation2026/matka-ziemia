// Klient usługi ULDK GUGiK – geometria działki ewidencyjnej w EPSG:2180.
// Używany przez GET /apidzialki oraz ocenę sytuacji wodnej (krok 0).

import { withRetry } from "@/lib/retry";

const ULDK_URL = "https://uldk.gugik.gov.pl/";
// ULDK odpowiada zwykle w < 1 s, ale potrafi 9–10 s (walidacja 2026-11-22: 11/18 zapytań
// przekroczyło dawny limit 10 s). Do 3 prób, łącznie nie dłużej niż ~35 s.
export const ULDK_RETRY = {
  timeoutMs: 15_000,
  attempts: 3,
  baseDelayMs: 1_000,
  deadlineMs: 35_000,
};

// WWPPGG_R.OOOO.NR – TERYT gminy, obręb, numer działki (np. 6509, 12/3, AR_1.45).
export const PARCEL_ID_RE = /^\d{6}_\d\.[0-9A-Za-z]{4}\.[0-9A-Za-z_./-]+$/;

export type Ring = [number, number][];
export type Polygon = Ring[]; // pierwszy pierścień – obrys zewnętrzny, kolejne – otwory

export class UldkError extends Error {
  constructor(
    message: string,
    readonly status: number,
    /** Błąd przejściowy (timeout, brak połączenia, HTTP 5xx) – warto ponowić. */
    readonly transient = false,
  ) {
    super(message);
  }
}

export async function fetchParcelGeometry(id: string): Promise<string> {
  const url = new URL(ULDK_URL);
  url.searchParams.set("request", "GetParcelById");
  url.searchParams.set("id", id);
  url.searchParams.set("result", "geom_wkt");
  url.searchParams.set("srid", "2180");

  let res: Response;
  try {
    res = await fetch(url, {
      signal: AbortSignal.timeout(ULDK_RETRY.timeoutMs),
      cache: "no-store",
    });
  } catch (err) {
    if (err instanceof Error && err.name === "TimeoutError") {
      throw new UldkError(
        "Przekroczono czas oczekiwania na odpowiedź ULDK.",
        504,
        true,
      );
    }
    throw new UldkError("Usługa ULDK jest niedostępna.", 503, true);
  }

  if (!res.ok) {
    throw new UldkError(
      `Usługa ULDK zwróciła błąd HTTP ${res.status}.`,
      502,
      res.status >= 500 || res.status === 429,
    );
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

export function parseWkt(wkt: string): Polygon[] {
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

export type ParcelGeometry =
  | { type: "Polygon"; coordinates: Ring; holes?: Ring[] }
  | { type: "MultiPolygon"; coordinates: Ring[]; holes?: Ring[][] };

// Polygon:      coordinates = obrys zewnętrzny [[x, y], ...]
// MultiPolygon: coordinates = lista obrysów zewnętrznych, po jednym na każdą część
// holes (opcjonalnie) – otwory w działce; dla MultiPolygon holes[i] należą do części i.
export function toParcelGeometry(polygons: Polygon[]): ParcelGeometry {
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

export function isValidParcelId(id: string): boolean {
  return id.length <= 100 && PARCEL_ID_RE.test(id);
}

// Pobiera i parsuje geometrię działki (rzuca UldkError ze statusem HTTP).
// Błędy przejściowe ponawiamy; „nie znaleziono działki” i błędy danych – od razu.
export async function getParcelById(id: string): Promise<ParcelGeometry> {
  const wkt = await withRetry(() => fetchParcelGeometry(id), {
    ...ULDK_RETRY,
    retryOn: (e) => e instanceof UldkError && e.transient,
  });
  return toParcelGeometry(parseWkt(wkt));
}
