import type { WaterAssessment } from "@/features/water-assessment";
import { identifyCauses } from "./causes";

// Wycinek odpowiedzi /api/ocena-wodna: działka 040903_5.0046.43, kukurydza, 2025-07-15.
const base = {
  inputs: { crop: { label: "Kukurydza" } },
  soil: {
    kind: "mineral",
    category: "II",
    description: "podatna – piasek gliniasty lekki i mocny",
    taw: { mid: 148.7 },
  },
  steps: {
    et0: { dayMm: 4.3, last10DaysMm: 35.1, last30DaysMm: 134.3 },
    kbw: {
      kbw: -224,
      window: { label: "11.V–10.VII" },
      threshold: -188,
      status: "susza",
    },
    spi: {
      spi1: { value: -1.09, class: "sucho", precipMm: 45 },
      spi3: { value: -0.57, class: "w_normie", precipMm: 138.2 },
    },
    cropDemand: { phase: "srodkowa", kc: 1.2, et0Mm: 4.3, etcMm: 5.2 },
    soilWater: {
      tawMm: 133.8,
      depletionMm: 89.3,
      ks: 0.6,
      stressDaysInRow: 16,
      runoffSeasonMm: 0,
    },
    verdict: { class: "brak_suszy" },
  },
} as unknown as WaterAssessment;

const effects = (a: WaterAssessment) =>
  Object.fromEntries(identifyCauses(a).causes.map((c) => [c.factor, c.effect]));

describe("identifyCauses", () => {
  it("sucha pogoda, lekka gleba i szczyt potrzeb kukurydzy – mimo werdyktu „Brak suszy”", () => {
    const r = identifyCauses(base);
    expect(effects(base)).toEqual({
      pogoda: "przyczyna",
      gleba: "przyczyna",
      odplyw: "neutralny",
      uprawa: "przyczyna",
    });
    expect(r.summary).toBeUndefined();
    expect(r.causes[1].text).toContain("wyczerpany w 67%");
  });

  it("bez stresu i bez suszy ⇒ zdanie „nie większy niż typowy”", () => {
    const calm = JSON.parse(JSON.stringify(base)) as WaterAssessment;
    calm.steps.kbw!.status = "brak_suszy";
    calm.steps.spi!.spi1!.value = 0.2;
    calm.steps.soilWater!.ks = 1;
    calm.steps.soilWater!.stressDaysInRow = 0;
    expect(effects(calm)).toEqual({
      pogoda: "neutralny",
      gleba: "neutralny",
      odplyw: "neutralny",
      uprawa: "neutralny",
    });
    expect(identifyCauses(calm).summary).toMatch(/nie jest większy niż typowy/);
  });

  it("duży spływ ⇒ odpływ jako przyczyna; brak gleby ⇒ brak danych", () => {
    const a = JSON.parse(JSON.stringify(base)) as WaterAssessment;
    a.steps.soilWater!.runoffSeasonMm = 20;
    a.soil = { kind: "unknown", code: null };
    expect(effects(a)).toMatchObject({
      odplyw: "przyczyna",
      gleba: "brak_danych",
    });
  });
});
