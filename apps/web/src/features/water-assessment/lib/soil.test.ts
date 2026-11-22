jest.mock("geotiff", () => ({ fromArrayBuffer: jest.fn() }));

import type { Poly } from "./geometry";
import { countInParcel, dominantCode, type Raster } from "./soil";

// Raster 4×4 pikseli po 5 m, lewy górny róg (0, 20): wiersz 0 to północ.
function raster(values: number[]): Raster {
  return {
    values,
    width: 4,
    height: 4,
    center: (c, r) => [c * 5 + 2.5, 20 - (r * 5 + 2.5)],
  };
}

const square = (x0: number, y0: number, x1: number, y1: number): Poly => [
  [
    [x0, y0],
    [x1, y0],
    [x1, y1],
    [x0, y1],
    [x0, y0],
  ],
];

describe("dominantCode", () => {
  it("wybiera najczęstszą glebę rolną", () => {
    expect(
      dominantCode(
        new Map([
          [2, 6],
          [3, 4],
        ]),
      ),
    ).toBe(2);
  });

  it("gleba rolna wygrywa z drogą, jeśli pokrywa ≥ 25% działki", () => {
    expect(
      dominantCode(
        new Map([
          [14, 7],
          [3, 3],
        ]),
      ),
    ).toBe(3);
  });

  it("las na niemal całej działce ⇒ kod lasu", () => {
    expect(
      dominantCode(
        new Map([
          [11, 9],
          [2, 1],
        ]),
      ),
    ).toBe(11);
  });

  it("pomija brak danych (0)", () => {
    expect(
      dominantCode(
        new Map([
          [0, 10],
          [4, 1],
        ]),
      ),
    ).toBe(4);
    expect(dominantCode(new Map([[0, 10]]))).toBeNull();
  });
});

describe("countInParcel", () => {
  // północna połowa (wiersze 0–1) = kat. II, południowa = kat. IV
  const r = raster([2, 2, 2, 2, 2, 2, 2, 2, 4, 4, 4, 4, 4, 4, 4, 4]);

  it("liczy tylko piksele, których środek leży w działce", () => {
    const counts = countInParcel(r, [square(0, 10, 20, 20)], [10, 15]);
    expect(Object.fromEntries(counts)).toEqual({ 2: 8 });
    const all = countInParcel(r, [square(0, 0, 20, 20)], [10, 10]);
    expect(Object.fromEntries(all)).toEqual({ 2: 8, 4: 8 });
  });

  it("uwzględnia otwory w działce", () => {
    const withHole: Poly = [...square(0, 0, 20, 20), square(0, 0, 20, 10)[0]];
    expect(Object.fromEntries(countInParcel(r, [withHole], [10, 15]))).toEqual({
      2: 8,
    });
  });

  it("działka mniejsza od piksela ⇒ piksel najbliższy centroidowi", () => {
    const tiny = square(1, 1, 2, 2);
    expect(Object.fromEntries(countInParcel(r, [tiny], [1.5, 1.5]))).toEqual({
      4: 1,
    });
  });
});
