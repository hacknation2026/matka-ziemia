"use client";

import { useState } from "react";
import { formatDatePl } from "@/lib/formatDate";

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
  /** Zapisuje nową nazwę (null = bez nazwy); zwraca true, gdy się udało. */
  onRename: (parcel: SavedParcel, name: string | null) => Promise<boolean>;
};

const ICON = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

const ICON_BUTTON =
  "grid h-9 w-9 shrink-0 place-items-center rounded-full text-muted transition hover:bg-white disabled:opacity-50";

export default function SavedParcelsPanel({
  parcels,
  onSelect,
  onDelete,
  onRename,
}: Props) {
  const [editingId, setEditingId] = useState<string>();
  const [draft, setDraft] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async (p: SavedParcel) => {
    const name = draft.trim() || null;
    if (name === p.nazwa) {
      setEditingId(undefined);
      return;
    }
    setSaving(true);
    const ok = await onRename(p, name);
    setSaving(false);
    if (ok) setEditingId(undefined);
  };

  return (
    <aside className="flex h-full shrink-0 flex-col border-line bg-white md:w-[360px] md:border-r">
      {/* na telefonie tytuł jest w górnym pasku (AppBar) */}
      <header className="border-b border-line px-5 pt-5 pb-3 max-md:hidden">
        <h1 className="text-lg leading-tight font-semibold tracking-tight">
          Moje działki
        </h1>
        <p className="mt-px text-[12.5px] text-muted">
          Kliknij działkę, żeby pokazać ją na mapie
        </p>
      </header>

      <div className="flex-1 p-5 max-md:px-[18px] max-md:pt-0 md:overflow-y-auto">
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
            {/* shortcut: na telefonie przy bardzo długiej liście przewija się sama lista (arkusz nie);
              jeśli to przeszkadza — paginacja albo „pokaż więcej” */}
            <ul className="flex flex-col gap-2 max-md:max-h-[45dvh] max-md:overflow-y-auto">
              {parcels.map((p) => (
                <li
                  key={p.id}
                  className="flex items-center rounded-[14px] bg-tile transition hover:bg-leaf-soft"
                >
                  {editingId === p.id ? (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void submit(p);
                      }}
                      className="flex min-w-0 flex-1 items-center gap-1 px-2 py-2"
                    >
                      <input
                        autoFocus
                        value={draft}
                        onChange={(e) => setDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Escape") setEditingId(undefined);
                        }}
                        maxLength={60}
                        disabled={saving}
                        placeholder={p.dzialka_id}
                        aria-label={`Nazwa działki ${p.dzialka_id}`}
                        className="min-w-0 flex-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-sm outline-none focus:border-leaf"
                      />
                      <button
                        type="submit"
                        disabled={saving}
                        title="Zapisz nazwę"
                        aria-label="Zapisz nazwę"
                        className={`${ICON_BUTTON} text-leaf`}
                      >
                        <svg {...ICON}>
                          <path d="m5 12 5 5 9-10" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        disabled={saving}
                        title="Anuluj"
                        aria-label="Anuluj"
                        onClick={() => setEditingId(undefined)}
                        className={ICON_BUTTON}
                      >
                        <svg {...ICON}>
                          <path d="M6 6l12 12M18 6 6 18" />
                        </svg>
                      </button>
                    </form>
                  ) : (
                    <>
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
                          Zapisano {formatDatePl(p.created_at)}
                        </span>
                      </button>
                      <button
                        type="button"
                        title="Zmień nazwę"
                        aria-label={`Zmień nazwę działki ${p.nazwa ?? p.dzialka_id}`}
                        onClick={() => {
                          setEditingId(p.id);
                          setDraft(p.nazwa ?? "");
                        }}
                        className={`${ICON_BUTTON} hover:text-soil`}
                      >
                        <svg {...ICON}>
                          <path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4zM13.5 6.5l4 4" />
                        </svg>
                      </button>
                      <button
                        type="button"
                        title="Usuń działkę"
                        aria-label={`Usuń działkę ${p.nazwa ?? p.dzialka_id}`}
                        onClick={() => onDelete(p)}
                        className={`mr-2 ${ICON_BUTTON} hover:text-[#c8452e]`}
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
                    </>
                  )}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </aside>
  );
}
