import { formatDatePl } from "@/lib/formatDate";
import CausesList from "./CausesList";
import ConfidenceInfo from "./ConfidenceInfo";
import RecommendationsList from "./RecommendationsList";
import ReportCard from "./ReportCard";
import SusceptibilityInfo from "./SusceptibilityInfo";
import VerdictCard from "./VerdictCard";
import WaterList from "./WaterList";
import type { Report } from "./ReportsPanel";

// Przeglądarka nazywa plik PDF tytułem strony, więc na czas wydruku podmieniamy go na nazwę raportu.
function printAs(title: string) {
  const previous = document.title;
  document.title = title;
  // afterprint: Safari na iOS nie czeka w window.print() na zamknięcie okna drukowania
  window.addEventListener("afterprint", () => (document.title = previous), {
    once: true,
  });
  window.print();
}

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
    <article data-print className="flex flex-col">
      {/* nagłówek jak w panelach i ustawieniach: tytuł, podtytuł, kreska pod spodem */}
      <header className="flex items-start gap-3 border-b border-line px-5 pt-5 pb-3 max-md:px-[18px] print:px-0">
        <div className="min-w-0 flex-1">
          <h2 className="text-lg leading-tight font-semibold tracking-tight wrap-anywhere">
            {nazwa}
          </h2>
          <p className="mt-px text-[12.5px] text-muted">
            Działka {dzialka_id} · {uprawa} · stan na{" "}
            {formatDatePl(data_analizy)}
            {obliczono && ` · obliczono ${formatDatePl(obliczono)}`}
          </p>
        </div>
        <button
          type="button"
          onClick={() => printAs(nazwa)}
          className="btn-ghost shrink-0 px-4 py-2 text-sm print:hidden"
        >
          Drukuj / PDF
        </button>
      </header>
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 p-5 max-md:px-[18px] md:py-8 print:max-w-none print:px-0">
        <ReportCard title="Ocena stanu wody">
          <VerdictCard verdict={werdykt} />
          {pewnosc && (
            <div className="border-t border-line pt-3">
              <ConfidenceInfo value={pewnosc} />
            </div>
          )}
          {podatnosc && (
            <div className="border-t border-line pt-3">
              <SusceptibilityInfo value={podatnosc} />
            </div>
          )}
        </ReportCard>
        {przyczyny && (
          <ReportCard title="Przyczyny">
            <CausesList result={przyczyny} />
          </ReportCard>
        )}
        {wody && (
          <ReportCard title="Odległość od wody">
            <WaterList data={wody} />
            <p className="text-[11px] text-muted">
              Od krawędzi działki · dane © OpenStreetMap, OpenFreeMap
            </p>
          </ReportCard>
        )}
        {rekomendacje && (
          <ReportCard title="Rekomendacje">
            <RecommendationsList result={rekomendacje} />
          </ReportCard>
        )}
        {(missing.length > 0 || limits.length > 0) && (
          <ReportCard title="Ograniczenia raportu">
            <div className="flex flex-col gap-3 text-[12.5px] leading-snug">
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
          </ReportCard>
        )}
        {zrodla && zrodla.length > 0 && (
          <ReportCard title="Źródła danych">
            <ul className="flex flex-col divide-y divide-line text-[12.5px] leading-snug">
              {zrodla.map((z) => (
                <li key={z.name} className="py-2 first:pt-0 last:pb-0">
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
          </ReportCard>
        )}
      </div>
    </article>
  );
}
