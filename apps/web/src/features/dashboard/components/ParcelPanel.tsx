"use client";

import { CROPS } from "../lib/crops";

// Formularz z zadania (pkt 3.3): numer działki, uprawa i data analizy.
// Sam widok: obsługę wysyłki podłącza zespół przez `onSubmit`.
type Props = {
  email?: string;
  /** Numer działki — kontrolowany z zewnątrz, żeby „Moje działki” mogły go wpisać. */
  parcelId?: string;
  onParcelIdChange?: (id: string) => void;
  busy?: boolean;
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
  /** Zapisuje wpisaną działkę w „Moich działkach”. */
  onSave?: (parcelId: string) => void;
  submitting?: boolean;
  error?: string;
};

export default function ParcelPanel({
  email,
  parcelId,
  onParcelIdChange,
  busy,
  onSubmit,
  onSave,
  submitting,
  error,
}: Props) {
  const today = new Date().toISOString().slice(0, 10);
  const tenYearsAgo = `${new Date().getFullYear() - 10}${today.slice(4)}`;

  return (
    <aside className="flex h-full shrink-0 flex-col border-line bg-white md:w-[360px] md:border-r">
      <header className="border-b border-line px-5 pt-5 pb-3">
        <h1 className="text-lg leading-tight font-semibold tracking-tight">
          Sprawdź działkę
        </h1>
        <p className="mt-px text-[12.5px] text-muted">
          Ocena wody i rekomendacje
        </p>
      </header>

      <div className="flex-1 overflow-y-auto p-5">
        <form
          onSubmit={onSubmit ?? ((e) => e.preventDefault())}
          className="flex flex-col gap-4 rounded-[20px] bg-tile p-4"
        >
          <div className="flex flex-col gap-2">
            <label htmlFor="parcelId" className="text-sm font-semibold">
              Numer działki ewidencyjnej
            </label>
            <div className="flex gap-2">
              <input
                id="parcelId"
                name="parcelId"
                required
                value={parcelId}
                onChange={(e) => onParcelIdChange?.(e.target.value)}
                placeholder="np. 041101_1.0001.1234"
                autoComplete="off"
                className="input"
              />
              {onSave && (
                <button
                  type="button"
                  title="Zapisz działkę"
                  aria-label="Zapisz działkę"
                  disabled={busy}
                  onClick={(e) => {
                    const input = e.currentTarget.form?.parcelId;
                    if (input?.reportValidity()) onSave(input.value.trim());
                  }}
                  className="grid h-[50px] w-[50px] shrink-0 place-items-center rounded-[14px] border border-field bg-white text-soil transition hover:border-leaf hover:text-leaf disabled:opacity-50"
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="M6 3h12v18l-6-4-6 4z" />
                  </svg>
                </button>
              )}
            </div>
            <p className="text-[12.5px] leading-snug text-muted">
              Pełny identyfikator albo obręb i numer działki.
            </p>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="crop" className="text-sm font-semibold">
              Aktualna uprawa
            </label>
            <select
              id="crop"
              name="crop"
              className="input"
              defaultValue={CROPS[0]}
            >
              {CROPS.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>

          <div className="flex flex-col gap-2">
            <label htmlFor="analysisDate" className="text-sm font-semibold">
              Data analizy
            </label>
            <input
              id="analysisDate"
              name="analysisDate"
              type="date"
              required
              min={tenYearsAgo}
              max={today}
              className="input"
            />
            <p className="text-[12.5px] text-muted">
              Dzisiaj albo dowolny dzień z ostatnich 10 lat.
            </p>
          </div>

          {error && (
            <p role="alert" className="text-sm font-medium text-[#c8452e]">
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting || busy}
            className="btn w-full"
          >
            {submitting ? "Pobieram działkę..." : "Analizuj działkę"}
          </button>
        </form>
      </div>

      {email && (
        <footer className="border-t border-line px-6 py-3 text-xs text-muted">
          Zalogowano jako {email}
        </footer>
      )}
    </aside>
  );
}
