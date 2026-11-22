/** Etap III raportu: rekomendacja z sygnałem, który ją uruchomił (krok 12b). */
export type Recommendation = {
  group: "retencja" | "agrotechnika" | "nawadnianie";
  title: string;
  text: string;
  /** Bez sygnału rekomendacja nie trafia do raportu (krok 12b). */
  signal: string;
  /** „Do rozważenia” – brakuje danych, żeby ją potwierdzić (np. NMT). */
  tentative?: boolean;
};

export type RecommendationsResult = {
  items: Recommendation[];
  /** Czego nie policzyliśmy i dlaczego. */
  notes: string[];
};

// Kolejność grup zawsze: retencja → agrotechnika → nawadnianie (Podstawy naukowe KOWR).
const GROUPS: [Recommendation["group"], string][] = [
  ["retencja", "Retencja"],
  ["agrotechnika", "Agrotechnika"],
  ["nawadnianie", "Nawadnianie"],
];

export default function RecommendationsList({
  result,
}: {
  result: RecommendationsResult;
}) {
  return (
    <div className="flex flex-col gap-3">
      {GROUPS.map(([group, label]) => {
        const items = result.items.filter((r) => r.group === group);
        if (items.length === 0) return null;
        return (
          <div key={group} className="flex flex-col gap-2">
            <h4 className="text-xs font-bold tracking-[0.06em] text-leaf-2 uppercase">
              {label}
            </h4>
            <ul className="flex flex-col gap-2.5">
              {items.map((r) => (
                <li key={r.title} className="flex flex-col gap-1">
                  <span className="flex items-center justify-between gap-2 text-sm font-bold">
                    {r.title}
                    {r.tentative && (
                      <span className="shrink-0 rounded-full bg-white px-2 py-0.5 text-[11.5px] font-semibold text-muted">
                        do rozważenia
                      </span>
                    )}
                  </span>
                  <span className="text-[12.5px] leading-snug">{r.text}</span>
                  <span className="text-[11.5px] text-muted">
                    Na podstawie: {r.signal}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      {result.items.length === 0 && (
        <p className="text-sm">
          Dane nie wskazują działań potrzebnych w tej chwili.
        </p>
      )}
      {result.notes.map((n) => (
        <p key={n} className="text-[12px] leading-snug text-muted">
          {n}
        </p>
      ))}
    </div>
  );
}
