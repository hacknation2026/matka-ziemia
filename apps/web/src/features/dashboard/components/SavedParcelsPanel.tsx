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
  onDelete: (parcel: SavedParcel) => void;
};

export default function SavedParcelsPanel({
  parcels,
  onSelect,
  onDelete,
}: Props) {
  return (
    <aside className="flex h-full shrink-0 flex-col border-line bg-white md:w-[360px] md:border-r">
      <header className="border-b border-line px-5 pt-5 pb-3">
        <h1 className="text-lg leading-tight font-semibold tracking-tight">
          Moje działki
        </h1>
        <p className="mt-px text-[12.5px] text-muted">
          Kliknij działkę, żeby pokazać ją na mapie
        </p>
      </header>

      <div className="flex-1 overflow-y-auto p-5">
        {parcels.length === 0 ? (
          <p className="rounded-[20px] bg-tile p-4 text-sm text-muted">
            Nie masz jeszcze zapisanych działek. Wpisz numer działki i kliknij
            ikonę zakładki obok pola.
          </p>
        ) : (
          <>
            <p className="mb-2.5 text-xs font-bold tracking-[0.06em] text-muted uppercase">
              Zapisane · {parcels.length}
            </p>
            <ul className="flex flex-col gap-2">
              {parcels.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center rounded-[14px] bg-tile transition hover:bg-leaf-soft"
                >
                  <button
                    type="button"
                    onClick={() => onSelect(p)}
                    className="flex min-w-0 flex-1 flex-col px-3.5 py-3 text-left"
                  >
                    <span className="text-sm font-bold break-all tabular-nums">
                      <span
                        aria-hidden="true"
                        className="mr-1.5 inline-block size-2 rounded-full bg-leaf align-[1px]"
                      />
                      {p.nazwa ?? p.dzialka_id}
                    </span>
                    <span className="text-[12.5px] text-muted">
                      Zapisano{" "}
                      {new Date(p.created_at).toLocaleDateString("pl-PL")}
                    </span>
                  </button>
                  <button
                    type="button"
                    title="Usuń działkę"
                    aria-label={`Usuń działkę ${p.nazwa ?? p.dzialka_id}`}
                    onClick={() => onDelete(p)}
                    className="mr-2 grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted transition hover:bg-white hover:text-[#c8452e]"
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
                    </svg>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </aside>
  );
}
