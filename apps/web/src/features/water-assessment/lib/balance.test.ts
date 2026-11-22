import { adjustCn, runSeason, scsRunoff, stressCoefficient } from "./balance";
import { findCrop } from "./crops";
import { dayOf, toDay } from "./dates";
import { cropStageAt } from "./etc";
import { rawFor, soilFromIungCode, tawForRootDepth } from "./taw";
import { syntheticSeries } from "./testSeries";

describe("taw (krok 5)", () => {
  it("przykład z teorii: kat. II, pszenica Zr 1,5 ⇒ TAW≈150, RAW≈80; ziemniak ⇒ TAW≈50, RAW≈18", () => {
    const soil = soilFromIungCode(2);
    expect(soil.kind).toBe("mineral");
    if (soil.kind !== "mineral") return;
    expect(soil.taw.mid).toBeCloseTo(148.7, 1);
    expect(tawForRootDepth(150, 1.5)).toBe(150);
    expect(rawFor(150, 0.55, 5)).toBeCloseTo(82.5, 1);
    expect(tawForRootDepth(150, 0.5)).toBe(50);
    expect(rawFor(50, 0.35, 5)).toBeCloseTo(17.5, 1);
  });
  it("kody specjalne", () => {
    expect(soilFromIungCode(5).kind).toBe("organic");
    expect(soilFromIungCode(13)).toMatchObject({
      kind: "non_agricultural",
      landUse: "zabudowa",
    });
    expect(soilFromIungCode(null).kind).toBe("unknown");
  });
});

describe("SCS-CN (krok 6)", () => {
  it("ulewa 30 mm: gleba A (CN 63) bez spływu, gleba D (CN 87) ≈ 8 mm", () => {
    expect(scsRunoff(30, 63)).toBeCloseTo(0, 2);
    expect(scsRunoff(30, 87)).toBeCloseTo(8.2, 0);
  });
  it("korekta wilgotności: CN_II 80 ⇒ CN_I ≈ 63, CN_III ≈ 90", () => {
    expect(adjustCn(80, 10, true)).toBeCloseTo(62.7, 0);
    expect(adjustCn(80, 60, true)).toBeCloseTo(90.2, 0);
    expect(adjustCn(80, 40, true)).toBe(80);
  });
  it("po suchym tygodniu gleba D: CN_I ≈ 74, RO ≈ 1,5 mm", () => {
    const cn = adjustCn(87, 0, true);
    expect(cn).toBeCloseTo(73.8, 0);
    expect(scsRunoff(30, cn)).toBeCloseTo(1.5, 0);
  });
});

describe("Ks i Kc (kroki 4, 6)", () => {
  it("Ks = 1 do RAW, potem liniowo do 0 przy TAW", () => {
    expect(stressCoefficient(50, 150, 80, 0.55)).toBe(1);
    expect(stressCoefficient(150, 150, 80, 0.55)).toBe(0);
    expect(stressCoefficient(115, 150, 80, 0.55)).toBeCloseTo(35 / 67.5, 5);
  });
  it("Kc kukurydzy: początkowa 0,3, środkowa 1,2, poza sezonem 0,3", () => {
    const corn = findCrop("kukurydza")!;
    expect(cropStageAt(corn, dayOf(2025, [5, 1])).kc).toBe(0.3);
    expect(cropStageAt(corn, dayOf(2025, [7, 20])).kc).toBe(1.2);
    expect(cropStageAt(corn, dayOf(2025, [7, 20])).zr).toBe(corn.zrMax);
    expect(cropStageAt(corn, dayOf(2025, [12, 1])).phase).toBe("poza_sezonem");
    const wheat = findCrop("pszenica-ozima")!;
    expect(cropStageAt(wheat, dayOf(2025, [1, 15])).phase).toBe(
      "spoczynek_zimowy",
    );
  });
});

describe("runSeason (krok 6)", () => {
  const corn = findCrop("kukurydza")!;
  it("bez opadu wiadro się opróżnia, a Ks spada poniżej 1", () => {
    const s = syntheticSeries("2025-10-31", { precip: () => 0, et0: () => 3 });
    const run = runSeason(s, 2025, corn, { tawKat: 150, cnGroup: 1 })!;
    const k = toDay("2025-08-15") - run.startDay;
    expect(run.dr[k]).toBeGreaterThan(run.raw[k]);
    expect(run.ks[k]).toBeLessThan(1);
    expect(run.smi[k]).toBeLessThan(0.5);
    for (let i = 0; i < run.dr.length; i++) {
      expect(run.dr[i]).toBeGreaterThanOrEqual(0);
      expect(run.dr[i]).toBeLessThanOrEqual(run.taw[i] + 1e-9);
    }
  });
  it("przy obfitym opadzie wiadro pełne (Dr = 0)", () => {
    const s = syntheticSeries("2025-10-31", { precip: () => 10, et0: () => 3 });
    const run = runSeason(s, 2025, corn, { tawKat: 150, cnGroup: 0 })!;
    expect(Math.max(...run.dr)).toBe(0);
    expect(Math.min(...run.ks)).toBe(1);
  });
});
