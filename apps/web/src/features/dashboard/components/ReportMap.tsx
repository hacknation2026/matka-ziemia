import type { ParcelPositions } from "@/features/maps";

// Statyczna mapka działki do raportu (ekran i PDF): kafle zdjęć lotniczych jako <image> w SVG
// plus obrys działki. Bez Leafletu, żeby dobrze się drukowała. Lekki zoom: działka zajmuje
// ok. 1/3 szerokości, widać jej otoczenie.

// Te same zdjęcia co na Mapie (LeafletMap) – Esri World Imagery, bez klucza API.
const TILE_URL = (z: number, x: number, y: number) =>
  `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${y}/${x}`;

const W = 720;
const H = 300;
const TILE = 256;

// Web Mercator: [lat, lng] → piksele świata przy powiększeniu z
function project([lat, lng]: [number, number], z: number): [number, number] {
  const n = TILE * 2 ** z;
  const s = Math.sin((lat * Math.PI) / 180);
  return [
    ((lng + 180) / 360) * n,
    (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n,
  ];
}

// metry na piksel przy danym powiększeniu i szerokości geograficznej
const metersPerPx = (lat: number, z: number) =>
  (156543.03392 * Math.cos((lat * Math.PI) / 180)) / 2 ** z;

function niceScale(maxM: number): number {
  const steps = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000];
  return steps.filter((s) => s <= maxM).pop() ?? 10;
}

export default function ReportMap({
  parcel,
  caption,
}: {
  parcel: ParcelPositions;
  caption?: React.ReactNode;
}) {
  const points = parcel.flat(2);
  if (points.length === 0) return null;
  const lats = points.map((p) => p[0]);
  const lngs = points.map((p) => p[1]);
  const center: [number, number] = [
    (Math.min(...lats) + Math.max(...lats)) / 2,
    (Math.min(...lngs) + Math.max(...lngs)) / 2,
  ];

  // największe powiększenie, przy którym działka mieści się w 1/3 szerokości i 1/2 wysokości
  let z = 18;
  for (; z > 5; z--) {
    const [x1, y1] = project([Math.max(...lats), Math.min(...lngs)], z);
    const [x2, y2] = project([Math.min(...lats), Math.max(...lngs)], z);
    if (x2 - x1 <= W / 3 && y2 - y1 <= H / 2) break;
  }
  const [cx, cy] = project(center, z);
  const left = cx - W / 2;
  const top = cy - H / 2;
  const toView = (p: [number, number]) => {
    const [x, y] = project(p, z);
    return `${(x - left).toFixed(1)},${(y - top).toFixed(1)}`;
  };

  const tiles: { x: number; y: number }[] = [];
  for (let tx = Math.floor(left / TILE); tx * TILE < left + W; tx++)
    for (let ty = Math.floor(top / TILE); ty * TILE < top + H; ty++)
      tiles.push({ x: tx, y: ty });

  const mpp = metersPerPx(center[0], z);
  const scaleM = niceScale((W / 5) * mpp);
  const scalePx = scaleM / mpp;

  return (
    <figure className="flex flex-col gap-2 break-inside-avoid">
      <svg
        viewBox={`0 0 ${W} ${H}`}
        className="w-full overflow-hidden rounded-[18px] bg-[#cfd8cb]"
        role="img"
        aria-label="Działka na zdjęciu lotniczym"
      >
        {tiles.map((t) => (
          <image
            key={`${t.x}-${t.y}`}
            href={TILE_URL(z, t.x, t.y)}
            x={t.x * TILE - left}
            y={t.y * TILE - top}
            width={TILE}
            height={TILE}
          />
        ))}
        {parcel.map((poly, i) => (
          <path
            key={i}
            d={poly.map((ring) => `M${ring.map(toView).join("L")}Z`).join("")}
            fillRule="evenodd"
            fill="#ffd23f"
            fillOpacity={0.28}
            stroke="#ffd23f"
            strokeWidth={3}
          />
        ))}
        <g transform={`translate(16 ${H - 22})`}>
          <rect
            x={-6}
            y={-16}
            width={scalePx + 12}
            height={28}
            rx={6}
            fill="#fff"
            fillOpacity={0.85}
          />
          <path d={`M0 0 h${scalePx}`} stroke="#16201a" strokeWidth={3} />
          <text x={0} y={-5} fontSize={11} fill="#16201a">
            {scaleM >= 1000 ? `${scaleM / 1000} km` : `${scaleM} m`}
          </text>
        </g>
      </svg>
      {caption && (
        <figcaption className="text-[12px] leading-snug text-muted">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}
