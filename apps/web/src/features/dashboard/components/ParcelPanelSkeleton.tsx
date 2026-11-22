const BAR = "rounded-full bg-line motion-safe:animate-pulse";
const FIELD = "h-[50px] rounded-[14px] bg-white motion-safe:animate-pulse";

// Szary zarys panelu „Sprawdź działkę” (ParcelPanel) na czas ładowania strony.
// Układ jak w DashboardView: na telefonie arkusz od dołu na mapie, od md kolumna po lewej.
export default function ParcelPanelSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="bg-white max-md:absolute max-md:inset-x-0 max-md:bottom-0 max-md:z-10 max-md:rounded-t-[24px] max-md:shadow-[0_-10px_30px_-20px_rgb(0_0_0/0.35)] md:w-[360px] md:shrink-0 md:border-r md:border-line"
    >
      <div className="flex flex-col items-center px-[18px] pt-2.5 pb-3 md:hidden">
        <span className="h-[5px] w-10 rounded-full bg-[#d9ddd8]" />
        <span className={`mt-3.5 h-4 w-36 self-start ${BAR}`} />
      </div>
      <div className="border-b border-line px-5 pt-6 pb-4 max-md:hidden">
        <div className={`h-4 w-36 ${BAR}`} />
        <div className={`mt-2.5 h-3 w-48 ${BAR}`} />
      </div>
      <div className="p-5 max-md:px-[18px] max-md:pt-0">
        <div className="flex flex-col gap-4 rounded-[20px] bg-tile p-4">
          {["w-44", "w-28", "w-24"].map((width) => (
            <div key={width} className="flex flex-col gap-2.5">
              <div className={`h-3.5 ${width} ${BAR}`} />
              <div className={FIELD} />
            </div>
          ))}
          <div className="h-[50px] rounded-full bg-leaf/30 motion-safe:animate-pulse" />
        </div>
      </div>
    </div>
  );
}
