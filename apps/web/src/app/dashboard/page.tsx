import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { displayName, type SavedParcel } from "@/features/dashboard";
import { logout } from "./actions";
import DashboardView from "./DashboardView";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ panel?: string }>;
}) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  // RLS zwraca tylko działki zalogowanego użytkownika.
  const { data: parcels, error } = await supabase
    .from("dzialki_uzytkownika")
    .select("id, dzialka_id, nazwa, created_at, dzialki(geometria)")
    .order("created_at", { ascending: false })
    // relacja n:1, więc dzialki to obiekt, nie tablica (klient bez wygenerowanych typów tego nie wie)
    .overrideTypes<SavedParcel[], { merge: false }>();
  if (error) throw new Error(error.message);

  const { panel } = await searchParams;

  return (
    <DashboardView
      name={displayName(data.claims.user_metadata)}
      email={data.claims.email}
      logoutAction={logout}
      parcels={parcels}
feat/samouczek
      initialPanel={panel === "dzialki" ? "Moje działki" : "Mapa"}
      // znacznik w danych konta: nowe konto go nie ma, więc zobaczy samouczek
      tourSeen={data.claims.user_metadata?.samouczek === true}

      initialPanel={
        panel === "dzialki"
          ? "Moje działki"
          : panel === "pogoda"
            ? "Pogoda"
            : "Mapa"
      }
main
    />
  );
}
