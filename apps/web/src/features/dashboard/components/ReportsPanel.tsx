import type { ParcelPositions } from "@/features/maps";
import type { WaterResult } from "@/features/parcel/water";
import type { DataSource } from "@/features/water-assessment";
import { formatDatePl } from "@/lib/formatDate";
import type { CausesResult } from "./CausesList";
import type { Confidence } from "./ConfidenceInfo";
import type { RecommendationsResult } from "./RecommendationsList";
import type { Susceptibility } from "./SusceptibilityInfo";
import { VerdictDot, type Verdict } from "./VerdictCard";

/** Kolumna raporty.tresc: etapy I (werdykt), II (przyczyny), III (rekomendacje), IV (pewność). */
export type ReportContent = {
  /** Nazwa działki (lub jej numer) + data analizy, nadana przy zapisie. */
  nazwa: string;
  dzialka_id: string;
  uprawa: string;
  data_analizy: string;
  werdykt: Verdict;
  /** Brak w raportach zapisanych przed dodaniem etapu II. */
  przyczyny?: CausesResult;
  /** Brak w raportach zapisanych przed dodaniem etapu IV. */
  pewnosc?: Confidence;
  /** Brak w raportach zapisanych przed dodaniem etapu III. */
  rekomendacje?: RecommendationsResult;
  /** Najbliższe wody (OSM); brak, gdy nie wczytały się przed zapisem. */
  wody?: WaterResult;
  // Pola niżej (pkt 3.3.4–5 zadania) – brak w raportach zapisanych przed ich dodaniem.
  podatnosc?: Susceptibility;
  /** Źródła danych z datą pobrania. */
  zrodla?: DataSource[];
  /** Kiedy policzono ocenę (ISO). */
  obliczono?: string;
  /** Czego brakowało w danych (pole `missing` z oceny). */
  braki?: string[];
  ograniczenia?: string[];
  /** Powierzchnia działki [ha]; brak w raportach zapisanych przed jej dodaniem. */
  powierzchnia_ha?: number;
  /** obrys działki do mapki w raporcie (starsze raporty go nie mają) */
  obrys?: ParcelPositions;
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
  onDelete: (report: Report) => void;
};

export default function ReportsPanel({
  reports,
  selectedId,
  onSelect,
  onDelete,
}: Props) {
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
              {reports.map((report) => {
                const { id, created_at, tresc } = report;
                return (
                  <li
                    key={id}
                    className={`flex items-center rounded-[14px] transition hover:bg-leaf-soft ${
                      id === selectedId ? "bg-leaf-soft" : "bg-tile"
                    }`}
                  >
                    <button
                      type="button"
                      aria-current={id === selectedId || undefined}
                      onClick={() => onSelect(report)}
                      className="flex min-w-0 flex-1 flex-col px-3.5 py-3 text-left"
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
                    <button
                      type="button"
                      title="Usuń raport"
                      aria-label={`Usuń raport ${tresc.nazwa}`}
                      onClick={() => onDelete(report)}
                      className="mr-2 grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted transition hover:bg-white hover:text-[#c8452e]"
                    >
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                      </svg>
                    </button>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </aside>
  );
}
