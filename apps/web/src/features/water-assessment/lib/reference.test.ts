import { fromDay, toDay } from "./dates";
import { analysisPeriods } from "./reference";

describe("analysisPeriods – dane z ostatnich 10 lat", () => {
  it("lipiec 2025: odniesienie 2015–2024, dane od 1.III.2015", () => {
    const p = analysisPeriods(toDay("2025-07-15"));
    expect(p.spiRefYears).toEqual([2015, 2024]);
    expect(p.referenceSeasons).toEqual([2015, 2024]);
    expect(p.currentSeason).toBe(2025);
    expect(fromDay(p.dataStart)).toBe("2015-03-01");
  });

  it("styczeń 2026: sezon bilansu 2025 (od 1.III.2025), SPI względem 2016–2025", () => {
    const p = analysisPeriods(toDay("2026-01-15"));
    expect(p.currentSeason).toBe(2025);
    expect(p.referenceSeasons).toEqual([2015, 2024]);
    expect(p.spiRefYears).toEqual([2016, 2025]);
    expect(fromDay(p.dataStart)).toBe("2015-03-01");
  });

  it("zakres pobierania to ok. 10,4 roku zamiast 35", () => {
    const day = toDay("2025-07-15");
    const years = (day - analysisPeriods(day).dataStart) / 365.25;
    expect(years).toBeGreaterThan(10);
    expect(years).toBeLessThan(10.5);
  });
});
