const BAR = "rounded-full bg-line motion-safe:animate-pulse";

// Szary zarys panelu ustawień (SettingsPanel) na czas ładowania strony.
export default function SettingsPanelSkeleton() {
  return (
    <section role="status" className="flex flex-1 flex-col">
      <span className="sr-only">Ładuję ustawienia…</span>
      <header className="border-b border-line px-5 pt-5 pb-3 max-md:hidden">
        <h1 className="text-lg leading-tight font-semibold tracking-tight">
          Ustawienia
        </h1>
        <p className="mt-px text-[12.5px] text-muted">Konto i bezpieczeństwo</p>
      </header>
      <div aria-hidden="true" className="flex max-w-xl flex-col gap-4 p-5">
        <div className="flex flex-col gap-3.5 rounded-[20px] bg-tile p-4">
          <div className={`h-4 w-16 ${BAR}`} />
          <div className={`h-3.5 w-64 ${BAR}`} />
          <div className={`h-3.5 w-56 ${BAR}`} />
        </div>
        <div className="flex flex-col gap-4 rounded-[20px] bg-tile p-4">
          <div className={`h-4 w-28 ${BAR}`} />
          <div className="h-[50px] rounded-[14px] bg-white motion-safe:animate-pulse" />
          <div className="h-[50px] rounded-[14px] bg-white motion-safe:animate-pulse" />
          <div className="h-[50px] w-40 rounded-full bg-leaf/30 motion-safe:animate-pulse" />
        </div>
      </div>
    </section>
  );
}
