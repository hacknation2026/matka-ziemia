import { formatDatePl } from "@/lib/formatDate";
import CausesList from "./CausesList";
import ConfidenceInfo from "./ConfidenceInfo";
import RecommendationsList from "./RecommendationsList";
import WaterList from "./WaterList";
import type { Report } from "./ReportsPanel";

// Raport pokazywany w miejscu mapy po kliknięciu w panelu „Raporty”.
// Werdykt (etap I) z pewnością (etap IV), przyczyny (etap II) i rekomendacje (etap III).
export default function ReportView({ report }: { report: Report }) {
  const {
    nazwa,
    dzialka_id,
    uprawa,
    data_analizy,
    werdykt,
    przyczyny,
    pewnosc,
    rekomendacje,
    wody,
  } = report.tresc;
  return (
    <article className="mx-auto flex max-w-2xl flex-col gap-6 px-5 py-8">
      <header>
        <h2 className="text-2xl font-semibold tracking-tight break-all">
          {nazwa}
        </h2>
        <p className="mt-1 text-[13px] text-muted">
          Działka {dzialka_id} · {uprawa} · stan na {formatDatePl(data_analizy)}
        </p>
      </header>
      <p className="text-lg">
        <span className="font-semibold">Werdykt:</span> {werdykt.label}
      </p>
      {pewnosc && (
        <div className="-mt-3 rounded-[20px] bg-tile p-4">
          <ConfidenceInfo value={pewnosc} />
        </div>
      )}
      {przyczyny && (
        <section className="flex flex-col gap-3">
          <h3 className="text-lg font-semibold">Przyczyny</h3>
          <div className="rounded-[20px] bg-tile p-4">
            <CausesList result={przyczyny} />
          </div>
        </section>
      )}
      {wody && (
        <section className="flex flex-col gap-3">
          <h3 className="text-lg font-semibold">Odległość od wody</h3>
          <div className="rounded-[20px] bg-tile p-4">
            <WaterList data={wody} />
            <p className="mt-2 text-[11px] text-muted">
              Od krawędzi działki · dane © OpenStreetMap, OpenFreeMap
            </p>
          </div>
        </section>
      )}
      {rekomendacje && (
        <section className="flex flex-col gap-3">
          <h3 className="text-lg font-semibold">Rekomendacje</h3>
          <div className="rounded-[20px] bg-tile p-4">
            <RecommendationsList result={rekomendacje} />
          </div>
        </section>
      )}
    </article>
  );
}
