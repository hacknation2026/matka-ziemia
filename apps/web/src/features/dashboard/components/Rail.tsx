"use client";

import Link from "next/link";

type Props = {
  /** Akcja wylogowania z app/dashboard (server action). */
  logoutAction: () => Promise<void>;
  /** Etykieta aktywnej pozycji menu. */
  current?: string;
  /** Na dashboardzie: pozycje z `panel` rozwijają/zwijają boczny panel zamiast nawigować. */
  onToggle?: (label: string) => void;
};

const ITEMS = [
  {
    label: "Mapa",
    href: "/dashboard",
    panel: true,
    icon: <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14" />,
  },
  {
    label: "Moje działki",
    href: "/dashboard?panel=dzialki",
    panel: true,
    icon: (
      <>
        <rect x="3" y="3" width="8" height="8" rx="2" />
        <rect x="13" y="3" width="8" height="8" rx="2" />
        <rect x="3" y="13" width="8" height="8" rx="2" />
        <rect x="13" y="13" width="8" height="8" rx="2" />
      </>
    ),
  },
  {
    label: "Pogoda",
    icon: (
      <path d="M7 17h10a4 4 0 0 0 0-8 6 6 0 0 0-11.5 1.5A3.3 3.3 0 0 0 7 17zM9 20l-1 2M13 20l-1 2M17 20l-1 2" />
    ),
  },
  {
    label: "Raporty",
    icon: <path d="M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5" />,
  },
  {
    label: "Ustawienia",
    // przypięte na dole, tuż nad wylogowaniem
    bottom: true,
    href: "/dashboard/settings",
    icon: (
      <>
        <circle cx="12" cy="12" r="3" />
        <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
      </>
    ),
  },
];

// Pozycja menu jak w pasku zakładek aplikacji mobilnej: ikona w „pigułce” + podpis.
const TAB =
  "group flex flex-1 flex-col items-center gap-[3px] text-[11px] leading-tight font-semibold text-[#7c847d] transition hover:text-soil md:flex-none aria-[current=page]:text-leaf";
const PILL =
  "grid h-[30px] w-[50px] place-items-center rounded-[15px] transition group-hover:bg-white group-aria-[current=page]:bg-leaf-soft";

// Menu: na telefonie pasek zakładek na dole ekranu, od md wąska kolumna po lewej.
export default function Rail({ logoutAction, current, onToggle }: Props) {
  return (
    <nav className="sticky bottom-0 z-[1100] order-last flex shrink-0 items-start border-t border-line bg-rail px-1.5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:static md:order-none md:w-[84px] md:flex-col md:items-center md:gap-3 md:border-t-0 md:border-r md:px-0 md:py-4">
      <span className="mb-3 hidden h-10 w-10 place-items-center rounded-xl bg-leaf text-white md:grid">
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
      {ITEMS.map((item) => {
        const active = item.label === current;
        const props = {
          "aria-current": active ? ("page" as const) : undefined,
          className: `${TAB} ${item.bottom ? "md:mt-auto" : ""}`,
        };
        const icon = (
          <>
            <span className={PILL}>
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                {item.icon}
              </svg>
            </span>
            {item.label}
          </>
        );
        if (item.panel && onToggle) {
          return (
            <button
              key={item.label}
              type="button"
              aria-expanded={active}
              onClick={() => onToggle(item.label)}
              {...props}
            >
              {icon}
            </button>
          );
        }
        // pozycje bez href to jeszcze niepodpięte widoki
        return item.href ? (
          <Link key={item.label} href={item.href} {...props}>
            {icon}
          </Link>
        ) : (
          <button key={item.label} type="button" {...props}>
            {icon}
          </button>
        );
      })}
      <form action={logoutAction} className="flex flex-1 md:flex-none">
        <button className={TAB}>
          <span className={PILL}>
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M10 17l5-5-5-5M15 12H3M14 4h5a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-5" />
            </svg>
          </span>
          Wyloguj
        </button>
      </form>
    </nav>
  );
}
