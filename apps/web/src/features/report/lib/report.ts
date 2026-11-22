// Raport dla rolnika (pkt 3.3.5 zadania KOWR) – składa wynik oceny (kroki 0–9) z przyczynami (10),
// efektami działań (11a, 12, 12a), nawadnianiem (13) i poziomem pewności (14).
// Kolejność zawsze: ocena → przyczyny → retencja → agrotechnika → nawadnianie.
// Krok 12b: rekomendacja bez sygnału z danych nie trafia do raportu.

import {
  type AssessmentContext,
  type AssessmentInput,
  assessWithContext,
  type Deps,
  type WaterAssessment,
} from "@/features/water-assessment/lib/assess";
import { seasonStartDay, toDay } from "@/features/water-assessment/lib/dates";
import { sumRange } from "@/features/water-assessment/lib/meteo";
import type { DataSource } from "@/features/water-assessment/lib/sources";
import { precipitationDeficit } from "@/features/water-assessment/lib/verdict";
import { type Causes, computeCauses, type Factor } from "./causes";
import { computeIrrigation, type Irrigation } from "./irrigation";
import { computeMeasures, type Measures } from "./measures";

export type RecommendationGroup = "retencja" | "agrotechnika" | "nawadnianie";

export type Recommendation = {
  group: RecommendationGroup;
  title: string;
  text: string;
  /** Sygnał z danych, który uruchomił rekomendację (krok 12b). */
  signal: string;
  /** Krok(i) z docs/teoria-wzory.pdf. */
  step: string;
};

export type ConfidenceLevel = "wysoka" | "średnia" | "niska";

export type Report = {
  version: 1;
  generatedAt: string;
  parcel: WaterAssessment["parcel"];
  crop: string;
  analysisDate: string;
  /** Najważniejsze wnioski prostym językiem. */
  summary: string[];
  /** 1. Stan niedoboru wody (kroki 1–8). */
  status: {
    class: string;
    label: string;
    facts: string[];
    /** Spełnione warunki klasy (wskaźniki). */
    reasons: string[];
    notes: string[];
  };
  /** Podatność działki z 10 lat (krok 9). */
  susceptibility: string[];
  /** 2. Przyczyny (krok 10). */
  causes: { text: string[]; data: Causes | null };
  /** 3. Rekomendacje w kolejności retencja → agrotechnika → nawadnianie. */
  recommendations: Recommendation[];
  measures: Measures | null;
  irrigation: Irrigation | null;
  /** Krok 14. */
  confidence: { level: ConfidenceLevel; checks: string[] };
  sources: DataSource[];
  /** Braki danych – komunikowane wprost. */
  missing: string[];
  limitations: string[];
  /** Pełne liczby z oceny – do weryfikacji. */
  assessment: WaterAssessment;
};

const n = (x: number, digits = 0) => x.toFixed(digits).replace(".", ",");
const pct = (x: number) => `${Math.round(x * 100)}%`;

const FACTOR_TEXT: Record<Factor, string> = {
  pogoda: "pogoda w tym sezonie (mało opadów lub duże parowanie)",
  gleba: "mała pojemność wodna gleby",
  uprawa: "wymagania wodne wybranej uprawy",
};

function statusFacts(a: WaterAssessment): string[] {
  const { kbw, spi, soilWater, vegetation, cropDemand } = a.steps;
  const facts: string[] = [];
  if (kbw) {
    const thr =
      kbw.threshold !== null
        ? `próg suszy dla tej uprawy i gleby: ${n(kbw.threshold)} mm`
        : "brak progu suszy dla tej uprawy, gleby lub okresu";
    const verdict =
      kbw.status === "susza"
        ? " – susza wg progów IUNG"
        : kbw.status === "na_granicy"
          ? " – na granicy progu suszy"
          : "";
    facts.push(
      `Opad minus parowanie (KBW) w okresie ${kbw.window.label}: ${n(kbw.kbw)} mm (${thr})${verdict}.`,
    );
  }
  if (spi?.spi3) {
    facts.push(
      `Opady z ostatnich 3 miesięcy: ${n(spi.spi3.precipMm)} mm, SPI-3 = ${n(spi.spi3.value, 2)} względem lat ${spi.referencePeriod} (poniżej −1 = sucho).`,
    );
  }
  if (cropDemand) {
    facts.push(
      `Uprawa zużywa teraz ok. ${n(cropDemand.etcMm, 1)} mm wody dziennie (Kc = ${n(cropDemand.kc, 2)}).`,
    );
  }
  if (soilWater) {
    const [lo, hi] = soilWater.depletionRangeMm;
    facts.push(
      `W glebie brakuje ${lo === hi ? `ok. ${n(lo)}` : `${n(lo)}–${n(hi)}`} mm wody do pełnej pojemności (pojemność strefy korzeni ok. ${n(soilWater.tawMm)} mm).` +
        (soilWater.stressDaysInRow > 0
          ? ` Roślina od ${soilWater.stressDaysInRow} dni jest w stresie wodnym.`
          : " Roślina nie jest dziś w stresie wodnym."),
    );
  }
  if (vegetation?.current) {
    const c = vegetation.current;
    facts.push(
      `Satelita Sentinel-2 (${c.date}): NDVI = ${n(c.ndvi, 2)}, NDMI = ${n(c.ndmi, 2)}` +
        (vegetation.inCropWindow
          ? "."
          : " – poza okresem pełnego pokrycia uprawy, nie liczy się do werdyktu."),
    );
  }
  return facts;
}

function susceptibilityText(a: WaterAssessment): string[] {
  const s = a.steps.susceptibility;
  if (!s) return ["Brak danych meteorologicznych – podatności nie oceniono."];
  const f = s.frequency;
  const out = [
    `W ${f.k} z ${f.n} poprzednich sezonów na tej działce wystąpił niedobór wody w okresie wrażliwym uprawy (${s.sensitivePeriod.start}–${s.sensitivePeriod.end}): ${pct(f.p)}, a przy tak krótkiej serii realnie ${pct(f.low)}–${pct(f.high)}.`,
  ];
  if (s.riskiestMonths.length > 0) {
    out.push(
      `Największe ryzyko niedoboru wody: ${s.riskiestMonths.join(", ")}. W tym czasie warto szczególnie obserwować uprawę.`,
    );
  }
  if (s.kbwFrequency) {
    out.push(
      `Susza wg progów KBW IUNG: ${s.kbwFrequency.k} z ${s.kbwFrequency.n} sezonów.`,
    );
  }
  return out;
}

function causesText(
  a: WaterAssessment,
  ctx: AssessmentContext | null,
  causes: Causes | null,
): string[] {
  if (!causes) {
    return [
      "Przyczyn nie rozdzielono na pogodę, glebę i uprawę – do tego potrzebny jest bilans wody w glebie, którego dla tej działki nie liczymy (patrz braki danych).",
    ];
  }
  const out: string[] = [];
  if (causes.main === null) {
    out.push(
      `W tym sezonie niedobór wody nie jest większy niż typowy (${causes.stressDaysActual} dni stresu wobec ${n(causes.stressDaysTypical)} w warunkach typowych) – nie wskazujemy przyczyn.`,
    );
  } else {
    out.push(
      `Do dnia analizy uprawa miała ${causes.stressDaysActual} dni stresu wodnego w okresie wrażliwym; w warunkach typowych byłoby ich ${n(causes.stressDaysTypical)}.`,
    );
    // Udziały w % podajemy tylko, gdy żaden czynnik nie działa „na plus” – inaczej przekraczają 100%.
    const allPositive = causes.factors.every((f) => f.phi >= 0);
    for (const f of causes.factors) {
      if (f.phi > 0 && f.share !== null) {
        out.push(
          `${FACTOR_TEXT[f.factor]}: ok. ${n(f.phi)} dni stresu więcej${allPositive ? ` (${pct(f.share)} nadwyżki)` : ""}.`,
        );
      } else if (f.phi < 0) {
        out.push(
          `Czynnik „${f.factor}” działa na korzyść działki (ok. ${n(-f.phi)} dni stresu mniej).`,
        );
      }
    }
  }
  const sw = a.steps.soilWater;
  const rain =
    ctx &&
    sumRange(ctx.series, seasonStartDay(ctx.currentSeason), ctx.day, "precip");
  if (sw && rain) {
    out.push(
      `Spływ po powierzchni zabrał w tym sezonie ok. ${n(sw.runoffSeasonMm)} mm z ${n(rain)} mm opadu (${pct(sw.runoffSeasonMm / rain)}).`,
    );
  }
  return out;
}

function recommend(
  a: WaterAssessment,
  causes: Causes | null,
  measures: Measures | null,
  irrigation: Irrigation | null,
): Recommendation[] {
  const recs: Recommendation[] = [];
  const soil = a.soil;
  const mainSignal = (f: Factor) =>
    `największy wkład w nadwyżkę stresu: ${FACTOR_TEXT[f]} (ok. ${n(causes?.factors.find((x) => x.factor === f)?.phi ?? 0)} dni)`;

  // --- retencja
  if (soil?.kind === "organic") {
    recs.push({
      group: "retencja",
      title: "Utrzymuj wysoki poziom wody w rowach",
      text: "Na glebach organicznych zapas wody zależy od wody gruntowej. Zatrzymuj wodę w rowach (zastawki, odpływ regulowany), rozważ nawodnienia podsiąkowe i nie dopuszczaj do przesuszenia torfu – zbyt głębokie odwodnienie to utrata wody i gleby. Skontaktuj się ze spółką wodną.",
      signal: "gleba organiczna (kod 5 mapy IUNG)",
      step: "5, 12b",
    });
  }
  if (soil?.kind === "mineral" && measures) {
    const light = soil.category === "I" || soil.category === "II";
    if (light || causes?.main === "gleba") {
      const [r10, r20, r30] = measures.retention;
      recs.push({
        group: "retencja",
        title: "Zwiększ zdolność gleby do zatrzymywania wody",
        text: `Stosuj międzyplony, zostawiaj resztki pożniwne, dawaj nawozy organiczne i ogranicz intensywną uprawę – to buduje próchnicę. ${
          // Liczba dni z Ks < 1 nie zawsze maleje (większe „wiadro” dłużej się odbudowuje) – wtedy nie podajemy liczby.
          r10.stressDaysFewer > 0 && r30.stressDaysFewer >= r10.stressDaysFewer
            ? `Na tej działce każde dodatkowe 10 mm retencji to średnio ${n(r10.stressDaysFewer, 1)} dnia stresu mniej w roku (20 mm: ${n(r20.stressDaysFewer, 1)}, 30 mm: ${n(r30.stressDaysFewer, 1)}; dziś średnio ${n(measures.stressDays)} dni).`
            : "Dla tej uprawy model nie pokazuje spadku liczby dni stresu przy 10–30 mm dodatkowej retencji – efektu nie wyrażamy liczbą."
        } To działanie na lata – próchnica przyrasta powoli.`,
        signal:
          causes?.main === "gleba"
            ? mainSignal("gleba")
            : `gleba kategorii ${soil.category} (${soil.description})`,
        step: "5, 10, 12",
      });
    }
    if (!light && causes?.main === "pogoda") {
      recs.push({
        group: "retencja",
        title: "Zatrzymuj wodę w otoczeniu działki",
        text: "Gleba dobrze trzyma wodę, a brakuje jej z powodu pogody – warto zatrzymywać wodę opadową w krajobrazie: spowalniać odpływ w rowach, chronić oczka wodne i zagłębienia, zostawiać zadrzewienia i pasy zieleni. Konkretnych miejsc nie wskazujemy: raport nie zawiera jeszcze danych o rowach, ciekach i ukształtowaniu terenu – sprawdź je w terenie. Nawadnianie rozważ dopiero, gdy retencja nie wystarcza.",
        signal: `${mainSignal("pogoda")}, gleba kategorii ${soil.category}`,
        step: "10, 12b",
      });
    }
  }

  // --- agrotechnika
  if (causes?.main === "uprawa") {
    recs.push({
      group: "agrotechnika",
      title: "Rozważ uprawę lepiej znoszącą niedobór wody",
      text: `W kolejnym sezonie rozważ gatunek lub odmianę o głębszym korzeniu albo krótszym okresie wrażliwym (np. ozimy zamiast jarego). Dla porównania: ${causes.alternativeCrop.toLowerCase()} miałaby na tej działce mniej dni stresu.`,
      signal: mainSignal("uprawa"),
      step: "10, 12b",
    });
  }
  const straw = measures?.mulch?.options[0];
  const mulch = measures?.mulch?.options[1];
  if (measures?.mulch && straw && mulch && straw.savedMm >= 1) {
    recs.push({
      group: "agrotechnika",
      title: "Nie zostawiaj gołej gleby",
      text: `Zostaw resztki pożniwne lub mulcz i szybko siej międzyplon. Pozostawiona słoma (ok. 30% przykrycia) zatrzymuje w glebie ok. ${n(straw.savedMm)} mm wody w sezonie, uprawa bezorkowa z mulczem (ok. 70%) ok. ${n(mulch.savedMm)} mm (${n(mulch.stressDaysFewer, 1)} dnia stresu mniej). Efekt widać już w pierwszym sezonie, głównie wiosną i po żniwach. Na glebach ciężkich mulcz opóźnia nagrzewanie gleby wiosną.`,
      signal: `gleba bez okrywy roślin średnio ${measures.mulch.bareDays} dni w sezonie`,
      step: "12a",
    });
  }
  if (measures?.contour && measures.contour.deltaRunoffMm >= 5) {
    const c = measures.contour;
    recs.push({
      group: "agrotechnika",
      title: "Na pochyłym polu uprawiaj wzdłuż warstwic",
      text: `Z pola spływa po powierzchni średnio ${n(c.runoffMm)} mm wody rocznie. Uprawa i siew w poprzek stoku (wzdłuż warstwic) zatrzymałyby ok. ${n(c.deltaRunoffMm)} mm (${n(c.deltaRunoffMm * 10)} m³/ha). Dotyczy pól ze spadkiem – nachylenia tej działki raport nie sprawdza (brak danych o ukształtowaniu terenu), oceń je w terenie.`,
      signal: `ΔRO = ${n(c.deltaRunoffMm, 1)} mm/rok ≥ 5 mm/rok`,
      step: "11a, 12b",
    });
  }

  // --- nawadnianie
  if (
    irrigation &&
    (irrigation.decision === "nawadniaj" ||
      irrigation.decision === "nawadniaj_poza_oknem")
  ) {
    const i = irrigation;
    recs.push({
      group: "nawadnianie",
      title: "Nawadnianie jest teraz uzasadnione",
      text:
        `Jeśli masz deszczownię: podaj ok. ${n(i.doseGrossMm)} mm (${i.doseM3PerHa} m³/ha; ${n(i.doseNetMm)} mm netto dla warstwy ${i.layerCm} cm). Większa dawka przecieknie w głąb i wymyje nawozy.` +
        (a.soil?.kind === "mineral" && a.soil.category === "I"
          ? " Na tak lekkiej glebie podziel dawkę na mniejsze porcje."
          : "") +
        (i.decision === "nawadniaj_poza_oknem"
          ? " Uwaga: to poza typowym okresem nawodnień tej uprawy – zalecenie wynika z silnego stresu roślin."
          : "") +
        " Sprawdź prognozę: raport nie uwzględnia zapowiadanych opadów. Nawadnianie nie zastępuje działań zwiększających retencję.",
      signal: `w warstwie ${i.layerCm} cm brakuje ${n(i.depletionMm)} mm, próg startu ${n(i.startThresholdMm)} mm`,
      step: "13",
    });
  }
  return recs;
}

// Krok 14 – trzy sprawdzenia [P]: zakres glebowy, zgodność źródeł, świeżość i kompletność.
// Sygnał „gleba” to SMA < −1 (anomalia D_r), tak jak w werdykcie – żeby porównywać anomalie z anomaliami [P].
function confidence(a: WaterAssessment): Report["confidence"] {
  const { spi, kbw, verdict, vegetation, soilWater } = a.steps;
  const checks: string[] = [];
  const lt = (v: number | null | undefined) => v != null && v < -1;

  const rain =
    spi && (spi.spi1 || spi.spi3)
      ? precipitationDeficit(
          spi.spi1?.value ?? null,
          spi.spi3?.value ?? null,
        ) || kbw?.status === "susza"
      : null;
  const soil = verdict.sma !== null ? verdict.sma < -1 : null;
  let plants: boolean | null = null;
  const scene = vegetation?.current;
  if (scene && vegetation.inCropWindow) {
    const age = toDay(a.inputs.analysisDate) - toDay(scene.date);
    if (age > 20) {
      checks.push(
        `Ostatnie bezchmurne zdjęcie satelitarne ma ${age} dni (ponad 20) – pomijamy je.`,
      );
    } else if (vegetation.zNdvi !== null || vegetation.zNdmi !== null) {
      plants = lt(vegetation.zNdvi) || lt(vegetation.zNdmi);
    }
  }
  if (plants === null) {
    checks.push("Brak aktualnego potwierdzenia z satelity (stan roślin).");
  }
  if (soil === null) {
    checks.push("Brak bilansu wody w glebie – ocena opiera się na opadach.");
  }

  const signals = [rain, soil, plants].filter((s) => s !== null);
  const dry = signals.filter(Boolean).length;
  const agree = Math.max(dry, signals.length - dry);
  let level = agree >= 3 ? 0 : agree === 2 ? 1 : 2;
  checks.unshift(
    `Zgodność źródeł (opad, gleba, rośliny): ${agree} z 3 wskazuje ten sam stan.`,
  );
  if (verdict.class === "alarm" && verdict.sma !== null && verdict.sma >= -1) {
    level++;
    checks.push(
      "Rośliny reagują, choć model nie pokazuje nietypowo suchej gleby – pewność obniżona.",
    );
  }
  if (a.soil?.kind === "organic") {
    level = 2;
    checks.push("Gleba organiczna – pewność co najwyżej niska.");
  }
  if (kbw?.status === "na_granicy") {
    checks.push("KBW jest na granicy progu suszy – nie rozstrzygamy.");
  }
  if (soilWater) {
    const [lo, hi] = soilWater.depletionRangeMm;
    checks.push(
      `Niedobór wody w glebie podajemy jako zakres ${n(lo)}–${n(hi)} mm, bo mapa gleb podaje przedział pojemności, nie jedną liczbę.`,
    );
  }
  return {
    level: (["wysoka", "średnia", "niska"] as const)[Math.min(level, 2)],
    checks,
  };
}

export function buildReport(
  a: WaterAssessment,
  ctx: AssessmentContext | null,
): Report {
  const causes = ctx && computeCauses(ctx);
  const measures = ctx && computeMeasures(ctx);
  const irrigation = ctx && computeIrrigation(ctx);
  const recommendations = recommend(a, causes, measures, irrigation);
  const conf = confidence(a);
  const susceptibility = susceptibilityText(a);
  const causeLines = causesText(a, ctx, causes);

  const missing = [
    ...a.missing,
    "Dane hydrologiczne (cieki, rowy melioracyjne) i numeryczny model terenu nie są jeszcze pobierane – nie oceniono zastawek na rowach, oczek wodnych w zagłębieniach, stref buforowych wzdłuż cieków ani nachylenia działki.",
  ];
  if (!ctx) {
    missing.push(
      "Bez danych meteorologicznych nie rozpoznano sytuacji wodnej, więc raport nie zawiera rekomendacji.",
    );
  }
  const limitations = [
    ...a.limitations,
    "Przyczyny (pogoda / gleba / uprawa) to eksperyment na modelu: „typowa” pogoda to mediana z 10 poprzednich sezonów, „typowa” gleba to kategoria III, a uprawa porównawcza to pszenica ozima.",
    "Efekty działań (dni stresu, mm wody) to średnie z modelu dla 10 sezonów, nie pomiar; reguła mulczu (5% parowania mniej na 10% przykrycia) nie została potwierdzona w oryginale FAO-56.",
    "Nawadnianie liczone bez prognozy opadu, dla objazdu pola w 1 dzień i sprawności deszczowni 80%; okna nawodnień bez korekty dla północy kraju.",
    "Raport nie zna stanu faktycznego na polu: nawadniania, odmian, terminu siewu, zabiegów ani chorób.",
  ];

  const summary = [
    `Stan wody na działce ${a.parcel.id} (${a.inputs.crop.label}, ${a.inputs.analysisDate}): ${a.steps.verdict.label}.`,
    susceptibility[0],
    ...(causes?.main
      ? [`Główna przyczyna nadwyżki stresu: ${FACTOR_TEXT[causes.main]}.`]
      : []),
    recommendations.length > 0
      ? `Najważniejsze działanie: ${recommendations[0].title.toLowerCase()}.`
      : "Dane nie dają podstaw do konkretnych rekomendacji – nie podajemy porad ogólnych.",
    `Pewność oceny: ${conf.level}.`,
  ];

  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    parcel: a.parcel,
    crop: a.inputs.crop.label,
    analysisDate: a.inputs.analysisDate,
    summary,
    status: {
      class: a.steps.verdict.class,
      label: a.steps.verdict.label,
      facts: statusFacts(a),
      reasons: a.steps.verdict.reasons,
      notes: a.steps.verdict.notes,
    },
    susceptibility,
    causes: { text: causeLines, data: causes },
    recommendations,
    measures,
    irrigation,
    confidence: conf,
    sources: a.sources,
    missing,
    limitations,
    assessment: a,
  };
}

export async function generateReport(
  input: AssessmentInput,
  deps?: Deps,
): Promise<Report> {
  const { assessment, ctx } = await assessWithContext(input, deps);
  return buildReport(assessment, ctx);
}
