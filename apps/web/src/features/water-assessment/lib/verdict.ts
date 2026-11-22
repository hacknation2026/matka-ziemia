// Krok 8 – werdykt wg logiki europejskiego CDI [M] POLSA tab. 6.4, s. 289; SMA z modelu bilansowego [P].
// Klasy sprawdzamy od najwyższej: Alarm → Ostrzeżenie → Obserwacja, potem regeneracja.

import { type SeasonRun, smi10 } from "./balance";
import { partsOf, sameDateInYear } from "./dates";
import { MIN_REFERENCE_YEARS } from "./reference";
import { normInv } from "./stats";

export type DroughtClass =
  | "alarm"
  | "ostrzezenie"
  | "obserwacja"
  | "czesciowa_regeneracja"
  | "calkowita_regeneracja"
  | "brak_suszy";

export const DROUGHT_CLASS_LABELS: Record<DroughtClass, string> = {
  alarm: "Alarm – brak opadów i rośliny reagują",
  ostrzezenie: "Ostrzeżenie – brak opadów i nietypowo sucha gleba",
  obserwacja: "Obserwacja – brakuje opadów",
  czesciowa_regeneracja:
    "Częściowa regeneracja – opady wróciły do normy, rośliny jeszcze nie",
  calkowita_regeneracja: "Całkowita regeneracja – opady i rośliny w normie",
  brak_suszy: "Brak suszy",
};

/** Ten sam dzień kalendarzowy w innym sezonie bilansu (1.III–28/29.II). */
export function dayInSeason(day: number, seasonYear: number): number {
  const { month } = partsOf(day);
  return sameDateInYear(day, month >= 3 ? seasonYear : seasonYear + 1);
}

// SMA_d = Φ⁻¹(#{j: SMI_d,j ≤ SMI_d,teraz} / (N + 1)); p obcięte do [0,5/(N+1), 1 − 0,5/(N+1)] [P],
// żeby nie dostać ±∞, gdy bieżący stan jest poza zakresem lat odniesienia.
// N = 10 sezonów (wymóg KOWR) zamiast 30 z teorii – percentyl jest zgrubny (krok 10%) [P].
export function computeSma(
  day: number,
  smiNow: number,
  climatology: ReadonlyMap<number, SeasonRun>,
): { sma: number; n: number } | null {
  const values: number[] = [];
  for (const [seasonYear, run] of climatology) {
    const v = smi10(run, dayInSeason(day, seasonYear));
    if (v !== null) values.push(v);
  }
  const n = values.length;
  if (n < MIN_REFERENCE_YEARS) return null;
  const count = values.filter((v) => v <= smiNow + 1e-9).length;
  const p = Math.min(
    1 - 0.5 / (n + 1),
    Math.max(0.5 / (n + 1), count / (n + 1)),
  );
  return { sma: Math.round(normInv(p) * 100) / 100, n };
}

export type VerdictInput = {
  spi1: number | null;
  spi3: number | null;
  /** SPI sprzed miesiąca – do klas regeneracji. */
  spi1Prev: number | null;
  spi3Prev: number | null;
  sma: number | null;
  /** Z_VI liczone tylko w oknie pełnego pokrycia uprawy; null = brak. */
  zNdvi: number | null;
  zNdmi: number | null;
};

export type Verdict = {
  class: DroughtClass;
  label: string;
  /** Spełnione warunki – uzasadnienie werdyktu. */
  reasons: string[];
  notes: string[];
};

const lt = (v: number | null, thr: number) => v !== null && v < thr;

export function precipitationDeficit(spi1: number | null, spi3: number | null) {
  return lt(spi3, -1) || lt(spi1, -2);
}

export function classifyDrought(i: VerdictInput): Verdict {
  const reasons: string[] = [];
  const notes: string[] = [];
  const plantsReact = lt(i.zNdvi, -1) || lt(i.zNdmi, -1);
  const plantsKnown = i.zNdvi !== null || i.zNdmi !== null;

  if (lt(i.spi3, -1)) reasons.push(`SPI-3 = ${i.spi3} < −1`);
  if (lt(i.spi1, -2)) reasons.push(`SPI-1 = ${i.spi1} < −2`);
  if (lt(i.sma, -1))
    reasons.push(`SMA = ${i.sma} < −1 (gleba nietypowo sucha)`);
  if (lt(i.zNdvi, -1)) reasons.push(`Z_NDVI = ${i.zNdvi} < −1`);
  if (lt(i.zNdmi, -1)) reasons.push(`Z_NDMI = ${i.zNdmi} < −1`);

  if (i.spi1 === null && i.spi3 === null) {
    return {
      class: "brak_suszy",
      label: "Brak oceny – brak danych opadowych",
      reasons: [],
      notes: ["Nie można policzyć SPI – werdykt niemożliwy."],
    };
  }

  let cls: DroughtClass;
  if (precipitationDeficit(i.spi1, i.spi3)) {
    if (plantsReact) {
      cls = "alarm";
      if (i.sma !== null && i.sma >= -1) {
        notes.push(
          "Rośliny reagują, choć model nie pokazuje nietypowo suchej gleby – możliwa lokalna przyczyna lub błąd mapy gleb.",
        );
      }
    } else if (lt(i.sma, -1)) cls = "ostrzezenie";
    else cls = "obserwacja";
  } else if (precipitationDeficit(i.spi1Prev, i.spi3Prev)) {
    if (!plantsKnown) {
      cls = "brak_suszy";
      notes.push(
        "Opady wróciły do normy po deficycie z poprzedniego miesiąca; brak danych satelitarnych, by ocenić regenerację roślin.",
      );
    } else
      cls = plantsReact ? "czesciowa_regeneracja" : "calkowita_regeneracja";
  } else cls = "brak_suszy";

  if (i.sma === null) {
    notes.push(
      "Brak SMA (brak bilansu gleby) – klasa „Ostrzeżenie” nie może zostać stwierdzona.",
    );
  }
  if (!plantsKnown) {
    notes.push("Brak Z_VI – klasa „Alarm” nie może zostać stwierdzona.");
  }
  return { class: cls, label: DROUGHT_CLASS_LABELS[cls], reasons, notes };
}
