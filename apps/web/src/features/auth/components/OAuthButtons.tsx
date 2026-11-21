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
    <div className="flex flex-col gap-2 py-2">
      <button
        type="button"
        onClick={() => signIn("google")}
        className="mt-2 flex h-10 w-full items-center rounded border border-[#d1d5db] bg-white px-4 text-sm font-medium text-[#3c4043] hover:bg-[#f8f9fa]"
      >
        <FcGoogle className="text-[18px]" aria-hidden />
        <span className="flex-1 text-center">Kontynuuj z Google</span>
      </button>
    </div>
  );
}
