import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { Rail, SettingsPanel } from "@/features/dashboard";
import { logout } from "../actions";

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  return (
    <div className="flex min-h-screen flex-col bg-white md:h-screen md:flex-row md:overflow-hidden">
      <Rail logoutAction={logout} current="Ustawienia" />
      <SettingsPanel
        email={data.claims.email}
        username={data.claims.user_metadata?.username}
        hasPassword={(
          (data.claims.app_metadata?.providers as string[] | undefined) ?? []
        ).includes("email")}
      />
    </div>
  );
}
