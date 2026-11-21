import { NextResponse } from "next/server";
import {
  getParcelById,
  isValidParcelId,
  UldkError,
} from "@/features/parcel/uldk";

// Pobiera geometrię (obrys w EPSG:2180) działki ewidencyjnej z usługi ULDK GUGiK.
// GET /apidzialki?id=141201_1.0001.6509

function errorResponse(status: number, message: string) {
  return NextResponse.json({ error: message }, { status });
}

export async function GET(request: Request) {
  const id = new URL(request.url).searchParams.get("id")?.trim();

  if (!id) return errorResponse(400, "Brak wymaganego parametru 'id'.");
  if (!isValidParcelId(id)) {
    return errorResponse(
      400,
      "Niepoprawny identyfikator działki. Oczekiwany format: WWPPGG_R.OOOO.NR, np. 141201_1.0001.6509.",
    );
  }

  try {
    return NextResponse.json({ id, ...(await getParcelById(id)) });
  } catch (err) {
    if (err instanceof UldkError) return errorResponse(err.status, err.message);
    console.error("apidzialki:", err);
    return errorResponse(500, "Wewnętrzny błąd serwera.");
  }
}
