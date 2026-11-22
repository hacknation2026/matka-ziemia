import { parseAnalysisParams } from "@/features/parcel-analysis";
import { isValidParcelId, UldkError } from "@/features/parcel/uldk";
import { generateReport, ReportView } from "@/features/report";

// Raport dla rolnika: /raport?id=141201_1.0001.6509&crop=Kukurydza&analysisDate=2025-07-15
// Liczony przy każdym wejściu z danych źródłowych (pkt 3.3.4 zadania).

export const maxDuration = 60;
export const metadata = { title: "Raport wodny działki" };

function Message({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid h-full place-items-center p-6 text-center">
      <p role="alert" className="max-w-md text-[15px]">
        {children}
      </p>
    </main>
  );
}

export default async function ReportPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id, crop, analysisDate } = parseAnalysisParams(await searchParams);
  if (!id || !isValidParcelId(id) || !crop || !analysisDate) {
    return (
      <Message>
        Brakuje numeru działki, uprawy albo daty analizy (dzisiaj lub dzień z
        ostatnich 10 lat). Wróć do aplikacji i kliknij „Analizuj działkę”.
      </Message>
    );
  }

  let report;
  try {
    report = await generateReport({ parcelId: id, crop, date: analysisDate });
  } catch (err) {
    if (!(err instanceof UldkError)) console.error("raport:", err);
    return (
      <Message>
        {err instanceof UldkError
          ? err.message
          : "Nie udało się przygotować raportu. Spróbuj ponownie za chwilę."}
      </Message>
    );
  }
  // html i body mają stałą wysokość okna – przewijamy tutaj, a w druku puszczamy na kolejne strony.
  return (
    <main className="h-full overflow-y-auto print:h-auto print:overflow-visible">
      <ReportView report={report} />
    </main>
  );
}
