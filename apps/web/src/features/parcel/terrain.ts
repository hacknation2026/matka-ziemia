// Krok 11a (teoria-wzory.pdf): ukształtowanie terenu z NMT.
// (a) nachylenie i kierunek warstwic, (b) zagłębienia (priority-flood) i miejsce odpływu (D8),
// (c) zasięg piętrzenia na najbliższym rowie. Czysta geometria na siatce w EPSG:2180 –
// wysokości dostarcza wywołujący (GUGiK NMT, zob. terrain-nmt.ts), więc da się to testować.

/** Punkt w EPSG:2180: [wschód, północ] w metrach (kolejność jak w proj4). */
export type EN = [number, number];

/** Działka w EPSG:2180: poligony → pierścienie → punkty. */
export type ParcelEN = EN[][][];

export type TerrainGrid = {
  /** Lewy dolny róg siatki (środek komórki [0,0]). */
  e0: number;
  n0: number;
  step: number;
  nx: number;
  ny: number;
  /** Wysokość komórki i = iy·nx + ix; NaN – brak danych. */
  z: Float64Array;
  /** Czy środek komórki leży na działce. */
  inside: Uint8Array;
};

export type Depression = {
  /** Środek zagłębienia (EPSG:2180). */
  at: EN;
  area_m2: number;
  depth_max_m: number;
  volume_m3: number;
};

export type DamReach = {
  kind: "ditch" | "canal";
  name?: string;
  distance_m: number;
  /** Najniższa wysokość rowu na odcinku przy działce. */
  z_ditch: number;
  /** Udział działki w zasięgu piętrzenia przy Lg = 100 m (kat. III–IV) i 250 m (kat. I–II). */
  share_100: number;
  share_250: number;
};

export type TerrainResult = {
  step_m: number;
  elevation: { min: number; max: number; mean: number };
  slope: {
    median_pct: number;
    /** Udział powierzchni działki ze spadkiem > 6 %. */
    share_over_6: number;
    class: SlopeClass;
  };
  /** Kierunek spadku całej działki (azymut w stopniach, 0 = północ); null – teren płaski. */
  downslope_deg: number | null;
  /** Średnia wysokość działki minus średnia otoczenia (bufor); < 0 – działka w obniżeniu. */
  relative_m: number;
  /** Kandydaci na oczko wodne / miejsce okresowego zatrzymania wody, od największych. */
  depressions: (Omit<Depression, "at"> & {
    lat: number;
    lng: number;
    /** Azymut zagłębienia od środka działki. */
    side_deg: number;
  })[];
  /** Miejsce, którym najwięcej wody spływa z działki. */
  outflow: {
    lat: number;
    lng: number;
    /** Azymut miejsca odpływu od środka działki. */
    side_deg: number;
    catchment_m2: number;
  } | null;
  dam: DamReach | null;
};

export type SlopeClass = "plaski" | "umiarkowany" | "stok";

// Progi z kroku 11a [P].
export const SLOPE_FLAT_PCT = 2;
export const SLOPE_STEEP_PCT = 6;
export const DEPRESSION_MIN_DEPTH_M = 0.2;
export const DEPRESSION_MIN_AREA_M2 = 100;
export const DAM_HP_M = 0.5; // wysokość piętrzenia hp
export const DAM_DELTA_M = 0.4; // wskaźnik zasięgu piętrzenia Δ
export const DAM_SEARCH_M = 250; // rowy dalej niż największe Lg nie mają znaczenia

// --- siatka ---

function insideRing([x, y]: EN, ring: EN[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

export function insideParcel(p: EN, parcel: ParcelEN): boolean {
  return parcel.some(
    ([outer, ...holes]) =>
      insideRing(p, outer) && !holes.some((h) => insideRing(p, h)),
  );
}

/**
 * Siatka obejmująca działkę z buforem. Krok 5 m (jak w kroku 11a), większy dla dużych działek,
 * żeby liczba punktów nie przekroczyła `maxCells`.
 */
export function buildGrid(
  parcel: ParcelEN,
  { minStep = 5, maxCells = 4000, minBuffer = 40 } = {},
): Omit<TerrainGrid, "z"> {
  const pts = parcel.flat(2);
  const minE = Math.min(...pts.map((p) => p[0]));
  const maxE = Math.max(...pts.map((p) => p[0]));
  const minN = Math.min(...pts.map((p) => p[1]));
  const maxN = Math.max(...pts.map((p) => p[1]));
  let step = minStep;
  for (;;) {
    const buffer = Math.max(minBuffer, 3 * step);
    const nx = Math.ceil((maxE - minE + 2 * buffer) / step) + 1;
    const ny = Math.ceil((maxN - minN + 2 * buffer) / step) + 1;
    if (nx * ny <= maxCells) {
      const e0 = minE - buffer;
      const n0 = minN - buffer;
      const inside = new Uint8Array(nx * ny);
      for (let iy = 0; iy < ny; iy++) {
        for (let ix = 0; ix < nx; ix++) {
          inside[iy * nx + ix] = insideParcel(
            [e0 + ix * step, n0 + iy * step],
            parcel,
          )
            ? 1
            : 0;
        }
      }
      return { e0, n0, step, nx, ny, inside };
    }
    step *= 1.25;
  }
}

export const cellEN = (g: Omit<TerrainGrid, "z">, i: number): EN => [
  g.e0 + (i % g.nx) * g.step,
  g.n0 + Math.floor(i / g.nx) * g.step,
];

// --- (a) nachylenie ---

function median(xs: number[]) {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Spadek komórki w % z różnic centralnych; NaN na brzegu siatki albo przy braku danych. */
export function slopeAt(g: TerrainGrid, i: number): number {
  const ix = i % g.nx;
  const iy = Math.floor(i / g.nx);
  if (ix === 0 || iy === 0 || ix === g.nx - 1 || iy === g.ny - 1) return NaN;
  const dzdx = (g.z[i + 1] - g.z[i - 1]) / (2 * g.step);
  const dzdy = (g.z[i + g.nx] - g.z[i - g.nx]) / (2 * g.step);
  return 100 * Math.hypot(dzdx, dzdy);
}

/** Azymut (0 = N, 90 = E) wektora [dE, dN]. */
export const azimuth = (dE: number, dN: number) =>
  ((Math.atan2(dE, dN) * 180) / Math.PI + 360) % 360;

// Płaszczyzna z = a·e + b·n + c dopasowana do działki – ogólny kierunek spadku.
function planeGradient(g: TerrainGrid, cells: number[]): [number, number] {
  let se = 0,
    sn = 0,
    sz = 0;
  for (const i of cells) {
    const [e, n] = cellEN(g, i);
    se += e;
    sn += n;
    sz += g.z[i];
  }
  const k = cells.length;
  const me = se / k,
    mn = sn / k,
    mz = sz / k;
  let ee = 0,
    nn = 0,
    en = 0,
    ez = 0,
    nz = 0;
  for (const i of cells) {
    const [e, n] = cellEN(g, i);
    const de = e - me,
      dn = n - mn,
      dz = g.z[i] - mz;
    ee += de * de;
    nn += dn * dn;
    en += de * dn;
    ez += de * dz;
    nz += dn * dz;
  }
  const det = ee * nn - en * en;
  if (Math.abs(det) < 1e-9) return [0, 0];
  return [(ez * nn - nz * en) / det, (nz * ee - ez * en) / det];
}

// --- (b) zagłębienia i odpływ ---

class MinHeap {
  private a: [number, number][] = [];
  get size() {
    return this.a.length;
  }
  push(v: [number, number]) {
    const a = this.a;
    a.push(v);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p][0] <= a[i][0]) break;
      [a[p], a[i]] = [a[i], a[p]];
      i = p;
    }
  }
  pop(): [number, number] {
    const a = this.a;
    const top = a[0];
    const last = a.pop()!;
    if (a.length) {
      a[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1,
          r = l + 1;
        let m = i;
        if (l < a.length && a[l][0] < a[m][0]) m = l;
        if (r < a.length && a[r][0] < a[m][0]) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

const NEIGHBORS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
] as const;

/**
 * Priority-flood (Barnes i in. 2014): wypełnia bezodpływowe zagłębienia od brzegu siatki.
 * `epsilon` > 0 nadaje płaskim wypełnieniom minimalny spadek, żeby D8 miało kierunek.
 */
export function priorityFlood(g: TerrainGrid, epsilon = 0): Float64Array {
  const { nx, ny } = g;
  const filled = Float64Array.from(g.z);
  const done = new Uint8Array(nx * ny);
  const heap = new MinHeap();
  for (let i = 0; i < nx * ny; i++) {
    const ix = i % nx,
      iy = Math.floor(i / nx);
    if (ix === 0 || iy === 0 || ix === nx - 1 || iy === ny - 1) {
      done[i] = 1;
      heap.push([filled[i], i]);
    }
  }
  while (heap.size) {
    const [h, i] = heap.pop();
    const ix = i % nx,
      iy = Math.floor(i / nx);
    for (const [dx, dy] of NEIGHBORS) {
      const jx = ix + dx,
        jy = iy + dy;
      if (jx < 0 || jy < 0 || jx >= nx || jy >= ny) continue;
      const j = jy * nx + jx;
      if (done[j]) continue;
      done[j] = 1;
      filled[j] = Math.max(filled[j], h + epsilon);
      heap.push([filled[j], j]);
    }
  }
  return filled;
}

/** Zagłębienia na działce spełniające progi kroku 11a(b), od największej objętości. */
export function findDepressions(g: TerrainGrid): Depression[] {
  const filled = priorityFlood(g);
  const cellA = g.step * g.step;
  const seen = new Uint8Array(g.z.length);
  const out: Depression[] = [];
  const isDep = (i: number) => g.inside[i] && filled[i] - g.z[i] > 0.01;
  for (let s = 0; s < g.z.length; s++) {
    if (seen[s] || !isDep(s)) continue;
    // składowa spójna (4-sąsiedztwo) komórek zagłębienia na działce
    const stack = [s];
    seen[s] = 1;
    let area = 0,
      vol = 0,
      gmax = 0,
      se = 0,
      sn = 0;
    while (stack.length) {
      const i = stack.pop()!;
      const d = filled[i] - g.z[i];
      area += cellA;
      vol += d * cellA;
      gmax = Math.max(gmax, d);
      const [e, n] = cellEN(g, i);
      se += e * d;
      sn += n * d;
      const ix = i % g.nx;
      for (const j of [
        ix + 1 < g.nx ? i + 1 : -1,
        ix > 0 ? i - 1 : -1,
        i + g.nx,
        i - g.nx,
      ]) {
        if (j >= 0 && j < g.z.length && !seen[j] && isDep(j)) {
          seen[j] = 1;
          stack.push(j);
        }
      }
    }
    if (gmax >= DEPRESSION_MIN_DEPTH_M && area >= DEPRESSION_MIN_AREA_M2) {
      out.push({
        at: [se / (vol / cellA), sn / (vol / cellA)],
        area_m2: Math.round(area),
        depth_max_m: Math.round(gmax * 100) / 100,
        volume_m3: Math.round(vol),
      });
    }
  }
  return out.sort((a, b) => b.volume_m3 - a.volume_m3);
}

/**
 * D8 na wypełnionej powierzchni: komórka działki, z której woda przechodzi poza działkę
 * z największą akumulacją spływu. Zwraca indeks komórki i powierzchnię zlewni [m²].
 */
export function findOutflow(
  g: TerrainGrid,
): { cell: number; catchment_m2: number } | null {
  const { nx, ny } = g;
  const filled = priorityFlood(g, 1e-4);
  const n = nx * ny;
  const receiver = new Int32Array(n).fill(-1);
  for (let i = 0; i < n; i++) {
    const ix = i % nx,
      iy = Math.floor(i / nx);
    let best = 0;
    for (const [dx, dy] of NEIGHBORS) {
      const jx = ix + dx,
        jy = iy + dy;
      if (jx < 0 || jy < 0 || jx >= nx || jy >= ny) continue;
      const j = jy * nx + jx;
      const drop = (filled[i] - filled[j]) / Math.hypot(dx, dy);
      if (drop > best) {
        best = drop;
        receiver[i] = j;
      }
    }
  }
  const order = Array.from({ length: n }, (_, i) => i).sort(
    (a, b) => filled[b] - filled[a],
  );
  const acc = new Float64Array(n).fill(1);
  for (const i of order) if (receiver[i] >= 0) acc[receiver[i]] += acc[i];
  let cell = -1;
  for (let i = 0; i < n; i++) {
    if (!g.inside[i]) continue;
    const r = receiver[i];
    const leaves = r < 0 || !g.inside[r];
    if (leaves && (cell < 0 || acc[i] > acc[cell])) cell = i;
  }
  return cell < 0
    ? null
    : { cell, catchment_m2: Math.round(acc[cell] * g.step * g.step) };
}

// --- (c) zasięg piętrzenia ---

function pointSegment([px, py]: EN, [ax, ay]: EN, [bx, by]: EN): number {
  const dx = bx - ax,
    dy = by - ay;
  const len2 = dx * dx + dy * dy;
  const t = len2
    ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2))
    : 0;
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function distanceToLine(p: EN, line: EN[]): number {
  if (line.length === 1)
    return Math.hypot(p[0] - line[0][0], p[1] - line[0][1]);
  let best = Infinity;
  for (let i = 0; i + 1 < line.length; i++) {
    best = Math.min(best, pointSegment(p, line[i], line[i + 1]));
  }
  return best;
}

/**
 * Udział działki w zasięgu piętrzenia: komórka z – z_rów ≤ hp + Δ i odległość od rowu ≤ Lg.
 * Shortcut: nie wyłączamy komórek za działem wodnym (dopisek do kroku 11a(c)).
 */
export function damShares(
  g: TerrainGrid,
  ditch: EN[],
  zDitch: number,
): { share_100: number; share_250: number } {
  let total = 0,
    in100 = 0,
    in250 = 0;
  for (let i = 0; i < g.z.length; i++) {
    if (!g.inside[i] || Number.isNaN(g.z[i])) continue;
    total++;
    if (g.z[i] - zDitch > DAM_HP_M + DAM_DELTA_M) continue;
    const d = distanceToLine(cellEN(g, i), ditch);
    if (d <= 250) in250++;
    if (d <= 100) in100++;
  }
  const r = (x: number) => (total ? Math.round((x / total) * 100) / 100 : 0);
  return { share_100: r(in100), share_250: r(in250) };
}

// --- całość ---

export function slopeClass(medianPct: number, shareOver6: number): SlopeClass {
  if (medianPct > SLOPE_STEEP_PCT || shareOver6 >= 0.5) return "stok";
  if (medianPct >= SLOPE_FLAT_PCT) return "umiarkowany";
  return "plaski";
}

/**
 * Analiza siatki. `toLatLng` zamienia EPSG:2180 na WGS84 (dla pozycji na mapie);
 * `dam` – najbliższy rów z wysokościami (albo null, gdy brak rowu w zasięgu).
 */
export function analyzeTerrain(
  g: TerrainGrid,
  toLatLng: (p: EN) => [number, number],
  dam: {
    kind: "ditch" | "canal";
    name?: string;
    distance_m: number;
    line: EN[];
    z: number;
  } | null,
): TerrainResult {
  const inside: number[] = [];
  const around: number[] = [];
  for (let i = 0; i < g.z.length; i++) {
    if (Number.isNaN(g.z[i])) continue;
    (g.inside[i] ? inside : around).push(i);
  }
  if (inside.length === 0) throw new Error("Brak wysokości NMT dla działki.");
  const zs = inside.map((i) => g.z[i]);
  const mean = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

  const slopes = inside
    .map((i) => slopeAt(g, i))
    .filter((s) => !Number.isNaN(s));
  const medianPct = slopes.length ? median(slopes) : 0;
  const shareOver6 = slopes.length
    ? slopes.filter((s) => s > SLOPE_STEEP_PCT).length / slopes.length
    : 0;

  const [a, b] = planeGradient(g, inside);
  const planePct = 100 * Math.hypot(a, b);
  const downslope = planePct >= 0.5 ? azimuth(-a, -b) : null;

  const center: EN = [
    mean(inside.map((i) => cellEN(g, i)[0])),
    mean(inside.map((i) => cellEN(g, i)[1])),
  ];
  const out = findOutflow(g);
  const round = (x: number, d = 1) => Math.round(x * 10 ** d) / 10 ** d;

  return {
    step_m: round(g.step),
    elevation: {
      min: round(Math.min(...zs)),
      max: round(Math.max(...zs)),
      mean: round(mean(zs)),
    },
    slope: {
      median_pct: round(medianPct),
      share_over_6: round(shareOver6, 2),
      class: slopeClass(medianPct, shareOver6),
    },
    downslope_deg: downslope === null ? null : Math.round(downslope),
    relative_m: around.length
      ? round(mean(zs) - mean(around.map((i) => g.z[i])), 2)
      : 0,
    depressions: findDepressions(g)
      .slice(0, 3)
      .map(({ at, ...d }) => {
        const [lat, lng] = toLatLng(at);
        const side_deg = Math.round(
          azimuth(at[0] - center[0], at[1] - center[1]),
        );
        return { ...d, lat, lng, side_deg };
      }),
    outflow:
      out && medianPct >= SLOPE_FLAT_PCT / 2
        ? (() => {
            const p = cellEN(g, out.cell);
            const [lat, lng] = toLatLng(p);
            return {
              lat,
              lng,
              side_deg: Math.round(azimuth(p[0] - center[0], p[1] - center[1])),
              catchment_m2: out.catchment_m2,
            };
          })()
        : null,
    dam: dam
      ? {
          kind: dam.kind,
          name: dam.name,
          distance_m: Math.round(dam.distance_m),
          z_ditch: round(dam.z, 2),
          ...damShares(g, dam.line, dam.z),
        }
      : null,
  };
}

const DIRS = [
  "północ",
  "północny wschód",
  "wschód",
  "południowy wschód",
  "południe",
  "południowy zachód",
  "zachód",
  "północny zachód",
];
/** Azymut → kierunek po polsku (8 stron świata). */
export const directionPl = (deg: number) => DIRS[Math.round(deg / 45) % 8];
/** Kierunek warstwic (oś prostopadła do spadku), np. „wschód–zachód”. */
export function contourAxisPl(downslopeDeg: number): string {
  const axis = (downslopeDeg + 90) % 180; // 0–180
  const AXES = [
    "północ–południe",
    "północny wschód–południowy zachód",
    "wschód–zachód",
    "północny zachód–południowy wschód",
  ];
  return AXES[Math.round(axis / 45) % 4];
}

const SIDES = [
  "północnej",
  "północno-wschodniej",
  "wschodniej",
  "południowo-wschodniej",
  "południowej",
  "południowo-zachodniej",
  "zachodniej",
  "północno-zachodniej",
];
/** Azymut → przymiotnik do „w … części działki”, np. „północno-wschodniej”. */
export const sidePl = (deg: number) => SIDES[Math.round(deg / 45) % 8];
