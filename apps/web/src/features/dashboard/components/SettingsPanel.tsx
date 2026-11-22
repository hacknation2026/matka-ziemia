"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { createClient } from "@/lib/supabase/client";
import { initials } from "../lib/account";
import { authErrorMessage } from "../lib/authErrors";
import ConfirmDialog from "./ConfirmDialog";

type Props = {
  email?: string;
  /** Nazwa do wyświetlenia (jak w menu konta); brak — pokazujemy sam e-mail. */
  name?: string;
  /** false dla kont z samym logowaniem OAuth (np. Google) — nie mają hasła. */
  hasPassword: boolean;
  /** Akcje serwerowe z app/dashboard/actions. */
  logoutAction: () => Promise<void>;
  /** Zwraca komunikat błędu albo nic, gdy konto zostało usunięte. */
  deleteAccountAction: () => Promise<string | void>;
};

const CARD = "rounded-[20px] bg-tile p-4";
const LABEL = "text-sm font-semibold";
const HINT = "text-[12.5px] leading-snug text-muted";

export default function SettingsPanel({
  email,
  name,
  hasPassword,
  logoutAction,
  deleteAccountAction,
}: Props) {
  const router = useRouter();
  const [savingName, setSavingName] = useState(false);
  const [savingPassword, setSavingPassword] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const changeName = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const value = String(
      new FormData(e.currentTarget).get("displayName"),
    ).trim();
    if (!value) {
      toast.error("Wpisz nazwę");
      return;
    }
    setSavingName(true);
    const supabase = createClient();
    const { error } = await supabase.auth.updateUser({
      data: { display_name: value },
    });
    // nazwa jest zapisana w tokenie sesji — bez jego odświeżenia serwer widziałby starą
    if (!error) await supabase.auth.refreshSession();
    setSavingName(false);
    if (error) {
      toast.error(authErrorMessage(error, "Nie udało się zapisać nazwy."));
      return;
    }
    toast.success("Nazwa zapisana");
    router.refresh();
  };

  const changePassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formEl = e.currentTarget;
    const form = new FormData(formEl);
    const password = String(form.get("password"));
    if (password !== form.get("confirm")) {
      toast.error("Hasła nie są takie same");
      return;
    }
    setSavingPassword(true);
    const supabase = createClient();
    // shortcut: SDK nie ma current_password w updateUser, więc stare hasło sprawdzamy ponownym logowaniem
    const { error: authError } = await supabase.auth.signInWithPassword({
      email: email ?? "",
      password: String(form.get("currentPassword")),
    });
    if (authError) {
      setSavingPassword(false);
      toast.error("Obecne hasło jest nieprawidłowe");
      return;
    }
    const { error } = await supabase.auth.updateUser({ password });
    setSavingPassword(false);
    if (error) {
      toast.error(authErrorMessage(error, "Nie udało się zmienić hasła."));
      return;
    }
    formEl.reset();
    toast.success("Hasło zmienione");
  };

  const deleteAccount = async () => {
    setDeleting(true);
    let error: string | void;
    try {
      error = await deleteAccountAction();
    } catch {
      error = "Nie udało się usunąć konta. Spróbuj ponownie.";
    }
    if (error) {
      setDeleting(false);
      toast.error(error);
      return;
    }
    // ciasteczka sesji wyczyściła już akcja serwerowa
    router.replace("/login");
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
        <div className={`flex flex-col gap-4 ${CARD}`}>
          <h2 className="sr-only">Konto</h2>
          <div className="flex items-center gap-4">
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
          <form onSubmit={changeName} className="flex flex-col gap-2">
            <label htmlFor="displayName" className={LABEL}>
              Wyświetlana nazwa
            </label>
            <div className="flex gap-2">
              <input
                id="displayName"
                name="displayName"
                key={name}
                defaultValue={name}
                required
                maxLength={60}
                autoComplete="name"
                aria-describedby="displayName-hint"
                className="input min-w-0"
              />
              <button
                type="submit"
                className="btn h-[50px] shrink-0 py-0"
                disabled={savingName}
              >
                {savingName ? "Zapisuję..." : "Zapisz"}
              </button>
            </div>
            <p id="displayName-hint" className={HINT}>
              Widoczna w menu konta. Nie zmienia adresu e-mail ani sposobu
              logowania.
            </p>
          </form>
        </div>

        <div className={CARD}>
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
                <label htmlFor="currentPassword" className={LABEL}>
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
                <label htmlFor="password" className={LABEL}>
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
                <p id="password-hint" className={HINT}>
                  Co najmniej 6 znaków.
                </p>
              </div>
              <div className="flex flex-col gap-2">
                <label htmlFor="confirm" className={LABEL}>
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
                disabled={savingPassword}
              >
                {savingPassword ? "Zapisywanie..." : "Zmień hasło"}
              </button>
            </form>
          ) : (
            <p className="mt-1.5 text-sm leading-relaxed text-muted">
              Logujesz się kontem Google, więc ta aplikacja nie zna i nie
              przechowuje Twojego hasła — nie może go też zmienić. Hasło
              zmienisz w{" "}
              <a
                href="https://myaccount.google.com/security"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-leaf-2 underline underline-offset-2"
              >
                ustawieniach konta Google
              </a>
              .
            </p>
          )}
        </div>

        <div className={`flex flex-col gap-4 ${CARD}`}>
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="font-semibold">Wylogowanie</h2>
              <p className={HINT}>Kończy sesję na tym urządzeniu.</p>
            </div>
            <form action={logoutAction} className="shrink-0">
              <button type="submit" className="btn-ghost h-[50px] py-0">
                Wyloguj
              </button>
            </form>
          </div>
          <hr className="border-line" />
          <div className="flex items-center justify-between gap-4">
            <div className="min-w-0">
              <h2 className="font-semibold">Usunięcie konta</h2>
              <p id="delete-hint" className={HINT}>
                Trwale usuwa konto, zapisane działki i raporty. Tego nie da się
                cofnąć.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setConfirmingDelete(true)}
              aria-describedby="delete-hint"
              className="h-[50px] shrink-0 rounded-full px-5 text-base font-semibold text-[#c8452e] shadow-[inset_0_0_0_1px_#c8452e] transition hover:bg-[#c8452e] hover:text-white disabled:cursor-not-allowed disabled:opacity-55"
            >
              Usuń konto
            </button>
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={confirmingDelete}
        title="Usunąć konto na zawsze?"
        confirmLabel="Usuń konto"
        busyLabel="Usuwam..."
        busy={deleting}
        onConfirm={deleteAccount}
        onCancel={() => setConfirmingDelete(false)}
      >
        Razem z kontem usuniemy Twoje zapisane działki i raporty. Tej operacji
        nie można cofnąć.
      </ConfirmDialog>
    </section>
  );
}
