import { Logo } from "@/features/brand";
import { MotherEarth } from "@/features/mascot";

const STEPS = [
  "Wpisujesz numer działki ewidencyjnej",
  "Wybierasz aktualną uprawę i datę analizy",
  "Dostajesz raport z oceną wody i rekomendacjami",
];

// Lewa część ekranu logowania: hasło, trzy kroki i Matka Ziemia na wzgórzach.
export default function AuthHero() {
  return (
    <section className="relative flex min-h-[560px] flex-col overflow-hidden bg-[radial-gradient(120%_90%_at_10%_0%,#F7FBF3_0%,#DDEFD2_55%,#B9DDA6_100%)] px-6 pt-8 pb-0 sm:px-10 lg:min-h-screen">
      <Logo />
      <h1 className="mt-10 max-w-[13ch] font-hero text-[40px] leading-[1.05] font-extrabold tracking-tight text-soil sm:text-[52px]">
        Sprawdź, czy Twojej ziemi nie brakuje{" "}
        <span className="text-water">wody</span>
      </h1>
      <p className="mt-4 max-w-md text-[17px] leading-relaxed text-[#3d4a3f]">
        Wpisz numer działki ewidencyjnej, a Matka Ziemia oceni sytuację wodną i
        podpowie, jak zatrzymać wodę na polu.
      </p>
      <ol className="mt-7 flex max-w-sm flex-col gap-3">
        {STEPS.map((step, i) => (
          <li
            key={step}
            className="flex items-start gap-3 text-[15px] font-medium"
          >
            <span className="grid h-[26px] w-[26px] shrink-0 place-items-center rounded-full bg-white text-sm font-semibold shadow-sm">
              {i + 1}
            </span>
            <span className="pt-0.5">{step}</span>
          </li>
        ))}
      </ol>

      <div className="relative mt-auto h-[300px] sm:h-[340px]">
        {/* wzgórza */}
        <svg
          className="absolute inset-x-[-10%] bottom-0 h-[70px] w-[120%]"
          viewBox="0 0 1200 70"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <ellipse cx="260" cy="90" rx="520" ry="62" fill="#9BCB7E" />
          <ellipse cx="900" cy="96" rx="620" ry="70" fill="#7DB862" />
        </svg>
        <div className="absolute right-[8%] bottom-0 aspect-[600/820] h-full lg:right-[16%]">
          <MotherEarth />
        </div>
      </div>
    </section>
  );
}
