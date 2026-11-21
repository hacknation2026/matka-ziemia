import { parseParcel } from "./parcel";

// Prawdziwa odpowiedź /apidzialki?id=141201_1.0001.6509 (Mińsk Mazowiecki).
const ring = [
  [677047.4, 481558.91],
  [677082.74, 481626.02],
  [677076.78, 481627.23],
  [677009.54, 481577.8],
  [677047.4, 481558.91],
];

describe("parseParcel", () => {
  it("przelicza Polygon z EPSG:2180 na [lat, lng]", () => {
    const [[outer]] = parseParcel(
      JSON.stringify({ type: "Polygon", coordinates: ring }),
    );
    expect(outer).toHaveLength(5);
    expect(outer[0][0]).toBeCloseTo(52.18, 1);
    expect(outer[0][1]).toBeCloseTo(21.59, 1);
  });

  it("dokleja otwory do właściwej części MultiPolygonu", () => {
    const parcel = parseParcel(
      JSON.stringify({
        type: "MultiPolygon",
        coordinates: [ring, ring],
        holes: [[], [ring]],
      }),
    );
    expect(parcel.map((p) => p.length)).toEqual([1, 2]);
  });

  it.each([
    "nie json",
    "{}",
    JSON.stringify({ type: "Polygon", coordinates: [[1, 2]] }),
    JSON.stringify({ type: "Polygon", coordinates: [...ring, ["a", 1]] }),
  ])("odrzuca niepoprawne dane: %s", (input) => {
    expect(() => parseParcel(input)).toThrow();
  });
});
