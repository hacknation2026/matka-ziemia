// Krok 10 – przyczyny niedoboru wody: test „podmień jedną rzecz” [P] (docs/teoria-wzory.pdf).
// W(pogoda, gleba, uprawa) = liczba dni stresu (Ks < 1) w okresie wrażliwym uprawy. Każdy czynnik
// ma wariant rzeczywisty i typowy; wkład czynnika to wartość Shapleya z 2³ = 8 kombinacji.
// Pogoda typowa = mediana z sezonów odniesienia (10 sezonów zamiast 30 – wymóg KOWR, reference.ts).

import type { AssessmentContext } from "@/features/water-assessment/lib/assess";
import {
  runSeason,
  type SeasonRun,
} from "@/features/water-assessment/lib/balance";
import {
  type CropParams,
  findCrop,
} from "@/features/water-assessment/lib/crops";
import { dayOf } from "@/features/water-assessment/lib/dates";
import { sensitivePeriod } from "@/features/water-assessment/lib/susceptibility";
import { WOD_RANGES } from "@/features/water-assessment/lib/taw";
import { dayInSeason } from "@/features/water-assessment/lib/verdict";

export type Factor = "pogoda" | "gleba" | "uprawa";
const FACTORS: readonly Factor[] = ["pogoda", "gleba", "uprawa"];

// Gleba typowa: średnio podatna (kategoria III, środek przedziału WOD ≈ 186 mm).
const TYPICAL_SOIL = {
  tawKat: (WOD_RANGES.III[0] + WOD_RANGES.III[1]) / 2,
  cnGroup: 2,
  category: "III",
} as const;
// Uprawa alternatywna: najgłębiej korzeniąca się z katalogu [P].
const ALTERNATIVE_CROP = "pszenica-ozima";

export type Causes = {
  /** Dni stresu w okresie wrażliwym do dnia analizy – stan rzeczywisty. */
  stressDaysActual: number;
  /** To samo dla typowej pogody, gleby kat. III i uprawy alternatywnej. */
  stressDaysTypical: number;
  alternativeCrop: string;
  /** Posortowane malejąco wg wkładu; share = null, gdy brak nadwyżki stresu. */
  factors: { factor: Factor; phi: number; share: number | null }[];
  /** Czynnik o największym dodatnim wkładzie; null = niedobór nie większy niż typowy. */
  main: Factor | null;
};

export function stressDaysIn(run: SeasonRun, from: number, to: number) {
  let n = 0;
  for (let k = 0; k < run.ks.length; k++) {
    const day = run.startDay + k;
    if (day >= from && day <= to && run.ks[k] < 1) n++;
  }
  return n;
}

export function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** φ_X = Σ_{S ⊆ inne} |S|!(2−|S|)!/3! · [W(S) − W(S ∪ {X})]; `w` indeksowane maską bitową zbioru S. */
export function shapley3(w: readonly number[]): [number, number, number] {
  const weight = [2 / 6, 1 / 6, 2 / 6];
  return [0, 1, 2].map((x) => {
    let phi = 0;
    for (let s = 0; s < 8; s++) {
      if (s & (1 << x)) continue;
      const size = (s & 1) + ((s >> 1) & 1) + ((s >> 2) & 1);
      phi += weight[size] * (w[s] - w[s | (1 << x)]);
    }
    return phi;
  }) as [number, number, number];
}

export function computeCauses(ctx: AssessmentContext): Causes | null {
  const { soil } = ctx;
  if (!soil) return null;
  const alt = findCrop(ALTERNATIVE_CROP) as CropParams;

  // Maska: bit 0 – pogoda typowa, bit 1 – gleba typowa, bit 2 – uprawa alternatywna.
  const w = Array.from({ length: 8 }, (_, mask) => {
    const crop = mask & 4 ? alt : ctx.crop;
    const s = mask & 2 ? TYPICAL_SOIL : soil;
    const period = sensitivePeriod(crop, s.category);
    const count = (season: number) => {
      // Każdy sezon liczymy do tego samego dnia kalendarzowego co data analizy – uczciwe porównanie.
      const until = dayInSeason(ctx.day, season);
      const run = runSeason(ctx.series, season, crop, s, until);
      return (
        run &&
        stressDaysIn(
          run,
          dayOf(season, period.start),
          Math.min(until, dayOf(season, period.end)),
        )
      );
    };
    if (!(mask & 1)) return count(ctx.currentSeason) ?? 0;
    const typical: number[] = [];
    for (let y = ctx.referenceSeasons[0]; y <= ctx.referenceSeasons[1]; y++) {
      const v = count(y);
      if (v !== null) typical.push(v);
    }
    return typical.length > 0 ? median(typical) : 0;
  });

  const excess = w[0] - w[7];
  const phi = shapley3(w);
  const r1 = (x: number) => Math.round(x * 10) / 10;
  const factors = FACTORS.map((factor, i) => ({
    factor,
    phi: r1(phi[i]),
    share: excess > 0 ? Math.round((phi[i] / excess) * 100) / 100 : null,
  })).sort((a, b) => b.phi - a.phi);

  return {
    stressDaysActual: w[0],
    stressDaysTypical: r1(w[7]),
    alternativeCrop: alt.label,
    factors,
    main: excess > 0 && factors[0].phi > 0 ? factors[0].factor : null,
  };
}
