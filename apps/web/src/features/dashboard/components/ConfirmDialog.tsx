"use client";

import { useEffect, useId, useRef } from "react";

type Props = {
  open: boolean;
  title: string;
  /** Opis skutków pod tytułem. */
  children: React.ReactNode;
  confirmLabel: string;
  /** Podpis przycisku w trakcie wykonywania akcji. */
  busyLabel: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

// Własne okno potwierdzenia nieodwracalnej akcji (zamiast systemowego confirm()).
// Natywny <dialog> otwarty przez showModal(): przeglądarka sama blokuje tło,
// trzyma fokus w oknie i zamyka je klawiszem Escape.
export default function ConfirmDialog({
  open,
  title,
  children,
  confirmLabel,
  busyLabel,
  busy = false,
  onConfirm,
  onCancel,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const textId = useId();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      aria-describedby={textId}
      onClose={onCancel}
      // w trakcie akcji Escape nie zamyka okna
      onCancel={(e) => busy && e.preventDefault()}
      className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-[24px] bg-white p-6 text-soil shadow-[0_24px_60px_-20px_rgb(0_0_0/0.45)] backdrop:bg-soil/50"
    >
      <h2
        id={titleId}
        className="text-lg leading-tight font-bold tracking-tight"
      >
        {title}
      </h2>
      <div id={textId} className="mt-2 text-sm leading-relaxed text-muted">
        {children}
      </div>
      {/* „Anuluj” pierwszy w kodzie, więc to on dostaje fokus po otwarciu;
          na telefonie przyciski są jeden nad drugim, groźniejszy na dole */}
      <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          disabled={busy}
          className="btn-ghost outline-offset-2 outline-leaf focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-55"
        >
          Anuluj
        </button>
        <button
          type="button"
          onClick={onConfirm}
          disabled={busy}
          className="rounded-full bg-[#c8452e] px-5 py-3.5 text-base leading-[1.375rem] font-bold text-white outline-offset-2 outline-[#c8452e] transition hover:bg-[#a93824] focus-visible:outline-2 disabled:cursor-not-allowed disabled:opacity-55"
        >
          {busy ? busyLabel : confirmLabel}
        </button>
      </div>
    </dialog>
  );
}
