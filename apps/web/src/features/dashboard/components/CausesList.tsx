/** Etap II raportu: czynnik niedoboru wody i jego wpływ (lista z Podstaw naukowych KOWR, s. 2). */
export type Cause = {
  factor: "pogoda" | "gleba" | "odplyw" | "uprawa";
  effect: "przyczyna" | "neutralny" | "korzysc" | "brak_danych";
  text: string;
};

export type CausesResult = {
  /** Zdanie zbiorcze, gdy niedobór nie jest większy niż typowy (krok 10). */
  summary?: string;
  causes: Cause[];
};

const FACTOR: Record<Cause["factor"], string> = {
  pogoda: "Pogoda",
  gleba: "Gleba",
  odplyw: "Odpływ wody",
  uprawa: "Uprawa",
};

const EFFECT: Record<Cause["effect"], [string, string]> = {
  przyczyna: ["Przyczyna", "bg-[#fbe3dd] text-[#a93824]"],
  neutralny: ["Bez wpływu", "bg-white text-muted"],
  korzysc: ["Pomaga", "bg-leaf-soft text-leaf"],
  brak_danych: ["Brak danych", "bg-white text-muted"],
};

export default function CausesList({ result }: { result: CausesResult }) {
  return (
    <div className="flex flex-col gap-2.5">
      {result.summary && <p className="text-sm">{result.summary}</p>}
      <ul className="flex flex-col gap-2.5">
        {result.causes.map((c) => {
          const [label, badge] = EFFECT[c.effect];
          return (
            <li key={c.factor} className="flex flex-col gap-1">
              <span className="flex items-center justify-between gap-2 text-sm font-bold">
                {FACTOR[c.factor]}
                <span
                  className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold ${badge}`}
                >
                  {label}
                </span>
              </span>
              <span className="text-[12.5px] leading-snug text-muted">
                {c.text}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
