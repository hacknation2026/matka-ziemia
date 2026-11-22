import type { CausesResult } from "@/features/dashboard";
import type { WaterResult } from "@/features/parcel/water";
import type { WaterAssessment } from "@/features/water-assessment";
import { recommend } from "./recommendations";

// Przykład z kroku 13 (teoria-wzory.pdf s. 21): kat. II, TAW ≈ 150 mm, pszenica, h = 0,5 m, p = 0,55
// ⇒ dmax ≈ 28 mm, netto ≈ 21 mm, brutto ≈ 26 mm.
const base = {
  inputs: {
    crop: { id: "pszenica-ozima", label: "Pszenica ozima" },
    analysisDate: "2025-06-01",
  },
  soil: { kind: "mineral", category: "II", taw: { mid: 150 } },
  steps: {
    cropDemand: { phase: "srodkowa" },
    soilWater: { ks: 0.6, p: 0.55, depletionMm: 120, zrM: 1.5 },
    susceptibility: { frequency: { k: 5, n: 10, p: 0.5 } },
  },
} as unknown as WaterAssessment;

const copy = () => JSON.parse(JSON.stringify(base)) as WaterAssessment;
const noCauses: CausesResult = { causes: [] };
const water = (over: Partial<WaterResult["nearest"]>): WaterResult => ({
  radius_m: 3000,
  nearest: {
    river: null,
    canal: null,
    stream: null,
    ditch: null,
    lake: null,
    ...over,
  },
});
const titles = (r: ReturnType<typeof recommend>) => r.items.map((i) => i.title);

describe("recommend", () => {
  it("dawka nawodnienia jak w przykładzie z docs", () => {
    const irr = recommend(base, noCauses, water({})).items.find(
      (i) => i.group === "nawadnianie",
    );
    expect(irr?.text).toContain("netto ok. 21 mm, brutto ok. 26 mm");
    expect(irr?.tentative).toBe(false);
  });

  it("poza oknem nawodnień: tylko przy Ks < 0,5, oznaczone „do rozważenia”", () => {
    const a = copy();
    a.inputs.analysisDate = "2025-08-01";
    expect(titles(recommend(a, noCauses, water({})))).not.toContain(
      "Nawadnianie",
    );
    a.steps.soilWater!.ks = 0.4;
    const irr = recommend(a, noCauses, water({})).items.find(
      (i) => i.group === "nawadnianie",
    );
    expect(irr?.tentative).toBe(true);
  });

  it("reguły wód z kroku 11 (bez NMT)", () => {
    expect(
      titles(recommend(base, noCauses, water({ ditch: { distance_m: 40 } }))),
    ).toEqual(
      expect.arrayContaining(["Pas zieleni wzdłuż cieku", "Zastawka na rowie"]),
    );
    expect(
      titles(recommend(base, noCauses, water({ lake: { distance_m: 89 } }))),
    ).toContain("Zatrzymuj wodę w glebie i na polu");
    const r = recommend(base, noCauses, null);
    expect(r.items.some((i) => i.group === "retencja")).toBe(false);
    expect(r.notes[0]).toMatch(/Brak danych o ciekach/);
  });

  it("kolejność grup: retencja → agrotechnika → nawadnianie", () => {
    const causes: CausesResult = {
      causes: [{ factor: "uprawa", effect: "przyczyna", text: "" }],
    };
    const groups = recommend(base, causes, water({})).items.map((i) => i.group);
    expect(groups).toEqual(
      [...groups].sort(
        (x, y) =>
          ["retencja", "agrotechnika", "nawadnianie"].indexOf(x) -
          ["retencja", "agrotechnika", "nawadnianie"].indexOf(y),
      ),
    );
  });
});
