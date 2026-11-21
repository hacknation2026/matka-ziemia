import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Rail, SavedParcelsPanel } from "@/features/dashboard";
import { logout } from "../actions";

export default async function SavedParcelsPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  // RLS zwraca tylko działki zalogowanego użytkownika.
  const { data: parcels, error } = await supabase
    .from("dzialki_uzytkownika")
    .select("id, dzialka_id, nazwa, created_at")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);

  return (
    <div className="flex min-h-screen flex-col bg-white md:h-screen md:flex-row md:overflow-hidden">
      <Rail logoutAction={logout} current="Moje działki" />
      <SavedParcelsPanel parcels={parcels} />
    </div>
  );
}
