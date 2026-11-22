"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { initials } from "../lib/account";

export type AccountProps = {
  name?: string;
  email?: string;
  /** Akcja wylogowania z app/dashboard (server action). */
  logoutAction: () => Promise<void>;
};

type Props = AccountProps & {
  /** below: rozwija się pod awatarem (górny pasek), beside: obok niego (menu boczne). */
  placement: "below" | "beside";
};

const ITEM =
  "flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition hover:bg-tile";

// Koło z inicjałami; po kliknięciu menu konta: ustawienia i wylogowanie.
export default function AccountMenu({
  name,
  email,
  logoutAction,
  placement,
}: Props) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const menuId = useId();
  const label = name ?? email ?? "Konto";

  // Zamykanie kliknięciem poza menu i klawiszem Escape.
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
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        aria-label={`Konto: ${label}`}
        aria-expanded={open}
        aria-controls={menuId}
        title={label}
        onClick={() => setOpen((o) => !o)}
        className={`grid place-items-center rounded-full font-bold text-muted transition hover:text-soil aria-expanded:text-leaf aria-expanded:ring-2 aria-expanded:ring-leaf/40 ${
          placement === "below"
            ? "size-9 bg-rail text-[13px]"
            : "size-10 bg-white text-sm shadow-[inset_0_0_0_1px_var(--color-line)]"
        }`}
      >
        {initials(name ?? email ?? "")}
      </button>

      {open && (
        <div
          id={menuId}
          className={`absolute z-[1200] w-64 rounded-2xl border border-line bg-white p-2 shadow-[0_14px_30px_-14px_rgb(0_0_0/0.35)] ${
            placement === "below"
              ? "top-full right-0 mt-2"
              : "bottom-0 left-full ml-3"
          }`}
        >
          <div className="border-b border-line px-3 pt-1.5 pb-2.5">
            {name && <p className="truncate text-sm font-bold">{name}</p>}
            {email && (
              <p className="text-[12.5px] break-all text-muted">{email}</p>
            )}
          </div>
          <div className="pt-1.5">
            <Link
              href="/dashboard/settings"
              onClick={() => setOpen(false)}
              className={ITEM}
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
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
              </svg>
              Ustawienia
            </Link>
            <form action={logoutAction}>
              <button type="submit" className={ITEM}>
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
                  <path d="M10 17l5-5-5-5M15 12H3M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5" />
                </svg>
                Wyloguj
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
