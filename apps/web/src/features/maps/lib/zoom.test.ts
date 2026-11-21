import { minZoomForCoverage } from "./zoom";

describe("minZoomForCoverage", () => {
  it("kwadrat w kwadratowym widoku: 50% powierzchni to bok × √0.5", () => {
    // przy zoomie z bok = 100·2^z; chcemy (100·2^z / 400)² = 0.5
    const z = minZoomForCoverage({ x: 100, y: 100 }, { x: 400, y: 400 });
    expect(z).toBeCloseTo(Math.log2(4 * Math.SQRT1_2), 5);
  });

  it("wąski prostokąt musi wyjść poza widok, żeby zająć 50%", () => {
    // 200×50 w widoku 400×400: przy zoomie 1 szerokość już wypełnia widok,
    // dalej rośnie tylko wysokość: 100·2^(z-1) / 400 = 0.5 → z = 2
    expect(
      minZoomForCoverage({ x: 200, y: 50 }, { x: 400, y: 400 }),
    ).toBeCloseTo(2, 5);
  });
});
