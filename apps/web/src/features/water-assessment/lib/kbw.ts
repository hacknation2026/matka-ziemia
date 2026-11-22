// Krok 2 – klimatyczny bilans wodny KBW = Σ(P − ETP) w oknie 6 dekad [M] i porównanie z progiem IUNG [L✓].
// ETP wzorem IUNG (etp.ts, przełącznik KBW_ET_METHOD); bez danych do wzoru – ET0 FAO-56.

import { dayOf, fromDay, lastCompletedDekadEnd, partsOf } from "./dates";
import {
  getKbwThreshold,
  KBW_THRESHOLDS,
  KBW_WINDOWS,
  type KbwCropGroup,
  type SoilCategory,
} from "./kbwThresholds";
import { type DailySeries, kbwEvaporation, sumRange } from "./meteo";

/** Odchylenie, poniżej którego wynik jest „na granicy progu” [P] – do kalibracji z SMSR (teoria, krok 2). */
export const KBW_BORDER_MM = 20;
/** Deficyt sygnalizujący początek suszy wg e-poradnika [M]. */
export const KBW_SIGNAL_MM = -50;

export type KbwStatus =
  | "susza"
  | "na_granicy"
  | "brak_suszy"
  | "okno_nieoceniane" // poza 21.III–30.IX albo „x” w tabeli
  | "uprawa_niewskazana" // „-” w tabeli (np. burak na kat. I)
  | "brak_progu_dla_uprawy" // IUNG nie podaje progów (użytki zielone)
  | "brak_kategorii_gleby";

export type KbwResult = {
  kbw: number;
  window: { start: string; end: string; label: string; index: number | null };
  threshold: number | null;
  status: KbwStatus;
  /** KBW < −50 mm – deficyt sygnalizujący początek suszy (bez rozstrzygania). */
  deficitSignal: boolean;
  /** Parowanie w KBW: "iung" – ETP wzorem IUNG (zgodne z progami), "fao" – ET0 FAO-56. */
  etMethod: "iung" | "fao";
};

// Okno 6 dekad kończące się na ostatniej pełnej dekadzie ≤ data analizy.
export function kbwWindowFor(day: number) {
  const end = lastCompletedDekadEnd(day);
  const { year, month, day: d } = partsOf(end);
  const index = KBW_WINDOWS.findIndex(
    (w) => w.end[0] === month && w.end[1] === d,
  );
  if (index >= 0) {
    return {
      start: dayOf(year, KBW_WINDOWS[index].start),
      end,
      label: KBW_WINDOWS[index].label,
      index,
    };
  }
  // Poza okresem IUNG – liczymy 6 dekad (≈60 dni) bez progu.
  const ep = partsOf(end);
  const startMonth =
    ep.day === 10 || ep.day === 20 ? ep.month - 2 : ep.month - 1;
  const start =
    ep.day === 10 || ep.day === 20
      ? dayOf(ep.year, [startMonth, ep.day + 1])
      : dayOf(ep.year, [startMonth, 1]);
  return {
    start,
    end,
    label: `${fromDay(start)}–${fromDay(end)}`,
    index: null,
  };
}

export function computeKbw(
  series: DailySeries,
  day: number,
  group: KbwCropGroup | null,
  category: SoilCategory | null,
): KbwResult | null {
  const w = kbwWindowFor(day);
  const kbw = sumRange(series, w.start, w.end, "kbw");
  if (kbw === null) return null;

  let threshold: number | null = null;
  let status: KbwStatus;
  if (!group) status = "brak_progu_dla_uprawy";
  else if (!category) status = "brak_kategorii_gleby";
  else if (
    (KBW_THRESHOLDS[group].notRecommendedOn as readonly string[]).includes(
      category,
    )
  )
    status = "uprawa_niewskazana";
  else if (w.index === null) status = "okno_nieoceniane";
  else {
    threshold = getKbwThreshold(group, category, w.index);
    if (threshold === null) status = "okno_nieoceniane";
    else if (Math.abs(kbw - threshold) < KBW_BORDER_MM) status = "na_granicy";
    else status = kbw < threshold ? "susza" : "brak_suszy";
  }

  return {
    kbw: Math.round(kbw * 10) / 10,
    window: {
      start: fromDay(w.start),
      end: fromDay(w.end),
      label: w.label,
      index: w.index,
    },
    threshold,
    status,
    deficitSignal: kbw < KBW_SIGNAL_MM,
    etMethod: kbwEvaporation(series).method,
  };
}

/** Czy w danym roku KBW spadł poniżej progu w którymkolwiek oknie (krok 9 – zgodność z SMSR). */
export function kbwDroughtInYear(
  series: DailySeries,
  year: number,
  group: KbwCropGroup,
  category: SoilCategory,
): { drought: boolean; windows: string[] } | null {
  const windows: string[] = [];
  for (let i = 0; i < KBW_WINDOWS.length; i++) {
    const thr = getKbwThreshold(group, category, i);
    if (thr === null) continue;
    const s = sumRange(
      series,
      dayOf(year, KBW_WINDOWS[i].start),
      dayOf(year, KBW_WINDOWS[i].end),
      "kbw",
    );
    if (s === null) return null;
    if (s < thr) windows.push(KBW_WINDOWS[i].label);
  }
  return { drought: windows.length > 0, windows };
}
