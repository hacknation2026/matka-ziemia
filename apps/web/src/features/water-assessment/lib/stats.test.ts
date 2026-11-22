import {
  fitGamma,
  gammaCdf,
  lnGamma,
  normInv,
  regularizedGammaP,
  stdDev,
  wilsonInterval,
} from "./stats";

describe("stats", () => {
  it("lnGamma zgadza się z silnią", () => {
    expect(lnGamma(5)).toBeCloseTo(Math.log(24), 10);
    expect(lnGamma(0.5)).toBeCloseTo(Math.log(Math.sqrt(Math.PI)), 10);
  });

  it("P(1, x) = 1 − e^−x (rozkład wykładniczy)", () => {
    for (const x of [0.1, 1, 3, 10]) {
      expect(regularizedGammaP(1, x)).toBeCloseTo(1 - Math.exp(-x), 10);
    }
  });

  it("P(a, x) dla wartości tablicowych", () => {
    // P(3, 2) = 1 − e^−2 (1 + 2 + 2) = 0.3233235838
    expect(regularizedGammaP(3, 2)).toBeCloseTo(0.3233235838, 8);
    // P(2.5, 10) = dystrybuanta χ²(5) w 20 = 1 − 0.00125
    expect(regularizedGammaP(2.5, 10)).toBeCloseTo(0.99875, 5);
  });

  it("normInv to odwrotność dystrybuanty normalnej", () => {
    expect(normInv(0.5)).toBeCloseTo(0, 8);
    expect(normInv(0.975)).toBeCloseTo(1.959964, 5);
    expect(normInv(0.0668072)).toBeCloseTo(-1.5, 4);
    expect(normInv(0.001)).toBeCloseTo(-3.090232, 4);
  });

  it("fitGamma odtwarza średnią próby", () => {
    const xs = [12, 30, 45, 51, 60, 22, 80, 35, 41, 27];
    const g = fitGamma(xs)!;
    expect(g.shape * g.scale).toBeCloseTo(40.3, 6);
    expect(gammaCdf(1000, g)).toBeCloseTo(1, 6);
    expect(fitGamma([5, 5, 5])).toBeNull();
  });

  it("stdDev z próby", () => {
    expect(stdDev([2, 4, 4, 4, 5, 5, 7, 9])).toBeCloseTo(2.13809, 4);
  });

  it("wilsonInterval: 4/10 ⇒ ok. 17–69% (przykład z teorii)", () => {
    const w = wilsonInterval(4, 10);
    expect(w.p).toBe(0.4);
    expect(w.low).toBeCloseTo(0.168, 2);
    expect(w.high).toBeCloseTo(0.687, 2);
  });
});
