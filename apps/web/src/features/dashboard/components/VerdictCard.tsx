import type { DroughtClass } from "@/features/water-assessment";

/** Wynik oceny stanu wody (krok 8) — to, co trafia do raportu. */
export type Verdict = {
  class: DroughtClass;
  label: string;
  reasons: string[];
  notes: string[];
};

const DOT: Record<DroughtClass, string> = {
  alarm: "bg-[#c8452e]",
  ostrzezenie: "bg-[#e07b2a]",
  obserwacja: "bg-[#d9b22b]",
  czesciowa_regeneracja: "bg-[#8bbf5a]",
  calkowita_regeneracja: "bg-leaf",
  brak_suszy: "bg-leaf",
};

export function VerdictDot({ cls }: { cls: DroughtClass }) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block size-2.5 shrink-0 rounded-full ${DOT[cls]}`}
    />
  );
}

// Werdykt z uzasadnieniem: na Mapie po analizie i w rozwiniętym raporcie.
export default function VerdictCard({ verdict }: { verdict: Verdict }) {
  return (
    <div className="flex flex-col gap-2 text-sm">
      <p className="flex items-center gap-2 font-bold">
        <VerdictDot cls={verdict.class} />
        {verdict.label}
      </p>
      {verdict.reasons.length > 0 && (
        <ul className="list-disc pl-5 text-[13px] tabular-nums">
          {verdict.reasons.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      )}
      {verdict.notes.length > 0 && (
        <ul className="flex flex-col gap-1 text-[12.5px] leading-snug text-muted">
          {verdict.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
