import { NextResponse } from "next/server";
import { isValidParcelId, UldkError } from "@/features/parcel/uldk";
import {
  AssessmentInputError,
  assessWaterSituation,
  CROPS,
} from "@/features/water-assessment";

// TESTOWY endpoint Etapu I (ocena sytuacji wodnej) – nie jest jeszcze podpięty do UI.
// GET /api/ocena-wodna?id=141201_1.0001.6509&uprawa=Kukurydza&data=2025-07-15
// `uprawa` – etykieta z formularza lub slug (np. "kukurydza"), `data` – domyślnie dziś.

export const maxDuration = 60;

const MIN_DATE = "2015-01-01";

function errorResponse(status: number, message: string, extra?: object) {
  return NextResponse.json({ error: message, ...extra }, { status });
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const id = params.get("id")?.trim();
  const crop = params.get("uprawa")?.trim();
  const today = new Date().toISOString().slice(0, 10);
  const date = params.get("data")?.trim() || today;

  if (!id || !isValidParcelId(id)) {
    return errorResponse(
      400,
      "Brak lub niepoprawny parametr 'id'. Oczekiwany format: WWPPGG_R.OOOO.NR.",
    );
  }
  if (!crop) {
    return errorResponse(400, "Brak parametru 'uprawa'.", {
      dostepne: CROPS.map((c) => ({ id: c.id, label: c.label })),
    });
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date > today || date < MIN_DATE) {
    return errorResponse(
      400,
      `Parametr 'data' musi mieć format YYYY-MM-DD i mieścić się w zakresie ${MIN_DATE} – ${today}.`,
    );
  }

  try {
    return NextResponse.json(
      await assessWaterSituation({ parcelId: id, crop, date }),
    );
  } catch (err) {
    if (err instanceof AssessmentInputError) {
      return errorResponse(400, err.message, {
        dostepne: CROPS.map((c) => ({ id: c.id, label: c.label })),
      });
    }
    if (err instanceof UldkError) return errorResponse(err.status, err.message);
    console.error("ocena-wodna:", err);
    return errorResponse(500, "Wewnętrzny błąd serwera.");
  }
}
