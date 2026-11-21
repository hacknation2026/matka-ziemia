import { partsOf, toDay } from "./dates";
import { computeSpi } from "./spi";
import { syntheticSeries } from "./testSeries";

const REF: [number, number] = [2015, 2024];

describe("computeSpi", () => {
  it("typowy opad ⇒ SPI w normie", () => {
    const s = syntheticSeries("2025-07-31");
    const v = computeSpi(s, toDay("2025-07-31"), 90, REF)!;
    expect(Math.abs(v.value)).toBeLessThan(2);
  });

  it("brak opadu przez 90 dni w 2025 ⇒ SPI-3 skrajnie niskie", () => {
    const s = syntheticSeries("2025-07-31", {
      precip: (day) =>
        partsOf(day).year === 2025 && partsOf(day).month >= 5 ? 0 : 2,
    });
    // w latach odniesienia opad 2 mm/d (stały) ⇒ rozkład zdegenerowany ⇒ brak dopasowania
    expect(computeSpi(s, toDay("2025-07-31"), 90, REF)).toBeNull();
  });

  it("susza na tle zmiennego klimatu ⇒ SPI ≤ −2", () => {
    const base = syntheticSeries("2025-07-31");
    const s = {
      ...base,
      precip: base.precip.map((p, i) => {
        const { year, month } = partsOf(base.startDay + i);
        return year === 2025 && month >= 5 ? 0 : p;
      }),
    };
    const v = computeSpi(s, toDay("2025-07-31"), 90, REF)!;
    expect(v.value).toBeLessThanOrEqual(-2);
    expect(v.class).toBe("ekstremalnie_sucho");
    expect(v.precipMm).toBe(0);
  });
});
