"use client";

import { useState } from "react";
import toast from "react-hot-toast";
import { createClient } from "@/lib/supabase/client";

type Props = {
  email?: string;
  username?: string;
  /** false dla kont z samym logowaniem OAuth (np. Google) — nie mają hasła. */
  hasPassword: boolean;
};

export default function SettingsPanel({ email, username, hasPassword }: Props) {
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

      <div className="flex max-w-xl flex-col gap-4 p-5">
        <div className="flex flex-col gap-3 rounded-[20px] bg-tile p-4">
          <h2 className="font-semibold">Konto</h2>
          <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
            <dt className="text-muted">Nazwa użytkownika</dt>
            <dd>{username ?? "—"}</dd>
            <dt className="text-muted">E-mail</dt>
            <dd className="break-all">{email ?? "—"}</dd>
          </dl>
        </div>

        <form onSubmit={changePassword} className="rounded-[20px] bg-tile p-4">
          <fieldset
            disabled={!hasPassword}
            className="flex flex-col gap-4 disabled:opacity-50"
          >
            <legend className="contents font-semibold">Zmiana hasła</legend>
            {!hasPassword && (
              <p className="text-[12.5px] text-muted">
                Logujesz się przez Google, więc Twoje konto nie ma hasła.
              </p>
            )}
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
                className="input"
              />
            </div>
            <div className="flex flex-col gap-2">
              <label htmlFor="confirm" className="text-sm font-semibold">
                Powtórz hasło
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
            <button type="submit" className="btn w-full" disabled={loading}>
              {loading ? "Zapisywanie..." : "Zmień hasło"}
            </button>
          </fieldset>
        </form>
      </div>
    </section>
  );
}
