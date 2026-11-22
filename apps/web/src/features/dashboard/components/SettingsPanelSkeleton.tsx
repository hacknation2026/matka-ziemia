const BAR = "rounded-full bg-line motion-safe:animate-pulse";
const FIELD = "h-[50px] rounded-[14px] bg-white motion-safe:animate-pulse";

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
      <div
        aria-hidden="true"
        className="mx-auto flex w-full max-w-xl flex-col gap-4 p-5 md:py-8"
      >
        <div className="flex flex-col gap-4 rounded-[20px] bg-tile p-4">
          <div className="flex items-center gap-4">
            <div className="size-14 shrink-0 rounded-full bg-line motion-safe:animate-pulse" />
            <div className="flex flex-col gap-2.5">
              <div className={`h-4 w-32 ${BAR}`} />
              <div className={`h-3.5 w-48 ${BAR}`} />
            </div>
          </div>
          <div className={`h-3.5 w-36 ${BAR}`} />
          <div className={FIELD} />
        </div>
        <div className="flex flex-col gap-4 rounded-[20px] bg-tile p-4">
          <div className={`h-4 w-28 ${BAR}`} />
          <div className={FIELD} />
          <div className={FIELD} />
          <div className={FIELD} />
          <div className="h-[50px] rounded-full bg-leaf/30 motion-safe:animate-pulse md:w-40" />
        </div>
      </div>
    </section>
  );
}
