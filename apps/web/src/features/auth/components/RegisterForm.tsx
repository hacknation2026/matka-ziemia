"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { createClient } from "@/lib/supabase/client";
import Field from "./Field";
import SubmitButton from "./SubmitButton";

export default function RegisterForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setLoading(true);
    const { data, error } = await createClient().auth.signUp({
      email: String(form.get("email")),
      password: String(form.get("password")),
      options: {
        data: { username: String(form.get("username")) },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    setLoading(false);

    if (error) {
      toast.error(error.message);
      return;
    }
    // przy włączonym potwierdzaniu e-maila Supabase nie zwraca sesji
    if (!data.session) {
      toast.success("Sprawdź skrzynkę i potwierdź adres e-mail");
      return;
    }
    toast.success("Konto utworzone");
    router.push("/dashboard");
    router.refresh();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 lg:gap-5">
      <Field
        id="username"
        label="Nazwa użytkownika"
        placeholder="jankowalski"
        autoComplete="username"
      />
      <Field
        id="email"
        label="E-mail"
        type="email"
        placeholder="rolnik@przyklad.pl"
        autoComplete="email"
      />
      <Field
        id="password"
        label="Hasło"
        type="password"
        placeholder="••••••••"
        autoComplete="new-password"
        minLength={6}
      />
      <SubmitButton
        loading={loading}
        label="Załóż konto"
        loadingLabel="Tworzenie konta..."
      />
    </form>
  );
}
