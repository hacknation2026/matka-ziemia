import { buildMapUrl, parseAnalysisParams, validateAnalysis } from "./analysis";

const now = new Date("2026-11-21T12:00:00Z");

describe("validateAnalysis", () => {
  it("akceptuje poprawne dane i przycina ID", () => {
    const r = validateAnalysis(
      {
        parcelId: " 141201_1.0001.6509 ",
        crop: "Pszenica ozima",
        analysisDate: "2026-11-20",
      },
      now,
    );
    expect(r).toEqual({
      ok: true,
      params: {
        id: "141201_1.0001.6509",
        crop: "Pszenica ozima",
        analysisDate: "2026-11-20",
      },
    });
  });

  it("odrzuca puste ID, nieznaną uprawę i daty spoza zakresu", () => {
    const base = { parcelId: "x", crop: "Żyto", analysisDate: "2026-11-20" };
    expect(validateAnalysis({ ...base, parcelId: " " }, now).ok).toBe(false);
    expect(validateAnalysis({ ...base, crop: "Banany" }, now).ok).toBe(false);
    expect(
      validateAnalysis({ ...base, analysisDate: "2026-11-22" }, now).ok,
    ).toBe(false);
    expect(
      validateAnalysis({ ...base, analysisDate: "2010-01-01" }, now).ok,
    ).toBe(false);
  });
});

describe("URL", () => {
  it("buduje adres i odczytuje parametry", () => {
    const url = buildMapUrl({
      id: "141201_1.0001.6509",
      crop: "Pszenica ozima",
      analysisDate: "2026-11-20",
    });
    expect(url).toBe(
      "/map-parcel?id=141201_1.0001.6509&crop=Pszenica+ozima&analysisDate=2026-11-20",
    );
    const sp = Object.fromEntries(new URL(url, "http://x").searchParams);
    expect(parseAnalysisParams(sp).id).toBe("141201_1.0001.6509");
    expect(parseAnalysisParams(sp).crop).toBe("Pszenica ozima");
  });
});
