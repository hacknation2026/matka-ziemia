// geotiff to czysty ESM – w teście satelita i tak jest wyłączony przez `deps`.
jest.mock("geotiff", () => ({ fromUrl: jest.fn() }));

import type { Deps } from "@/features/water-assessment/lib/assess";
import { partsOf, toDay } from "@/features/water-assessment/lib/dates";
import { syntheticSeries } from "@/features/water-assessment/lib/testSeries";
import { shapley3 } from "./causes";
import { drupkaEffective } from "./irrigation";
import { generateReport } from "./report";

const ring: [number, number][] = [
  [677047.4, 481558.91],
  [677082.74, 481626.02],
  [677076.78, 481627.23],
  [677009.54, 481577.8],
  [677047.4, 481558.91],
];

function deps(soilCode: number | null, dry2025 = false, weather = true): Deps {
  return {
    getParcel: async () => ({ type: "Polygon", coordinates: ring }),
    fetchWeather: async (_lat, _lon, start, end) => {
      if (!weather) throw new Error("brak sieci");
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
      source: { name: "IUNG (test)", url: "", retrievedAt: "" },
    }),
    fetchVegetation: async () => {
      throw new Error("brak sieci w teście");
    },
  };
}

const input = (crop: string, date = "2025-07-31") => ({
  parcelId: "141201_1.0001.6509",
  crop,
  date,
});

describe("shapley3", () => {
  it("wkłady sumują się do W(∅) − W(wszystkie); przykład z teorii", () => {
    // maska: bit 0 pogoda, bit 1 gleba, bit 2 uprawa
    const w = [30, 20, 14, 8, 28, 19, 12, 6];
    const phi = shapley3(w);
    expect(phi[0] + phi[1] + phi[2]).toBeCloseTo(30 - 6, 9);
    expect(phi[1]).toBeGreaterThan(phi[0]);
    expect(phi[0]).toBeGreaterThan(phi[2]);
  });
});

describe("drupkaEffective", () => {
  it("pomija małe opady przed pierwszym opadem znaczącym w serii", () => {
    const june = toDay("2025-06-10"); // p_m = 3,6 mm
    expect(drupkaEffective([2, 0, 1, 5, 2, 0, 3, 3], june)).toEqual([
      0, 0, 0, 5, 2, 0, 0, 0,
    ]);
  });
});

describe("generateReport", () => {
  it("suchy sezon na piasku: przyczyny, rekomendacje w kolejności, nawadnianie", async () => {
    const r = await generateReport(input("Kukurydza"), deps(1, true));
    const c = r.causes.data!;
    expect(c.stressDaysActual).toBeGreaterThan(c.stressDaysTypical);
    expect(c.main).not.toBeNull();
    const phi = c.factors.reduce((s, f) => s + f.phi, 0);
    expect(phi).toBeCloseTo(c.stressDaysActual - c.stressDaysTypical, 0);

    const groups = r.recommendations.map((x) => x.group);
    expect(groups).toContain("retencja");
    expect(groups).toContain("nawadnianie");
    const order = ["retencja", "agrotechnika", "nawadnianie"];
    expect(groups).toEqual(
      [...groups].sort((a, b) => order.indexOf(a) - order.indexOf(b)),
    );
    expect(r.recommendations.every((x) => x.signal.length > 0)).toBe(true);

    // dla tej serii: większe „wiadro” to mniej dni stresu
    const fewer = r.measures!.retention.map((x) => x.stressDaysFewer);
    expect(fewer[0]).toBeGreaterThanOrEqual(0);
    expect(fewer[2]).toBeGreaterThanOrEqual(fewer[0]);
    expect(r.measures!.mulch!.options[1].savedMm).toBeGreaterThan(0);
    expect(r.measures!.contour!.deltaRunoffMm).toBeGreaterThanOrEqual(0);

    const i = r.irrigation!;
    expect(i.decision).toBe("nawadniaj");
    expect(i.doseNetMm).toBeLessThanOrEqual(0.75 * i.maxDoseMm + 0.1);
    expect(i.doseGrossMm).toBeCloseTo(i.doseNetMm / 0.8, 0);

    // bez satelity: 2 z 3 źródeł ⇒ pewność średnia; brak danych hydro podany wprost
    expect(r.confidence.level).toBe("średnia");
    expect(r.missing.join(" ")).toMatch(/hydrologiczne/);
    expect(r.limitations.length).toBeGreaterThan(5);
  });

  it("gleba organiczna: bez bilansu, rekomendacja dla torfów, pewność niska", async () => {
    const r = await generateReport(input("Użytki zielone"), deps(5, true));
    expect(r.causes.data).toBeNull();
    expect(r.irrigation).toBeNull();
    expect(r.recommendations.map((x) => x.signal).join()).toMatch(/kod 5/);
    expect(r.confidence.level).toBe("niska");
  });

  it("brak danych meteo: żadnych rekomendacji bez rozpoznania", async () => {
    const r = await generateReport(input("Kukurydza"), deps(1, false, false));
    expect(r.recommendations).toHaveLength(0);
    expect(r.missing.join(" ")).toMatch(/nie zawiera rekomendacji/);
  });

  it("poza sezonem uprawy nie zaleca nawadniania", async () => {
    const r = await generateReport(
      input("Kukurydza", "2025-11-15"),
      deps(1, true),
    );
    expect(r.irrigation?.decision).toBe("poza_sezonem_uprawy");
    expect(r.recommendations.map((x) => x.group)).not.toContain("nawadnianie");
  });
});
