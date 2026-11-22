import { formatDatePl } from "@/lib/formatDate";
import CausesList from "./CausesList";
import ConfidenceInfo from "./ConfidenceInfo";
import RecommendationsList from "./RecommendationsList";
import SusceptibilityInfo from "./SusceptibilityInfo";
import WaterList from "./WaterList";
import type { Report } from "./ReportsPanel";

// Raport pokazywany w miejscu mapy po kliknięciu w panelu „Raporty”.
// Werdykt (etap I) z pewnością (etap IV) i podatnością, przyczyny (etap II), wody, rekomendacje
// (etap III), ograniczenia i źródła (pkt 3.3.5 zadania). data-print: drukujemy tylko raport (globals.css).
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
    podatnosc,
    zrodla,
    obliczono,
    braki,
    ograniczenia,
  } = report.tresc;
  const missing = braki ?? [];
  const limits = ograniczenia ?? [];
  return (
    <article
      data-print
      className="mx-auto flex max-w-2xl flex-col gap-6 px-5 py-8 print:max-w-none print:p-0"
    >
      <header>
        <h2 className="text-2xl font-semibold tracking-tight break-all">
          {nazwa}
        </h2>
        <p className="mt-1 text-[13px] text-muted">
          Działka {dzialka_id} · {uprawa} · stan na {formatDatePl(data_analizy)}
          {obliczono && ` · obliczono ${formatDatePl(obliczono)}`}
        </p>
        <button
          type="button"
          onClick={() => window.print()}
          className="btn-ghost mt-3 print:hidden"
        >
          Drukuj / zapisz PDF
        </button>
      </header>
      <p className="text-lg">
        <span className="font-semibold">Werdykt:</span> {werdykt.label}
      </p>
      {pewnosc && (
        <div className="-mt-3 rounded-[20px] bg-tile p-4">
          <ConfidenceInfo value={pewnosc} />
        </div>
      )}
      {podatnosc && (
        <div className="rounded-[20px] bg-tile p-4">
          <SusceptibilityInfo value={podatnosc} />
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
      {(missing.length > 0 || limits.length > 0) && (
        <section className="flex flex-col gap-3">
          <h3 className="text-lg font-semibold">Ograniczenia raportu</h3>
          <div className="flex flex-col gap-3 rounded-[20px] bg-tile p-4 text-[12.5px] leading-snug">
            {missing.length > 0 && (
              <div>
                <p className="mb-1 text-sm font-bold">Brakujące dane</p>
                <ul className="list-disc pl-5">
                  {missing.map((m) => (
                    <li key={m}>{m}</li>
                  ))}
                </ul>
              </div>
            )}
            {limits.length > 0 && (
              <ul className="list-disc pl-5 text-muted">
                {limits.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            )}
          </div>
        </section>
      )}
      {zrodla && zrodla.length > 0 && (
        <section className="flex flex-col gap-3">
          <h3 className="text-lg font-semibold">Źródła danych</h3>
          <ul className="flex flex-col gap-2 rounded-[20px] bg-tile p-4 text-[12.5px] leading-snug">
            {zrodla.map((z) => (
              <li key={z.name}>
                <a
                  href={z.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold underline decoration-line underline-offset-2 hover:text-leaf"
                >
                  {z.name}
                </a>
                <span className="block text-muted">
                  pobrano {formatDatePl(z.retrievedAt)}
                  {z.detail && ` · ${z.detail}`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}
