// Parowanie do KBW (krok 2). Progi KBW IUNG ustalono dla ewapotranspiracji potencjalnej liczonej
// wzorem IUNG, a nie ET0 FAO-56 – walidacja z SMSR (2026-11-22) pokazała, że KBW z ET0 FAO jest
// systematycznie o ok. 30–50 mm za mało ujemne i susze są przeoczane.
//
// Wzór [L✓] Doroszewski, Górski (1995) „Prosty wskaźnik ewapotranspiracji potencjalnej”,
// Roczniki AR w Poznaniu 271, Melior. Inż. Środ. 16: 3–8 – za: Żyłowska, Kozyra (2023),
// Studia i Raporty IUNG-PIB 71(25): 65–76, s. 67 (https://doi.org/10.26114/sir.iung.2023.71.03):
//   ETP = −89,6 + 0,0621·t² + 0,00448·h^1,66 + 9,1·f   [mm/miesiąc]
//   t – średnia miesięczna temperatura powietrza (°C), h – miesięczna suma usłonecznienia (h),
//   f – długość środkowego dnia miesiąca (h).
// Rozłożenie miesięcznego ETP równo na dni miesiąca (okna 6-dekadowe tną miesiące) [P].
// Bilans gleby (krok 6) nadal korzysta z ET0 FAO-56 – tak wymaga FAO-56.

import { partsOf } from "./dates";

/** "iung" – KBW z ETP wzorem IUNG (domyślnie); "fao" – KBW z ET0 FAO-56 (stan sprzed kroku 1 walidacji). */
export const KBW_ET_METHOD: "iung" | "fao" = "iung";

export const ETP_IUNG_SOURCE =
  "ETP wzorem IUNG (Doroszewski, Górski 1995; za: Żyłowska, Kozyra 2023, SiR IUNG-PIB 71: 65–76)";

/** Miesięczne ETP [mm] wg IUNG; ujemne (zima) obcinane do 0. */
export function etpIungMonth(t: number, h: number, f: number): number {
  return Math.max(0, -89.6 + 0.0621 * t * t + 0.00448 * h ** 1.66 + 9.1 * f);
}

/**
 * Dzienne ETP IUNG: dla każdego miesiąca kalendarzowego w szeregu liczymy ETP z jego dni
 * (średnia t, suma h przeskalowana do pełnego miesiąca, f z dnia 15. lub średnia),
 * i dzielimy równo na dni miesiąca.
 */
export function dailyEtpIung(
  startDay: number,
  tmean: number[],
  sunshineH: number[],
  daylightH: number[],
): number[] {
  const n = tmean.length;
  const out: number[] = new Array(n).fill(0);
  let i = 0;
  while (i < n) {
    const { year, month } = partsOf(startDay + i);
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    let j = i;
    let tSum = 0;
    let hSum = 0;
    let fMid: number | null = null;
    let fSum = 0;
    while (j < n) {
      const p = partsOf(startDay + j);
      if (p.month !== month || p.year !== year) break;
      tSum += tmean[j];
      hSum += sunshineH[j];
      fSum += daylightH[j];
      if (p.day === 15) fMid = daylightH[j];
      j++;
    }
    const k = j - i;
    const etpMonth = etpIungMonth(
      tSum / k,
      (hSum * daysInMonth) / k,
      fMid ?? fSum / k,
    );
    for (let d = i; d < j; d++) out[d] = etpMonth / daysInMonth;
    i = j;
  }
  return out;
}
