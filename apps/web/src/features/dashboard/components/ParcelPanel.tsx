"use client";

import { CROPS } from "../lib/crops";

// Formularz z zadania (pkt 3.3): numer działki, uprawa i data analizy.
// Sam widok: obsługę wysyłki podłącza zespół przez `onSubmit`.
type Props = {
  email?: string;
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
  submitting?: boolean;
  error?: string;
};

export default function ParcelPanel({
  email,
  onSubmit,
  submitting,
  error,
}: Props) {
  const today = new Date().toISOString().slice(0, 10);
  const tenYearsAgo = `${new Date().getFullYear() - 10}${today.slice(4)}`;

  return (
    <aside className="flex shrink-0 flex-col border-line bg-white md:w-[360px] md:border-r">
      <header className="border-b border-line px-6 pt-5 pb-4">
        <h1 className="text-[22px] font-semibold tracking-tight">
          Sprawdź działkę
        </h1>
        <p className="mt-0.5 text-sm text-muted">Ocena wody i rekomendacje</p>
      </header>

      <div className="flex-1 overflow-y-auto p-5">
        <form
          onSubmit={onSubmit ?? ((e) => e.preventDefault())}
          className="flex flex-col gap-5 rounded-2xl bg-tile p-5"
        >
          <div className="flex flex-col gap-2">
            <label htmlFor="parcelId" className="text-sm font-semibold">
              Numer działki ewidencyjnej
            </label>
            <input
              id="parcelId"
              name="parcelId"
              required
              placeholder="np. 041101_1.0001.1234"
              autoComplete="off"
              className="input"
            />
            <p className="text-xs leading-relaxed text-muted">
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
            <p className="text-xs text-muted">
              Dzisiaj albo dowolny dzień z ostatnich 10 lat.
            </p>
          </div>

          {error && (
            <p role="alert" className="text-sm text-red-600">
              {error}
            </p>
          )}

          <button type="submit" disabled={submitting} className="btn w-full">
            {submitting ? "Przechodzę do mapy..." : "Analizuj działkę"}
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
