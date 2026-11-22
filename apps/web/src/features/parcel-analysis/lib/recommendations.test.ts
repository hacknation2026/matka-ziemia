import type { CausesResult } from "@/features/dashboard";
import type { WaterResult } from "@/features/parcel/water";
import type { TerrainResult } from "@/features/parcel/terrain";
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

// Teren z kroku 11a: domyślnie płasko, bez zagłębień i rowu.
const terrain = (over: Partial<TerrainResult> = {}): TerrainResult => ({
  step_m: 5,
  elevation: { min: 100, max: 101, mean: 100.5 },
  slope: { median_pct: 1, share_over_6: 0, class: "plaski" },
  downslope_deg: null,
  relative_m: 0,
  depressions: [],
  outflow: null,
  dam: null,
  ...over,
});
const find = (r: ReturnType<typeof recommend>, title: string) =>
  r.items.find((i) => i.title === title);

describe("recommend – ukształtowanie terenu (krok 11a)", () => {
  it("na stoku: uprawa wzdłuż warstwic z kierunkiem i pas w miejscu odpływu", () => {
    const r = recommend(
      base,
      noCauses,
      water({}),
      terrain({
        slope: { median_pct: 7.5, share_over_6: 0.6, class: "stok" },
        downslope_deg: 180,
        outflow: { lat: 0, lng: 0, side_deg: 180, catchment_m2: 25_000 },
      }),
    );
    const contour = find(r, "Uprawa wzdłuż warstwic");
    expect(contour?.group).toBe("agrotechnika");
    expect(contour?.text).toContain("opada na południe");
    expect(contour?.text).toContain("w kierunku wschód–zachód");
    expect(contour?.text).toContain("pasy trawy");
    expect(find(r, "Pas zadarniony w miejscu odpływu")?.text).toContain(
      "w jej południowej części",
    );
  });

  it("kukurydza na stoku dostaje ostrzeżenie o odkrytej glebie", () => {
    const a = copy();
    a.inputs.crop = { id: "kukurydza", label: "Kukurydza" } as never;
    const r = recommend(
      a,
      noCauses,
      water({}),
      terrain({
        slope: { median_pct: 8, share_over_6: 0.7, class: "stok" },
        downslope_deg: 90,
      }),
    );
    expect(find(r, "Uprawa wzdłuż warstwic")?.text).toContain(
      "Kukurydza długo zostawia odkrytą glebę",
    );
  });

  it("teren płaski: bez uprawy wzdłuż warstwic i bez pasa w miejscu odpływu", () => {
    const r = recommend(base, noCauses, water({}), terrain());
    expect(titles(r)).not.toContain("Uprawa wzdłuż warstwic");
    expect(titles(r)).not.toContain("Pas zadarniony w miejscu odpływu");
  });

  it("zagłębienie na działce ⇒ oczko wodne „do rozważenia”", () => {
    const r = recommend(
      base,
      noCauses,
      water({}),
      terrain({
        depressions: [
          {
            lat: 0,
            lng: 0,
            side_deg: 45,
            area_m2: 600,
            depth_max_m: 0.6,
            volume_m3: 150,
          },
        ],
      }),
    );
    const pond = find(r, "Oczko wodne lub miejsce zatrzymania wody");
    expect(pond?.tentative).toBe(true);
    // 150 m³ / 0,03 m = 5000 m² = 0,5 ha
    expect(pond?.text).toContain("z ok. 0,5 ha");
    expect(pond?.text).toContain("W północno-wschodniej części");
  });

  it("zastawka: z NMT podaje udział działki, a gdy rów jest za nisko – rezygnuje", () => {
    const dam = {
      kind: "ditch" as const,
      distance_m: 40,
      z_ditch: 99,
      share_100: 0.35,
      share_250: 0.5,
    };
    const ditchNear = water({ ditch: { distance_m: 40 } });
    // gleba kat. II ⇒ Lg = 250 m ⇒ share_250
    const ok = find(
      recommend(base, noCauses, ditchNear, terrain({ dam })),
      "Zastawka na rowie",
    );
    expect(ok?.text).toContain("ok. 50% działki");
    const low = recommend(
      base,
      noCauses,
      ditchNear,
      terrain({ dam: { ...dam, share_100: 0, share_250: 0.02 } }),
    );
    expect(titles(low)).not.toContain("Zastawka na rowie");
    expect(low.notes.join(" ")).toMatch(/za wysoko nad rowem/);
  });

  it("położenie względem otoczenia", () => {
    expect(
      titles(
        recommend(base, noCauses, water({}), terrain({ relative_m: -1.2 })),
      ),
    ).toContain("Nie przyspieszaj odpływu z obniżenia");
    expect(
      titles(recommend(base, noCauses, water({}), terrain({ relative_m: 2 }))),
    ).toContain("Woda spływa z działki");
  });

  it("notatki o NMT: wczytywanie i brak danych", () => {
    expect(recommend(base, noCauses, water({})).notes.join(" ")).toMatch(
      /jeszcze się wczytuje/,
    );
    expect(recommend(base, noCauses, water({}), null).notes.join(" ")).toMatch(
      /Brak danych o ukształtowaniu terenu/,
    );
  });
});
