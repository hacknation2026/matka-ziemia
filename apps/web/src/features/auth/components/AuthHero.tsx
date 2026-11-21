import { Logo } from "@/features/brand";
import { MotherEarth } from "@/features/mascot";

const STEPS = [
  "Wpisujesz numer działki ewidencyjnej",
  "Wybierasz aktualną uprawę i datę analizy",
  "Dostajesz raport z oceną wody i rekomendacjami",
];

// Lewa część ekranu logowania: hasło, trzy kroki i Matka Ziemia na wzgórzach.
// Na telefonie tylko logo, hasło i Matka Ziemia (jak w aplikacji mobilnej).
export default function AuthHero() {
  return (
    <section className="relative flex h-[300px] shrink-0 flex-col overflow-hidden bg-[linear-gradient(165deg,#F6FBF3_0%,#E2F1DA_50%,#BFE0AE_100%)] px-6 pt-8 lg:h-auto lg:min-h-dvh lg:px-14 lg:pt-10 xl:px-20">
      <Logo />
      <h1 className="relative z-10 mt-5 max-w-[7.6em] font-hero text-[25px] leading-[1.04] font-extrabold tracking-tight text-soil lg:mt-10 lg:max-w-[12ch] lg:text-[60px] xl:text-[68px] lg:[@media(max-height:820px)]:mt-7 lg:[@media(max-height:820px)]:text-[52px]">
        Sprawdź, czy Twojej ziemi nie brakuje{" "}
        <span className="text-water">wody</span>
      </h1>
      <p className="mt-5 hidden max-w-lg text-[19px] leading-relaxed text-[#3e4a40] lg:block">
        Wpisz numer działki ewidencyjnej, a Matka Ziemia oceni sytuację wodną i
        podpowie, jak zatrzymać wodę na polu.
      </p>
      <ol className="mt-8 hidden max-w-md flex-col gap-4 lg:flex">
        {STEPS.map((step, i) => (
          <li
            key={step}
            className="flex items-start gap-3.5 text-[17px] font-medium"
          >
            <span className="grid size-[30px] shrink-0 place-items-center rounded-full bg-white text-[15px] font-bold text-leaf shadow-sm">
              {i + 1}
            </span>
            <span className="pt-0.5">{step}</span>
          </li>
        ))}
      </ol>

      {/* desktop: Matka Ziemia wypełnia miejsce, które zostaje pod tekstem */}
      <div className="absolute inset-x-0 bottom-0 h-[230px] lg:relative lg:mt-6 lg:h-auto lg:min-h-[240px] lg:flex-1 lg:[@media(max-height:820px)]:min-h-[190px]">
        {/* wzgórza */}
        <svg
          className="absolute inset-x-[-10%] bottom-0 h-[70px] w-[120%]"
          viewBox="0 0 1200 70"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <ellipse cx="260" cy="90" rx="520" ry="62" fill="#93C978" />
          <ellipse cx="900" cy="96" rx="620" ry="70" fill="#7DBA62" />
        </svg>
        {/* na telefonie stoi na krawędzi arkusza z formularzem (który nachodzi o 24px) */}
        <div className="absolute right-3 bottom-5 aspect-[600/820] h-[200px] lg:right-[12%] lg:bottom-0 lg:h-full">
          <MotherEarth />
        </div>
      </div>
    </section>
  );
}
