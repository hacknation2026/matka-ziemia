import Link from "next/link";

type Props = {
  parcels: {
    id: string;
    dzialka_id: string;
    nazwa: string | null;
    created_at: string;
  }[];
};

export default function SavedParcelsPanel({ parcels }: Props) {
  return (
    <section className="flex flex-1 flex-col overflow-y-auto">
      <header className="border-b border-line px-6 pt-5 pb-4">
        <h1 className="text-[22px] font-semibold tracking-tight">
          Moje działki
        </h1>
        <p className="mt-0.5 text-sm text-muted">
          Kliknij działkę, żeby ją otworzyć na mapie
        </p>
      </header>

      <div className="max-w-xl p-5">
        {parcels.length === 0 ? (
          <p className="rounded-2xl bg-tile p-5 text-sm text-muted">
            Nie masz jeszcze zapisanych działek. Wpisz numer działki na mapie i
            kliknij ikonę zakładki obok pola.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {parcels.map((p) => (
              <li key={p.id}>
                <Link
                  href={`/dashboard?dzialka=${encodeURIComponent(p.dzialka_id)}`}
                  className="flex flex-col rounded-2xl bg-tile px-5 py-4 transition hover:bg-rail"
                >
                  <span className="font-semibold break-all">
                    {p.nazwa ?? p.dzialka_id}
                  </span>
                  <span className="text-xs text-muted">
                    Zapisano{" "}
                    {new Date(p.created_at).toLocaleDateString("pl-PL")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
