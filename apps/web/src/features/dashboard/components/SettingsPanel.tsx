"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { createClient } from "@/lib/supabase/client";
import { initials } from "../lib/account";

type Props = {
  email?: string;
  /** Nazwa do wyświetlenia (jak w menu konta); brak — pokazujemy sam e-mail. */
  name?: string;
  /** false dla kont z samym logowaniem OAuth (np. Google) — nie mają hasła. */
  hasPassword: boolean;
};

export default function SettingsPanel({ email, name, hasPassword }: Props) {
  const [loading, setLoading] = useState(false);

  const changePassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const password = String(form.get("password"));
    if (password !== form.get("confirm")) {
      toast.error("Hasła nie są takie same");
      return;
    }
    setLoading(true);
    const supabase = createClient();
    // shortcut: SDK nie ma current_password w updateUser, więc stare hasło sprawdzamy ponownym logowaniem
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email ?? "",
      password: String(form.get("currentPassword")),
    });
    if (authError) {
      setLoading(false);
      toast.error("Obecne hasło jest nieprawidłowe");
      return;
    }
    const { error } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    formEl.reset();
    toast.success("Hasło zmienione");
  };

  return (
    <section className="flex flex-1 flex-col overflow-y-auto">
      {/* na telefonie tytuł jest w górnym pasku (AppBar) */}
      <header className="border-b border-line px-5 pt-5 pb-3 max-md:hidden">
        <h1 className="text-lg leading-tight font-semibold tracking-tight">
          Ustawienia
        </h1>
        <p className="mt-px text-[12.5px] text-muted">Konto i bezpieczeństwo</p>
      </header>

      {/* wyśrodkowana kolumna: na szerokim ekranie treść nie klei się do lewej krawędzi */}
      <div className="mx-auto flex w-full max-w-xl flex-col gap-4 p-5 md:py-8">
        <div className="flex items-center gap-4 rounded-[20px] bg-tile p-4">
          <h2 className="sr-only">Konto</h2>
          <span
            aria-hidden="true"
            className="grid size-14 shrink-0 place-items-center rounded-full bg-leaf-soft text-lg font-bold text-leaf-2"
          >
            {initials(name ?? email ?? "")}
          </span>
          <div className="min-w-0">
            {name && <p className="truncate font-semibold">{name}</p>}
            <p
              className={`wrap-anywhere ${name ? "text-sm text-muted" : "font-semibold"}`}
            >
              {email ?? "—"}
            </p>
          </div>
        </div>

        <div className="rounded-[20px] bg-tile p-4">
          <h2 id="password-heading" className="font-semibold">
            Zmiana hasła
          </h2>
          {hasPassword ? (
            <form
              onSubmit={changePassword}
              aria-labelledby="password-heading"
              className="mt-4 flex flex-col gap-4"
            >
              <div className="flex flex-col gap-2">
                <label
                  htmlFor="currentPassword"
                  className="text-sm font-semibold"
                >
                  Obecne hasło
                </label>
                <input
                  id="currentPassword"
                  name="currentPassword"
                  type="password"
                  required
                  autoComplete="current-password"
                  className="input"
                />
              </div>
              <div className="flex flex-col gap-2">
                <label htmlFor="password" className="text-sm font-semibold">
                  Nowe hasło
                </label>
                <input
                  id="password"
                  name="password"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  aria-describedby="password-hint"
                  className="input"
                />
                <p id="password-hint" className="text-[12.5px] text-muted">
                  Co najmniej 6 znaków.
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <label htmlFor="confirm" className="text-sm font-semibold">
                  Powtórz nowe hasło
                </label>
                <input
                  id="confirm"
                  name="confirm"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  className="input"
                />
              </div>
              <button
                type="submit"
                className="btn w-full md:w-auto md:self-start"
                disabled={loading}
              >
                {loading ? "Zapisywanie..." : "Zmień hasło"}
              </button>
            </form>
          ) : (
            <p className="mt-1.5 text-sm text-muted">
              Logujesz się przez Google, więc Twoje konto nie ma hasła.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
