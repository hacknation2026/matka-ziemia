import { CROPS } from "@/features/dashboard";

export type AnalysisParams = {
  id: string;
  crop: string;
  analysisDate: string;
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

// Sprawdza datę: format RRRR-MM-DD, nie z przyszłości, nie starsza niż 10 lat.
function validDate(value: string, now = new Date()): boolean {
  if (!DATE_RE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value) {
    return false;
  }
  const today = now.toISOString().slice(0, 10);
  const min = `${now.getFullYear() - 10}${today.slice(4)}`;
  return value >= min && value <= today;
}

// Waliduje wartości formularza; zwraca parametry albo komunikat błędu.
export function validateAnalysis(
  input: Record<string, unknown>,
  now = new Date(),
): { ok: true; params: AnalysisParams } | { ok: false; error: string } {
  const id = String(input.parcelId ?? "").trim();
  const crop = String(input.crop ?? "").trim();
  const analysisDate = String(input.analysisDate ?? "").trim();
  if (!id) return { ok: false, error: "Podaj numer działki." };
  if (!CROPS.includes(crop)) return { ok: false, error: "Wybierz uprawę." };
  if (!validDate(analysisDate, now)) {
    return {
      ok: false,
      error: "Podaj datę: dzisiaj albo dzień z ostatnich 10 lat.",
    };
  }
  return { ok: true, params: { id, crop, analysisDate } };
}

export function buildMapUrl({ id, crop, analysisDate }: AnalysisParams) {
  const q = new URLSearchParams({ id, crop, analysisDate });
  return `/map-parcel?${q.toString()}`;
}

export function buildReportUrl({ id, crop, analysisDate }: AnalysisParams) {
  const q = new URLSearchParams({ id, crop, analysisDate });
  return `/raport?${q.toString()}`;
}

type SearchParams = Record<string, string | string[] | undefined>;

// Odczytuje parametry URL strony mapy; brak/niepoprawne wartości → undefined.
export function parseAnalysisParams(sp: SearchParams): {
  id?: string;
  crop?: string;
  analysisDate?: string;
} {
  const one = (v: string | string[] | undefined) =>
    (Array.isArray(v) ? v[0] : v)?.trim() || undefined;
  const analysisDate = one(sp.analysisDate);
  const crop = one(sp.crop);
  return {
    id: one(sp.id),
    crop: crop && CROPS.includes(crop) ? crop : undefined,
    analysisDate:
      analysisDate && validDate(analysisDate) ? analysisDate : undefined,
  };
}
