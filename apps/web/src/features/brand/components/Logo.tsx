// Logo „Kropla”: na razie globus (tymczasowe).
type Props = {
  withName?: boolean;
  size?: number;
  className?: string;
};

export function GlobeIcon({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <circle cx="16" cy="16" r="15" fill="#3ba7e0" />
      <path
        fill="#1f9d4c"
        d="M9 6.5c3-1.2 6.6-.4 7.4 2 .6 1.9-1.2 2.7-.8 4.6.4 2-1.4 4-3.2 3.4-1.4-.5-1.2-2.4-2.6-3.4C8.2 12 6.2 8.6 9 6.5Z"
      />
      <path
        fill="#1f9d4c"
        d="M19.5 14.5c2.2-1.4 5.4-.6 6.2 1.4.6 1.6-.9 2.6-.4 4.2.5 2-1.3 3.9-2.9 3.1-1.3-.7-1.1-2.5-2.3-3.5-1.3-1.2-2.2-3.9-.6-5.2Z"
      />
      <path
        fill="#1f9d4c"
        d="M8.5 21c1.6-.7 3.8-.2 4.3 1.2.4 1.1-.9 1.8-2 2-1.4.2-2.8-.6-3-1.6-.1-.7.1-1.3.7-1.6Z"
      />
      <circle
        cx="16"
        cy="16"
        r="15"
        fill="none"
        stroke="#1f6fa8"
        strokeOpacity=".35"
      />
    </svg>
  );
}

export default function Logo({
  withName = true,
  size = 32,
  className = "",
}: Props) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <GlobeIcon size={size} />
      {withName && (
        <span className="text-xl font-semibold tracking-tight text-soil">
          Kropla
        </span>
      )}
    </span>
  );
}
