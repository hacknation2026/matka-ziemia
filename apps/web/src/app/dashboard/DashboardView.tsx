"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { createClient } from "@/lib/supabase/client";
import { parseParcel, PolandMap, type ParcelPositions } from "@/features/maps";
import { MascotGuide } from "@/features/mascot";
import {
  AppBar,
  ConfirmDialog,
  ParcelSelector,
  Rail,
  ReportsPanel,
  ReportView,
  SavedParcelsPanel,
  WeatherPanel,
  type Report,
  type ReportContent,
  type SavedParcel,
} from "@/features/dashboard";
import {
  ParcelAnalysisPanel,
  type NewReport,
} from "@/features/parcel-analysis";
import { formatDatePl } from "@/lib/formatDate";

const SEARCH = "Mapa";
const SAVED = "Moje działki";
const WEATHER = "Pogoda";
const REPORTS = "Raporty";

// Tytuł i podtytuł sekcji (górny pasek i arkusz na telefonie).
const HEADINGS: Record<string, [string, string]> = {
  [SAVED]: ["Moje działki", "Kliknij działkę, żeby pokazać ją na mapie"],
  [WEATHER]: ["Pogoda", "Warunki dla wybranej działki"],
  [REPORTS]: ["Raporty", "Kliknij raport, żeby go otworzyć"],
};
const DEFAULT_HEADING: [string, string] = [
  "Sprawdź działkę",
  "Ocena wody i rekomendacje",
];

type Props = {
  name?: string;
  email?: string;
  logoutAction: () => Promise<void>;
  parcels: SavedParcel[];
  reports: Report[];
  /** Panel otwarty na start (etykieta pozycji menu). */
  initialPanel: string;
  /** Użytkownik widział już samouczek Matki Ziemi (user_metadata.samouczek). */
  tourSeen: boolean;
};

// Pobiera obrys z /apidzialki; zwraca surowy JSON albo rzuca Error z komunikatem.
async function fetchGeometry(id: string): Promise<string> {
  const res = await fetch(`/apidzialki?id=${encodeURIComponent(id)}`);
  const text = await res.text();
  if (!res.ok) {
    let message = "Nie udało się pobrać działki.";
    try {
      message = JSON.parse(text).error ?? message;
    } catch {}
    throw new Error(message);
  }
  return text;
}

// Zapisuje działkę w słowniku i w „Moich działkach”. Zwraca id wiersza
// dzialki_uzytkownika (do niego podpinamy raporty) i to, czy był już zapisany.
async function storeParcel(id: string, json: string) {
  const supabase = createClient();
  // dzialki to wspólny słownik — jeśli ktoś już ją dodał, zostawiamy istniejący wiersz
  const { error: dictError } = await supabase
    .from("dzialki")
    .upsert(
      { id, geometria: JSON.parse(json) },
      { onConflict: "id", ignoreDuplicates: true },
    );
  if (dictError) throw new Error(dictError.message);
  const { data, error } = await supabase
    .from("dzialki_uzytkownika")
    .insert({ dzialka_id: id })
    .select("id")
    .single();
  if (error?.code === "23505") {
    // RLS zwraca tylko wiersze użytkownika, a (user_id, dzialka_id) jest unikalne
    const { data: row, error: rowError } = await supabase
      .from("dzialki_uzytkownika")
      .select("id")
      .eq("dzialka_id", id)
      .single();
    if (rowError) throw new Error(rowError.message);
    return { rowId: row.id as string, existed: true };
  }
  if (error) throw new Error(error.message);
  return { rowId: data.id as string, existed: false };
}

export default function DashboardView({
  name,
  email,
  logoutAction,
  parcels,
  reports,
  initialPanel,
  tourSeen,
}: Props) {
  const router = useRouter();
  // Wybrana sekcja („Mapa” albo „Moje działki”) i to, czy jej panel jest rozwinięty.
  const [section, setSection] = useState(initialPanel);
  const [open, setOpen] = useState(true);
  const [parcelId, setParcelId] = useState("");
  const [parcel, setParcel] = useState<ParcelPositions>();
  // Numer działki narysowanej na mapie (pole parcelId może już zawierać inny, wpisany numer).
  const [shownId, setShownId] = useState("");
  const showParcel = (positions: ParcelPositions, id: string) => {
    setParcel(positions);
    setShownId(id);
  };
  const [busy, setBusy] = useState(false);
  // Raport wybrany w panelu „Raporty” — w tej sekcji zastępuje mapę (jak strona ustawień).
  const [reportId, setReportId] = useState<string>();
  const shownReport =
    section === REPORTS ? reports.find((r) => r.id === reportId) : undefined;
  // Matka Ziemia: przy pierwszym wejściu sama otwiera samouczek, potem jest schowana;
  // „Pomocnik” w menu ją pokazuje (z pytaniami) i chowa.
  const [helperOpen, setHelperOpen] = useState(false);
  // Ile pikseli mapy zasłania od dołu arkusz i jego pasek ze strzałką
  // (tylko na telefonie; na desktopie 0).
  const [sheetCover, setSheetCover] = useState(0);
  const [sheetHeaderH, setSheetHeaderH] = useState(0);
  const sheetRef = useRef<HTMLDivElement>(null);
  const sheetHeaderRef = useRef<HTMLButtonElement>(null);
  const sheetContentRef = useRef<HTMLDivElement>(null);
  const sheetBodyId = useId();

  useEffect(() => {
    const sheet = sheetRef.current;
    const header = sheetHeaderRef.current;
    if (!sheet || !header) return;
    const mobile = window.matchMedia("(width < 48rem)"); // = max-md w Tailwindzie
    const update = () => {
      setSheetCover(mobile.matches ? sheet.offsetHeight : 0);
      setSheetHeaderH(mobile.matches ? header.offsetHeight : 0);
    };
    const observer = new ResizeObserver(update);
    observer.observe(sheet);
    observer.observe(header);
    mobile.addEventListener("change", update);
    return () => {
      observer.disconnect();
      mobile.removeEventListener("change", update);
    };
  }, []);

  // Docelowa wysokość arkusza w chwili przybliżania do działki (telefon). Mierzona z DOM,
  // a nie ze stanu: po wyborze działki z listy arkusz właśnie przełącza się na wyższy formularz.
  const sheetCoverNow = () => {
    const sheet = sheetRef.current;
    const header = sheetHeaderRef.current;
    const content = sheetContentRef.current;
    if (!sheet || !header || !content) return 0;
    if (!window.matchMedia("(width < 48rem)").matches) return 0;
    if (!open) return header.offsetHeight;
    // Najwyżej pół mapy: arkusz bywa wysoki na cały ekran (formularz z kartami wody i terenu),
    // a dopełnienie ≥ wysokości mapy psuje fitBounds — mapa zostawała oddalona na całą Polskę.
    const half = (sheet.parentElement?.clientHeight ?? Infinity) / 2;
    return Math.min(header.offsetHeight + content.scrollHeight, half);
  };

  // Kliknięcie aktywnej sekcji zwija/rozwija jej panel, innej — przełącza i rozwija.
  const selectSection = (label: string) => {
    if (label === section) setOpen((o) => !o);
    else {
      setSection(label);
      setOpen(true);
    }
  };

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Coś poszło nie tak.");
    } finally {
      setBusy(false);
    }
  };

  const save = (id: string) =>
    run(async () => {
      const json = await fetchGeometry(id);
      showParcel(parseParcel(json), id);
      if ((await storeParcel(id, json)).existed) {
        toast("Ta działka jest już w Twoich działkach");
        return;
      }
      toast.success("Działka zapisana");
      router.refresh(); // odświeża listę „Moich działek” z serwera
    });

  // Raport musi należeć do zapisanej działki (FK w bazie), więc niezapisaną najpierw zapisujemy.
  const addReport = async (report: NewReport) => {
    try {
      const saved = parcels.find((p) => p.dzialka_id === report.dzialka_id);
      const rowId =
        saved?.id ??
        (
          await storeParcel(
            report.dzialka_id,
            await fetchGeometry(report.dzialka_id),
          )
        ).rowId;
      const tresc: ReportContent = {
        ...report,
        nazwa: `${saved?.nazwa ?? report.dzialka_id} – ${formatDatePl(report.data_analizy)}`,
      };
      const { error } = await createClient()
        .from("raporty")
        .insert({ dzialka_uzytkownika_id: rowId, tresc });
      if (error) throw new Error(error.message);
      toast.success(
        saved ? "Raport dodany" : "Raport dodany, działka zapisana",
      );
      router.refresh(); // odświeża „Raporty” (i „Moje działki”) z serwera
      return true;
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Nie udało się dodać raportu.",
      );
      return false;
    }
  };

  // Działa jak wyszukiwanie, ale obrys bierze z bazy zamiast z ULDK.
  const openSaved = (p: SavedParcel) => {
    setParcelId(p.dzialka_id);
    setSection(SEARCH);
    setOpen(true);
    try {
      showParcel(
        parseParcel(JSON.stringify(p.dzialki?.geometria)),
        p.dzialka_id,
      );
    } catch {
      toast.error("Nie udało się odczytać obrysu tej działki.");
    }
  };

  // Zmiana nazwy zapisanej działki (null = wraca numer ULDK).
  const renameParcel = async (p: SavedParcel, nazwa: string | null) => {
    const { error } = await createClient()
      .from("dzialki_uzytkownika")
      .update({ nazwa })
      .eq("id", p.id);
    if (error) {
      toast.error("Nie udało się zmienić nazwy.");
      return false;
    }
    toast.success("Nazwa zapisana");
    router.refresh();
    return true;
  };

  // Usuwanie działki albo raportu — po potwierdzeniu w ConfirmDialog.
  const [toDelete, setToDelete] = useState<
    { parcel: SavedParcel } | { report: Report }
  >();
  const [deleting, setDeleting] = useState(false);
  const confirmDelete = async () => {
    if (!toDelete) return;
    const [table, id, done] =
      "parcel" in toDelete
        ? // raporty mają on delete cascade, więc znikają razem z działką
          ["dzialki_uzytkownika", toDelete.parcel.id, "Działka usunięta"]
        : ["raporty", toDelete.report.id, "Raport usunięty"];
    setDeleting(true);
    const { error } = await createClient().from(table).delete().eq("id", id);
    setDeleting(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setToDelete(undefined);
    toast.success(done);
    router.refresh(); // usunięty wiersz znika z listy (raport także z miejsca mapy)
  };

  // Po samouczku zapisujemy znacznik w koncie, żeby nie pokazywać go drugi raz
  // (także na innym urządzeniu). refreshSession: serwer czyta znacznik z tokenu,
  // więc odświeżamy token od razu. Błąd nie przeszkadza w pracy, więc tylko go logujemy.
  const markTourSeen = async () => {
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({
      data: { samouczek: true },
    });
    if (error) {
      console.warn("Nie zapisano samouczka w koncie:", error.message);
      return;
    }
    await supabase.auth.refreshSession();
  };

  // Pogoda bez wybranej działki: pokazujemy ostatnią zapisaną (lista jest od najnowszej).
  const lastSaved = useMemo(() => {
    const p = parcels[0];
    if (!p?.dzialki?.geometria) return undefined;
    try {
      return {
        id: p.dzialka_id,
        positions: parseParcel(JSON.stringify(p.dzialki.geometria)),
      };
    } catch {
      return undefined;
    }
  }, [parcels]);
  const weatherParcel = parcel ?? lastSaved?.positions;
  const weatherParcelId = parcel ? shownId : lastSaved?.id;
  const weatherParcelName = parcels.find(
    (p) => p.dzialka_id === weatherParcelId,
  )?.nazwa;

  const account = { name, email, logoutAction };
  const [title, subtitle] = HEADINGS[section] ?? DEFAULT_HEADING;

  return (
    <div className="flex h-full flex-col overflow-hidden bg-white md:flex-row">
      <AppBar title={title} subtitle={subtitle} {...account} />
      <Rail
        {...account}
        current={open ? section : undefined}
        onToggle={selectSection}
        helperOpen={helperOpen}
        onHelperToggle={() => setHelperOpen((o) => !o)}
      />
      {/* Obszar między paskami. Matka Ziemia stoi w jego prawym dolnym rogu:
          na telefonie nad paskiem zakładek, na desktopie w rogu mapy. */}
      <div className="relative flex min-h-0 flex-1">
        {/* Nic tu się nie przewija. Telefon: mapa na cały obszar, a na niej od dołu
            arkusz sekcji, który zwija się strzałką bez zmiany rozmiaru mapy.
            Desktop: panel boczny (zwijany do zera) i mapa obok. */}
        <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
          <div
            ref={sheetRef}
            className={`overflow-hidden bg-white max-md:absolute max-md:inset-x-0 max-md:bottom-0 max-md:z-30 max-md:flex max-md:max-h-full max-md:flex-col max-md:rounded-t-[24px] max-md:shadow-[0_-10px_30px_-20px_rgb(0_0_0/0.35)] md:shrink-0 md:transition-[width] md:duration-300 ${
              open ? "md:w-[360px]" : "md:w-0"
            }`}
          >
            <button
              ref={sheetHeaderRef}
              type="button"
              onClick={() => setOpen((o) => !o)}
              aria-expanded={open}
              aria-controls={sheetBodyId}
              className="flex w-full shrink-0 flex-col items-center px-[18px] pt-2.5 pb-3 md:hidden"
            >
              <span
                aria-hidden="true"
                className="h-[5px] w-10 rounded-full bg-[#d9ddd8]"
              />
              <span className="mt-2 flex w-full items-center justify-between gap-3">
                <span className="text-[15px] font-bold tracking-tight">
                  {title}
                </span>
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-rail text-soil">
                  <svg
                    width="18"
                    height="18"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className={`transition-transform duration-300 ${open ? "" : "rotate-180"}`}
                  >
                    {/* strzałka w dół = zwiń; po zwinięciu obrócona w górę = rozwiń */}
                    <path d="m6 9 6 6 6-6" />
                  </svg>
                </span>
              </span>
              <span className="sr-only">
                {open ? "Zwiń panel" : "Rozwiń panel"}
              </span>
            </button>
            {/* zwijanie wysokości przez grid-template-rows 1fr → 0fr (płynnie, bez mierzenia) */}
            <div
              id={sheetBodyId}
              inert={!open}
              className={`grid min-h-0 transition-[grid-template-rows] duration-300 md:h-full md:grid-rows-[1fr] ${
                open ? "max-md:grid-rows-[1fr]" : "max-md:grid-rows-[0fr]"
              }`}
            >
              {/* telefon: treść wyższa niż arkusz (Pogoda, wynik analizy) przewija się w nim */}
              <div
                ref={sheetContentRef}
                className="min-h-0 overflow-hidden max-md:overflow-y-auto max-md:overscroll-contain md:h-full"
              >
                {/* panele zostają zamontowane, żeby nie gubić wpisanych danych */}
                <div className={section === SEARCH ? "md:h-full" : "hidden"}>
                  <ParcelAnalysisPanel
                    parcelId={parcelId}
                    onParcelIdChange={setParcelId}
                    busy={busy}
                    onSave={save}
                    onParcel={showParcel}
                    onAddReport={addReport}
                    parcel={parcel}
                  />
                </div>
                <div className={section === SAVED ? "md:h-full" : "hidden"}>
                  <SavedParcelsPanel
                    parcels={parcels}
                    onSelect={openSaved}
                    onRename={renameParcel}
                    onDelete={(parcel) => setToDelete({ parcel })}
                  />
                </div>
                <div className={section === REPORTS ? "md:h-full" : "hidden"}>
                  <ReportsPanel
                    reports={reports}
                    selectedId={shownReport?.id}
                    onSelect={(r) => {
                      setReportId(r.id);
                      // telefon: zwijamy arkusz, żeby nie zasłaniał raportu
                      if (window.matchMedia("(width < 48rem)").matches)
                        setOpen(false);
                    }}
                    onDelete={(report) => setToDelete({ report })}
                  />
                </div>
                {/* Pogoda montowana tylko, gdy jest otwarta: nie pobiera danych w tle */}
                {section === WEATHER && (
                  <div className="md:h-full">
                    <WeatherPanel
                      parcel={weatherParcel}
                      parcelId={weatherParcelId}
                      parcelName={weatherParcelName}
                      isFallback={!parcel && !!lastSaved}
                      onChangeParcel={() => setSection(SAVED)}
                      onEnterParcel={() => setSection(SEARCH)}
                    />
                  </div>
                )}
              </div>
            </div>
          </div>
          {/* isolate: warstwy Leafleta (z-index do 1000) nie wychodzą ponad arkusz i menu;
              dolne kontrolki (atrybucja) stoją nad arkuszem — z „!”, bo leaflet.css jest poza warstwami Tailwinda */}
          <main
            data-guide="mapa"
            style={
              { "--sheet-cover": `${sheetCover}px` } as React.CSSProperties
            }
            className="relative isolate min-h-0 flex-1 overflow-hidden bg-night [&_.leaflet-container]:h-full! max-md:[&_.leaflet-bottom]:bottom-(--sheet-cover)!"
          >
            {/* mapa zostaje zamontowana (nie gubi widoku); po odkryciu Leaflet sam
                przelicza rozmiar (ResizeObserver w LeafletMap) */}
            <div className={shownReport ? "hidden" : "h-full"}>
              <PolandMap parcel={parcel} fitPaddingBottom={sheetCoverNow} />
            </div>
            {shownReport && (
              <div className="h-full overflow-y-auto bg-white pb-(--sheet-cover)">
                <ReportView report={shownReport} />
              </div>
            )}
          </main>
        </div>
        {/* Wybór działki w prawym górnym rogu mapy — tylko na desktopie (na telefonie działki są w zakładce „Działki”).
            Nad otwartym raportem go nie ma — zasłaniałby tytuł, a raport i tak nie pokazuje mapy. */}
        <div
          className={`pointer-events-none absolute inset-y-0 right-0 left-0 transition-[left] max-md:hidden duration-300 ${
            open ? "md:left-[360px]" : "md:left-0"
          } ${shownReport ? "hidden" : ""}`}
        >
          <ParcelSelector
            parcels={parcels}
            currentId={shownId}
            onSelect={openSaved}
          />
        </div>
        {/* Przy zwiniętym arkuszu (telefon) Matka Ziemia stoi nad jego paskiem,
            żeby nie zasłaniać strzałki rozwijania. */}
        <div
          className="pointer-events-none absolute inset-x-0 top-0 transition-[bottom] duration-300"
          style={{ bottom: open ? 0 : sheetHeaderH }}
        >
          <MascotGuide
            open={helperOpen}
            onOpenChange={setHelperOpen}
            tourSeen={tourSeen}
            onTourDone={markTourSeen}
            context={
              section === SAVED
                ? "moje"
                : section === REPORTS
                  ? reports.length
                    ? "raporty"
                    : "raporty-puste"
                  : section === WEATHER
                    ? weatherParcel
                      ? "pogoda"
                      : "pogoda-pusta"
                    : parcel
                      ? "dzialka"
                      : "mapa"
            }
          />
        </div>
      </div>
      <ConfirmDialog
        open={!!toDelete}
        title={
          toDelete && "parcel" in toDelete
            ? "Usunąć działkę?"
            : "Usunąć raport?"
        }
        confirmLabel="Usuń"
        busyLabel="Usuwam..."
        busy={deleting}
        onConfirm={confirmDelete}
        onCancel={() => setToDelete(undefined)}
      >
        {toDelete && "parcel" in toDelete ? (
          <>
            Działka <b>{toDelete.parcel.nazwa ?? toDelete.parcel.dzialka_id}</b>{" "}
            zniknie z Twoich działek razem z jej raportami. Tej operacji nie
            można cofnąć.
          </>
        ) : (
          <>
            Raport <b>{toDelete?.report.tresc.nazwa}</b> zostanie usunięty. Tej
            operacji nie można cofnąć.
          </>
        )}
      </ConfirmDialog>
    </div>
  );
}
