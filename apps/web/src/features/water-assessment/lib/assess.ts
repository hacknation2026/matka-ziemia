// Etap I – ocena sytuacji wodnej działki (kroki 0–9 z docs/teoria-wzory.pdf).
// Każdy krok korzysta z wyników poprzednich; brak danych jest komunikowany wprost (pole `missing`).

import { parseParcel } from "@/features/maps/lib/parcel";
import { getParcelMeta } from "@/features/parcel/ParcelCentroid";
import { getParcelById, type ParcelGeometry } from "@/features/parcel/uldk";
import {
  consecutiveStressDays,
  runIndex,
  runSeason,
  type SeasonRun,
  smi10,
  type SoilForBalance,
} from "./balance";
import { type CropParams, findCrop } from "./crops";
import { fromDay, toDay } from "./dates";
import { cropStageAt } from "./etc";
import { computeKbw, type KbwResult } from "./kbw";
import { KBW_THRESHOLDS_SOURCE } from "./kbwThresholds";
import { type DailySeries, fetchDailyWeather, indexOf } from "./meteo";
import { fetchVegetationIndices, type VegetationResult } from "./sentinel";
import { fetchIungSoil, type SoilCoverage } from "./soil";
import { type DataSource, DataSourceError } from "./sources";
import { analysisPeriods, REFERENCE_YEARS } from "./reference";
import { computeSpi, SPI_PERIODS, type SpiValue } from "./spi";
import {
  computeSusceptibility,
  type SusceptibilityResult,
} from "./susceptibility";
import { type SoilInfo, depletionFraction, soilFromIungCode } from "./taw";
import { classifyDrought, computeSma, type Verdict } from "./verdict";

export type AssessmentInput = {
  parcelId: string;
  crop: string;
  /** YYYY-MM-DD */
  date: string;
};

export type Deps = {
  getParcel: (id: string) => Promise<ParcelGeometry>;
  fetchWeather: typeof fetchDailyWeather;
  fetchSoil: typeof fetchIungSoil;
  fetchVegetation: typeof fetchVegetationIndices;
};

const defaultDeps: Deps = {
  getParcel: getParcelById,
  fetchWeather: fetchDailyWeather,
  fetchSoil: fetchIungSoil,
  fetchVegetation: fetchVegetationIndices,
};

export class AssessmentInputError extends Error {}

export type WaterAssessment = {
  parcel: {
    id: string;
    centroid: { lat: number; lon: number };
    bbox_4326: [number, number, number, number];
    areaHa: number;
  };
  inputs: {
    crop: { id: string; label: string; faoCrop: string };
    analysisDate: string;
    computedAt: string;
  };
  soil: SoilInfo | null;
  /** Udział kategorii gleb IUNG w obrysie działki (krok 5). */
  soilCoverage: SoilCoverage | null;
  steps: {
    /** Krok 1 */
    et0: { dayMm: number; last10DaysMm: number; last30DaysMm: number } | null;
    /** Krok 2 */
    kbw: KbwResult | null;
    /** Krok 3 */
    spi: {
      spi1: SpiValue | null;
      spi3: SpiValue | null;
      spi1MonthAgo: SpiValue | null;
      spi3MonthAgo: SpiValue | null;
      referencePeriod: string;
    } | null;
    /** Krok 4 */
    cropDemand: {
      phase: string;
      kc: number;
      et0Mm: number;
      etcMm: number;
    } | null;
    /** Kroki 5–6 */
    soilWater: {
      zrM: number;
      p: number;
      tawMm: number;
      rawMm: number;
      depletionMm: number;
      /** Zakres D_r dla granic przedziału WOD (niepewność mapy gleb, krok 14). */
      depletionRangeMm: [number, number];
      ks: number;
      smi: number;
      stressDaysInRow: number;
      stressDaysThisSeason: number;
      runoffSeasonMm: number;
    } | null;
    /** Krok 7 */
    vegetation: VegetationResult | null;
    /** Krok 8 */
    verdict: Verdict & { sma: number | null };
    /** Krok 9 */
    susceptibility: SusceptibilityResult | null;
  };
  sources: DataSource[];
  missing: string[];
  limitations: string[];
  timingMs: number;
};

const r1 = (x: number) => Math.round(x * 10) / 10;
const r2 = (x: number) => Math.round(x * 100) / 100;

function areaHa(geom: ParcelGeometry): number {
  const ringArea = (ring: [number, number][]) => {
    let s = 0;
    for (let i = 0; i + 1 < ring.length; i++) {
      s += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
    }
    return Math.abs(s) / 2;
  };
  const polys =
    geom.type === "Polygon"
      ? [[geom.coordinates, ...(geom.holes ?? [])]]
      : geom.coordinates.map((o, i) => [o, ...(geom.holes?.[i] ?? [])]);
  let a = 0;
  for (const [outer, ...holes] of polys) {
    a += ringArea(outer) - holes.reduce((s, h) => s + ringArea(h), 0);
  }
  return Math.round(a / 100) / 100;
}

const errMsg = (e: unknown) =>
  e instanceof DataSourceError
    ? `${e.source}: ${e.message}`
    : e instanceof Error
      ? e.message
      : String(e);

function climatologyRuns(
  series: DailySeries,
  crop: CropParams,
  soil: SoilForBalance,
  [s0, s1]: [number, number],
): Map<number, SeasonRun> {
  const runs = new Map<number, SeasonRun>();
  for (let y = s0; y <= s1; y++) {
    const run = runSeason(series, y, crop, soil);
    if (run) runs.set(y, run);
  }
  return runs;
}

export async function assessWaterSituation(
  input: AssessmentInput,
  deps: Deps = defaultDeps,
): Promise<WaterAssessment> {
  const t0 = Date.now();
  const crop = findCrop(input.crop);
  if (!crop) throw new AssessmentInputError(`Nieznana uprawa: ${input.crop}`);
  let day: number;
  try {
    day = toDay(input.date);
  } catch {
    throw new AssessmentInputError(`Niepoprawna data: ${input.date}`);
  }

  const periods = analysisPeriods(day);
  const missing: string[] = [];
  const limitations: string[] = [];
  const sources: DataSource[] = [];

  // Krok 0 – działka
  const geom = await deps.getParcel(input.parcelId);
  const { centroid, bbox_4326 } = getParcelMeta(
    parseParcel(JSON.stringify(geom)),
  );
  sources.push({
    name: "ULDK GUGiK – geometria działki ewidencyjnej (EPSG:2180)",
    url: "https://uldk.gugik.gov.pl/",
    retrievedAt: new Date().toISOString(),
  });
  sources.push({ ...KBW_THRESHOLDS_SOURCE });

  const [weatherR, soilR, vegR] = await Promise.allSettled([
    deps.fetchWeather(
      centroid.lat,
      centroid.lon,
      fromDay(periods.dataStart),
      input.date,
    ),
    deps.fetchSoil(geom, centroid),
    deps.fetchVegetation(geom, bbox_4326, day, crop),
  ]);

  // Gleba (krok 5 – dane)
  let soil: SoilInfo | null = null;
  let soilCoverage: SoilCoverage | null = null;
  if (soilR.status === "fulfilled") {
    sources.push(soilR.value.source);
    soilCoverage = soilR.value.coverage;
    soil = soilFromIungCode(soilR.value.code);
    if (soil.kind === "organic") {
      missing.push(
        "Gleba organiczna (kod 5) – zapas wody zależy od poziomu wody gruntowej; bilansu gleby i SMA nie liczymy (zakres retencji użytecznej: 55–395 mm dla torfów, 35–145 mm dla gleb murszowych).",
      );
    } else if (soil.kind === "non_agricultural") {
      missing.push(
        `Mapa IUNG wskazuje na większości działki użytek nierolny (${soil.landUse}) – ocena gleby niemożliwa; sprawdź, czy działka jest użytkiem rolnym.`,
      );
    } else if (soil.kind === "unknown") {
      missing.push(
        "Brak kategorii gleby IUNG w obrysie działki – bilans gleby nie jest liczony, ocena opiera się tylko na KBW i SPI.",
      );
    }
  } else {
    missing.push(
      `Brak danych glebowych (${errMsg(soilR.reason)}) – bilans gleby nie jest liczony.`,
    );
  }
  const mineral = soil?.kind === "mineral" ? soil : null;

  // Krok 7 – satelita
  let vegetation: VegetationResult | null = null;
  if (vegR.status === "fulfilled") {
    vegetation = vegR.value;
    sources.push(vegetation.source);
    if (!vegetation.current) missing.push(vegetation.notes[0]);
  } else {
    missing.push(`Brak danych satelitarnych (${errMsg(vegR.reason)}).`);
  }

  const result: WaterAssessment = {
    parcel: { id: input.parcelId, centroid, bbox_4326, areaHa: areaHa(geom) },
    inputs: {
      crop: { id: crop.id, label: crop.label, faoCrop: crop.faoCrop },
      analysisDate: input.date,
      computedAt: new Date().toISOString(),
    },
    soil,
    soilCoverage,
    steps: {
      et0: null,
      kbw: null,
      spi: null,
      cropDemand: null,
      soilWater: null,
      vegetation,
      verdict: { ...classifyDrought(emptyVerdictInput()), sma: null },
      susceptibility: null,
    },
    sources,
    missing,
    limitations,
    timingMs: 0,
  };

  if (weatherR.status === "rejected") {
    missing.unshift(
      `Brak danych meteorologicznych (${errMsg(weatherR.reason)}) – nie można ocenić bilansu, SPI ani podatności.`,
    );
    result.timingMs = Date.now() - t0;
    return withLimitations(result, crop);
  }

  const { series, sources: meteoSources } = weatherR.value;
  sources.push(...meteoSources);
  if (series.filledFromForecast > 0) {
    limitations.push(
      `Ostatnie ${series.filledFromForecast} dni opadu i ET0 pochodzą z bieżącej analizy modelu (ERA5 publikowane z ok. 5-dniowym opóźnieniem).`,
    );
  }
  if (series.gapDays > 0) {
    limitations.push(
      `${series.gapDays} dni bez danych meteo – przyjęto opad 0 mm.`,
    );
  }
  const iDay = indexOf(series, day);

  // Krok 1 – ET0
  result.steps.et0 = {
    dayMm: r1(series.et0[iDay]),
    last10DaysMm: r1(sumEt0(series, day - 9, day)),
    last30DaysMm: r1(sumEt0(series, day - 29, day)),
  };

  // Krok 2 – KBW
  result.steps.kbw = computeKbw(
    series,
    day,
    crop.kbwGroup,
    mineral?.category ?? null,
  );

  // Krok 3 – SPI
  const ref = periods.spiRefYears;
  const spi1 = computeSpi(series, day, SPI_PERIODS.spi1, ref);
  const spi3 = computeSpi(series, day, SPI_PERIODS.spi3, ref);
  const spi1MonthAgo = computeSpi(series, day - 30, SPI_PERIODS.spi1, ref);
  const spi3MonthAgo = computeSpi(series, day - 30, SPI_PERIODS.spi3, ref);
  result.steps.spi = {
    spi1,
    spi3,
    spi1MonthAgo,
    spi3MonthAgo,
    referencePeriod: `${ref[0]}–${ref[1]}`,
  };

  // Krok 4 – ETc
  const stage = cropStageAt(crop, day);
  const et0Day = series.et0[iDay];
  result.steps.cropDemand = {
    phase: stage.phase,
    kc: r2(stage.kc),
    et0Mm: r1(et0Day),
    etcMm: r1(stage.kc * et0Day),
  };

  // Kroki 5–6 – wiadro i bilans
  let sma: number | null = null;
  let climatology = new Map<number, SeasonRun>();
  if (mineral) {
    const soilBal: SoilForBalance = {
      tawKat: mineral.taw.mid,
      cnGroup: mineral.cnGroup,
    };
    const seasonYear = periods.currentSeason;
    const run = runSeason(series, seasonYear, crop, soilBal, day);
    const runMin = runSeason(
      series,
      seasonYear,
      crop,
      { ...soilBal, tawKat: mineral.taw.min },
      day,
    );
    const runMax = runSeason(
      series,
      seasonYear,
      crop,
      { ...soilBal, tawKat: mineral.taw.max },
      day,
    );
    if (run && runMin && runMax) {
      const k = runIndex(run, day);
      const last = (r: SeasonRun) => r.dr[runIndex(r, day)];
      let stressSeason = 0;
      let runoff = 0;
      for (let j = 0; j <= k; j++) {
        if (run.ks[j] < 1) stressSeason++;
        runoff += run.runoff[j];
      }
      const drs = [last(runMin), last(run), last(runMax)];
      result.steps.soilWater = {
        zrM: r2(stage.zr),
        p: r2(depletionFraction(crop.p, run.etc[k])),
        tawMm: r1(run.taw[k]),
        rawMm: r1(run.raw[k]),
        depletionMm: r1(run.dr[k]),
        depletionRangeMm: [r1(Math.min(...drs)), r1(Math.max(...drs))],
        ks: r2(run.ks[k]),
        smi: r2(run.smi[k]),
        stressDaysInRow: consecutiveStressDays(run, day),
        stressDaysThisSeason: stressSeason,
        runoffSeasonMm: r1(runoff),
      };
      climatology = climatologyRuns(
        series,
        crop,
        soilBal,
        periods.referenceSeasons,
      );
      const smiNow = smi10(run, day);
      sma =
        smiNow !== null
          ? (computeSma(day, smiNow, climatology)?.sma ?? null)
          : null;
      if (sma === null)
        missing.push(
          "Nie udało się policzyć SMA (za krótki przebieg bilansu).",
        );
    }
  }

  // Krok 8 – werdykt
  const useVeg = vegetation?.inCropWindow ?? false;
  const verdict = classifyDrought({
    spi1: spi1?.value ?? null,
    spi3: spi3?.value ?? null,
    spi1Prev: spi1MonthAgo?.value ?? null,
    spi3Prev: spi3MonthAgo?.value ?? null,
    sma,
    zNdvi: useVeg ? (vegetation?.zNdvi ?? null) : null,
    zNdmi: useVeg ? (vegetation?.zNdmi ?? null) : null,
  });
  result.steps.verdict = { ...verdict, sma };

  // Krok 9 – podatność z 10 lat
  result.steps.susceptibility = computeSusceptibility({
    series,
    seasons: periods.referenceSeasons,
    spiRefYears: periods.spiRefYears,
    crop,
    soil: mineral
      ? {
          tawKat: mineral.taw.mid,
          cnGroup: mineral.cnGroup,
          category: mineral.category,
        }
      : null,
    climatology,
  });

  result.timingMs = Date.now() - t0;
  return withLimitations(result, crop);
}

function sumEt0(series: DailySeries, from: number, to: number): number {
  const i0 = Math.max(0, indexOf(series, from));
  const i1 = indexOf(series, to);
  let s = 0;
  for (let i = i0; i <= i1; i++) s += series.et0[i];
  return s;
}

function emptyVerdictInput() {
  return {
    spi1: null,
    spi3: null,
    spi1Prev: null,
    spi3Prev: null,
    sma: null,
    zNdvi: null,
    zNdmi: null,
  };
}

function soilLimitation(c: SoilCoverage | null): string {
  if (!c || c.method === "punkt")
    return "Kategoria gleby z mapy IUNG odczytana w jednym punkcie (środek działki); działka może obejmować kilka gleb.";
  const parts = Object.entries(c.shares)
    .map(
      ([code, s]) =>
        `${SOIL_CODE_LABELS[Number(code)] ?? `kod ${code}`} ${Math.round(s * 100)}%`,
    )
    .join(", ");
  return `Kategoria gleby to kategoria dominująca w obrysie działki (mapa IUNG 5 m): ${parts}. Bilans liczony dla kategorii dominującej.`;
}

const SOIL_CODE_LABELS: Record<number, string> = {
  1: "kat. I",
  2: "kat. II",
  3: "kat. III",
  4: "kat. IV",
  5: "organiczne",
  11: "las",
  12: "wody",
  13: "zabudowa",
  14: "drogi",
};

function withLimitations(
  r: WaterAssessment,
  crop: CropParams,
): WaterAssessment {
  r.limitations.push(
    r.steps.kbw?.etMethod === "iung"
      ? "KBW liczony z ETP wzorem IUNG (Doroszewski, Górski 1995) – zgodnie z progami SMSR, ale z temperatury i usłonecznienia z reanalizy (Open-Meteo, usłonecznienie modelowe), a nie ze stacji IMGW; wartości mogą się różnić od publikowanych przez SMSR."
      : "Progi KBW IUNG ustalono dla wzoru parowania IUNG; liczymy KBW z ET0 FAO-56 (Open-Meteo) – porównanie z progiem jest przybliżone (brak kalibracji a + b·KBW).",
    `Opad i ET0 z siatki reanalizy ~10 km (punkt ${r.parcel.centroid.lat.toFixed(3)}°N ${r.parcel.centroid.lon.toFixed(3)}°E), nie z deszczomierza na działce – lokalne burze mogą być pominięte.`,
    soilLimitation(r.soilCoverage),
    `Kalendarz faz uprawy (${crop.label}: start ${String(crop.seasonStart[1]).padStart(2, "0")}.${String(crop.seasonStart[0]).padStart(2, "0")}, fazy ${crop.stages.join("/")} dni) jest typowy dla Polski, nie zaobserwowany na działce.`,
    "Bilans pomija podsiąk z wód gruntowych (CR = 0) i nawadnianie – na glebach dolinowych przy rowach model może zawyżać suszę.",
    "Metoda SCS-CN nie uwzględnia nachylenia – na stokach spływ jest niedoszacowany.",
    `Niepewność zapasu wody: przedział WOD kategorii gleby (D_r podany jako zakres).`,
    "Werdykt i podatność to wynik modelu z danych publicznych, nie pomiar na działce.",
    `Norma odniesienia (SPI, SMA, podatność) to ${REFERENCE_YEARS} lat poprzedzających analizę (wymóg KOWR: dane z ostatnich 10 lat); WMO zaleca ≥ 30 lat dla SPI – wartości skrajne (SPI ≤ −2) i percentyle SMA są szacowane zgrubnie.`,
  );
  return r;
}
