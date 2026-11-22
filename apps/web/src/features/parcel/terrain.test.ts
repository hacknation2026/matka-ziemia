import {
  analyzeTerrain,
  buildGrid,
  cellEN,
  contourAxisPl,
  damShares,
  directionPl,
  findDepressions,
  findOutflow,
  sidePl,
  slopeClass,
  type EN,
  type ParcelEN,
  type TerrainGrid,
} from "./terrain";

// Kwadrat 100 × 100 m w układzie 2180.
const square: ParcelEN = [
  [
    [
      [1000, 1000],
      [1100, 1000],
      [1100, 1100],
      [1000, 1100],
      [1000, 1000],
    ],
  ],
];

// Siatka z wysokościami z funkcji z(e, n).
function grid(fn: (e: number, n: number) => number): TerrainGrid {
  const g = buildGrid(square);
  const z = new Float64Array(g.nx * g.ny);
  for (let i = 0; i < z.length; i++) z[i] = fn(...cellEN(g, i));
  return { ...g, z };
}
const id = ([e, n]: EN): [number, number] => [n, e];

describe("buildGrid", () => {
  it("siatka 5 m z buforem, środek działki jest na niej", () => {
    const g = buildGrid(square);
    expect(g.step).toBe(5);
    expect(g.e0).toBeLessThan(1000 - 30);
    const inside = Array.from(g.inside).filter(Boolean).length;
    // 100 m / 5 m ⇒ ok. 20 × 20 komórek
    expect(inside).toBeGreaterThan(350);
    expect(inside).toBeLessThan(450);
  });

  it("dla dużej działki zwiększa krok, żeby nie przekroczyć limitu punktów", () => {
    const big: ParcelEN = [
      [
        [
          [0, 0],
          [2000, 0],
          [2000, 2000],
          [0, 2000],
          [0, 0],
        ],
      ],
    ];
    const g = buildGrid(big);
    expect(g.nx * g.ny).toBeLessThanOrEqual(4000);
    expect(g.step).toBeGreaterThan(5);
  });
});

describe("analyzeTerrain – nachylenie", () => {
  it("płaszczyzna opadająca na południe o 4%: spadek, kierunek i klasa", () => {
    const r = analyzeTerrain(
      grid((_e, n) => 100 + 0.04 * (n - 1000)),
      id,
      null,
    );
    expect(r.slope.median_pct).toBeCloseTo(4, 1);
    expect(r.slope.class).toBe("umiarkowany");
    expect(r.downslope_deg).toBe(180);
    expect(directionPl(r.downslope_deg!)).toBe("południe");
    expect(r.elevation.max - r.elevation.min).toBeCloseTo(4, 0);
  });

  it("teren płaski nie ma kierunku spadku ani miejsca odpływu", () => {
    const r = analyzeTerrain(
      grid(() => 100),
      id,
      null,
    );
    expect(r.slope.class).toBe("plaski");
    expect(r.downslope_deg).toBeNull();
    expect(r.outflow).toBeNull();
  });

  it("klasy spadku wg kroku 11a", () => {
    expect(slopeClass(1, 0)).toBe("plaski");
    expect(slopeClass(3, 0.1)).toBe("umiarkowany");
    expect(slopeClass(7, 0.6)).toBe("stok");
    expect(slopeClass(4, 0.5)).toBe("stok");
  });
});

describe("zagłębienia i odpływ", () => {
  it("misa w środku działki to kandydat na oczko", () => {
    // stożek odwrócony: dno 1 m poniżej otoczenia w promieniu 20 m
    const g = grid((e, n) => {
      const d = Math.hypot(e - 1050, n - 1050);
      return 100 - Math.max(0, 1 - d / 20);
    });
    const deps = findDepressions(g);
    expect(deps).toHaveLength(1);
    expect(deps[0].depth_max_m).toBeGreaterThan(0.8);
    expect(deps[0].area_m2).toBeGreaterThan(500);
    expect(deps[0].at[0]).toBeCloseTo(1050, -1);
  });

  it("płytkie lub małe zagłębienia są pomijane", () => {
    const g = grid((e, n) => (Math.hypot(e - 1050, n - 1050) < 4 ? 99.5 : 100));
    expect(findDepressions(g)).toHaveLength(0);
  });

  it("woda opuszcza pochyloną działkę po stronie spadku", () => {
    const g = grid((e) => 100 + 0.05 * (e - 1000)); // opada na zachód
    const out = findOutflow(g)!;
    expect(out).not.toBeNull();
    const [e] = cellEN(g, out.cell);
    expect(e).toBeLessThan(1010);
  });
});

describe("damShares – zasięg piętrzenia", () => {
  it("liczy tylko część działki nisko nad rowem i blisko niego", () => {
    // rów wzdłuż zachodniej granicy na wysokości 100 m; teren rośnie 2 cm/m na wschód
    const g = grid((e) => 100 + 0.02 * (e - 1000));
    const ditch: EN[] = [
      [995, 900],
      [995, 1200],
    ];
    const { share_100, share_250 } = damShares(g, ditch, 100);
    // z – 100 ≤ 0,9 m ⇒ e – 1000 ≤ 45 m ⇒ ok. 45–50% działki
    expect(share_100).toBeGreaterThan(0.4);
    expect(share_100).toBeLessThan(0.55);
    expect(share_250).toBe(share_100);
  });

  it("rów 2 m niżej niż działka nic nie da", () => {
    const g = grid(() => 102);
    expect(damShares(g, [[995, 1000]], 100).share_100).toBe(0);
  });
});

describe("opisy kierunków", () => {
  it("warstwice są prostopadłe do spadku", () => {
    expect(contourAxisPl(180)).toBe("wschód–zachód");
    expect(contourAxisPl(90)).toBe("północ–południe");
    expect(sidePl(45)).toBe("północno-wschodniej");
  });
});
