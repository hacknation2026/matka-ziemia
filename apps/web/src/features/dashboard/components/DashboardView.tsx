"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { createClient } from "@/lib/supabase/client";
import { parseParcel, PolandMap, type ParcelPositions } from "@/features/maps";
import { MascotGuide } from "@/features/mascot";
import ParcelPanel from "./ParcelPanel";

type Props = {
  email?: string;
  /** Działka otwarta z „Moich działek” (?dzialka=ID). */
  initialParcelId?: string;
  /** Jej zapisana geometria (odpowiedź /apidzialki), jeśli jest w bazie. */
  initialGeometry?: unknown;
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
  initialParcelId,
  initialGeometry,
}: Props) {
  const [parcel, setParcel] = useState<ParcelPositions | undefined>(() => {
    if (!initialGeometry) return undefined;
    try {
      return parseParcel(JSON.stringify(initialGeometry));
    } catch {
      return undefined;
    }
  });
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
    });

  return (
    <>
      <ParcelPanel
        email={email}
        defaultParcelId={initialParcelId}
        busy={busy}
        onSubmit={search}
        onSave={save}
      />
      <main className="relative min-h-[70vh] flex-1 overflow-hidden bg-night md:min-h-0 [&_.leaflet-container]:h-full!">
        <PolandMap parcel={parcel} />
        <MascotGuide />
      </main>
    </>
  );
}
