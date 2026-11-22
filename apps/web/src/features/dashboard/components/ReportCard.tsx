// Kafelek sekcji raportu — jak karty Pogody i „Odległość od wody”: szare tło, nagłówek kapitalikami.
export default function ReportCard({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="flex flex-col gap-3 rounded-[20px] bg-tile p-4 break-inside-avoid">
      <h2 className="text-xs font-bold tracking-[0.06em] text-muted uppercase">
        {title}
      </h2>
      {children}
    </section>
  );
}
