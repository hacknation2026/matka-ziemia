import { formatDatePl } from "@/lib/formatDate";
import type { Report } from "./ReportsPanel";

// Raport pokazywany w miejscu mapy po kliknięciu w panelu „Raporty”.
// Na razie tylko werdykt; reszta pól dojdzie później.
export default function ReportView({ report }: { report: Report }) {
  const { nazwa, dzialka_id, uprawa, data_analizy, werdykt } = report.tresc;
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
    </article>
  );
}
