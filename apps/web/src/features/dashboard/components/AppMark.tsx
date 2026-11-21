// Zielony kwadrat z globusem — znak aplikacji w menu i w górnym pasku na telefonie.
// `className` ustawia m.in. sposób wyświetlania (np. "grid" albo "hidden md:grid").
export default function AppMark({
  className = "grid",
}: {
  className?: string;
}) {
  return (
    <span
      className={`size-10 shrink-0 place-items-center rounded-xl bg-leaf text-white ${className}`}
    >
      <svg
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="9" />
        <path d="M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9c-2.5-2.6-3.8-5.6-3.8-9S9.5 5.6 12 3z" />
      </svg>
      <span className="sr-only">Kropla</span>
    </span>
  );
}
