// Okres danych źródłowych – wymóg KOWR (pkt 3.3.4): wynik liczony z danych bieżących
// i archiwalnych z ostatnich 10 lat. Ten sam okres służy za normę dla SPI (krok 3),
// SMA (krok 8) i podatności (krok 9).

import { partsOf, sameDateInYear, seasonStartDay, seasonYearOf } from "./dates";

export const REFERENCE_YEARS = 10;
/** Minimalna liczba lat z danymi, żeby liczyć normę (SPI, SMA). */
export const MIN_REFERENCE_YEARS = 8;
/** SPI-3 (90 dni) liczone też miesiąc wcześniej – tyle dni przed datą sięga najstarsze okno. */
const SPI_LOOKBACK_DAYS = 90 + 30;

export type AnalysisPeriods = {
  /** Lata kalendarzowe odniesienia dla SPI: Y−10 … Y−1. */
  spiRefYears: [number, number];
  /** Sezony bilansu (1.III–28/29.II) odniesienia dla SMA i podatności: S−10 … S−1. */
  referenceSeasons: [number, number];
  currentSeason: number;
  /** Pierwszy dzień potrzebnych danych meteo. */
  dataStart: number;
};

export function analysisPeriods(day: number): AnalysisPeriods {
  const { year } = partsOf(day);
  const season = seasonYearOf(day);
  const spiRefYears: [number, number] = [year - REFERENCE_YEARS, year - 1];
  const referenceSeasons: [number, number] = [
    season - REFERENCE_YEARS,
    season - 1,
  ];
  // SPI sprzed miesiąca sięga SPI-3 + 30 dni wstecz od tego samego dnia w najstarszym roku.
  const oldestSpiWindow =
    sameDateInYear(day, spiRefYears[0]) - SPI_LOOKBACK_DAYS;
  return {
    spiRefYears,
    referenceSeasons,
    currentSeason: season,
    dataStart: Math.min(seasonStartDay(referenceSeasons[0]), oldestSpiWindow),
  };
}
