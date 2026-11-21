"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { createClient } from "@/lib/supabase/client";
import { parseParcel, PolandMap, type ParcelPositions } from "@/features/maps";
import { MascotGuide } from "@/features/mascot";
import ParcelPanel from "./ParcelPanel";
import Rail from "./Rail";
import SavedParcelsPanel, { type SavedParcel } from "./SavedParcelsPanel";

const SEARCH = "Mapa";
const SAVED = "Moje działki";

type Props = {
  email?: string;
  logoutAction: () => Promise<void>;
  parcels: SavedParcel[];
  /** Panel otwarty na start (etykieta pozycji menu). */
  initialPanel: string;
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

export default function DashboardView({
  email,
  logoutAction,
  parcels,
  initialPanel,
}: Props) {
  const router = useRouter();
  const [panel, setPanel] = useState<string | null>(initialPanel);
  const [parcelId, setParcelId] = useState("");
  const [parcel, setParcel] = useState<ParcelPositions>();
  const [busy, setBusy] = useState(false);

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

  const search = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const id = String(new FormData(e.currentTarget).get("parcelId")).trim();
    run(async () => setParcel(parseParcel(await fetchGeometry(id))));
  };

  const save = (id: string) =>
    run(async () => {
      const json = await fetchGeometry(id);
      setParcel(parseParcel(json));
      const supabase = createClient();
      // dzialki to wspólny słownik — jeśli ktoś już ją dodał, zostawiamy istniejący wiersz
      const { error: dictError } = await supabase
        .from("dzialki")
        .upsert(
          { id, geometria: JSON.parse(json) },
          { onConflict: "id", ignoreDuplicates: true },
        );
      if (dictError) throw new Error(dictError.message);
      const { error } = await supabase
        .from("dzialki_uzytkownika")
        .insert({ dzialka_id: id });
      if (error?.code === "23505") {
        toast("Ta działka jest już w Twoich działkach");
        return;
      }
      if (error) throw new Error(error.message);
      toast.success("Działka zapisana");
      router.refresh(); // odświeża listę „Moich działek” z serwera
    });

  // Działa jak wyszukiwanie, ale obrys bierze z bazy zamiast z ULDK.
  const openSaved = (p: SavedParcel) => {
    setParcelId(p.dzialka_id);
    setPanel(SEARCH);
    try {
      setParcel(parseParcel(JSON.stringify(p.dzialki?.geometria)));
    } catch {
      toast.error("Nie udało się odczytać obrysu tej działki.");
    }
  };

  const remove = async (p: SavedParcel) => {
    // raporty mają on delete cascade, więc znikają razem z działką
    if (
      !confirm(
        `Usunąć działkę ${p.nazwa ?? p.dzialka_id} z Twoich działek? Jej raporty też zostaną usunięte.`,
      )
    )
      return;
    const { error } = await createClient()
      .from("dzialki_uzytkownika")
      .delete()
      .eq("id", p.id);
    if (error) {
      toast.error(error.message);
      return;
    }
    toast.success("Działka usunięta");
    router.refresh();
  };

  const open = panel !== null;

  return (
    <div className="flex min-h-screen flex-col bg-white md:h-screen md:flex-row md:overflow-hidden">
      <Rail
        logoutAction={logoutAction}
        current={panel ?? undefined}
        onToggle={(label) => setPanel((p) => (p === label ? null : label))}
      />
      {/* oba panele zostają zamontowane, żeby nie gubić wpisanych danych */}
      <div
        className={`shrink-0 overflow-hidden transition-[width] duration-300 ${
          open ? "md:w-[360px]" : "hidden md:block md:w-0"
        }`}
      >
        <div className={panel === SAVED ? "hidden" : "h-full"}>
          <ParcelPanel
            email={email}
            parcelId={parcelId}
            onParcelIdChange={setParcelId}
            busy={busy}
            onSubmit={search}
            onSave={save}
          />
        </div>
        <div className={panel === SAVED ? "h-full" : "hidden"}>
          <SavedParcelsPanel
            parcels={parcels}
            onSelect={openSaved}
            onDelete={remove}
          />
        </div>
      </div>
      <main className="relative min-h-[70vh] flex-1 overflow-hidden bg-night md:min-h-0 [&_.leaflet-container]:h-full!">
        <PolandMap parcel={parcel} />
        <MascotGuide />
      </main>
    </div>
  );
}
