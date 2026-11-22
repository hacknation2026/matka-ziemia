"use client";

import Link, { useLinkStatus } from "next/link";
import AccountMenu, { type AccountProps } from "./AccountMenu";
import AppMark from "./AppMark";

type Props = AccountProps & {
  /** Etykieta aktywnej pozycji menu. */
  current?: string;
  /** Na dashboardzie: pozycje z `panel` rozwijają/zwijają boczny panel zamiast nawigować. */
  onToggle?: (label: string) => void;
  /** Na dashboardzie: „Pomocnik” pokazuje/chowa Matkę Ziemię. */
  helperOpen?: boolean;
  onHelperToggle?: () => void;
};

type Item = {
  label: string;
  /** Krótszy podpis w pasku zakładek na telefonie. */
  short?: string;
  href?: string;
  panel?: boolean;
  helper?: boolean;
  icon: React.ReactNode;
};

// Ikony jak w pasku zakładek aplikacji mobilnej.
const ITEMS: Item[] = [
  {
    label: "Mapa",
    href: "/dashboard",
    panel: true,
    icon: <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2zM9 4v14M15 6v14" />,
  },
  {
    label: "Moje działki",
    short: "Działki",
    href: "/dashboard?panel=dzialki",
    panel: true,
    icon: (
      <>
        <rect x="4" y="4" width="7" height="7" rx="1.5" />
        <rect x="13" y="4" width="7" height="7" rx="1.5" />
        <rect x="4" y="13" width="7" height="7" rx="1.5" />
        <rect x="13" y="13" width="7" height="7" rx="1.5" />
      </>
    ),
  },
  {
    label: "Pogoda",
    href: "/dashboard?panel=pogoda",
    panel: true,
    icon: (
      <path d="M7 15a4 4 0 1 1 .9-7.9A5.5 5.5 0 0 1 18.5 9 3.5 3.5 0 0 1 18 16H7zM8 19l-1 2M12 19l-1 2M16 19l-1 2" />
    ),
  },
  {
    label: "Raporty",
    href: "/dashboard?panel=raporty",
    panel: true,
    icon: (
      <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h6" />
    ),
  },
  {
    label: "Pomocnik",
    // poza dashboardem prowadzi tam, gdzie Matka Ziemia jest widoczna
    href: "/dashboard",
    helper: true,
    icon: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M7.5 8.5c2-1.5 3.5-.5 4 1s-.8 2.5 0 4-1 3.5-2.5 2.5-1.5-3-2.5-4-.8-2.6 1-3.5zM15 6.5c1.6.6 3 2.2 3 4.2s-2 2-3 1.3-.8-2-1.4-3 .3-2.6 1.4-2.5z" />
      </>
    ),
  },
];

// Pozycja menu jak w pasku zakładek aplikacji mobilnej: ikona w „pigułce” + podpis.
// Aktywna to bieżący panel (aria-current) albo włączony Pomocnik (aria-pressed).
// data-guide-on: Matka Ziemia właśnie mówi o tej pozycji — ikona świeci pełną zielenią.
const TAB =
  "group flex flex-1 flex-col items-center gap-[3px] text-[11px] leading-tight font-semibold text-[#7c847d] transition hover:text-soil md:flex-none aria-[current=page]:text-leaf aria-pressed:text-leaf data-guide-on:text-leaf";
const PILL =
  "grid h-[30px] w-[50px] place-items-center rounded-[15px] transition group-hover:bg-white group-aria-[current=page]:bg-leaf-soft group-aria-pressed:bg-leaf-soft group-data-guide-on:bg-leaf! group-data-guide-on:text-white";

// Pigułka pulsuje na klikniętej zakładce, dopóki trwa przejście na jej stronę.
function Pill({ children }: { children: React.ReactNode }) {
  const { pending } = useLinkStatus();
  return (
    <span
      className={`${PILL} ${pending ? "bg-leaf-soft motion-safe:animate-pulse" : ""}`}
    >
      {children}
      {pending && (
        <span role="status" className="sr-only">
          Ładowanie
        </span>
      )}
    </span>
  );
}

// Menu: na telefonie pasek zakładek na dole ekranu, od md wąska kolumna po lewej
// z awatarem (menu konta) na dole. Na telefonie awatar jest w górnym pasku (AppBar).
export default function Rail({
  current,
  onToggle,
  helperOpen,
  onHelperToggle,
  ...account
}: Props) {
  return (
    <nav className="order-last flex shrink-0 items-start border-t border-line bg-rail px-1.5 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:order-none md:w-[84px] md:flex-col md:items-center md:gap-3 md:border-t-0 md:border-r md:px-0 md:py-4">
      <AppMark className="mb-3 hidden md:grid" />
      {ITEMS.map((item) => {
        const content = (
          <>
            <Pill>
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                {item.icon}
              </svg>
            </Pill>
            {item.short ? (
              <>
                <span className="md:hidden">{item.short}</span>
                <span className="max-md:hidden">{item.label}</span>
              </>
            ) : (
              item.label
            )}
          </>
        );

        if (item.helper && onHelperToggle) {
          return (
            <button
              key={item.label}
              type="button"
              aria-pressed={!!helperOpen}
              data-guide={item.label}
              onClick={onHelperToggle}
              className={TAB}
            >
              {content}
            </button>
          );
        }

        const active = item.label === current;
        const props = {
          "aria-current": active ? ("page" as const) : undefined,
          "data-guide": item.label,
          className: TAB,
        };
        if (item.panel && onToggle) {
          return (
            <button
              key={item.label}
              type="button"
              aria-expanded={active}
              onClick={() => onToggle(item.label)}
              {...props}
            >
              {content}
            </button>
          );
        }
        // pozycje bez href to jeszcze niepodpięte widoki
        return item.href ? (
          <Link key={item.label} href={item.href} {...props}>
            {content}
          </Link>
        ) : (
          <button key={item.label} type="button" {...props}>
            {content}
          </button>
        );
      })}
      <div className="mt-auto hidden md:block" data-guide="konto">
        <AccountMenu placement="beside" {...account} />
      </div>
    </nav>
  );
}
