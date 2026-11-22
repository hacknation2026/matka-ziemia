// Zastępuje mapę, dopóki ładuje się strona albo kod Leafleta.
export default function MapLoading() {
  return (
    <div
      role="status"
      className="flex h-full w-full flex-col items-center justify-center gap-3 bg-night text-sm font-semibold text-white/80"
    >
      <span
        aria-hidden="true"
        className="size-9 rounded-full border-[3px] border-white/25 border-t-white motion-safe:animate-spin"
      />
      Ładuję mapę…
    </div>
  );
}
