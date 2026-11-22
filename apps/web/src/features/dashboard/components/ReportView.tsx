import { WATER_KINDS, WATER_LABELS } from "@/features/parcel/water";
import type { DroughtClass } from "@/features/water-assessment";
import { formatDatePl } from "@/lib/formatDate";
import type { Cause } from "./CausesList";
import type { Confidence } from "./ConfidenceInfo";
import type { Recommendation } from "./RecommendationsList";
import type { Report } from "./ReportsPanel";

// Raport pokazywany w miejscu mapy po kliknięciu w panelu „Raporty” i drukowany do PDF.
// Kolejność sekcji jak w zadaniu KOWR (pkt 3.2): ocena → przyczyny → retencja → agrotechnika
// → nawadnianie; potem kalendarz, liczby, ograniczenia, wskaźniki i źródła (pkt 3.3.5).
// Sam widok: wszystkie liczby i teksty pochodzą z zapisanego raportu (report.tresc).

// Przeglądarka nazywa plik PDF tytułem strony, więc na czas wydruku podmieniamy go na nazwę raportu.
function printAs(title: string) {
  const previous = document.title;
  document.title = title;
  // afterprint: Safari na iOS nie czeka w window.print() na zamknięcie okna drukowania
  window.addEventListener("afterprint", () => (document.title = previous), {
    once: true,
  });
  window.print();
}

/* ---------- werdykt jednym słowem ---------- */

type Level = "dzialaj" | "obserwuj" | "w_normie";

const LEVEL: Record<DroughtClass, Level> = {
  alarm: "dzialaj",
  ostrzezenie: "dzialaj",
  obserwacja: "obserwuj",
  czesciowa_regeneracja: "w_normie",
  calkowita_regeneracja: "w_normie",
  brak_suszy: "w_normie",
};

const LEVEL_VIEW: Record<
  Level,
  { word: string; card: string; ink: string; meaning: string }
> = {
  dzialaj: {
    word: "Działaj",
    card: "bg-[#fbe3dd]",
    ink: "text-[#a93824]",
    meaning:
      "Roślinom brakuje wody. W punkcie 3 jest lista, co zrobić i w jakiej kolejności.",
  },
  obserwuj: {
    word: "Obserwuj",
    card: "bg-[#fbf3d6]",
    ink: "text-[#7a5d06]",
    meaning:
      "Teraz nic pilnego nie musisz robić. Było sucho, więc śledź pogodę i stan działki.",
  },
  w_normie: {
    word: "W normie",
    card: "bg-leaf-soft",
    ink: "text-leaf-2",
    meaning: "Wody jest wystarczająco. Nic nie musisz teraz robić.",
  },
};

const SIGNAL_NAME: Record<Confidence["signals"][number]["name"], string> = {
  opad: "opad",
  gleba: "gleba",
  rosliny: "rośliny",
};

const LEVEL_PL: Record<Confidence["level"], string> = {
  wysoka: "wysoka",
  srednia: "średnia",
  niska: "niska",
};

// Pewność po ludzku: co się zgadza, co przeczy, czego brakuje (bez „1 z 3 sygnałów”).
function confidenceSentence(c: Confidence): string {
  const agree = c.signals.filter((s) => s.agrees === true);
  const against = c.signals.filter((s) => s.agrees === false);
  const missing = c.signals.filter((s) => s.agrees === null);
  const parts: string[] = [];
  if (agree.length > 0)
    parts.push(
      `zgadza się ${agree.map((s) => SIGNAL_NAME[s.name]).join(" i ")}`,
    );
  if (against.length > 0)
    parts.push(
      `${against.map((s) => SIGNAL_NAME[s.name]).join(" i ")} wskazuje co innego`,
    );
  if (missing.length > 0)
    parts.push(
      `brak danych: ${missing.map((s) => SIGNAL_NAME[s.name]).join(", ")}`,
    );
  const text = parts.join("; ");
  return text ? text.charAt(0).toUpperCase() + text.slice(1) + "." : "";
}

/* ---------- kiedy wykonać radę ---------- */

type When = "teraz" | "wiosna" | "po_zniwach" | "przed_siewem";

const WHEN_LABEL: Record<When, string> = {
  teraz: "Teraz",
  wiosna: "Wiosna",
  po_zniwach: "Po żniwach",
  przed_siewem: "Przed siewem",
};

// Termin zależy od rodzaju zabiegu, nie od danych – stała mapa po tytule rady
// (tytuły z features/parcel-analysis/lib/recommendations.ts). Rada spoza mapy nie ma terminu.
const WHEN_BY_TITLE: Record<string, When> = {
  Nawadnianie: "teraz",
  "Zastawka na rowie": "teraz",
  "Oczko wodne lub miejsce zatrzymania wody": "teraz",
  "Pas zieleni wzdłuż cieku": "wiosna",
  "Pas zadarniony w miejscu odpływu": "wiosna",
  "Odpływ regulowany i ochrona torfu": "wiosna",
  "Zwiększ pojemność wodną gleby": "po_zniwach",
  "Osłoń glebę": "po_zniwach",
  "Uprawa wzdłuż warstwic": "po_zniwach",
  "Ogranicz spływ wody z pola": "po_zniwach",
  "Rozważ inną uprawę w kolejnym sezonie": "przed_siewem",
};

const CALENDAR: When[] = ["teraz", "wiosna", "po_zniwach", "przed_siewem"];

/* ---------- przyczyny ---------- */

const FACTOR: Record<Cause["factor"], string> = {
  pogoda: "Pogoda",
  gleba: "Gleba",
  odplyw: "Odpływ wody",
  uprawa: "Uprawa",
};

const EFFECT: Record<
  Cause["effect"],
  { label: string; dot: string; badge: string }
> = {
  przyczyna: {
    label: "Problem",
    dot: "bg-[#c8452e]",
    badge: "bg-[#fbe3dd] text-[#a93824]",
  },
  neutralny: {
    label: "W porządku",
    dot: "bg-leaf",
    badge: "bg-white text-muted",
  },
  korzysc: {
    label: "Pomaga",
    dot: "bg-leaf",
    badge: "bg-leaf-soft text-leaf-2",
  },
  brak_danych: {
    label: "Brak danych",
    dot: "bg-field",
    badge: "bg-white text-muted",
  },
};

const FIX: Partial<Record<Cause["factor"], string>> = {
  pogoda:
    "Na pogodę nie masz wpływu. Zatrzymaj wodę, która spadnie: zobacz punkt 3",
  odplyw: "Spowolnij odpływ wody z pola: zobacz punkt 3",
  gleba: "Pomoże zwiększenie pojemności wodnej gleby: zobacz punkt 3",
  uprawa: "Rozważ uprawę lepiej znoszącą suszę: zobacz punkt 3",
};

/* ---------- drobne elementy ---------- */

const pct = (x: number) => `${Math.round(x * 100)}%`;

const km = (m: number) =>
  m === 0
    ? "na działce"
    : m < 1000
      ? `${m} m`
      : `${(m / 1000).toFixed(1).replace(".", ",")} km`;

const Section = ({
  n,
  title,
  lead,
  children,
  className = "",
}: {
  n?: number;
  title: string;
  lead?: string;
  children: React.ReactNode;
  className?: string;
}) => (
  <section className={`flex flex-col gap-3 ${className}`}>
    <div>
      <h3 className="flex items-center gap-2 text-lg font-bold tracking-tight">
        {n && (
          <span className="grid size-[22px] place-items-center rounded-full bg-soil text-[11.5px] text-white">
            {n}
          </span>
        )}
        {title}
      </h3>
      {lead && <p className="mt-0.5 text-[13px] text-muted">{lead}</p>}
    </div>
    {children}
  </section>
);

const GroupLabel = ({ children }: { children: React.ReactNode }) => (
  <p className="mt-2 text-xs font-bold tracking-[0.06em] text-muted uppercase">
    {children}
  </p>
);

function RecCard({ r, water = false }: { r: Recommendation; water?: boolean }) {
  const when = WHEN_BY_TITLE[r.title];
  return (
    <li
      className={`flex flex-col gap-1 rounded-[18px] p-4 break-inside-avoid ${water ? "bg-[#e5f3fb]" : "bg-tile"}`}
    >
      <span className="flex items-start justify-between gap-3 text-sm font-bold">
        {r.title}
        {when && (
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
              when === "teraz"
                ? "bg-leaf text-white"
                : "bg-leaf-soft text-leaf-2"
            }`}
          >
            {WHEN_LABEL[when]}
          </span>
        )}
      </span>
      <span className="text-[12.5px] leading-snug">{r.text}</span>
      <span className="text-[11.5px] text-muted">
        Na podstawie: {r.signal}
        {r.tentative && " · do rozważenia"}
      </span>
    </li>
  );
}

/* ---------- raport ---------- */

export default function ReportView({ report }: { report: Report }) {
  const {
    nazwa,
    dzialka_id,
    uprawa,
    data_analizy,
    werdykt,
    przyczyny,
    pewnosc,
    rekomendacje,
    wody,
    podatnosc,
    zrodla,
    obliczono,
    braki,
    ograniczenia,
    powierzchnia_ha,
  } = report.tresc;
  const missing = braki ?? [];
  const limits = ograniczenia ?? [];
  const level = LEVEL_VIEW[LEVEL[werdykt.class]];
  const recs = rekomendacje?.items ?? [];
  const byGroup = (g: Recommendation["group"]) =>
    recs.filter((r) => r.group === g);
  const irrigation = byGroup("nawadnianie");
  const years = podatnosc?.years ?? [];
  const months = podatnosc?.monthlyStressShare ?? [];
  const maxShare = Math.max(0, ...months.map((m) => m.share));
  const risky = new Set(podatnosc?.riskiestMonths ?? []);
  const waters = wody
    ? WATER_KINDS.flatMap((k) => {
        const w = wody.nearest[k];
        return w ? [{ kind: k, ...w }] : [];
      })
    : [];
  // „Działka 50/2” zamiast pełnego identyfikatora – pełny jest w podtytule.
  const shortId = dzialka_id.split(".").pop() ?? dzialka_id;

  return (
    <article
      data-print
      className="mx-auto flex max-w-3xl flex-col gap-7 px-5 py-8 print:max-w-none print:gap-5 print:p-0"
    >
      {/* nagłówek */}
      <header>
        <p className="flex items-center gap-2 text-xs font-semibold text-muted">
          <span
            aria-hidden="true"
            className="size-[18px] rounded-full bg-[radial-gradient(circle_at_35%_35%,#7bc24f,#1f9d50_60%,#17803f)]"
          />
          Kropla · raport działki
        </p>
        <h2 className="mt-1.5 text-[28px] leading-tight font-bold tracking-tight">
          Działka {shortId}
        </h2>
        <p className="mt-1 text-[13px] text-muted">
          <b className="font-semibold text-soil">{uprawa}</b> · nr ewid.{" "}
          {dzialka_id}
          {powierzchnia_ha !== undefined &&
            ` · ${powierzchnia_ha.toFixed(2).replace(".", ",")} ha`}{" "}
          · stan na{" "}
          <b className="font-semibold text-soil">
            {formatDatePl(data_analizy)}
          </b>
          {obliczono && ` · obliczono ${formatDatePl(obliczono)}`}
        </p>
        <button
          type="button"
          onClick={() => printAs(nazwa)}
          className="btn-ghost mt-3 print:hidden"
        >
          Pobierz PDF / drukuj
        </button>
      </header>

      {/* 1. ocena */}
      <Section n={1} title="Ocena sytuacji wodnej">
        <div
          className={`flex flex-col gap-2 rounded-[24px] p-5 break-inside-avoid ${level.card}`}
        >
          <p
            className={`text-[34px] leading-none font-extrabold tracking-tight ${level.ink}`}
          >
            {level.word}
          </p>
          <p className="text-[13px] font-semibold">{werdykt.label}</p>
          <p className="text-[15px] leading-snug">
            {level.meaning}
            {podatnosc && podatnosc.riskiestMonths.length > 0 && (
              <>
                {" "}
                Najważniejszy czas dla tej działki to{" "}
                <b>{podatnosc.riskiestMonths.join(" i ")}</b>.
              </>
            )}
          </p>
          {pewnosc && (
            <p className="mt-1 self-start rounded-full bg-white px-3 py-1 text-[12px] text-muted">
              Pewność wyniku:{" "}
              <b className="text-soil">{LEVEL_PL[pewnosc.level]}</b>.{" "}
              {confidenceSentence(pewnosc)}
            </p>
          )}
        </div>

        {(years.length > 0 || months.length > 0) && (
          <div className="grid gap-3 sm:grid-cols-2 print:grid-cols-2">
            {years.length > 0 && podatnosc && (
              <div className="rounded-[18px] bg-tile p-4 break-inside-avoid">
                <p className="text-[13.5px] font-bold">
                  Ostatnie {years.length} lat na tej działce
                </p>
                <p className="mb-3 text-[12px] text-muted">
                  Susza w okresie wrażliwym uprawy: {podatnosc.frequency.k} z{" "}
                  {podatnosc.frequency.n} lat
                </p>
                <ol
                  className="grid gap-1"
                  style={{
                    gridTemplateColumns: `repeat(${years.length}, 1fr)`,
                  }}
                >
                  {years.map((y) => (
                    <li
                      key={y.year}
                      className="text-center text-[10.5px] text-muted"
                    >
                      <span
                        className={`mb-1 block h-6 rounded-[7px] ${y.event ? "bg-[#c8452e]" : "bg-[#dfe6dc]"}`}
                        title={y.event ? "susza" : "bez suszy"}
                      />
                      {String(y.year).slice(2)}
                    </li>
                  ))}
                </ol>
                <p className="mt-2 flex gap-3 text-[11px] text-muted">
                  <span className="flex items-center gap-1">
                    <i className="size-2 rounded-sm bg-[#c8452e]" /> susza
                  </span>
                  <span className="flex items-center gap-1">
                    <i className="size-2 rounded-sm bg-[#dfe6dc]" /> bez suszy
                  </span>
                </p>
              </div>
            )}
            {months.length > 0 && maxShare > 0 && (
              <div className="rounded-[18px] bg-tile p-4 break-inside-avoid">
                <p className="text-[13.5px] font-bold">Kiedy brakuje wody</p>
                <p className="mb-3 text-[12px] text-muted">
                  Odsetek dni, w których roślinom brakowało wody (średnio z 10
                  lat)
                </p>
                <ol
                  className="grid h-[92px] items-end gap-1.5"
                  style={{
                    gridTemplateColumns: `repeat(${months.length}, 1fr)`,
                  }}
                >
                  {months.map((m) => {
                    const hi = risky.has(m.name);
                    return (
                      <li
                        key={m.month}
                        className={`flex h-full flex-col items-center justify-end text-[10.5px] ${hi ? "font-semibold text-soil" : "text-muted"}`}
                      >
                        <b className="mb-0.5 text-[10.5px] font-semibold text-soil">
                          {pct(m.share)}
                        </b>
                        <span
                          className={`block w-full rounded-t-md rounded-b-sm ${hi ? "bg-[#d9b22b]" : "bg-[#cfd8cb]"}`}
                          style={{
                            height: `${Math.max(2, (m.share / maxShare) * 60)}px`,
                          }}
                        />
                        {m.name.slice(0, 3)}
                      </li>
                    );
                  })}
                </ol>
              </div>
            )}
          </div>
        )}
      </Section>

      {/* 2. przyczyny */}
      {przyczyny && (
        <Section
          n={2}
          title="Skąd ten wynik"
          lead="Cztery rzeczy, które sprawdziliśmy. Przy każdym problemie jest rada."
        >
          {przyczyny.summary && <p className="text-sm">{przyczyny.summary}</p>}
          <ul className="flex flex-col divide-y divide-white overflow-hidden rounded-[20px] bg-tile">
            {przyczyny.causes.map((c) => {
              const e = EFFECT[c.effect];
              return (
                <li
                  key={c.factor}
                  className="grid grid-cols-[10px_1fr_auto] items-start gap-3 px-4 py-3 break-inside-avoid"
                >
                  <span className={`mt-1.5 size-2.5 rounded-full ${e.dot}`} />
                  <span className="flex flex-col gap-0.5">
                    <b className="text-sm">{FACTOR[c.factor]}</b>
                    <span className="text-[12.5px] leading-snug">{c.text}</span>
                    {c.effect === "przyczyna" && FIX[c.factor] && (
                      <span className="mt-1 text-[12.5px] font-semibold text-leaf">
                        {FIX[c.factor]}
                      </span>
                    )}
                  </span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-[11.5px] font-semibold whitespace-nowrap ${e.badge}`}
                  >
                    {e.label}
                  </span>
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      {/* 3. rekomendacje: retencja → agrotechnika → nawadnianie */}
      {rekomendacje && (
        <Section
          n={3}
          title="Co zrobić"
          lead="Najpierw zatrzymanie wody, potem uprawa, na końcu nawadnianie. Przy każdej radzie piszemy, kiedy ją zrobić i na jakich danych się opiera."
          className="print:break-before-page"
        >
          {byGroup("retencja").length > 0 && (
            <>
              <GroupLabel>Retencja: zatrzymaj wodę na polu</GroupLabel>
              <ul className="flex flex-col gap-2.5">
                {byGroup("retencja").map((r) => (
                  <RecCard key={r.title} r={r} />
                ))}
              </ul>
            </>
          )}
          {byGroup("agrotechnika").length > 0 && (
            <>
              <GroupLabel>
                Agrotechnika: niech gleba trzyma więcej wody
              </GroupLabel>
              <ul className="flex flex-col gap-2.5">
                {byGroup("agrotechnika").map((r) => (
                  <RecCard key={r.title} r={r} />
                ))}
              </ul>
            </>
          )}
          {/* etykieta i karta nawadniania razem – bez urwanego nagłówka na końcu strony */}
          <div className="flex flex-col gap-2.5 break-inside-avoid">
            <GroupLabel>Nawadnianie</GroupLabel>
            {irrigation.length > 0 ? (
              <ul className="flex flex-col gap-2.5">
                {irrigation.map((r) => (
                  <RecCard key={r.title} r={r} water />
                ))}
              </ul>
            ) : (
              <p className="rounded-[18px] bg-[#e5f3fb] p-4 text-[12.5px] leading-snug break-inside-avoid">
                <b className="block text-sm">Teraz nie trzeba nawadniać</b>
                Rośliny nie są w stresie wodnym.
                {podatnosc &&
                  podatnosc.riskiestMonths.length > 0 &&
                  ` W miesiącach ${podatnosc.riskiestMonths.join(" i ")} sprawdzaj działkę w Kropli raz w tygodniu.`}
              </p>
            )}
          </div>
          {rekomendacje.notes.map((n) => (
            <p key={n} className="text-[12px] leading-snug text-muted">
              {n}
            </p>
          ))}
        </Section>
      )}

      {/* 4. kalendarz – te same rady ułożone po kolei w roku */}
      {recs.some((r) => WHEN_BY_TITLE[r.title]) && (
        <Section
          n={4}
          title="Twój kalendarz"
          lead="To samo co wyżej, ułożone po kolei w roku."
          className="break-inside-avoid"
        >
          <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4 print:grid-cols-4">
            {CALENDAR.map((w) => {
              const items = recs.filter((r) => WHEN_BY_TITLE[r.title] === w);
              if (items.length === 0) return null;
              return (
                <li
                  key={w}
                  className={`border-t-[3px] pt-2 text-[12.5px] ${w === "teraz" ? "border-leaf" : "border-line"}`}
                >
                  <p
                    className={`mb-1 text-[11.5px] font-bold tracking-[0.05em] uppercase ${w === "teraz" ? "text-leaf" : "text-muted"}`}
                  >
                    {WHEN_LABEL[w]}
                  </p>
                  <ul className="list-disc pl-4">
                    {items.map((r) => (
                      <li key={r.title}>{r.title}</li>
                    ))}
                  </ul>
                </li>
              );
            })}
          </ol>
        </Section>
      )}

      {/* liczby */}
      {waters.length > 0 && (
        <Section title="Woda w pobliżu" className="break-inside-avoid">
          <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 print:grid-cols-4">
            {waters.map((w) => (
              <li key={w.kind} className="rounded-[18px] bg-tile px-3.5 py-3">
                <p className="text-[11.5px] text-muted">
                  {WATER_LABELS[w.kind]}
                </p>
                <p className="text-xl font-bold tracking-tight tabular-nums">
                  {km(w.distance_m)}
                </p>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-muted">
            Od krawędzi działki · dane © OpenStreetMap, OpenFreeMap
          </p>
        </Section>
      )}

      {/* czego nie wiemy */}
      <Section title="Czego nie wiemy" className="break-inside-avoid">
        <div className="rounded-[18px] bg-tile p-4 text-[12.5px] leading-snug">
          To wynik obliczeń z danych publicznych, nie pomiar na Twoim polu.
          {missing.length > 0 && (
            <ul className="mt-1 list-disc pl-5">
              {missing.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
          )}
        </div>
      </Section>

      {/* wskaźniki i metody – zawsze widoczne */}
      {(pewnosc || podatnosc || limits.length > 0) && (
        <Section title="Wskaźniki i metody">
          <div className="flex flex-col gap-3 rounded-[18px] bg-tile p-4 text-[12.5px] leading-snug">
            {pewnosc && (
              <div>
                <p className="font-bold">
                  Pewność werdyktu: {LEVEL_PL[pewnosc.level]} (
                  {pewnosc.agreeing} z 3 sygnałów zgodne)
                </p>
                <ul className="mt-1 flex flex-col gap-0.5 text-muted">
                  {pewnosc.signals.map((s) => (
                    <li key={s.name}>
                      <span className="inline-block w-4 font-bold">
                        {s.agrees === null ? "–" : s.agrees ? "✓" : "✗"}
                      </span>
                      <span className="font-semibold text-soil">
                        {SIGNAL_NAME[s.name].charAt(0).toUpperCase() +
                          SIGNAL_NAME[s.name].slice(1)}
                        :
                      </span>{" "}
                      {s.text}
                    </li>
                  ))}
                </ul>
                {pewnosc.deficitRangeMm && (
                  <p className="mt-1">
                    W glebie brakuje {Math.round(pewnosc.deficitRangeMm[0])}–
                    {Math.round(pewnosc.deficitRangeMm[1])} mm wody.
                  </p>
                )}
                {pewnosc.notes.map((n) => (
                  <p key={n} className="text-muted">
                    {n}
                  </p>
                ))}
              </div>
            )}
            {werdykt.reasons.length > 0 && (
              <div>
                <p className="font-bold">Pomiary dla działki</p>
                <ul className="mt-1 list-disc pl-5 tabular-nums">
                  {werdykt.reasons.map((r) => (
                    <li key={r}>{r}</li>
                  ))}
                </ul>
              </div>
            )}
            {podatnosc && (
              <div>
                <p className="font-bold">
                  Podatność na suszę z {podatnosc.frequency.n} lat
                </p>
                <dl className="mt-1 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
                  <dt>
                    Susza w okresie wrażliwym ({podatnosc.sensitivePeriod.start}
                    –{podatnosc.sensitivePeriod.end})
                  </dt>
                  <dd className="text-right font-semibold tabular-nums">
                    {podatnosc.frequency.k} z {podatnosc.frequency.n} lat ·{" "}
                    {pct(podatnosc.frequency.p)}
                  </dd>
                  <dt>Realny przedział przy tak krótkiej serii</dt>
                  <dd className="text-right font-semibold tabular-nums">
                    {pct(podatnosc.frequency.low)}–
                    {pct(podatnosc.frequency.high)}
                  </dd>
                  {podatnosc.kbwFrequency && (
                    <>
                      <dt>Bilans opadu i parowania poniżej progu suszy</dt>
                      <dd className="text-right font-semibold tabular-nums">
                        {podatnosc.kbwFrequency.k} z {podatnosc.kbwFrequency.n}{" "}
                        lat
                      </dd>
                    </>
                  )}
                </dl>
              </div>
            )}
            {limits.length > 0 && (
              <div>
                <p className="font-bold">
                  Jak liczymy i czego model nie uwzględnia
                </p>
                <ul className="mt-1 list-disc pl-5">
                  {limits.map((l) => (
                    <li key={l}>{l}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Section>
      )}

      {/* źródła */}
      {zrodla && zrodla.length > 0 && (
        <Section
          title="Źródła danych"
          lead="Wszystkie dane są publiczne i bezpłatne. Obok data pobrania."
          className="break-inside-avoid"
        >
          <ul className="flex flex-col gap-2 rounded-[18px] bg-tile p-4 text-[12.5px] leading-snug">
            {zrodla.map((z) => (
              <li key={z.name} className="grid grid-cols-[1fr_auto] gap-4">
                <span>
                  <a
                    href={z.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline decoration-line underline-offset-2 hover:text-leaf"
                  >
                    {z.name}
                  </a>
                  {z.detail && !z.detail.trim().startsWith("{") && (
                    <span className="block text-[11.5px] text-muted">
                      {z.detail.replace(/\{[^}]*\}/g, "").trim()}
                    </span>
                  )}
                </span>
                <span className="text-muted tabular-nums">
                  {formatDatePl(z.retrievedAt)}
                </span>
              </li>
            ))}
          </ul>
        </Section>
      )}

      <footer className="flex justify-between border-t border-line pt-3 text-[11.5px] text-muted">
        <span>Kropla · raport dla działki {dzialka_id}</span>
        {obliczono && <span>obliczono {formatDatePl(obliczono)}</span>}
      </footer>
    </article>
  );
}
