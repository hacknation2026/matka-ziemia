import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppBar, displayName, Rail, SettingsPanel } from "@/features/dashboard";
import { deleteAccount, logout } from "../actions";

export default async function SettingsPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  const account = {
    name: displayName(data.claims.user_metadata),
    email: data.claims.email,
    logoutAction: logout,
  };

  return (
    <div className="flex h-full flex-col overflow-hidden bg-white md:flex-row">
      <AppBar
        title="Ustawienia"
        subtitle="Konto i bezpieczeństwo"
        {...account}
      />
      <Rail {...account} />
      <div className="flex min-h-0 flex-1 flex-col">
        <SettingsPanel
          email={data.claims.email}
          name={account.name}
          logoutAction={logout}
          deleteAccountAction={deleteAccount}
          hasPassword={(
            (data.claims.app_metadata?.providers as string[] | undefined) ?? []
          ).includes("email")}
        />
      </div>
    </div>
  );
}
