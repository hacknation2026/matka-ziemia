import { parseLayerQuery } from "./parse";

describe("parseLayerQuery", () => {
  it("przepuszcza poprawne współrzędne i bbox", () => {
    expect(
      parseLayerQuery({
        centroid: { lat: 52.17, lon: 21.59 },
        bbox_4326: [21.58, 52.16, 21.6, 52.18],
      }),
    ).toEqual({ lat: 52.17, lon: 21.59, bbox: [21.58, 52.16, 21.6, 52.18] });
  });

  it.each([
    [undefined],
    [{}],
    [{ centroid: { lat: null, lon: 21 } }],
    [{ centroid: { lat: "52&daily=x", lon: 21 } }],
    [{ centroid: { lat: 999, lon: 21 } }],
    [{ centroid: { lat: 52, lon: Number.NaN } }],
  ])("odrzuca brak lub złe współrzędne: %j", (body) => {
    expect(typeof parseLayerQuery(body)).toBe("string");
  });

  it("zły bbox zastępuje prostokątem wokół punktu", () => {
    const q = parseLayerQuery({
      centroid: { lat: 52, lon: 21 },
      bbox_4326: [22, 52, 21, 53],
    });
    expect(typeof q !== "string" && q.bbox).toEqual([
      20.99, 51.99, 21.01, 52.01,
    ]);
  });
});
