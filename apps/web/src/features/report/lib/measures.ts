// Efekty działań policzone modelem bilansu dla 10 sezonów odniesienia (docs/teoria-wzory.pdf) [P]:
// krok 12  – retencja glebowa: ΔW = W(TAW) − W(TAW + ΔTAW), ΔTAW ∈ {10, 20, 30} mm,
// krok 12a – mulcz / resztki: ΔD = Σ (Kc,goła − Kc,goła·(1 − 0,5 f_m)) · ET0 w okresach bez okrywy,
// krok 11a(a) – uprawa wzdłuż warstwic: ΔRO = Σ RO(CN) − Σ RO(CN_warstwice) [mm/rok].
// W = średnia liczba dni stresu (Ks < 1) w okresie wrażliwym uprawy.

import type { AssessmentContext } from "@/features/water-assessment/lib/assess";
import {
  BARE_PHASES,
  runSeason,
  type SeasonRun,
  type SoilForBalance,
} from "@/features/water-assessment/lib/balance";
import { dayOf } from "@/features/water-assessment/lib/dates";
import { cropStageAt } from "@/features/water-assessment/lib/etc";
import { sensitivePeriod } from "@/features/water-assessment/lib/susceptibility";
import { stressDaysIn } from "./causes";

const RETENTION_STEPS_MM = [10, 20, 30];
// f_m: 0,3 – pozostawiona słoma; 0,7 – uprawa bezorkowa z mulczem (środek 0,6–0,8).
const MULCH_COVER = [0.3, 0.7];

export type Measures = {
  seasons: number;
  /** Średnia liczba dni stresu w okresie wrażliwym – punkt odniesienia. */
  stressDays: number;
  retention: { extraMm: number; stressDaysFewer: number }[];
  /** null – użytki zielone (gleba stale okryta). */
  mulch: {
    bareDays: number;
    options: { cover: number; savedMm: number; stressDaysFewer: number }[];
  } | null;
  /** null – tabela CN nie rozróżnia kierunku uprawy dla łąk. */
  contour: { runoffMm: number; deltaRunoffMm: number } | null;
};

const sum = (xs: Float64Array) => xs.reduce((s, x) => s + x, 0);
const r1 = (x: number) => Math.round(x * 10) / 10;

export function computeMeasures(ctx: AssessmentContext): Measures | null {
  const { soil, crop, series } = ctx;
  if (!soil) return null;
  const period = sensitivePeriod(crop, soil.category);
  const years: number[] = [];
  for (let y = ctx.referenceSeasons[0]; y <= ctx.referenceSeasons[1]; y++) {
    if (ctx.climatology.has(y)) years.push(y);
  }
  if (years.length === 0) return null;

  const mean = (f: (y: number) => number) =>
    years.reduce((s, y) => s + f(y), 0) / years.length;
  const run = (y: number, scenario: Partial<SoilForBalance>) =>
    runSeason(series, y, crop, { ...soil, ...scenario }) as SeasonRun;
  const stress = (r: SeasonRun, y: number) =>
    stressDaysIn(r, dayOf(y, period.start), dayOf(y, period.end));
  const base = (y: number) => ctx.climatology.get(y) as SeasonRun;
  const stressWith = (scenario: Partial<SoilForBalance>) =>
    mean((y) => stress(run(y, scenario), y));

  const w0 = mean((y) => stress(base(y), y));
  const isGrass = crop.cnCover === "laki";

  // ΔD z przebiegu bazowego: ETc w dniach bez okrywy = Kc,goła · ET0.
  const bare = years.map((y) => {
    const r = base(y);
    let days = 0;
    let etc = 0;
    for (let k = 0; k < r.etc.length; k++) {
      if (BARE_PHASES.includes(cropStageAt(crop, r.startDay + k).phase)) {
        days++;
        etc += r.etc[k];
      }
    }
    return { days, etc };
  });
  const bareMean = (key: "days" | "etc") =>
    bare.reduce((s, b) => s + b[key], 0) / bare.length;

  const runoff = mean((y) => sum(base(y).runoff));
  return {
    seasons: years.length,
    stressDays: r1(w0),
    retention: RETENTION_STEPS_MM.map((extraMm) => ({
      extraMm,
      stressDaysFewer: r1(w0 - stressWith({ tawExtra: extraMm })),
    })),
    mulch: isGrass
      ? null
      : {
          bareDays: Math.round(bareMean("days")),
          options: MULCH_COVER.map((cover) => ({
            cover,
            savedMm: r1(0.5 * cover * bareMean("etc")),
            stressDaysFewer: r1(w0 - stressWith({ mulch: cover })),
          })),
        },
    contour: isGrass
      ? null
      : {
          runoffMm: r1(runoff),
          deltaRunoffMm: r1(
            runoff - mean((y) => sum(run(y, { contour: true }).runoff)),
          ),
        },
  };
}
