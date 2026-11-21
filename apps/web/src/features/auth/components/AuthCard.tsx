import AuthHero from "./AuthHero";

// Wspólny układ stron logowania i rejestracji: po lewej Matka Ziemia, po prawej formularz.
export default function AuthCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-screen bg-white lg:grid-cols-[52fr_48fr]">
      <AuthHero />
      <div className="flex items-center justify-center px-6 py-12">
        <div className="w-full max-w-[400px]">{children}</div>
      </div>
    </div>
  );
}
