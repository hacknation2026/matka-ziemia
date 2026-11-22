// Krok 13 (opcjonalny) – czy, kiedy i ile nawadniać (docs/teoria-wzory.pdf) [M] e-poradnik CDR cz. IV rozdz. 4–5.
// Bilans B – warstwa kontrolowanego uwilgotnienia h (tab. 11):
//   TAW_h = TAW_kat · h / 1,5 m,  d_max = RAW_h = p · TAW_h,
//   D_h,i = D_h,i−1 − P_ef,i + ETc,adj,i,  0 ≤ D_h ≤ TAW_h   (P_ef: reguła małych opadów Drupki, minus spływ RO)
// Start: D̂_h(t + T_b) ≥ 0,5 · RAW_h, tylko w oknach z tab. 8. Dawka: d_netto = min(0,75 · d_max, D_h), d_brutto = d_netto / η.
//
// shortcut: bez prognozy opadu (część (c) „czy poczekać na deszcz”) – dla każdej daty liczymy jak dla
// historycznej: brak opadu, ETc = średnia z 7 dni; dodać Open-Meteo precipitation_probability_max dla dat bieżących.
// shortcut: T_b = 1 dzień i brak opóźnienia okien na północy kraju; upgrade, gdy rolnik poda czas objazdu pola.

import type { AssessmentContext } from "@/features/water-assessment/lib/assess";
import { runSeason } from "@/features/water-assessment/lib/balance";
import type { MonthDay } from "@/features/water-assessment/lib/crops";
import { dayOf, partsOf } from "@/features/water-assessment/lib/dates";
import { cropStageAt } from "@/features/water-assessment/lib/etc";
import { indexOf } from "@/features/water-assessment/lib/meteo";
import { depletionFraction } from "@/features/water-assessment/lib/taw";

type Window = [start: MonthDay, end: MonthDay];
const WINTER_CEREAL: Window[] = [
  [
    [4, 20],
    [6, 30],
  ],
  [
    [9, 10],
    [9, 30],
  ],
];
const SPRING_CEREAL: Window[] = [
  [
    [5, 15],
    [7, 10],
  ],
];

// Okna nawodnień (tab. 8) i głębokość h [m] (tab. 11) wg id uprawy z crops.ts.
// Ziemniaki liczone jak późne; dla użytków zielonych teoria nie podaje okna.
const IRRIGATION: Record<string, { h: number; windows: Window[] }> = {
  "pszenica-ozima": { h: 0.5, windows: WINTER_CEREAL },
  zyto: { h: 0.5, windows: WINTER_CEREAL },
  pszenzyto: { h: 0.5, windows: WINTER_CEREAL },
  "pszenica-jara": { h: 0.5, windows: SPRING_CEREAL },
  jeczmien: { h: 0.5, windows: SPRING_CEREAL },
  owies: { h: 0.5, windows: SPRING_CEREAL },
  kukurydza: {
    h: 0.5,
    windows: [
      [
        [6, 10],
        [8, 31],
      ],
    ],
  },
  rzepak: {
    h: 0.5,
    windows: [
      [
        [4, 10],
        [4, 25],
      ],
      [
        [5, 15],
        [5, 31],
      ],
      [
        [8, 20],
        [9, 30],
      ],
    ],
  },
  ziemniaki: {
    h: 0.5,
    windows: [
      [
        [6, 10],
        [8, 10],
      ],
    ],
  },
  "buraki-cukrowe": {
    h: 0.6,
    windows: [
      [
        [6, 20],
        [9, 10],
      ],
    ],
  },
  "uzytki-zielone": { h: 0.5, windows: [] },
};

// Progi małych opadów Drupki p_m [mm] dla miesięcy IV–IX; poza nimi reguły nie stosujemy.
const DRUPKA_MM: Record<number, number> = {
  4: 2.0,
  5: 3.0,
  6: 3.6,
  7: 3.6,
  8: 3.0,
  9: 2.0,
};
const ETA = 0.8; // sprawność deszczowania, dolna wartość z 0,80–0,85
const TB_DAYS = 1;

/** W każdej serii dni z opadem pomijamy dni przed pierwszym z P > p_m; bez takiego dnia – całą serię. */
export function drupkaEffective(precip: number[], startDay: number): number[] {
  const out = new Array<number>(precip.length).fill(0);
  let counting = false;
  for (let i = 0; i < precip.length; i++) {
    if (precip[i] <= 0) {
      counting = false;
      continue;
    }
    const pm = DRUPKA_MM[partsOf(startDay + i).month] ?? 0;
    if (precip[i] > pm) counting = true;
    if (counting) out[i] = precip[i];
  }
  return out;
}

export type IrrigationDecision =
  | "nawadniaj"
  | "nawadniaj_poza_oknem" // silny stres (Ks < 0,5) poza typowym okresem nawodnień
  | "nie_teraz"
  | "poza_oknem" // brak wody w warstwie, ale poza okresem nawodnień i bez silnego stresu
  | "poza_sezonem_uprawy";

export type Irrigation = {
  decision: IrrigationDecision;
  layerCm: number;
  /** D_h – ile mm brakuje w warstwie h w dniu analizy. */
  depletionMm: number;
  /** D̂_h(t + T_b) przy braku opadu. */
  forecastDepletionMm: number;
  /** Próg startu 0,5 · RAW_h. */
  startThresholdMm: number;
  /** d_max = RAW_h. */
  maxDoseMm: number;
  doseNetMm: number;
  doseGrossMm: number;
  doseM3PerHa: number;
  inWindow: boolean;
  windows: string[];
  ks: number;
};

const fmt = ([m, d]: MonthDay) =>
  `${String(d).padStart(2, "0")}.${String(m).padStart(2, "0")}`;
const r1 = (x: number) => Math.round(x * 10) / 10;

export function computeIrrigation(ctx: AssessmentContext): Irrigation | null {
  const { soil, crop, series, day } = ctx;
  const params = IRRIGATION[crop.id];
  if (!soil || !params) return null;
  const a = runSeason(series, ctx.currentSeason, crop, soil, day);
  if (!a || a.dr.length < 7) return null;

  // Łąki na glebach ciężkich: 40 cm (tab. 11).
  const h = crop.cnCover === "laki" && soil.category === "IV" ? 0.4 : params.h;
  const tawH = (soil.tawKat * h) / 1.5;
  const n = a.dr.length;
  const i0 = indexOf(series, a.startDay);
  const pEff = drupkaEffective(series.precip.slice(i0, i0 + n), a.startDay);

  let dh = 0;
  for (let k = 0; k < n; k++) {
    const rain = Math.max(0, pEff[k] - a.runoff[k]);
    dh = Math.min(tawH, Math.max(0, dh - rain + a.etcAdj[k]));
  }
  const rawH = depletionFraction(crop.p, a.etc[n - 1]) * tawH;
  let etc7 = 0;
  for (let k = n - 7; k < n; k++) etc7 += a.etcAdj[k] / 7;
  const forecast = Math.min(tawH, dh + TB_DAYS * etc7);
  const start = forecast >= 0.5 * rawH;

  const { year } = partsOf(day);
  const inWindow = params.windows.some(
    ([s, e]) => day >= dayOf(year, s) && day <= dayOf(year, e),
  );
  const ks = a.ks[n - 1];
  const phase = cropStageAt(crop, day).phase;
  const growing = phase !== "poza_sezonem" && phase !== "spoczynek_zimowy";

  let decision: IrrigationDecision;
  if (!growing) decision = "poza_sezonem_uprawy";
  else if (!start) decision = "nie_teraz";
  else if (inWindow) decision = "nawadniaj";
  else decision = ks < 0.5 ? "nawadniaj_poza_oknem" : "poza_oknem";

  const net = Math.min(0.75 * rawH, dh);
  return {
    decision,
    layerCm: Math.round(h * 100),
    depletionMm: r1(dh),
    forecastDepletionMm: r1(forecast),
    startThresholdMm: r1(0.5 * rawH),
    maxDoseMm: r1(rawH),
    doseNetMm: r1(net),
    doseGrossMm: r1(net / ETA),
    doseM3PerHa: Math.round((net / ETA) * 10),
    inWindow,
    windows: params.windows.map(([s, e]) => `${fmt(s)}–${fmt(e)}`),
    ks: Math.round(ks * 100) / 100,
  };
}
