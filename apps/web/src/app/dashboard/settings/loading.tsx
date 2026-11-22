import { AppBar, Rail, SettingsPanelSkeleton } from "@/features/dashboard";
import { logout } from "../actions";

export default function SettingsLoading() {
  return (
    <div className="flex h-full flex-col overflow-hidden bg-white md:flex-row">
      <AppBar
        title="Ustawienia"
        subtitle="Konto i bezpieczeństwo"
        logoutAction={logout}
      />
      <Rail logoutAction={logout} />
      <div className="flex min-h-0 flex-1 flex-col">
        <SettingsPanelSkeleton />
      </div>
    </div>
  );
}
