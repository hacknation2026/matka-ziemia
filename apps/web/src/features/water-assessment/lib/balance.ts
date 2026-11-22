// Krok 6 – dzienny bilans wody w strefie korzeniowej (bilans A) [L✓] FAO-56 rozdz. 8:
//   D_r,i = D_r,i−1 − (P_i − RO_i) − I_i − CR_i + ETc,adj,i + DP_i,   0 ≤ D_r ≤ TAW
// Uproszczenia: I = 0, CR = 0 (wody gruntowe > 1 m pod korzeniami). Reguła FAO-56: opad < 0,2·ET0 pomijamy.
// Spływ SCS-CN [M] e-poradnik cz. V rozdz. 4.4 z korektą wilgotności wg P5 (tab. 2) i wzorami
// Chow i in. 1988 [L?]. Stres: Ks (FAO-56 równ. 84), SMI = 1 − Dr/TAW (skala EDO) [M].

import { CN_CONTOUR, CN_TABLE, type CropParams } from "./crops";
import { seasonStartDay } from "./dates";
import { cropStageAt, type CropPhase } from "./etc";
import { type DailySeries, indexOf } from "./meteo";
import { depletionFraction, tawForRootDepth } from "./taw";

const GROWING: readonly CropPhase[] = [
  "poczatkowa",
  "rozwoju",
  "srodkowa",
  "koncowa",
];

export function adjustCn(cnII: number, p5: number, growing: boolean): number {
  const [dry, wet] = growing ? [36, 53] : [13, 28];
  if (p5 < dry) return (4.2 * cnII) / (10 - 0.058 * cnII);
  if (p5 > wet) return (23 * cnII) / (10 + 0.13 * cnII);
  return cnII;
}

export function scsRunoff(p: number, cn: number): number {
  const s = 25.4 * (1000 / cn - 10);
  return p > 0.2 * s ? (p - 0.2 * s) ** 2 / (p + 0.8 * s) : 0;
}

export function stressCoefficient(
  dr: number,
  taw: number,
  raw: number,
  p: number,
) {
  if (dr <= raw) return 1;
  return Math.max(0, (taw - dr) / ((1 - p) * taw));
}

export type SeasonRun = {
  seasonYear: number;
  /** Dzień pierwszego elementu (1.III). */
  startDay: number;
  dr: Float64Array;
  taw: Float64Array;
  raw: Float64Array;
  ks: Float64Array;
  smi: Float64Array;
  etc: Float64Array;
  etcAdj: Float64Array;
  runoff: Float64Array;
};

export type SoilForBalance = {
  tawKat: number;
  cnGroup: 0 | 1 | 2 | 3;
  /** Scenariusze rekomendacji – domyślnie wyłączone. Krok 12: dodatkowa retencja [mm]. */
  tawExtra?: number;
  /** Krok 12a: udział gleby przykrytej mulczem f_m (0–1). */
  mulch?: number;
  /** Krok 11a: uprawa wzdłuż warstwic (inna kolumna tabeli CN). */
  contour?: boolean;
};

/** Fazy, w których dominuje parowanie z gleby (krok 12a): przed zwarciem łanu i od zbioru do siewu. */
export const BARE_PHASES: readonly CropPhase[] = ["poczatkowa", "poza_sezonem"];

// Bilans jednego sezonu: od 1.III, D_r = 0, do min(końca lutego, untilDay, końca danych).
export function runSeason(
  series: DailySeries,
  seasonYear: number,
  crop: CropParams,
  soil: SoilForBalance,
  untilDay?: number,
): SeasonRun | null {
  const startDay = seasonStartDay(seasonYear);
  const seasonEnd = seasonStartDay(seasonYear + 1) - 1;
  const seriesEnd = series.startDay + series.precip.length - 1;
  const endDay = Math.min(seasonEnd, untilDay ?? seasonEnd, seriesEnd);
  const i0 = indexOf(series, startDay);
  const i1 = indexOf(series, endDay);
  if (i0 < 0 || i1 < 0) return null;

  const n = i1 - i0 + 1;
  const run: SeasonRun = {
    seasonYear,
    startDay,
    dr: new Float64Array(n),
    taw: new Float64Array(n),
    raw: new Float64Array(n),
    ks: new Float64Array(n),
    smi: new Float64Array(n),
    etc: new Float64Array(n),
    etcAdj: new Float64Array(n),
    runoff: new Float64Array(n),
  };

  let drPrev = 0;
  for (let k = 0; k < n; k++) {
    const i = i0 + k;
    const day = startDay + k;
    const et0 = series.et0[i];
    const stage = cropStageAt(crop, day);
    const growing = GROWING.includes(stage.phase);

    // Mulcz: każde 10% pokrycia zmniejsza parowanie z gleby o ok. 5% [L?] FAO-56 rozdz. 11.
    const kc = BARE_PHASES.includes(stage.phase)
      ? stage.kc * (1 - 0.5 * (soil.mulch ?? 0))
      : stage.kc;
    const etc = kc * et0;
    const taw = tawForRootDepth(soil.tawKat, stage.zr) + (soil.tawExtra ?? 0);
    const p = depletionFraction(crop.p, etc);
    const raw = p * taw;

    // Przyrost korzeni nie zwiększa D_r (nowa warstwa jest przy polowej pojemności) [P].
    drPrev = Math.min(drPrev, taw);

    const pEff = series.precip[i] < 0.2 * et0 ? 0 : series.precip[i];
    let p5 = 0;
    for (let j = Math.max(0, i - 5); j < i; j++) p5 += series.precip[j];
    const cover = stage.phase === "poza_sezonem" ? "ugor" : crop.cnCover;
    const cnII = (soil.contour ? CN_CONTOUR : CN_TABLE)[cover][soil.cnGroup];
    const cn = adjustCn(cnII, p5, growing);
    const ro = scsRunoff(pEff, cn);

    const ks = stressCoefficient(drPrev, taw, raw, p);
    const etcAdj = ks * etc;
    // Nadmiar ponad pełne wiadro (D_r < 0) przecieka w głąb (DP).
    const dr = Math.min(taw, Math.max(0, drPrev - (pEff - ro) + etcAdj));

    run.dr[k] = dr;
    run.taw[k] = taw;
    run.raw[k] = raw;
    run.ks[k] = ks;
    run.smi[k] = taw > 0 ? 1 - dr / taw : 1;
    run.etc[k] = etc;
    run.etcAdj[k] = etcAdj;
    run.runoff[k] = ro;
    drPrev = dr;
  }
  return run;
}

/** Indeks dnia w przebiegu sezonu (lub −1). */
export function runIndex(run: SeasonRun, day: number): number {
  const k = day - run.startDay;
  return k >= 0 && k < run.dr.length ? k : -1;
}

/** Średnie SMI z 10 dni kończących się w `day` (dekada krocząca) – podstawa SMA (krok 8). */
export function smi10(run: SeasonRun, day: number): number | null {
  const k = runIndex(run, day);
  if (k < 9) return null;
  let s = 0;
  for (let j = k - 9; j <= k; j++) s += run.smi[j];
  return s / 10;
}

/** Liczba kolejnych dni stresu (Ks < 1) kończących się w `day`. */
export function consecutiveStressDays(run: SeasonRun, day: number): number {
  let k = runIndex(run, day);
  let n = 0;
  while (k >= 0 && run.ks[k] < 1) {
    n++;
    k--;
  }
  return n;
}
