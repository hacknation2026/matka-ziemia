import Link from "next/link";
import { APP_NAME } from "@matka-ziemia/shared";
import { Logo } from "@/features/brand";

export default function Home() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-8 bg-[radial-gradient(120%_90%_at_10%_0%,#F7FBF3_0%,#DDEFD2_55%,#B9DDA6_100%)] px-6 text-center">
      <Logo size={40} />
      <h1 className="font-hero text-5xl font-extrabold tracking-tight text-soil">
        {APP_NAME}
      </h1>
      <div className="flex gap-3">
        <Link href="/login" className="btn">
          Zaloguj się
        </Link>
        <Link href="/register" className="btn-ghost">
          Załóż konto
        </Link>
      </div>
    </div>
  );
}
