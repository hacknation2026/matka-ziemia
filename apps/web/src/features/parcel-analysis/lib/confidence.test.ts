import type { WaterAssessment } from "@/features/water-assessment";
import { assessConfidence } from "./confidence";

// Wycinek odpowiedzi /api/ocena-wodna: działka 040903_5.0046.43, kukurydza, 2025-07-15.
const base = {
  soil: { kind: "mineral" },
  steps: {
    kbw: { status: "susza" },
    spi: { spi1: { value: -1.09 }, spi3: { value: -0.57 } },
    soilWater: { ks: 0.6, depletionRangeMm: [78.4, 98.4] },
    vegetation: {
      current: { date: "2025-07-05" },
      zNdvi: -0.19,
      zNdmi: 0.58,
      inCropWindow: true,
      ndviExcluded: false,
    },
    verdict: { class: "brak_suszy", sma: -0.6 },
  },
} as unknown as WaterAssessment;

const copy = () => JSON.parse(JSON.stringify(base)) as WaterAssessment;

describe("assessConfidence", () => {
  it("„Brak suszy” przy suchym opadzie i glebie ⇒ 1 z 3, niska", () => {
    const c = assessConfidence(base);
    expect(c.signals.map((s) => s.agrees)).toEqual([false, false, true]);
    expect(c).toMatchObject({
      level: "niska",
      agreeing: 1,
      deficitRangeMm: [78.4, 98.4],
    });
  });

  it("susza potwierdzona przez wszystkie 3 sygnały ⇒ wysoka", () => {
    const a = copy();
    a.steps.verdict.class = "alarm";
    a.steps.vegetation!.zNdmi = -1.4;
    expect(assessConfidence(a)).toMatchObject({ level: "wysoka", agreeing: 3 });
  });

  it("poza sezonem: SMA < −1 ⇒ gleba sucha mimo Ks = 1; zakres 0 mm ukryty", () => {
    const a = copy();
    a.steps.verdict = { ...a.steps.verdict, class: "ostrzezenie", sma: -1.34 };
    a.steps.soilWater!.ks = 1;
    a.steps.soilWater!.depletionRangeMm = [0, 0];
    const c = assessConfidence(a);
    expect(c.signals[1].agrees).toBe(true);
    expect(c.deficitRangeMm).toBeUndefined();
  });

  it("bez zdjęcia ⇒ rośliny brak danych; gleba organiczna ⇒ najwyżej niska", () => {
    const a = copy();
    a.steps.verdict.class = "ostrzezenie";
    a.steps.vegetation!.current = null;
    const c = assessConfidence(a);
    expect(c.signals[2].agrees).toBeNull();
    expect(c.level).toBe("srednia");

    a.soil = { kind: "organic", code: 5 };
    a.steps.soilWater = null;
    expect(assessConfidence(a).level).toBe("niska");
  });
});
