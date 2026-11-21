"use client";

import toast from "react-hot-toast";
import { FaFacebook } from "react-icons/fa";
import { FcGoogle } from "react-icons/fc";
import { createClient } from "@/lib/supabase/client";

type Provider = "google" | "facebook";

async function signIn(provider: Provider) {
  const { error } = await createClient().auth.signInWithOAuth({
    provider,
    options: { redirectTo: `${window.location.origin}/auth/callback` },
  });
  if (error) toast.error("Logowanie nie powiodło się");
}

export default function OAuthButtons() {
  return (
    <div className="flex flex-col gap-2.5 pt-5">
      <div
        className="mb-1 flex items-center gap-3 text-xs text-muted"
        aria-hidden
      >
        <span className="h-px flex-1 bg-line" />
        albo
        <span className="h-px flex-1 bg-line" />
      </div>
      <button
        type="button"
        onClick={() => signIn("google")}
        className="btn-ghost w-full"
      >
        <FcGoogle className="text-[18px]" aria-hidden />
        Kontynuuj z Google
      </button>
      <button
        type="button"
        onClick={() => signIn("facebook")}
        className="btn-ghost w-full"
      >
        <FaFacebook className="h-[18px] w-[18px] text-[#1877F2]" aria-hidden />
        Kontynuuj z Facebookiem
      </button>
    </div>
  );
}
