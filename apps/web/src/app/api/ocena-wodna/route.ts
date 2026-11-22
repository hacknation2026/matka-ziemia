import { assessWaterSituation } from "@/features/water-assessment";
import { respondWith } from "@/features/water-assessment/lib/http";

// TESTOWY endpoint Etapu I (ocena sytuacji wodnej) – same liczby, bez rekomendacji (te daje /api/raport).
// GET /api/ocena-wodna?id=141201_1.0001.6509&uprawa=Kukurydza&data=2025-07-15
// `uprawa` – etykieta z formularza lub slug (np. "kukurydza"), `data` – domyślnie dziś.

export const maxDuration = 60;

export const GET = (request: Request) =>
  respondWith(request, assessWaterSituation);
