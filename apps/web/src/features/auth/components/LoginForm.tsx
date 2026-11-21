"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { createClient } from "@/lib/supabase/client";
import Field from "./Field";
import SubmitButton from "./SubmitButton";

export default function LoginForm() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setLoading(true);
    const { error } = await createClient().auth.signInWithPassword({
      email: String(form.get("email")),
      password: String(form.get("password")),
    });
    setLoading(false);

    if (error) {
      toast.error("Nieprawidłowy e-mail lub hasło!");
      return;
    }
    toast.success("Zalogowano");
    router.push("/dashboard");
    router.refresh();
  };

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-2.5 lg:gap-5">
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
        autoComplete="current-password"
      />
      <SubmitButton
        loading={loading}
        label="Zaloguj się"
        loadingLabel="Logowanie..."
      />
    </form>
  );
}
