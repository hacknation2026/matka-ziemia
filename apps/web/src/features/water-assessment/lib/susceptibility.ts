// Krok 9 – podatność działki z 10 sezonów poprzedzających sezon analizy: częstość k/n [P] z przedziałem Wilsona [L?],
// oraz rozkład dni stresu (Ks < 1) w miesiącach – „największe ryzyko od maja do lipca”.

import {
  runSeason,
  type SeasonRun,
  smi10,
  type SoilForBalance,
} from "./balance";
import type { CropParams } from "./crops";
import { dayOf, fromDay, lastCompletedDekadEnd, partsOf } from "./dates";
import { kbwDroughtInYear } from "./kbw";
import {
  getKbwThreshold,
  KBW_WINDOWS,
  type KbwCropGroup,
  type SoilCategory,
} from "./kbwThresholds";
import type { DailySeries } from "./meteo";
import { computeSpi, SPI_PERIODS } from "./spi";
import { wilsonInterval } from "./stats";
import { computeSma, precipitationDeficit } from "./verdict";

const MONTHS = [3, 4, 5, 6, 7, 8, 9, 10];
const MONTH_NAMES = [
  "",
  "styczeń",
  "luty",
  "marzec",
  "kwiecień",
  "maj",
  "czerwiec",
  "lipiec",
  "sierpień",
  "wrzesień",
  "październik",
];

// Okres wrażliwy uprawy: od początku pierwszego do końca ostatniego okna z progiem KBW IUNG;
// gdy IUNG nie ocenia uprawy – okno pełnego pokrycia z kroku 7 [P].
export function sensitivePeriod(
  crop: CropParams,
  category: SoilCategory | null,
): { start: [number, number]; end: [number, number]; source: string } {
  const group = crop.kbwGroup;
  if (group) {
    const idx = KBW_WINDOWS.map((_, i) => i).filter(
      (i) => getKbwThreshold(group, category ?? "II", i) !== null,
    );
    if (idx.length > 0) {
      return {
        start: KBW_WINDOWS[idx[0]].start,
        end: KBW_WINDOWS[idx[idx.length - 1]].end,
        source: "okna z progiem KBW IUNG",
      };
    }
  }
  return {
    start: crop.satelliteWindow.start,
    end: crop.satelliteWindow.end,
    source: "okno pełnego pokrycia (krok 7)",
  };
}

export type YearSusceptibility = {
  year: number;
  /** Klasa ≥ Ostrzeżenie (lub ≥ Obserwacja bez bilansu gleby) w okresie wrażliwym. */
  event: boolean;
  /** Pierwsza dekada ze zdarzeniem. */
  firstEventDate: string | null;
  stressDays: number | null;
  /** KBW poniżej progu IUNG w którymś oknie (zgodność z SMSR). */
  kbwDrought: boolean | null;
};

export type SusceptibilityResult = {
  years: YearSusceptibility[];
  eventCriterion: "ostrzezenie" | "obserwacja";
  sensitivePeriod: { start: string; end: string; source: string };
  frequency: { k: number; n: number; p: number; low: number; high: number };
  kbwFrequency: {
    k: number;
    n: number;
    p: number;
    low: number;
    high: number;
  } | null;
  /** Udział dni z Ks < 1 w miesiącu (średnio z 10 sezonów). */
  monthlyStressShare: { month: number; name: string; share: number }[] | null;
  riskiestMonths: string[];
};

const fmt = (m: number, d: number) =>
  `${String(d).padStart(2, "0")}.${String(m).padStart(2, "0")}`;

export function computeSusceptibility(opts: {
  series: DailySeries;
  crop: CropParams;
  soil: (SoilForBalance & { category: SoilCategory }) | null;
  climatology: ReadonlyMap<number, SeasonRun>;
  /** Sezony S−10 … S−1 (reference.ts). */
  seasons: [number, number];
  spiRefYears: [number, number];
}): SusceptibilityResult {
  const { series, crop, soil, climatology, seasons, spiRefYears } = opts;
  const period = sensitivePeriod(crop, soil?.category ?? null);
  const years: YearSusceptibility[] = [];
  const stressByMonth = new Map<number, { stress: number; days: number }>();

  for (let y = seasons[0]; y <= seasons[1]; y++) {
    const run = soil
      ? (climatology.get(y) ?? runSeason(series, y, crop, soil))
      : null;
    const pStart = dayOf(y, period.start);
    const pEnd = dayOf(y, period.end);

    let firstEvent: number | null = null;
    for (let d = lastCompletedDekadEnd(pStart + 10); d <= pEnd;) {
      const spi1 =
        computeSpi(series, d, SPI_PERIODS.spi1, spiRefYears)?.value ?? null;
      const spi3 =
        computeSpi(series, d, SPI_PERIODS.spi3, spiRefYears)?.value ?? null;
      let event = precipitationDeficit(spi1, spi3);
      if (event && run) {
        const smi = smi10(run, d);
        const sma = smi !== null ? computeSma(d, smi, climatology) : null;
        event = sma !== null && sma.sma < -1;
      }
      if (event) {
        firstEvent = d;
        break;
      }
      d = lastCompletedDekadEnd(d + 11);
    }

    let stressDays: number | null = null;
    if (run) {
      stressDays = 0;
      for (let k = 0; k < run.ks.length; k++) {
        const day = run.startDay + k;
        const { month } = partsOf(day);
        if (day >= pStart && day <= pEnd && run.ks[k] < 1) stressDays++;
        if (!MONTHS.includes(month)) continue;
        const m = stressByMonth.get(month) ?? { stress: 0, days: 0 };
        m.days++;
        if (run.ks[k] < 1) m.stress++;
        stressByMonth.set(month, m);
      }
    }

    const kbw =
      crop.kbwGroup && soil
        ? kbwDroughtInYear(
            series,
            y,
            crop.kbwGroup as KbwCropGroup,
            soil.category,
          )
        : null;

    years.push({
      year: y,
      event: firstEvent !== null,
      firstEventDate: firstEvent !== null ? fromDay(firstEvent) : null,
      stressDays,
      kbwDrought: kbw?.drought ?? null,
    });
  }

  const k = years.filter((y) => y.event).length;
  const w = wilsonInterval(k, years.length);
  const kbwYears = years.filter((y) => y.kbwDrought !== null);
  const kbwK = kbwYears.filter((y) => y.kbwDrought).length;
  const kw = kbwYears.length > 0 ? wilsonInterval(kbwK, kbwYears.length) : null;

  const monthly = soil
    ? MONTHS.map((m) => {
        const s = stressByMonth.get(m);
        return {
          month: m,
          name: MONTH_NAMES[m],
          share:
            s && s.days > 0 ? Math.round((s.stress / s.days) * 100) / 100 : 0,
        };
      })
    : null;
  const maxShare = monthly ? Math.max(...monthly.map((m) => m.share)) : 0;
  const riskiest =
    monthly && maxShare > 0
      ? monthly
          .filter((m) => m.share >= 0.5 * maxShare && m.share > 0.1)
          .map((m) => m.name)
      : [];

  const round = (x: number) => Math.round(x * 100) / 100;
  return {
    years,
    eventCriterion: soil ? "ostrzezenie" : "obserwacja",
    sensitivePeriod: {
      start: fmt(period.start[0], period.start[1]),
      end: fmt(period.end[0], period.end[1]),
      source: period.source,
    },
    frequency: {
      k,
      n: years.length,
      p: round(w.p),
      low: round(w.low),
      high: round(w.high),
    },
    kbwFrequency: kw
      ? {
          k: kbwK,
          n: kbwYears.length,
          p: round(kw.p),
          low: round(kw.low),
          high: round(kw.high),
        }
      : null,
    monthlyStressShare: monthly,
    riskiestMonths: riskiest,
  };
}
