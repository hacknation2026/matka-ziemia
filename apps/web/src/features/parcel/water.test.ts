import {
  distanceToParcel,
  nearestWaters,
  tilesAround,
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

describe("nearestWaters – nazwy", () => {
  it("bierze nazwę z bliskiego nazwanego obiektu, gdy najbliższy jest bez nazwy", () => {
    const line = (dLon: number): [number, number][] => [
      [LAT, LON + dLon],
      [LAT + 0.001, LON + dLon],
    ];
    const r = nearestWaters(square, [
      { kind: "river", line: line(0.002) }, // brzeg ~68 m, bez nazwy
      { kind: "river", name: "Wisła", line: line(0.005) }, // oś ~270 m
    ]);
    expect(r.nearest.river).toEqual({ name: "Wisła", distance_m: 68 });
  });
});

describe("waterKind", () => {
  it("mapuje klasy OpenMapTiles i pomija resztę", () => {
    expect(waterKind("waterway", "drain")).toBe("ditch");
    expect(waterKind("waterway", "river")).toBe("river");
    expect(waterKind("water", "pond")).toBe("lake");
    expect(waterKind("water", "river")).toBe("river");
    expect(waterKind("water", "ocean")).toBeNull();
    expect(waterKind("waterway", undefined)).toBeNull();
  });
});

describe("tilesAround", () => {
  it("zwraca kafle z14 pokrywające działkę z promieniem 3 km", () => {
    const tiles = tilesAround([21.0, 52.2, 21.001, 52.201]);
    // kafel z14 przy 52°N ma ~1,5 km, więc ~6 km to 5–6 kafli na bok
    const xs = new Set(tiles.map((t) => t.x));
    const ys = new Set(tiles.map((t) => t.y));
    expect(xs.size).toBeGreaterThanOrEqual(5);
    expect(xs.size).toBeLessThanOrEqual(6);
    expect(ys.size).toBeGreaterThanOrEqual(5);
    expect(ys.size).toBeLessThanOrEqual(6);
    // kafel z samą działką: x = floor((21+180)/360 · 2^14) = 9147
    expect(xs.has(9147)).toBe(true);
  });
});
