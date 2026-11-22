import type { Confidence, Signal } from "@/features/dashboard";
import type { WaterAssessment } from "@/features/water-assessment";

// Etap IV (krok 14, teoria-wzory.pdf s. 22): trzy proste sprawdzenia [P].
// 1. zakres glebowy – braki wody dla obu granic przedziału WOD (gotowe w soilWater.depletionRangeMm),
// 2. zgodność źródeł – ile z sygnałów opad / gleba / rośliny wskazuje ten sam stan co werdykt,
// 3. świeżość i kompletność – brak danych liczy się jako niezgodny; gleba organiczna ⇒ najwyżej niska.
// Zdjęcia starsze niż 20 dni odrzuca już API (vegetation.current = null).

const num = (x: number) =>
  x.toLocaleString("pl-PL", { maximumFractionDigits: 2 }).replace("-", "−");

// Werdykt „sucho” to każda klasa z zagrożeniem; brak suszy i pełna regeneracja to „w normie”.
const DRY_VERDICT = new Set([
  "alarm",
  "ostrzezenie",
  "obserwacja",
  "czesciowa_regeneracja",
]);

function signal(
  name: Signal["name"],
  dry: boolean | null,
  verdictDry: boolean,
  text: string,
): Signal {
  return { name, agrees: dry === null ? null : dry === verdictDry, text };
}

export function assessConfidence(a: WaterAssessment): Confidence {
  const { spi, kbw, soilWater: w, vegetation: veg } = a.steps;
  const verdictDry = DRY_VERDICT.has(a.steps.verdict.class);
  const notes: string[] = [];

  // Opad: SPI ≤ −1 albo KBW poniżej progu
  const spi1 = spi?.spi1?.value;
  const spi3 = spi?.spi3?.value;
  const rainKnown = spi1 != null || spi3 != null || !!kbw;
  const rainDry =
    (spi1 != null && spi1 <= -1) ||
    (spi3 != null && spi3 <= -1) ||
    kbw?.status === "susza";
  const rainText = [
    spi1 != null && `SPI-1 = ${num(spi1)}`,
    spi3 != null && `SPI-3 = ${num(spi3)}`,
    kbw && `KBW ${kbw.status === "susza" ? "poniżej" : "powyżej"} progu suszy`,
  ]
    .filter(Boolean)
    .join(", ");

  // Gleba: zapas poniżej poziomu łatwo dostępnego (Ks < 1) albo nietypowo sucha (SMA < −1, jak w werdykcie)
  const sma = a.steps.verdict.sma;
  const smaDry = sma != null && sma < -1;
  const soilDry = w ? w.ks < 1 || smaDry : null;

  // Rośliny: Z_NDVI lub Z_NDMI < −1, tylko w oknie pełnego pokrycia uprawy (jak w werdykcie)
  const zNdvi = veg?.ndviExcluded ? null : veg?.zNdvi;
  const zNdmi = veg?.zNdmi;
  const plantsKnown =
    !!veg?.current && veg.inCropWindow && (zNdvi != null || zNdmi != null);
  const plantsDry = plantsKnown
    ? (zNdvi != null && zNdvi < -1) || (zNdmi != null && zNdmi < -1)
    : null;

  const signals = [
    signal(
      "opad",
      rainKnown ? rainDry : null,
      verdictDry,
      rainKnown
        ? `${rainDry ? "sucho" : "w normie"} (${rainText})`
        : "brak danych meteorologicznych",
    ),
    signal(
      "gleba",
      soilDry,
      verdictDry,
      w
        ? [
            w.ks < 1
              ? `brakuje wody, rośliny ograniczają pobór (Ks = ${num(w.ks)})`
              : "wody wystarcza roślinom",
            sma != null &&
              `${smaDry ? "nietypowo sucha" : "wilgotność typowa"} jak na tę porę roku (SMA = ${num(sma)})`,
          ]
            .filter(Boolean)
            .join("; ")
        : a.soil?.kind === "organic"
          ? "gleba organiczna – bilansu nie liczymy"
          : "brak danych glebowych",
    ),
    signal(
      "rosliny",
      plantsDry,
      verdictDry,
      plantsKnown
        ? `${plantsDry ? "oznaki stresu" : "bez oznak stresu"} (${[
            zNdvi != null && `Z_NDVI = ${num(zNdvi)}`,
            zNdmi != null && `Z_NDMI = ${num(zNdmi)}`,
          ]
            .filter(Boolean)
            .join(", ")}, zdjęcie z ${veg!.current!.date})`
        : !veg?.current
          ? "brak bezchmurnego zdjęcia satelitarnego z ostatnich 20 dni"
          : "poza okresem pełnego pokrycia uprawy – zdjęcie nie mówi o stanie roślin",
    ),
  ];

  const agreeing = signals.filter((s) => s.agrees === true).length;
  let level: Confidence["level"] =
    agreeing === 3 ? "wysoka" : agreeing === 2 ? "srednia" : "niska";
  if (a.soil?.kind === "organic") {
    level = "niska";
    notes.push(
      "Gleba organiczna: zapas wody zależy od wód gruntowych, których nie znamy – pewność najwyżej niska.",
    );
  }
  if (signals.some((s) => s.agrees === null))
    notes.push("Brakujące dane obniżają pewność.");

  return {
    level,
    agreeing,
    signals,
    // 0–0 mm nic nie mówi – zakres pokazujemy tylko, gdy wody brakuje
    deficitRangeMm:
      w && w.depletionRangeMm[1] >= 1 ? w.depletionRangeMm : undefined,
    notes,
  };
}
