// Krok 3 – standaryzowany wskaźnik opadu SPI [M] POLSA 6.3.3, postać McKee i in. (1993) [L?].
// x – suma opadu z N dni kończących się w dniu analizy; rozkład dopasowany do sum z tego samego
// okresu kalendarzowego w 10 latach poprzedzających rok analizy (wymóg KOWR: dane z ostatnich 10 lat).
// WMO zaleca ≥ 30 lat – przy 10 latach skrajne wartości SPI (≤ −2) są szacowane zgrubnie [P].
// Okres kroczący (30 / 90 dni) zamiast miesięcy kalendarzowych, bo data analizy jest dowolnym dniem [P].

import { partsOf, sameDateInYear } from "./dates";
import { MIN_REFERENCE_YEARS } from "./reference";
import { type DailySeries, sumRange } from "./meteo";
import { fitGamma, gammaCdf, normInv } from "./stats";

export const SPI_PERIODS = { spi1: 30, spi3: 90 } as const;

export type SpiClass =
  "ekstremalnie_sucho" | "bardzo_sucho" | "sucho" | "w_normie" | "wilgotno";

export type SpiValue = { value: number; class: SpiClass; precipMm: number };

export function classifySpi(spi: number): SpiClass {
  if (spi <= -2) return "ekstremalnie_sucho";
  if (spi <= -1.5) return "bardzo_sucho";
  if (spi <= -1) return "sucho";
  if (spi < 1) return "w_normie";
  return "wilgotno";
}

const fitCache = new WeakMap<
  DailySeries,
  Map<string, ReturnType<typeof fit>>
>();

function fit(
  series: DailySeries,
  endDay: number,
  days: number,
  [y0, y1]: [number, number],
) {
  const sums: number[] = [];
  for (let y = y0; y <= y1; y++) {
    const end = sameDateInYear(endDay, y);
    const s = sumRange(series, end - days + 1, end, "precip");
    if (s !== null) sums.push(s);
  }
  if (sums.length < MIN_REFERENCE_YEARS) return null;
  const zeros = sums.filter((s) => s <= 0).length;
  const gamma = fitGamma(sums);
  if (!gamma) return null;
  return { q0: zeros / sums.length, gamma };
}

// SPI dla sumy opadu z `days` dni kończących się w dniu `endDay`; null, gdy brak danych.
export function computeSpi(
  series: DailySeries,
  endDay: number,
  days: number,
  refYears: [number, number],
): SpiValue | null {
  const x = sumRange(series, endDay - days + 1, endDay, "precip");
  if (x === null) return null;

  const { month, day } = partsOf(endDay);
  const key = `${month}-${day}-${days}-${refYears.join("-")}`;
  let cache = fitCache.get(series);
  if (!cache) fitCache.set(series, (cache = new Map()));
  if (!cache.has(key)) cache.set(key, fit(series, endDay, days, refYears));
  const f = cache.get(key);
  if (!f) return null;

  const h = x <= 0 ? f.q0 : f.q0 + (1 - f.q0) * gammaCdf(x, f.gamma);
  // Obcięcie do ±3 – dalej rozkład z 10 lat odniesienia nie niesie informacji.
  const value = Math.max(-3, Math.min(3, normInv(h)));
  return {
    value: Math.round(value * 100) / 100,
    class: classifySpi(value),
    precipMm: Math.round(x * 10) / 10,
  };
}
