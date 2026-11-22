import { toDay } from "./dates";
import { dailyEtpIung, etpIungMonth } from "./etp";

describe("ETP IUNG (Doroszewski, Górski 1995)", () => {
  it("typowy lipiec w Polsce ≈ 120 mm (średnia 1971–2020: 118 mm)", () => {
    expect(etpIungMonth(18.5, 250, 16.2)).toBeCloseTo(121.8, 0);
  });

  it("zima ⇒ 0 (wzór dałby wartość ujemną)", () => {
    expect(etpIungMonth(-2, 40, 8)).toBe(0);
  });

  it("rozkłada ETP miesiąca równo na dni i skaluje niepełny miesiąc", () => {
    // 1.VII–10.VII: 10 dni z 31, t = 18,5, usłonecznienie 250/31 h/d, dzień 16,2 h
    const n = 10;
    const out = dailyEtpIung(
      toDay("2024-07-01"),
      new Array(n).fill(18.5),
      new Array(n).fill(250 / 31),
      new Array(n).fill(16.2),
    );
    expect(out).toHaveLength(n);
    expect(out[0]).toBeCloseTo(etpIungMonth(18.5, 250, 16.2) / 31, 6);
    expect(out.reduce((s, v) => s + v, 0)).toBeCloseTo((121.8 * 10) / 31, 0);
  });

  it("każdy miesiąc liczony osobno", () => {
    const start = toDay("2024-06-29"); // 29–30.VI, 1–2.VII
    const out = dailyEtpIung(
      start,
      [10, 10, 25, 25],
      [8, 8, 8, 8],
      [16, 16, 16, 16],
    );
    expect(out[0]).toBeCloseTo(out[1], 9);
    expect(out[2]).toBeGreaterThan(out[1]);
  });
});
