// Krok 4 – zapotrzebowanie uprawy ETc = Kc · ET0 [L✓] FAO-56 rozdz. 6, Kc liniowo w fazach
// przejściowych (FAO-56 równ. 66) [L?]. Krok 5a – głębokość korzeni rosnąca liniowo od 0,3 m
// przy siewie / ruszeniu wegetacji do Zr,max na początku fazy środkowej [P].

import { type CropParams, OFF_SEASON_KC, ZR_START } from "./crops";
import { dayOf, partsOf } from "./dates";

/** Siew ozimin jesienią [P] – od tej daty do ruszenia wegetacji Kc = Kc,ini. */
const WINTER_SOWING: [number, number] = [9, 20];

export type CropPhase =
  | "poza_sezonem"
  | "spoczynek_zimowy"
  | "poczatkowa"
  | "rozwoju"
  | "srodkowa"
  | "koncowa";

export type CropStage = { kc: number; zr: number; phase: CropPhase };

export function cropCalendar(crop: CropParams, year: number) {
  const start = dayOf(year, crop.seasonStart);
  const [ini, dev, mid, late] = crop.stages;
  return {
    start,
    devStart: start + ini,
    midStart: start + ini + dev,
    lateStart: start + ini + dev + mid,
    harvest: start + ini + dev + mid + late,
  };
}

export function cropStageAt(crop: CropParams, day: number): CropStage {
  const { year } = partsOf(day);
  const c = cropCalendar(crop, year);

  if (day < c.start || day >= c.harvest) {
    const dormant =
      crop.winter && (day < c.start || day >= dayOf(year, WINTER_SOWING));
    return dormant
      ? { kc: crop.kc.ini, zr: ZR_START, phase: "spoczynek_zimowy" }
      : { kc: OFF_SEASON_KC, zr: ZR_START, phase: "poza_sezonem" };
  }

  const zr =
    day >= c.midStart
      ? crop.zrMax
      : ZR_START +
        ((crop.zrMax - ZR_START) * (day - c.start)) / (c.midStart - c.start);

  if (day < c.devStart) return { kc: crop.kc.ini, zr, phase: "poczatkowa" };
  if (day < c.midStart) {
    const f = (day - c.devStart) / (c.midStart - c.devStart);
    return {
      kc: crop.kc.ini + f * (crop.kc.mid - crop.kc.ini),
      zr,
      phase: "rozwoju",
    };
  }
  if (day < c.lateStart) return { kc: crop.kc.mid, zr, phase: "srodkowa" };
  const f = (day - c.lateStart) / (c.harvest - c.lateStart);
  return {
    kc: crop.kc.mid + f * (crop.kc.end - crop.kc.mid),
    zr,
    phase: "koncowa",
  };
}
