import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { DashboardView, Rail } from "@/features/dashboard";
import { logout } from "./actions";

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ dzialka?: string }>;
}) {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  // Otwarcie z „Moich działek”: geometria jest już w bazie, nie pytamy ULDK.
  const { dzialka } = await searchParams;
  const saved = dzialka
    ? (
        await supabase
          .from("dzialki")
          .select("geometria")
          .eq("id", dzialka)
          .maybeSingle()
      ).data
    : null;

  return (
    <div className="flex min-h-screen flex-col bg-white md:h-screen md:flex-row md:overflow-hidden">
      <Rail logoutAction={logout} current="Mapa" />
      <DashboardView
        key={dzialka}
        email={data.claims.email}
        initialParcelId={dzialka}
        initialGeometry={saved?.geometria}
      />
    </div>
  );
}
