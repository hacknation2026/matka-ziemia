import AuthHero from "./AuthHero";

// Wspólny układ stron logowania i rejestracji.
// Telefon: kompaktowe „hero” u góry i biały arkusz z formularzem nachodzący na nie.
// Desktop (lg): pół ekranu Matka Ziemia, pół ekranu formularz na lekkim zielonym gradiencie.
export default function AuthCard({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col bg-white lg:grid lg:grid-cols-2">
      <AuthHero />
      <main className="relative z-10 -mt-6 flex flex-1 flex-col rounded-t-[24px] bg-white px-6 pt-6 shadow-[0_-10px_30px_-20px_rgb(0_0_0/0.25)] lg:mt-0 lg:items-center lg:justify-center lg:rounded-none lg:bg-[radial-gradient(90%_70%_at_100%_100%,#e2f1da_0%,#f6fbf3_45%,#ffffff_75%)] lg:px-12 lg:py-12 lg:shadow-none">
        <div className="flex w-full flex-1 flex-col lg:max-w-[440px] lg:flex-none">
          {children}
        </div>
      </main>
    </div>
  );
}
