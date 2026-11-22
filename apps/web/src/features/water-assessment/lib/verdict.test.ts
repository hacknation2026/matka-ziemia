import { classifyDrought } from "./verdict";

const base = {
  spi1: 0,
  spi3: 0,
  spi1Prev: 0,
  spi3Prev: 0,
  sma: 0,
  zNdvi: 0,
  zNdmi: 0,
};

describe("classifyDrought (krok 8)", () => {
  it("kaskada klas", () => {
    expect(classifyDrought(base).class).toBe("brak_suszy");
    expect(classifyDrought({ ...base, spi3: -1.2 }).class).toBe("obserwacja");
    expect(classifyDrought({ ...base, spi1: -2.1 }).class).toBe("obserwacja");
    expect(classifyDrought({ ...base, spi3: -1.2, sma: -1.5 }).class).toBe(
      "ostrzezenie",
    );
    expect(
      classifyDrought({ ...base, spi3: -1.2, sma: -1.5, zNdmi: -1.3 }).class,
    ).toBe("alarm");
  });
  it("Alarm nie wymaga SMA – ale zaznacza rozbieżność", () => {
    const v = classifyDrought({ ...base, spi3: -1.2, sma: 0.3, zNdvi: -1.4 });
    expect(v.class).toBe("alarm");
    expect(v.notes.join(" ")).toMatch(/lokalna przyczyna/);
  });
  it("regeneracja", () => {
    expect(
      classifyDrought({ ...base, spi3Prev: -1.4, zNdvi: -1.2 }).class,
    ).toBe("czesciowa_regeneracja");
    expect(classifyDrought({ ...base, spi3Prev: -1.4 }).class).toBe(
      "calkowita_regeneracja",
    );
  });
  it("brak SMA i satelity ⇒ najwyżej Obserwacja, z notatką", () => {
    const v = classifyDrought({
      ...base,
      spi3: -1.5,
      sma: null,
      zNdvi: null,
      zNdmi: null,
    });
    expect(v.class).toBe("obserwacja");
    expect(v.notes.length).toBe(2);
  });
});
