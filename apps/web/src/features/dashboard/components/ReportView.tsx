import { WATER_KINDS, WATER_LABELS } from "@/features/parcel/water";
import type { DroughtClass } from "@/features/water-assessment";
import { formatDatePl } from "@/lib/formatDate";
import type { Cause } from "./CausesList";
import type { Confidence } from "./ConfidenceInfo";
import type { Recommendation } from "./RecommendationsList";
import ReportMap from "./ReportMap";
import type { Report } from "./ReportsPanel";

// Raport pokazywany w miejscu mapy po kliknięciu w panelu „Raporty” i drukowany do PDF.
// Kolejność sekcji jak w zadaniu KOWR (pkt 3.2): ocena → przyczyny → retencja → agrotechnika
// → nawadnianie; potem kalendarz, woda w pobliżu, ograniczenia, wskaźniki i źródła (pkt 3.3.5).
// Sam widok: wszystkie liczby i teksty pochodzą z zapisanego raportu (report.tresc).
// Odnośniki #… działają na ekranie i w PDF zapisanym z przeglądarki.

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

/* ---------- werdykt: kolor + opis stanu, bez słowa-polecenia w nagłówku ---------- */

type Level = "susza" | "podsusze" | "norma";

const LEVEL: Record<DroughtClass, Level> = {
  alarm: "susza",
  ostrzezenie: "susza",
  obserwacja: "podsusze",
  czesciowa_regeneracja: "norma",
  calkowita_regeneracja: "norma",
  brak_suszy: "norma",
};

const LEVEL_VIEW: Record<
  Level,
  { card: string; ink: string; stan: string; meaning: string }
> = {
  susza: {
    card: "bg-[#fbe3dd]",
    ink: "text-[#a93824]",
    stan: "Susza: roślinom brakuje wody",
    meaning: "W punkcie 3 jest lista, co zrobić i w jakiej kolejności.",
  },
  podsusze: {
    card: "bg-[#fbf3d6]",
    ink: "text-[#7a5d06]",
    stan: "Stan pośredni (podsusze): jeszcze nie susza, ale wody jest mniej niż zwykle",
    meaning: "Teraz nic pilnego nie musisz robić. Śledź pogodę i stan działki.",
  },
  norma: {
    card: "bg-leaf-soft",
    ink: "text-leaf-2",
    stan: "Wody jest wystarczająco",
    meaning: "Nic nie musisz teraz robić.",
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
  const names = (s: Confidence["signals"]) =>
    s.map((x) => SIGNAL_NAME[x.name]).join(" i ");
  const agree = c.signals.filter((s) => s.agrees === true);
  const against = c.signals.filter((s) => s.agrees === false);
  const missing = c.signals.filter((s) => s.agrees === null);
  const parts: string[] = [];
  if (agree.length > 0) parts.push(`zgadza się ${names(agree)}`);
  if (against.length > 0) parts.push(`${names(against)} wskazuje co innego`);
  if (missing.length > 0) parts.push(`brak danych: ${names(missing)}`);
  const text = parts.join("; ");
  return text ? text.charAt(0).toUpperCase() + text.slice(1) + "." : "";
}

/* ---------- kiedy wykonać radę: miesiące ---------- */

const MONTH_SHORT = [
  "sty",
  "lut",
  "mar",
  "kwi",
  "maj",
  "cze",
  "lip",
  "sie",
  "wrz",
  "paź",
  "lis",
  "gru",
];
const MONTH_NUM: Record<string, number> = {
  styczeń: 1,
  luty: 2,
  marzec: 3,
  kwiecień: 4,
  maj: 5,
  czerwiec: 6,
  lipiec: 7,
  sierpień: 8,
  wrzesień: 9,
  październik: 10,
  listopad: 11,
  grudzień: 12,
};

// Termin zależy od rodzaju zabiegu, nie od danych – stała mapa po tytule rady
// (tytuły z features/parcel-analysis/lib/recommendations.ts). [od, do] to miesiące 1–12;
// "teraz" = miesiąc analizy. Rada spoza mapy (np. objaśnienie) nie trafia do kalendarza.
const MONTHS_BY_TITLE: Record<string, [number, number] | "teraz"> = {
  Nawadnianie: "teraz",
  "Oczko wodne lub miejsce zatrzymania wody": [11, 2],
  "Zastawka na rowie": [2, 3],
  "Pas zieleni wzdłuż cieku": [3, 4],
  "Pas zadarniony w miejscu odpływu": [3, 4],
  "Odpływ regulowany i ochrona torfu": [2, 4],
  "Zwiększ pojemność wodną gleby": [8, 9],
  "Osłoń glebę": [8, 9],
  "Uprawa wzdłuż warstwic": [8, 10],
  "Ogranicz spływ wody z pola": [8, 10],
  "Rozważ inną uprawę w kolejnym sezonie": [7, 8],
};

// Miesiące od miesiąca analizy przez kolejne 12 (oś kalendarza).
const axisFrom = (start: number) =>
  Array.from({ length: 12 }, (_, i) => ((start - 1 + i) % 12) + 1);

const monthsOf = (r: Recommendation, now: number): number[] | null => {
  const m = MONTHS_BY_TITLE[r.title];
  if (!m) return null;
  if (m === "teraz") return [now];
  const out: number[] = [];
  for (let k = m[0]; ; k = (k % 12) + 1) {
    out.push(k);
    if (k === m[1]) break;
  }
  return out;
};

const rangeLabel = (ms: number[], now: number) =>
  ms.includes(now)
    ? "Teraz"
    : ms.length === 1
      ? MONTH_SHORT[ms[0] - 1]
      : `${MONTH_SHORT[ms[0] - 1]}–${MONTH_SHORT[ms[ms.length - 1] - 1]}`;

// Identyfikator karty rady (odnośniki z kalendarza i spisu treści).
const slug = (s: string) =>
  "rada-" +
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ł/g, "l")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");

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
  pogoda: "Na pogodę nie masz wpływu. Zatrzymaj na polu wodę, która spadnie",
  odplyw: "Spowolnij spływ wody z pola",
  gleba: "Zwiększ ilość wody, którą gleba może zmagazynować",
  uprawa: "Rozważ uprawę, która lepiej znosi suszę",
};

/* ---------- kolory wykresów: wyraźnie różne także w druku czarno-białym ---------- */

const C_DRY = "#b3261e"; // rok z suszą – ciemna czerwień
const C_WET = "#a9d6ee"; // rok bez suszy – jasny błękit
const C_RISK = "#c2410c"; // miesiąc największego ryzyka – ciemny pomarańcz
const C_MONTH = "#f3d9a4"; // pozostałe miesiące – jasny piasek

/* ---------- drobne elementy ---------- */

const pct = (x: number) => `${Math.round(x * 100)}%`;

const km = (m: number) =>
  m === 0
    ? "na działce"
    : m < 1000
      ? `${m} m`
      : `${(m / 1000).toFixed(1).replace(".", ",")} km`;

const Section = ({
  id,
  n,
  title,
  lead,
  children,
  className = "",
}: {
  id: string;
  n?: number;
  title: string;
  lead?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}) => (
  <section id={id} className={`flex scroll-mt-4 flex-col gap-3 ${className}`}>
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

const Swatch = ({
  color,
  children,
}: {
  color: string;
  children: React.ReactNode;
}) => (
  <span className="flex items-center gap-1.5">
    <i
      className="inline-block size-2.5 rounded-sm"
      style={{ background: color }}
    />
    {children}
  </span>
);

const Ref = ({ to, children }: { to: string; children: React.ReactNode }) => (
  <a
    href={`#${to}`}
    className="font-semibold text-leaf underline-offset-2 hover:underline"
  >
    {children}
  </a>
);

function RecCard({
  r,
  now,
  water = false,
}: {
  r: Recommendation;
  now: number;
  water?: boolean;
}) {
  const ms = monthsOf(r, now);
  return (
    <li
      id={slug(r.title)}
      className={`flex scroll-mt-4 flex-col gap-1 rounded-[18px] p-4 break-inside-avoid ${water ? "bg-[#e5f3fb]" : "bg-tile"}`}
    >
      <span className="flex items-start justify-between gap-3 text-sm font-bold">
        {r.title}
        {ms && (
          <span
            className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11.5px] font-semibold ${
              ms.includes(now)
                ? "bg-leaf text-white"
                : "bg-leaf-soft text-leaf-2"
            }`}
          >
            {rangeLabel(ms, now)}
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
    obrys,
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
  const riskyNums = new Set([...risky].map((n) => MONTH_NUM[n]));
  const now = Number(data_analizy.slice(5, 7));
  const axis = axisFrom(now);
  const planned = recs
    .map((r) => ({ r, ms: monthsOf(r, now) }))
    .filter((x): x is { r: Recommendation; ms: number[] } => x.ms !== null);
  const history =
    years.length > 0
      ? `${years[0].year}–${years[years.length - 1].year}`
      : null;
  const waters = wody
    ? WATER_KINDS.flatMap((k) => {
        const w = wody.nearest[k];
        return w ? [{ kind: k, ...w }] : [];
      })
    : [];
  // „Działka 50/2” zamiast pełnego identyfikatora – pełny jest w podtytule.
  const shortId = dzialka_id.split(".").pop() ?? dzialka_id;
  const ha = powierzchnia_ha?.toFixed(2).replace(".", ",");

  const toc: [string, string | null, string][] = [
    ["ocena", "1", "Ocena"],
    ["przyczyny", "2", "Skąd ten wynik"],
    ["co-zrobic", "3", "Co zrobić"],
    ["kalendarz", "4", "Kalendarz"],
    ["czego-nie-wiemy", null, "Czego nie wiemy"],
    ["wskazniki", null, "Wskaźniki i metody"],
    ["zrodla", null, "Źródła"],
  ];

  return (
    <article
      data-print
      className="mx-auto flex max-w-3xl flex-col gap-7 px-5 py-8 print:max-w-none print:gap-5 print:p-0 print:[print-color-adjust:exact] print:[-webkit-print-color-adjust:exact]"
    >
      {/* nagłówek: kto/co po lewej, okres analizy w prawym górnym rogu */}
      <header className="flex flex-col gap-3">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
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
              {ha && ` · ${ha} ha`}
            </p>
          </div>
          <dl className="grid shrink-0 grid-cols-[auto_auto] gap-x-3 gap-y-0.5 rounded-[16px] bg-tile px-4 py-3 text-[12.5px]">
            <dt className="text-muted">Stan na</dt>
            <dd className="font-bold">{formatDatePl(data_analizy)}</dd>
            {history && (
              <>
                <dt className="text-muted">Historia</dt>
                <dd className="font-bold">
                  {history} ({years.length} lat)
                </dd>
              </>
            )}
            {obliczono && (
              <>
                <dt className="text-muted">Obliczono</dt>
                <dd>{formatDatePl(obliczono)}</dd>
              </>
            )}
          </dl>
        </div>
        <nav aria-label="Spis treści" className="flex flex-col gap-2">
          <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted print:hidden">
            W raporcie
          </span>
          <ul className="flex flex-wrap gap-2 print:gap-1">
            {toc.map(([id, n, label]) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  className={`inline-flex items-center gap-2 rounded-full py-1.5 pr-3.5 text-[12.5px] print:py-0.5 print:text-[10px] font-semibold no-underline transition-colors ${
                    n
                      ? "bg-leaf-soft pl-1.5 text-leaf-2 hover:bg-leaf hover:text-white"
                      : "bg-tile pl-3.5 text-soil hover:bg-line"
                  }`}
                >
                  {n && (
                    <span className="grid size-5 place-items-center rounded-full bg-leaf text-[11px] text-white">
                      {n}
                    </span>
                  )}
                  {label}
                </a>
              </li>
            ))}
          </ul>
        </nav>
        <button
          type="button"
          onClick={() => printAs(nazwa)}
          className="btn-ghost self-start print:hidden"
        >
          Pobierz PDF / drukuj
        </button>
      </header>

      {/* mapka: co dokładnie analizujemy */}
      {obrys && (
        <ReportMap
          parcel={obrys}
          caption={
            <>
              <b className="text-soil">Żółty obrys to analizowana działka</b>
              {ha && ` (${ha} ha)`}. Glebę, ukształtowanie terenu i zdjęcia
              satelitarne liczymy dla całej działki. Opad i parowanie pochodzą z
              najbliższego punktu siatki pogodowej (ok. 10 km), więc są wspólne
              dla całej okolicy.
            </>
          }
        />
      )}

      {/* 1. ocena */}
      <Section id="ocena" n={1} title="Ocena sytuacji wodnej">
        <div
          className={`flex flex-col gap-2 rounded-[24px] p-5 break-inside-avoid ${level.card}`}
        >
          <p
            className={`text-[26px] leading-tight font-extrabold tracking-tight ${level.ink}`}
          >
            {/* „suszą” tylko po „… zagrożenie”; „Susza” i „Brak suszy” są pełne */}
            {werdykt.label.endsWith("zagrożenie")
              ? `${werdykt.label} suszą`
              : werdykt.label}
          </p>
          <p className="text-[14px] font-semibold">{level.stan}</p>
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
              {confidenceSentence(pewnosc)} <Ref to="wskazniki">Szczegóły</Ref>
            </p>
          )}
        </div>

        {(years.length > 0 || months.length > 0) && (
          <div className="grid gap-3 sm:grid-cols-2 print:grid-cols-2">
            {years.length > 0 && podatnosc && (
              <figure className="rounded-[18px] bg-tile p-4 break-inside-avoid">
                <p className="text-[13.5px] font-bold">
                  Susza w latach {history}
                </p>
                <p className="mb-3 text-[12px] text-muted">
                  Każdy kafelek to jeden rok. Liczymy suszę w okresie wrażliwym
                  uprawy ({podatnosc.sensitivePeriod.start}–
                  {podatnosc.sensitivePeriod.end}). Wynik:{" "}
                  <b className="text-soil">
                    {podatnosc.frequency.k} z {podatnosc.frequency.n} lat
                  </b>
                  .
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
                        className="mb-1 block h-6 rounded-[6px]"
                        style={{ background: y.event ? C_DRY : C_WET }}
                        title={y.event ? "susza" : "bez suszy"}
                      />
                      {y.year}
                    </li>
                  ))}
                </ol>
                <p className="mt-2 flex gap-4 text-[11.5px] text-muted">
                  <Swatch color={C_DRY}>rok z suszą</Swatch>
                  <Swatch color={C_WET}>rok bez suszy</Swatch>
                </p>
              </figure>
            )}
            {months.length > 0 && maxShare > 0 && (
              <figure className="rounded-[18px] bg-tile p-4 break-inside-avoid">
                <p className="text-[13.5px] font-bold">
                  W których miesiącach brakuje wody
                </p>
                <p className="mb-3 text-[12px] text-muted">
                  Słupek = jaki procent dni w miesiącu roślinom brakowało wody,
                  średnio z lat {history ?? "ostatnich 10"}.
                </p>
                <ol
                  className="grid h-[96px] items-end gap-1.5 border-b border-[#cfd3cd]"
                  style={{
                    gridTemplateColumns: `repeat(${months.length}, 1fr)`,
                  }}
                >
                  {months.map((m) => {
                    const hi = risky.has(m.name);
                    return (
                      <li
                        key={m.month}
                        className={`flex h-full flex-col items-center justify-end text-[10.5px] ${hi ? "font-bold text-soil" : "text-muted"}`}
                      >
                        {pct(m.share)}
                        <span
                          className="mt-0.5 block w-full rounded-t-md"
                          style={{
                            height: `${Math.max(2, (m.share / maxShare) * 62)}px`,
                            background: hi ? C_RISK : C_MONTH,
                          }}
                        />
                      </li>
                    );
                  })}
                </ol>
                <ol
                  className="mt-1 grid gap-1.5 text-center text-[10.5px] text-muted"
                  style={{
                    gridTemplateColumns: `repeat(${months.length}, 1fr)`,
                  }}
                >
                  {months.map((m) => (
                    <li key={m.month}>{m.name.slice(0, 3)}</li>
                  ))}
                </ol>
                <p className="mt-2 flex gap-4 text-[11.5px] text-muted">
                  <Swatch color={C_RISK}>największe ryzyko</Swatch>
                  <Swatch color={C_MONTH}>pozostałe miesiące</Swatch>
                </p>
              </figure>
            )}
          </div>
        )}
      </Section>

      {/* 2. przyczyny */}
      {przyczyny && (
        <Section
          id="przyczyny"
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
                      <span className="mt-1 text-[12.5px]">
                        {FIX[c.factor]}:{" "}
                        <Ref to="co-zrobic">zobacz punkt 3</Ref>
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
          id="co-zrobic"
          n={3}
          title="Co zrobić"
          lead={
            <>
              Najpierw zatrzymanie wody, potem uprawa, na końcu nawadnianie.
              Przy każdej radzie piszemy, w których miesiącach ją zrobić (zobacz
              też <Ref to="kalendarz">kalendarz</Ref>) i na jakich danych się
              opiera.
            </>
          }
        >
          {byGroup("retencja").length > 0 && (
            <>
              <GroupLabel>Retencja: zatrzymaj wodę na polu</GroupLabel>
              <ul className="flex flex-col gap-2.5">
                {byGroup("retencja").map((r) => (
                  <RecCard key={r.title} r={r} now={now} />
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
                  <RecCard key={r.title} r={r} now={now} />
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
                  <RecCard key={r.title} r={r} now={now} water />
                ))}
              </ul>
            ) : (
              <p className="rounded-[18px] bg-[#e5f3fb] p-4 text-[12.5px] leading-snug">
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

      {/* 4. kalendarz: 12 miesięcy od miesiąca analizy, tło = ryzyko suszy */}
      {(planned.length > 0 || riskyNums.size > 0) && (
        <Section
          id="kalendarz"
          n={4}
          title="Twój kalendarz"
          lead="Najbliższe 12 miesięcy. Kliknij pracę, żeby przejść do jej opisu."
          className="break-inside-avoid"
        >
          <div className="overflow-x-auto rounded-[18px] bg-tile p-4">
            <div className="grid min-w-[560px] grid-cols-[190px_repeat(12,1fr)] gap-y-1.5 text-[11.5px]">
              <span />
              {axis.map((m, i) => (
                <span
                  key={m}
                  className={`text-center ${i === 0 ? "font-bold text-leaf" : "text-muted"}`}
                >
                  {MONTH_SHORT[m - 1]}
                  {i === 0 && <span className="block text-[10px]">dziś</span>}
                </span>
              ))}

              {riskyNums.size > 0 && (
                <>
                  <span className="pr-2 font-semibold text-[#9a3412]">
                    Ryzyko suszy
                  </span>
                  {axis.map((m) => (
                    <span
                      key={m}
                      className="mx-px h-5 self-center rounded-sm"
                      style={{
                        background: riskyNums.has(m) ? C_RISK : "transparent",
                      }}
                    />
                  ))}
                </>
              )}
              {podatnosc && (
                <>
                  <span className="pr-2 text-muted">Okres wrażliwy uprawy</span>
                  {axis.map((m) => {
                    const s = Number(
                      podatnosc.sensitivePeriod.start.slice(3, 5),
                    );
                    const e = Number(podatnosc.sensitivePeriod.end.slice(3, 5));
                    return (
                      <span
                        key={m}
                        className="mx-px h-5 self-center rounded-sm"
                        style={{
                          background:
                            m >= s && m <= e ? "#d6dccf" : "transparent",
                        }}
                      />
                    );
                  })}
                </>
              )}

              {planned.map(({ r, ms }) => (
                <a
                  key={r.title}
                  href={`#${slug(r.title)}`}
                  className="contents"
                >
                  <span className="self-center pr-2 font-semibold leading-tight text-soil hover:underline">
                    {r.title}
                  </span>
                  {axis.map((m) => (
                    <span
                      key={m}
                      className="mx-px h-5 self-center rounded-sm"
                      style={{
                        background: ms.includes(m) ? "#1f9d50" : "transparent",
                      }}
                    />
                  ))}
                </a>
              ))}
            </div>
            <p className="mt-3 flex flex-wrap gap-4 text-[11.5px] text-muted">
              <Swatch color="#1f9d50">kiedy wykonać pracę</Swatch>
              <Swatch color={C_RISK}>miesiące największego ryzyka suszy</Swatch>
              <Swatch color="#d6dccf">okres wrażliwy uprawy</Swatch>
            </p>
          </div>
        </Section>
      )}

      {/* woda w pobliżu */}
      {waters.length > 0 && (
        <Section
          id="woda"
          title="Woda w pobliżu"
          className="break-inside-avoid"
        >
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
            Odległość od krawędzi działki · dane © OpenStreetMap, OpenFreeMap
          </p>
        </Section>
      )}

      {/* czego nie wiemy */}
      <Section
        id="czego-nie-wiemy"
        title="Czego nie wiemy"
        className="break-inside-avoid"
      >
        <div className="rounded-[18px] bg-tile p-4 text-[12.5px] leading-snug">
          To wynik obliczeń z danych publicznych, nie pomiar na Twoim polu.
          Pełna lista ograniczeń: <Ref to="wskazniki">Wskaźniki i metody</Ref>.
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
        <Section id="wskazniki" title="Wskaźniki i metody">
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
                  Podatność na suszę, lata{" "}
                  {history ?? `ostatnie ${podatnosc.frequency.n}`}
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
          id="zrodla"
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
                  {z.detail && z.detail.replace(/\{[^}]*\}/g, "").trim() && (
                    <span className="block text-[11.5px] text-muted">
                      {z.detail
                        .replace(/,?\s*udziały\s*\{[^}]*\}/g, "")
                        .replace(/\{[^}]*\}/g, "")
                        .trim()}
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
