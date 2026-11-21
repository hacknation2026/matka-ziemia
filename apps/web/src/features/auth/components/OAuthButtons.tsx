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
    <div className="flex flex-col gap-2 py-2">
      <button
        type="button"
        onClick={() => signIn("google")}
        className="mt-2 flex h-10 w-full items-center rounded border border-[#d1d5db] bg-white px-4 text-sm font-medium text-[#3c4043] hover:bg-[#f8f9fa]"
      >
        <FcGoogle className="text-[18px]" aria-hidden />
        <span className="flex-1 text-center">Kontynuuj z Google</span>
      </button>
      <button
        type="button"
        onClick={() => signIn("facebook")}
        className="relative flex w-full items-center justify-center gap-2 rounded-md bg-[#1877F2] px-4 py-3 text-sm font-medium text-white transition hover:bg-[#166FE5]"
      >
        <FaFacebook className="absolute left-3 h-5 w-5" aria-hidden />
        Kontynuuj z Facebookiem
      </button>
    </div>
  );
}
