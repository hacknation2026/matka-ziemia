import {
  distanceToParcel,
  nearestWaters,
  parseOverpass,
  waterKind,
  type ParcelRings,
} from "./water";

// Kwadrat ~111 m × ~68 m w okolicach Warszawy (52°N): 0.001° szer. × 0.001° dł.
const LAT = 52.2;
const LON = 21.0;
const square: ParcelRings = [
  [
    [
      [LAT, LON],
      [LAT, LON + 0.001],
      [LAT + 0.001, LON + 0.001],
      [LAT + 0.001, LON],
      [LAT, LON],
    ],
  ],
];

describe("distanceToParcel", () => {
  it("liczy odległość od krawędzi, nie od środka", () => {
    // linia równoległa do wschodniej krawędzi, 0.001° dalej (~68 m)
    const d = distanceToParcel(square, [
      [LAT - 0.01, LON + 0.002],
      [LAT + 0.01, LON + 0.002],
    ]);
    expect(d).toBeGreaterThan(65);
    expect(d).toBeLessThan(71);
  });

  it("zwraca 0, gdy ciek przecina działkę", () => {
    expect(
      distanceToParcel(square, [
        [LAT + 0.0005, LON - 0.01],
        [LAT + 0.0005, LON + 0.01],
      ]),
    ).toBe(0);
  });

  it("zwraca 0, gdy ciek zaczyna się w środku działki", () => {
    expect(
      distanceToParcel(square, [
        [LAT + 0.0005, LON + 0.0005],
        [LAT + 0.0006, LON + 0.0006],
      ]),
    ).toBe(0);
  });
});

describe("nearestWaters", () => {
  it("wybiera najbliższy obiekt każdego rodzaju i pomija dalsze niż promień", () => {
    const far = 0.1; // ~7 km na wschód
    const r = nearestWaters(square, [
      {
        kind: "river",
        name: "Daleka",
        line: [
          [LAT, LON + 0.01],
          [LAT + 0.001, LON + 0.01],
        ],
      },
      {
        kind: "river",
        name: "Bliska",
        line: [
          [LAT, LON + 0.002],
          [LAT + 0.001, LON + 0.002],
        ],
      },
      {
        kind: "ditch",
        line: [
          [LAT, LON + far],
          [LAT + 0.001, LON + far],
        ],
      },
    ]);
    expect(r.nearest.river?.name).toBe("Bliska");
    expect(r.nearest.ditch).toBeNull();
    expect(r.nearest.lake).toBeNull();
  });
});

describe("parseOverpass", () => {
  it("mapuje tagi OSM i pomija obiekty bez geometrii", () => {
    expect(waterKind({ waterway: "drain" })).toBe("ditch");
    expect(waterKind({ natural: "water" })).toBe("lake");
    expect(waterKind({ highway: "road" })).toBeNull();
    const f = parseOverpass({
      elements: [
        {
          type: "way",
          tags: { waterway: "river", name: "Wisła" },
          geometry: [{ lat: 1, lon: 2 }],
        },
        { type: "way", tags: { waterway: "river" } },
        {
          type: "way",
          tags: { building: "yes" },
          geometry: [{ lat: 1, lon: 2 }],
        },
      ],
    });
    expect(f).toEqual([{ kind: "river", name: "Wisła", line: [[1, 2]] }]);
  });
});
