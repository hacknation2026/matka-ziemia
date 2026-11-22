"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

// Usuwa konto zalogowanego użytkownika funkcją SQL delete_own_account;
// jego działki i raporty znikają kaskadowo. Zwraca komunikat błędu albo nic.
// Bez redirect(): klient woła tę akcję w try/catch, a redirect dociera tam jako
// odrzucona obietnica i wyglądał jak błąd — na /login przenosi SettingsPanel.
export async function deleteAccount(): Promise<string | void> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("delete_own_account");
  if (error) {
    console.error("deleteAccount:", error);
    return "Nie udało się usunąć konta. Spróbuj ponownie.";
  }
  // konto już nie istnieje — czyścimy tylko ciasteczka sesji
  await supabase.auth.signOut({ scope: "local" });
}
