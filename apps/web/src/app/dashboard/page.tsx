import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

async function logout() {
  "use server";
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

export default async function DashboardPage() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims) redirect("/login");

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-gray-50 px-6">
      <h1 className="text-4xl font-bold tracking-tight text-black">Panel</h1>
      <p className="text-sm text-gray-500">
        Zalogowano jako {data.claims.email}
      </p>
      <form action={logout}>
        <button className="rounded-2xl bg-black px-6 py-3 text-sm font-medium text-white transition hover:opacity-90">
          Wyloguj
        </button>
      </form>
    </div>
  );
}
