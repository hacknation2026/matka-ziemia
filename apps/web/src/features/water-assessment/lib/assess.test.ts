// geotiff to czysty ESM – w teście satelita i tak jest wyłączony przez `deps`.
jest.mock("geotiff", () => ({ fromUrl: jest.fn() }));

import { assessWaterSituation, type Deps } from "./assess";
import { partsOf } from "./dates";
import { syntheticSeries } from "./testSeries";

// Prawdziwy obrys /apidzialki?id=141201_1.0001.6509 (EPSG:2180).
const ring: [number, number][] = [
  [677047.4, 481558.91],
  [677082.74, 481626.02],
  [677076.78, 481627.23],
  [677009.54, 481577.8],
  [677047.4, 481558.91],
];

function deps(soilCode: number | null, dry2025 = false): Deps {
  return {
    getParcel: async () => ({ type: "Polygon", coordinates: ring }),
    fetchWeather: async (_lat, _lon, start, end) => {
      const s = syntheticSeries(end, {}, start);
      if (dry2025) {
        s.precip = s.precip.map((p, i) => {
          const { year, month } = partsOf(s.startDay + i);
          return year === 2025 && month >= 5 ? 0 : p;
        });
      }
      return { series: s, sources: [] };
    },
    fetchSoil: async () => ({
      code: soilCode,
      coverage: { shares: {}, pixels: 0, method: "punkt" as const },
      source: { name: "IUNG (test)", url: "", retrievedAt: "" },
    }),
    fetchVegetation: async () => {
      throw new Error("brak sieci w teście");
    },
  };
}

describe("assessWaterSituation (Etap I)", () => {
  it("liczy wszystkie kroki dla gleby mineralnej", async () => {
    const r = await assessWaterSituation(
      { parcelId: "141201_1.0001.6509", crop: "Kukurydza", date: "2025-07-20" },
      deps(1),
    );
    expect(r.parcel.areaHa).toBeGreaterThan(0);
    expect(r.parcel.centroid.lat).toBeCloseTo(52.18, 1);
    expect(r.steps.kbw?.window.label).toBe("21.V–20.VII");
    expect(r.steps.spi?.spi3).not.toBeNull();
    expect(r.steps.soilWater?.tawMm).toBeGreaterThan(0);
    expect(r.steps.susceptibility?.years).toHaveLength(10);
    expect(r.steps.susceptibility?.monthlyStressShare).toHaveLength(8);
    expect(r.missing.join(" ")).toMatch(/satelitarnych/);
    expect(r.limitations.length).toBeGreaterThan(3);
  });

  it("susza 2025 ⇒ Ostrzeżenie (bez satelity), KBW poniżej progu", async () => {
    const r = await assessWaterSituation(
      { parcelId: "141201_1.0001.6509", crop: "kukurydza", date: "2025-07-31" },
      deps(1, true),
    );
    expect(r.steps.spi?.spi3?.value).toBeLessThan(-1);
    expect(r.steps.verdict.sma).toBeLessThan(-1);
    expect(r.steps.verdict.class).toBe("ostrzezenie");
    expect(r.steps.kbw?.status).toBe("susza");
    expect(r.steps.soilWater?.ks).toBeLessThan(1);
  });

  it("gleba organiczna ⇒ bez bilansu, najwyżej Obserwacja", async () => {
    const r = await assessWaterSituation(
      {
        parcelId: "141201_1.0001.6509",
        crop: "Użytki zielone",
        date: "2025-07-31",
      },
      deps(5, true),
    );
    expect(r.steps.soilWater).toBeNull();
    expect(r.steps.verdict.class).toBe("obserwacja");
    expect(r.steps.susceptibility?.eventCriterion).toBe("obserwacja");
    expect(r.missing.join(" ")).toMatch(/organiczna/);
  });

  it("odrzuca nieznaną uprawę", async () => {
    await expect(
      assessWaterSituation(
        { parcelId: "x", crop: "banan", date: "2025-07-01" },
        deps(1),
      ),
    ).rejects.toThrow(/Nieznana uprawa/);
  });
});
