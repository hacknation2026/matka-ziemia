import { AppBar, ParcelPanelSkeleton, Rail } from "@/features/dashboard";
import { MapLoading } from "@/features/maps";
import { logout } from "./actions";

// Pokazywane od razu po kliknięciu, zanim serwer odda panel: prawdziwe menu i górny pasek
// (bez danych konta — te przychodzą ze stroną), zarys panelu bocznego i młynek w miejscu mapy.
export default function DashboardLoading() {
  return (
    <div className="flex h-full flex-col overflow-hidden bg-white md:flex-row">
      <AppBar
        title="Sprawdź działkę"
        subtitle="Ocena wody i rekomendacje"
        logoutAction={logout}
      />
      <Rail logoutAction={logout} />
      <div className="relative flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
        <ParcelPanelSkeleton />
        <main className="min-h-0 flex-1">
          <MapLoading />
        </main>
      </div>
    </div>
  );
}
