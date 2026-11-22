/** Etap IV raportu (krok 14): na ile można ufać werdyktowi. */
export type Signal = {
  name: "opad" | "gleba" | "rosliny";
  /** null – brak danych; true/false – czy sygnał zgadza się z werdyktem. */
  agrees: boolean | null;
  text: string;
};

export type Confidence = {
  level: "wysoka" | "srednia" | "niska";
  /** Ile z 3 sygnałów zgadza się z werdyktem. */
  agreeing: number;
  signals: Signal[];
  /** Ile wody brakuje w glebie [mm] dla granic przedziału WOD (sprawdzenie 1). */
  deficitRangeMm?: [number, number];
  /** Co dodatkowo obniża pewność (sprawdzenie 3). */
  notes: string[];
};

const LEVEL: Record<Confidence["level"], [string, string]> = {
  wysoka: ["wysoka", "bg-leaf-soft text-leaf"],
  srednia: ["średnia", "bg-[#fbf0d4] text-[#8a6a0c]"],
  niska: ["niska", "bg-[#fbe3dd] text-[#a93824]"],
};

const NAME: Record<Signal["name"], string> = {
  opad: "Opad",
  gleba: "Gleba",
  rosliny: "Rośliny",
};

const MARK = (agrees: boolean | null) =>
  agrees === null ? "–" : agrees ? "✓" : "✗";

const mm = (x: number) => Math.round(x);

export default function ConfidenceInfo({ value }: { value: Confidence }) {
  const [label, badge] = LEVEL[value.level];
  return (
    <div className="flex flex-col gap-1.5 text-[12.5px] leading-snug">
      <p className="flex flex-wrap items-center gap-2 text-sm font-semibold">
        Pewność:
        <span className={`rounded-full px-2 py-0.5 text-[12px] ${badge}`}>
          {label}
        </span>
        <span className="text-[12.5px] font-normal text-muted">
          {value.agreeing} z 3 sygnałów zgodne z werdyktem
        </span>
      </p>
      <ul className="flex flex-col gap-0.5 text-muted">
        {value.signals.map((s) => (
          <li key={s.name}>
            <span aria-hidden="true" className="inline-block w-4 font-bold">
              {MARK(s.agrees)}
            </span>
            <span className="font-semibold text-soil">{NAME[s.name]}:</span>{" "}
            {s.text}
          </li>
        ))}
      </ul>
      {value.deficitRangeMm && (
        <p>
          W glebie brakuje {mm(value.deficitRangeMm[0])}–
          {mm(value.deficitRangeMm[1])} mm wody (zależnie od dokładnego składu
          gleby).
        </p>
      )}
      {value.notes.map((n) => (
        <p key={n} className="text-muted">
          {n}
        </p>
      ))}
    </div>
  );
}
