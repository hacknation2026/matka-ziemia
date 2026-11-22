import {
  WATER_KINDS,
  WATER_LABELS,
  type WaterResult,
} from "@/features/parcel/water";

const formatDistance = (m: number) =>
  m === 0
    ? "na działce"
    : m < 1000
      ? `${m} m`
      : `${(m / 1000).toFixed(1).replace(".", ",")} km`;

// Najbliższa woda każdego rodzaju – w karcie „Odległość od wody” i w raporcie.
export default function WaterList({ data }: { data: WaterResult }) {
  const found = WATER_KINDS.flatMap((k) => {
    const w = data.nearest[k];
    return w ? [{ kind: k, ...w }] : [];
  });
  if (found.length === 0)
    return (
      <p className="mt-2 text-sm text-muted">
        Brak wód w promieniu {formatDistance(data.radius_m)} od działki.
      </p>
    );
  return (
    <ul className="mt-2 flex flex-col divide-y divide-line text-sm">
      {found.map((w) => (
        <li key={w.kind} className="flex items-baseline gap-3 py-2">
          <span className="min-w-0 flex-1">
            <span className="font-semibold">{WATER_LABELS[w.kind]}</span>
            {w.name && (
              <span className="block truncate text-[12.5px] text-muted">
                {w.name}
              </span>
            )}
          </span>
          <span
            className={`shrink-0 font-semibold tabular-nums ${
              w.distance_m === 0 ? "text-leaf" : ""
            }`}
          >
            {formatDistance(w.distance_m)}
          </span>
        </li>
      ))}
    </ul>
  );
}
