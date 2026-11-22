import type { Report } from "../lib/report";
import PrintButton from "./PrintButton";

// Widok raportu dla rolnika (pkt 3.3.5): stan → przyczyny → rekomendacje → pewność → braki,
// ograniczenia, źródła. Zapis: druk przeglądarki do PDF (pkt 3.3.6).

const GROUP_LABELS = {
  retencja: "Retencja",
  agrotechnika: "Agrotechnika",
  nawadnianie: "Nawadnianie",
} as const;

const plDate = (iso: string) => iso.slice(0, 10).split("-").reverse().join(".");

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="break-inside-avoid border-t border-line py-5">
      <h2 className="mb-2 text-lg font-semibold tracking-tight">{title}</h2>
      {children}
    </section>
  );
}

function Lines({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1.5 pl-5 text-[15px] leading-relaxed">
      {items.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ul>
  );
}

export default function ReportView({ report: r }: { report: Report }) {
  return (
    <article className="mx-auto max-w-3xl px-5 py-8 print:max-w-none print:p-0">
      <header className="flex flex-wrap items-start justify-between gap-4 pb-5">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">
            Raport wodny działki {r.parcel.id}
          </h1>
          <p className="mt-1 text-sm text-muted">
            {r.crop} · data analizy {plDate(r.analysisDate)} ·{" "}
            {r.parcel.areaHa.toFixed(2).replace(".", ",")} ha · wygenerowano{" "}
            {plDate(r.generatedAt)}
          </p>
        </div>
        <div className="print:hidden">
          <PrintButton />
        </div>
      </header>

      <div className="rounded-[20px] bg-tile p-4">
        <p className="text-lg font-semibold">{r.status.label}</p>
        <div className="mt-2">
          <Lines items={r.summary.slice(1)} />
        </div>
      </div>

      <Section title="1. Stan wody na działce">
        {r.status.facts.length > 0 ? (
          <Lines items={[...r.status.facts, ...r.status.notes]} />
        ) : (
          <p className="text-[15px]">
            Nie udało się ocenić stanu wody – patrz „Czego nie wiemy”.
          </p>
        )}
        <h3 className="mt-4 mb-1.5 text-sm font-semibold">
          Jak często to się tu zdarza (ostatnie 10 lat)
        </h3>
        <Lines items={r.susceptibility} />
      </Section>

      <Section title="2. Przyczyny">
        <Lines items={r.causes.text} />
      </Section>

      <Section title="3. Co zrobić">
        {r.recommendations.length === 0 && (
          <p className="text-[15px]">
            Dane nie dają podstaw do konkretnych rekomendacji – nie podajemy
            porad ogólnych.
          </p>
        )}
        <ol className="space-y-4">
          {r.recommendations.map((rec) => (
            <li key={rec.title} className="break-inside-avoid">
              <p className="text-xs font-semibold tracking-wide text-leaf-2 uppercase">
                {GROUP_LABELS[rec.group]}
              </p>
              <p className="font-semibold">{rec.title}</p>
              <p className="mt-1 text-[15px] leading-relaxed">{rec.text}</p>
              <p className="mt-1 text-[13px] text-muted">
                Dlaczego: {rec.signal}.
              </p>
            </li>
          ))}
        </ol>
      </Section>

      <Section title={`4. Pewność oceny: ${r.confidence.level}`}>
        <Lines items={r.confidence.checks} />
      </Section>

      <Section title="5. Czego nie wiemy">
        <Lines items={r.missing} />
      </Section>

      <Section title="6. Ograniczenia raportu">
        <Lines items={r.limitations} />
      </Section>

      <Section title="7. Źródła danych">
        <ul className="list-disc space-y-1.5 pl-5 text-sm leading-relaxed">
          {r.sources.map((s) => (
            <li key={s.name + s.url}>
              {s.name}
              {s.detail && ` – ${s.detail}`} ({s.url}), pobrano{" "}
              {plDate(s.retrievedAt)}
            </li>
          ))}
        </ul>
      </Section>
    </article>
  );
}
