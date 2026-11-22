import { toDay } from "./dates";
import { computeKbw, kbwWindowFor } from "./kbw";
import { syntheticSeries } from "./testSeries";

describe("kbwWindowFor", () => {
  it("wybiera okno IUNG kończące się na ostatniej pełnej dekadzie", () => {
    const w = kbwWindowFor(toDay("2025-07-15"));
    expect(w.label).toBe("1.V–10.VII".replace("1.V", "11.V"));
    expect(w.index).toBe(5);
  });
  it("ostatni dzień miesiąca zamyka dekadę", () => {
    expect(kbwWindowFor(toDay("2025-07-31")).label).toBe("1.VI–31.VII");
  });
  it("poza sezonem – okno 6 dekad bez indeksu", () => {
    const w = kbwWindowFor(toDay("2025-01-15"));
    expect(w.index).toBeNull();
  });
});

describe("computeKbw", () => {
  const dry = syntheticSeries("2025-09-30", { precip: () => 0, et0: () => 4 });
  it("brak opadu przy ET0 4 mm/d przez 61 dni ⇒ KBW −244 mm ⇒ susza na kat. I", () => {
    const r = computeKbw(dry, toDay("2025-07-31"), "kukurydza_ziarno", "I")!;
    expect(r.kbw).toBe(-244);
    expect(r.threshold).toBe(-152);
    expect(r.status).toBe("susza");
    expect(r.deficitSignal).toBe(true);
  });
  it("na granicy progu w paśmie ±20 mm", () => {
    const r = computeKbw(dry, toDay("2025-07-31"), "kukurydza_ziarno", "IV")!;
    expect(r.threshold).toBe(-255);
    expect(r.status).toBe("na_granicy");
  });
  it("statusy bez progu", () => {
    expect(computeKbw(dry, toDay("2025-07-31"), null, "I")!.status).toBe(
      "brak_progu_dla_uprawy",
    );
    expect(
      computeKbw(dry, toDay("2025-07-31"), "burak_cukrowy", "I")!.status,
    ).toBe("uprawa_niewskazana");
    expect(
      computeKbw(dry, toDay("2025-07-31"), "zboza_ozime", null)!.status,
    ).toBe("brak_kategorii_gleby");
    expect(
      computeKbw(dry, toDay("2025-09-30"), "zboza_ozime", "I")!.status,
    ).toBe("okno_nieoceniane");
  });
});
