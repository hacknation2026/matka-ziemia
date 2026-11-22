"use client";

import { useEffect, useRef, useState } from "react";
import {
  CausesList,
  ConfidenceInfo,
  RecommendationsList,
  SusceptibilityInfo,
  ParcelPanel,
  ReportCard,
  VerdictCard,
  type CausesResult,
  type Confidence,
  type ReportContent,
  type Verdict,
} from "@/features/dashboard";
import {
  parcelErrorMessage,
  requestParcel,
  type ParcelPositions,
} from "@/features/maps";
import type { WaterAssessment } from "@/features/water-assessment";
import { formatDatePl } from "@/lib/formatDate";
import { validateAnalysis, type AnalysisParams } from "../lib/analysis";
import { identifyCauses } from "../lib/causes";
import { assessConfidence } from "../lib/confidence";
import { recommend } from "../lib/recommendations";
import type { WaterResult } from "@/features/parcel/water";
import type { TerrainResult } from "@/features/parcel/terrain";
import TerrainCard from "./TerrainCard";
import WaterDistanceCard from "./WaterDistanceCard";

/** Raport bez nazwy — nazwę nadaje rodzic, bo zna nazwy zapisanych działek. */
export type NewReport = Omit<ReportContent, "nazwa">;

// Podłącza formularz ParcelPanel do pobierania obrysu z /apidzialki i oceny wody
// z /api/ocena-wodna. Obrys trafia do rodzica przez `onParcel` (mapa rysuje go
// i przybliża widok) od razu, zanim skończy się ocena. Pod formularzem pokazuje
// werdykt i przycisk „Dodaj raport”. Pozostałe propsy trafiają prosto do ParcelPanel.
type Props = Omit<
  React.ComponentProps<typeof ParcelPanel>,
  "onSubmit" | "submitting" | "error" | "children"
> & {
  /** Obrys i numer działki, dla której go pobrano. */
  onParcel: (positions: ParcelPositions, id: string) => void;
  /** Zapisuje raport; zwraca true, gdy się udało. */
  onAddReport: (report: NewReport) => Promise<boolean>;
  /** Działka pokazana na mapie – pod formularzem liczymy dla niej odległość od wody. */
  parcel?: ParcelPositions;
};

// Pobiera ocenę wody; rzuca Error z komunikatem z API.
async function requestAssessment(
  { id, crop, analysisDate }: AnalysisParams,
  signal: AbortSignal,
): Promise<{
  assessment: WaterAssessment;
  verdict: Verdict;
  causes: CausesResult;
  confidence: Confidence;
}> {
  const q = new URLSearchParams({ id, uprawa: crop, data: analysisDate });
  const res = await fetch(`/api/ocena-wodna?${q}`, { signal });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.error ?? "Nie udało się ocenić wody.");
  const assessment = body as WaterAssessment;
  // bez SPI werdykt to „Brak oceny” — pokazujemy przyczynę (np. limit Open-Meteo), nie raport do zapisania
  if (!assessment.steps.spi?.spi1 && !assessment.steps.spi?.spi3) {
    throw new Error(
      assessment.missing[0] ??
        assessment.steps.verdict.notes[0] ??
        "Brak danych opadowych.",
    );
  }
  const { class: cls, label, reasons, notes } = assessment.steps.verdict;
  return {
    assessment,
    verdict: { class: cls, label, reasons, notes },
    causes: identifyCauses(assessment),
    confidence: assessConfidence(assessment),
  };
}

export default function ParcelAnalysisPanel({
  onParcel,
  onAddReport,
  parcel,
  ...props
}: Props) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{
    params: AnalysisParams;
    /** Obrys z tej analizy – po nim dopasowujemy wynik karty „Odległość od wody”. */
    positions: ParcelPositions;
    assessment: WaterAssessment;
    verdict: Verdict;
    causes: CausesResult;
    confidence: Confidence;
  }>();
  const [report, setReport] = useState<"idle" | "adding" | "added">("idle");
  const [water, setWater] = useState<{
    parcel: ParcelPositions;
    data: WaterResult | null;
  }>();
  const [terrain, setTerrain] = useState<{
    parcel: ParcelPositions;
    data: TerrainResult | null;
  }>();
  // undefined – wody / teren dla tej działki jeszcze się wczytują
  const waterData =
    result && water?.parcel === result.positions ? water.data : undefined;
  const terrainData =
    result && terrain?.parcel === result.positions ? terrain.data : undefined;
  const recommendations =
    result &&
    recommend(result.assessment, result.causes, waterData, terrainData);
  const busy = useRef(false);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => () => controllerRef.current?.abort(), []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy.current) return;
    const validated = validateAnalysis(
      Object.fromEntries(new FormData(e.currentTarget)),
    );
    if (!validated.ok) {
      setError(validated.error);
      return;
    }
    const { params } = validated;
    busy.current = true;
    setError("");
    setResult(undefined);
    setReport("idle");
    setSubmitting(true);
    const controller = new AbortController();
    controllerRef.current = controller;
    try {
      const positions = await requestParcel(params.id, controller.signal);
      if (controller.signal.aborted) return;
      onParcel(positions, params.id);
      try {
        const assessed = await requestAssessment(params, controller.signal);
        if (!controller.signal.aborted)
          setResult({ params, positions, ...assessed });
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(`Ocena wody: ${parcelErrorMessage(err)}`);
        }
      }
    } catch (err) {
      if (!controller.signal.aborted) setError(parcelErrorMessage(err));
    } finally {
      busy.current = false;
      if (!controller.signal.aborted) setSubmitting(false);
    }
  };

  const addReport = async () => {
    if (!result) return;
    setReport("adding");
    const { susceptibility } = result.assessment.steps;
    const ok = await onAddReport({
      dzialka_id: result.params.id,
      uprawa: result.params.crop,
      data_analizy: result.params.analysisDate,
      werdykt: result.verdict,
      przyczyny: result.causes,
      pewnosc: result.confidence,
      // brak wyniku wód w chwili zapisu traktujemy jak brak danych (w raporcie nie ma „wczytuje się”)
      wody: waterData ?? undefined,
      podatnosc: susceptibility
        ? {
            frequency: susceptibility.frequency,
            kbwFrequency: susceptibility.kbwFrequency,
            riskiestMonths: susceptibility.riskiestMonths,
            sensitivePeriod: susceptibility.sensitivePeriod,
            eventCriterion: susceptibility.eventCriterion,
            // do wykresów w raporcie (bez danych dziennych)
            years: susceptibility.years.map((y) => ({
              year: y.year,
              event: y.event,
            })),
            monthlyStressShare: susceptibility.monthlyStressShare,
          }
        : undefined,
      zrodla: result.assessment.sources,
      obliczono: result.assessment.inputs.computedAt,
      braki: result.assessment.missing,
      ograniczenia: result.assessment.limitations,
      powierzchnia_ha: result.assessment.parcel.areaHa,
      obrys: result.positions,
      rekomendacje: recommend(
        result.assessment,
        result.causes,
        waterData ?? null,
        terrainData ?? null,
      ),
    });
    setReport(ok ? "added" : "idle");
  };

  return (
    <ParcelPanel
      {...props}
      onSubmit={handleSubmit}
      submitting={submitting}
      error={error}
    >
      {result && (
        // kafelki jak w raporcie (ReportView) i w Pogodzie
        <div className="mt-3 flex flex-col gap-3">
          <ReportCard title="Ocena stanu wody">
            <p className="-mt-1.5 text-[12.5px] text-muted">
              Działka {result.params.id} · {result.params.crop} · stan na{" "}
              {formatDatePl(result.params.analysisDate)}
            </p>
            <VerdictCard verdict={result.verdict} />
            <div className="border-t border-line pt-3">
              <ConfidenceInfo value={result.confidence} />
            </div>
            {result.assessment.steps.susceptibility && (
              <div className="border-t border-line pt-3">
                <SusceptibilityInfo
                  value={result.assessment.steps.susceptibility}
                />
              </div>
            )}
          </ReportCard>
          <ReportCard title="Przyczyny">
            <CausesList result={result.causes} />
          </ReportCard>
          {recommendations && (
            <ReportCard title="Rekomendacje">
              <RecommendationsList result={recommendations} />
            </ReportCard>
          )}
        </div>
      )}
      <WaterDistanceCard parcel={parcel} onLoaded={setWater} />
      <TerrainCard parcel={parcel} onLoaded={setTerrain} />
      {/* raport zapisuje też wody i teren, więc przycisk jest pod ich kartami */}
      {result && (
        <button
          type="button"
          onClick={addReport}
          disabled={report !== "idle"}
          className="btn mt-3 w-full"
        >
          {report === "adding"
            ? "Dodaję raport..."
            : report === "added"
              ? "Raport dodany"
              : "Dodaj raport"}
        </button>
      )}
    </ParcelPanel>
  );
}
