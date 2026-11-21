import Link from "next/link";
import { APP_NAME } from "@matka-ziemia/shared";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-gray-50 px-6 text-center">
      <h1 className="text-5xl font-bold tracking-tight text-black">
        {APP_NAME}
      </h1>
      <div className="flex gap-3">
        <Link
          href="/login"
          className="rounded-2xl bg-black px-6 py-3 text-sm font-medium text-white transition hover:opacity-90"
        >
          Zaloguj się
        </Link>
        <Link
          href="/register"
          className="rounded-2xl border border-gray-300 bg-white px-6 py-3 text-sm font-medium text-black transition hover:bg-gray-100"
        >
          Załóż konto
        </Link>
      </div>
    </div>
  );
}
