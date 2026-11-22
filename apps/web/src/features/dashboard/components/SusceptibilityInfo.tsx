import type { SusceptibilityResult } from "@/features/water-assessment";

/** Krok 9 – podatność działki z 10 lat (pkt 3.3.4 zadania); w raporcie bez danych dziennych. */
export type Susceptibility = Pick<
  SusceptibilityResult,
  | "frequency"
  | "kbwFrequency"
  | "riskiestMonths"
  | "sensitivePeriod"
  | "eventCriterion"
> & {
  /** Do wykresów w raporcie; brak w raportach zapisanych przed ich dodaniem. */
  years?: { year: number; event: boolean }[];
  monthlyStressShare?: SusceptibilityResult["monthlyStressShare"];
};

// Klasy jak w rekomendacjach: susza w ≥ 3 z 10 lat to co najmniej umiarkowana podatność [P].
const level = (p: number) =>
  p >= 0.5 ? "wysoka" : p >= 0.3 ? "umiarkowana" : "niska";

const pct = (x: number) => `${Math.round(x * 100)}%`;

const CRITERION: Record<Susceptibility["eventCriterion"], string> = {
  ostrzezenie: "Wysokie zagrożenie",
  obserwacja: "Umiarkowane zagrożenie",
};

export default function SusceptibilityInfo({
  value,
}: {
  value: Susceptibility;
}) {
  const { frequency: f, kbwFrequency: kbw, sensitivePeriod: sp } = value;
  return (
    <div className="flex flex-col gap-1.5 text-[12.5px] leading-snug">
      <p className="text-sm font-semibold">
        Podatność na suszę (10 lat): {level(f.p)}
      </p>
      <p>
        Susza (co najmniej „{CRITERION[value.eventCriterion]}”) w okresie
        wrażliwym uprawy ({sp.start}–{sp.end}) wystąpiła tu w {f.k} z {f.n}{" "}
        ostatnich lat – {pct(f.p)} (przy tak krótkiej serii realnie {pct(f.low)}
        –{pct(f.high)}).
      </p>
      {kbw && (
        <p className="text-muted">
          Bilans opadu i parowania poniżej progu suszy: {kbw.k} z {kbw.n} lat.
        </p>
      )}
      {value.riskiestMonths.length > 0 && (
        <p>
          Największe ryzyko niedoboru wody: {value.riskiestMonths.join(", ")}. W
          tym czasie szczególnie obserwuj stan upraw i wody.
        </p>
      )}
    </div>
  );
}
