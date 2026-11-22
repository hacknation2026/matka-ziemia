import type { Cause, CausesResult } from "@/features/dashboard";
import type { WaterAssessment } from "@/features/water-assessment";

// Etap II (krok 10) w wersji uproszczonej: zamiast wartości Shapleya z przebiegów
// kontrfaktycznych — reguły na „prostych sygnałach” z teoria-wzory.pdf s. 13 (SPI i parowanie →
// pogoda, kategoria IUNG → gleba, RO/P → odpływ) oraz zapotrzebowaniu uprawy (krok 4).
// Lista czynników: KOWR – Podstawy naukowe, s. 2. Progi reguł to nasze założenia [P].
// shortcut: bez udziałów procentowych; pełny krok 10 wymaga liczenia W(pogoda, gleba, uprawa) w assessWaterSituation.

/** Typowa gleba z kroku 10: kategoria III, ok. 186 mm (środek przedziału WOD). */
const TYPICAL_TAW_MM = 186;
/** Spływ ≥ 10% opadu z 3 miesięcy uznajemy za nadmierny odpływ [P]. */
const RUNOFF_SHARE = 0.1;
/** kc ≥ 1,0 – uprawa w szczycie zapotrzebowania na wodę (faza środkowa) [P]. */
const HIGH_KC = 1;

const PHASES: Record<string, string> = {
  poczatkowa: "początkowej",
  rozwoju: "rozwoju",
  srodkowa: "środkowej",
  koncowa: "końcowej",
};

const num = (x: number) =>
  x.toLocaleString("pl-PL", { maximumFractionDigits: 2 }).replace("-", "−");

function weather(a: WaterAssessment): Cause {
  const { spi, kbw, et0 } = a.steps;
  if (!spi && !kbw)
    return {
      factor: "pogoda",
      effect: "brak_danych",
      text: "Brak danych meteorologicznych.",
    };
  const spi1 = spi?.spi1;
  const spi3 = spi?.spi3;
  const facts: string[] = [];
  if (spi1)
    facts.push(
      `opad z ostatniego miesiąca ${num(spi1.precipMm)} mm (SPI-1 = ${num(spi1.value)})`,
    );
  if (spi3)
    facts.push(
      `z 3 miesięcy ${num(spi3.precipMm)} mm (SPI-3 = ${num(spi3.value)})`,
    );
  if (kbw)
    facts.push(
      `klimatyczny bilans wodny ${num(kbw.kbw)} mm` +
        (kbw.threshold !== null
          ? ` przy progu suszy ${num(kbw.threshold)} mm (${kbw.window.label})`
          : ""),
    );
  if (et0 && spi1)
    facts.push(
      `parowanie w 30 dni ${num(et0.last30DaysMm)} mm wobec ${num(spi1.precipMm)} mm opadu`,
    );
  const joined = facts.join("; ") + ".";
  const text = joined[0].toUpperCase() + joined.slice(1);

  const dry =
    (spi1 && spi1.value <= -1) ||
    (spi3 && spi3.value <= -1) ||
    kbw?.status === "susza";
  if (dry) return { factor: "pogoda", effect: "przyczyna", text };
  const wet = (spi1 && spi1.value >= 1) || (spi3 && spi3.value >= 1);
  return { factor: "pogoda", effect: wet ? "korzysc" : "neutralny", text };
}

function soil(a: WaterAssessment): Cause {
  const s = a.soil;
  const w = a.steps.soilWater;
  if (s?.kind !== "mineral")
    return {
      factor: "gleba",
      effect: "brak_danych",
      text:
        s?.kind === "organic"
          ? "Gleba organiczna – zapas wody zależy od wód gruntowych, nie oceniamy go."
          : "Brak kategorii gleby rolnej dla działki.",
    };
  const stressed = !!w && (w.ks < 1 || w.stressDaysInRow > 0);
  const parts = [
    `Kategoria ${s.category} (${s.description}), zapas wody dostępnej ok. ${num(s.taw.mid)} mm wobec ok. ${TYPICAL_TAW_MM} mm na typowej glebie (kat. III)`,
  ];
  if (w)
    parts.push(
      stressed
        ? `zapas wyczerpany w ${Math.round((w.depletionMm / w.tawMm) * 100)}%, rośliny ograniczają pobór wody (Ks = ${num(w.ks)}) od ${w.stressDaysInRow} dni`
        : "rośliny mają teraz wystarczająco wody w glebie",
    );
  const text = parts.join("; ") + ".";
  if (s.category === "IV") return { factor: "gleba", effect: "korzysc", text };
  if ((s.category === "I" || s.category === "II") && stressed)
    return { factor: "gleba", effect: "przyczyna", text };
  return { factor: "gleba", effect: "neutralny", text };
}

function runoff(a: WaterAssessment): Cause {
  const w = a.steps.soilWater;
  const p3 = a.steps.spi?.spi3?.precipMm;
  if (!w)
    return {
      factor: "odplyw",
      effect: "brak_danych",
      text: "Brak bilansu gleby – spływu nie liczymy.",
    };
  // shortcut: RO z sezonu (od 1.III) dzielimy przez opad z 3 miesięcy, bo JSON nie ma opadu sezonu; zawyża udział wczesnym latem
  const share = p3 ? w.runoffSeasonMm / p3 : 0;
  const note = "Nachylenia terenu nie oceniamy (brak NMT).";
  if (w.runoffSeasonMm > 0 && share >= RUNOFF_SHARE)
    return {
      factor: "odplyw",
      effect: "przyczyna",
      text: `W tym sezonie spłynęło po powierzchni ${num(w.runoffSeasonMm)} mm wody – część opadów nie wsiąka w glebę. ${note}`,
    };
  return {
    factor: "odplyw",
    effect: "neutralny",
    text: `Spływ powierzchniowy w tym sezonie ${num(w.runoffSeasonMm)} mm – opady wsiąkają w glebę. ${note}`,
  };
}

function crop(a: WaterAssessment): Cause {
  const d = a.steps.cropDemand;
  const name = a.inputs.crop.label;
  const phase = d && PHASES[d.phase];
  if (!d || !phase)
    return {
      factor: "uprawa",
      effect: "neutralny",
      text: `${name} jest teraz poza okresem wegetacji – nie pobiera dużo wody.`,
    };
  const text = `${name} w fazie ${phase} potrzebuje ok. ${num(d.etcMm)} mm wody dziennie (kc = ${num(d.kc)}).`;
  const stressed = (a.steps.soilWater?.ks ?? 1) < 1;
  if (d.kc >= HIGH_KC && stressed)
    return {
      factor: "uprawa",
      effect: "przyczyna",
      text: `${text} To szczyt jej zapotrzebowania, a w glebie brakuje wody.`,
    };
  return { factor: "uprawa", effect: "neutralny", text };
}

export function identifyCauses(a: WaterAssessment): CausesResult {
  const causes = [weather(a), soil(a), runoff(a), crop(a)];
  const calm =
    (a.steps.verdict.class === "brak_suszy" ||
      a.steps.verdict.class === "calkowita_regeneracja") &&
    !causes.some((c) => c.effect === "przyczyna");
  return {
    // przypadek brzegowy z kroku 10
    summary: calm
      ? "W tym sezonie niedobór wody nie jest większy niż typowy."
      : undefined,
    causes,
  };
}
