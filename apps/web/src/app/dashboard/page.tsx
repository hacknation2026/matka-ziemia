import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Rail } from "@/features/dashboard";
import { ParcelAnalysisPanel } from "@/features/parcel-analysis";
import { PolandMap } from "@/features/maps";
import { MascotGuide } from "@/features/mascot";

async function logout() {
  "use server";
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  return (
    <div className="flex min-h-screen flex-col bg-white md:h-screen md:flex-row md:overflow-hidden">
      <Rail logoutAction={logout} />
      <ParcelAnalysisPanel email={data.claims.email} />
      <main className="relative min-h-[70vh] flex-1 overflow-hidden bg-night md:min-h-0 [&_.leaflet-container]:h-full!">
        <PolandMap />
        <MascotGuide />
      </main>
    </div>
  );
}
