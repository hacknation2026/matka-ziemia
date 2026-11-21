export type SavedParcel = {
  id: string;
  dzialka_id: string;
  nazwa: string | null;
  created_at: string;
  dzialki: { geometria: unknown } | null;
};

type Props = {
  parcels: SavedParcel[];
  onSelect: (parcel: SavedParcel) => void;
};

export default function SavedParcelsPanel({ parcels, onSelect }: Props) {
  return (
    <aside className="flex h-full shrink-0 flex-col border-line bg-white md:w-[360px] md:border-r">
      <header className="border-b border-line px-6 pt-5 pb-4">
        <h1 className="text-[22px] font-semibold tracking-tight">
          Moje działki
        </h1>
        <p className="mt-0.5 text-sm text-muted">
          Kliknij działkę, żeby pokazać ją na mapie
        </p>
      </header>

      <div className="flex-1 overflow-y-auto p-5">
        {parcels.length === 0 ? (
          <p className="rounded-2xl bg-tile p-5 text-sm text-muted">
            Nie masz jeszcze zapisanych działek. Wpisz numer działki i kliknij
            ikonę zakładki obok pola.
          </p>
        ) : (
          <ul className="flex flex-col gap-2">
            {parcels.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() => onSelect(p)}
                  className="flex w-full flex-col rounded-2xl bg-tile px-5 py-4 text-left transition hover:bg-rail"
                >
                  <span className="font-semibold break-all">
                    {p.nazwa ?? p.dzialka_id}
                  </span>
                  <span className="text-xs text-muted">
                    Zapisano{" "}
                    {new Date(p.created_at).toLocaleDateString("pl-PL")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
