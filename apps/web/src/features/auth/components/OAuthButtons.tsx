"use client";

import toast from "react-hot-toast";
import { FcGoogle } from "react-icons/fc";
import { createClient } from "@/lib/supabase/client";

async function signIn(provider: "google") {
  const { error } = await createClient().auth.signInWithOAuth({
    provider,
    options: { redirectTo: `${window.location.origin}/auth/callback` },
  });
  if (error) toast.error("Logowanie nie powiodło się");
}

export default function OAuthButtons() {
  return (
    <div className="flex flex-col gap-3 pt-4 pb-6 lg:pt-6 lg:pb-0">
      <div
        className="flex items-center gap-3 text-[12.5px] text-muted"
        aria-hidden
      >
        <span className="h-px flex-1 bg-line" />
        albo
        <span className="h-px flex-1 bg-line" />
      </div>
      <button
        type="button"
        onClick={() => signIn("google")}
        aria-label="Kontynuuj z Google"
        className="btn-ghost w-full"
      >
        <FcGoogle className="text-[20px]" aria-hidden />
        Google
      </button>
    </div>
  );
}
