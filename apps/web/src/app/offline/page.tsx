import { APP_NAME } from "@matka-ziemia/shared";
import { Logo } from "@/features/brand";

export const metadata = { title: `Brak połączenia · ${APP_NAME}` };

// Pokazywana przez service worker, gdy nie ma internetu.
export default function Offline() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-6 text-center">
      <Logo size={40} withName={false} />
      <h1 className="text-2xl font-semibold text-soil">Jesteś offline</h1>
      <p className="max-w-sm text-muted">
        Sprawdź połączenie z internetem i spróbuj ponownie.
      </p>
    </div>
  );
}
