"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { SavedParcel } from "./SavedParcelsPanel";

type Props = {
  parcels: SavedParcel[];
  /** Id działki (ULDK) pokazanej teraz na mapie. */
  currentId?: string;
  onSelect: (parcel: SavedParcel) => void;
};

const ICON = {
  width: 16,
  height: 16,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.9,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

// Przycisk w rogu mapy z listą zapisanych działek: wybór pokazuje działkę na mapie,
// ołówek obok każdej pozwala nadać jej nazwę.
export default function ParcelSelector({
  parcels,
  currentId,
  onSelect,
}: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();

  const current = parcels.find((p) => p.dzialka_id === currentId);
  const label = (p: SavedParcel) => p.nazwa ?? p.dzialka_id;

  const close = () => setOpen(false);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      buttonRef.current?.focus();
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      data-guide="wybor-dzialki"
      className="pointer-events-auto absolute top-3 right-3 z-20 max-w-[min(18rem,calc(100%-1.5rem))]"
    >
      <button
        ref={buttonRef}
        type="button"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => (open ? close() : setOpen(true))}
        className="flex max-w-full items-center gap-2 rounded-full border border-line bg-white py-2 pr-3 pl-3.5 text-sm font-bold shadow-[0_8px_20px_-10px_rgb(0_0_0/0.4)] transition hover:bg-tile aria-expanded:ring-2 aria-expanded:ring-leaf/40"
      >
        <span
          aria-hidden="true"
          className="size-2 shrink-0 rounded-full bg-leaf"
        />
        <span className="min-w-0 truncate tabular-nums">
          {current ? label(current) : "Wybierz działkę"}
        </span>
        <svg
          {...ICON}
          className={`shrink-0 text-muted transition-transform ${open ? "rotate-180" : ""}`}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>

      {open && (
        <div
          id={menuId}
          className="absolute top-full right-0 mt-2 w-72 max-w-full rounded-2xl border border-line bg-white p-2 shadow-[0_14px_30px_-14px_rgb(0_0_0/0.35)]"
        >
          {parcels.length === 0 ? (
            <p className="px-3 py-2.5 text-[13px] text-muted">
              Nie masz jeszcze zapisanych działek.
            </p>
          ) : (
            <ul className="flex max-h-[50dvh] flex-col gap-0.5 overflow-y-auto">
              {parcels.map((p) => {
                const selected = p.dzialka_id === currentId;
                return (
                  <li key={p.id}>
                    <button
                      type="button"
                      aria-current={selected}
                      onClick={() => {
                        onSelect(p);
                        close();
                      }}
                      className={`flex w-full min-w-0 flex-col rounded-xl px-3 py-2 text-left transition hover:bg-tile ${selected ? "bg-leaf-soft" : ""}`}
                    >
                      <span className="truncate text-sm font-semibold">
                        {label(p)}
                      </span>
                      {p.nazwa && (
                        <span className="truncate text-xs text-muted tabular-nums">
                          {p.dzialka_id}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
