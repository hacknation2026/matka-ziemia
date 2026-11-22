import { generateReport } from "@/features/report";
import { respondWith } from "@/features/water-assessment/lib/http";

// Raport dla rolnika (pkt 3.3.5 zadania): ocena → przyczyny → retencja → agrotechnika → nawadnianie.
// GET /api/raport?id=141201_1.0001.6509&uprawa=Kukurydza&data=2025-07-15

export const maxDuration = 60;

export const GET = (request: Request) => respondWith(request, generateReport);
