import { formatDatePl } from "@/lib/formatDate";
import { VerdictDot, type Verdict } from "./VerdictCard";

/** Kolumna raporty.tresc. Na razie raport to tylko werdykt stanu wody. */
export type ReportContent = {
  /** Nazwa działki (lub jej numer) + data analizy, nadana przy zapisie. */
  nazwa: string;
  dzialka_id: string;
  uprawa: string;
  data_analizy: string;
  werdykt: Verdict;
};

export type Report = {
  id: string;
  created_at: string;
  tresc: ReportContent;
};

type Props = {
  reports: Report[];
  /** Raport pokazany w miejscu mapy. */
  selectedId?: string;
  onSelect: (report: Report) => void;
};

export default function ReportsPanel({ reports, selectedId, onSelect }: Props) {
  return (
    <aside className="flex h-full shrink-0 flex-col border-line bg-white md:w-[360px] md:border-r">
      {/* na telefonie tytuł jest w górnym pasku (AppBar) */}
      <header className="border-b border-line px-5 pt-5 pb-3 max-md:hidden">
        <h1 className="text-lg leading-tight font-semibold tracking-tight">
          Raporty
        </h1>
        <p className="mt-px text-[12.5px] text-muted">
          Kliknij raport, żeby go otworzyć
        </p>
      </header>

      <div className="flex-1 p-5 max-md:px-[18px] max-md:pt-0 md:overflow-y-auto">
        {reports.length === 0 ? (
          <p className="rounded-[20px] bg-tile p-4 text-sm text-muted">
            Nie masz jeszcze raportów. Przeanalizuj działkę na Mapie i kliknij
            „Dodaj raport”.
          </p>
        ) : (
          <>
            <p className="mb-2.5 text-xs font-bold tracking-[0.06em] text-muted uppercase">
              Zapisane · {reports.length}
            </p>
            {/* shortcut: jak w „Moich działkach” na telefonie przewija się sama lista; przy długiej liście — paginacja */}
            <ul className="flex flex-col gap-2 max-md:max-h-[45dvh] max-md:overflow-y-auto">
              {reports.map(({ id, created_at, tresc }) => (
                <li key={id}>
                  <button
                    type="button"
                    aria-current={id === selectedId || undefined}
                    onClick={() => onSelect({ id, created_at, tresc })}
                    className="flex w-full flex-col rounded-[14px] bg-tile px-3.5 py-3 text-left transition hover:bg-leaf-soft aria-[current]:bg-leaf-soft"
                  >
                    <span className="text-sm font-bold break-all tabular-nums">
                      {tresc.nazwa}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1.5 text-[12.5px]">
                      <VerdictDot cls={tresc.werdykt.class} />
                      {tresc.werdykt.label}
                    </span>
                    <span className="text-[12.5px] text-muted">
                      {tresc.uprawa} · dodano {formatDatePl(created_at)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </aside>
  );
}
