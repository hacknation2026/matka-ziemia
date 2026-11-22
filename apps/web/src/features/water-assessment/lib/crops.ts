// Katalog upraw dla oceny sytuacji wodnej – lista zgodna z wyborem w ParcelPanel.
//
// Pochodzenie wartości (oznaczenia jak w docs/teoria-wzory.pdf):
// - Kc, Zr, p – FAO-56 tab. 12 i 22 [L✓] (Zr i Kc_end z przedziału → środek przedziału [P]),
// - grupa progów KBW – tabela IUNG-PIB [L✓], przypisanie gatunku do grupy [P],
// - kalendarz faz (start + długości L) – brak w FAO-56 dla PL, własny kalendarz agrotechniczny [P],
// - okna oceny satelitarnej – teoria, krok 7 [M]/[P],
// - typ pokrycia dla SCS-CN – e-poradnik CDR tab. 1 [M].

import type { KbwCropGroup } from "./kbwThresholds";

export type MonthDay = [month: number, day: number];
export type CnCover = "zboza" | "okopowe" | "laki";

export type CropParams = {
  /** Stała etykieta krótka (slug) do API. */
  id: string;
  /** Etykieta identyczna jak w ParcelPanel. */
  label: string;
  /** Parametry FAO-56 – z jakiej rośliny pochodzą. */
  faoCrop: string;
  /** null – IUNG nie podaje progów KBW dla tej uprawy. */
  kbwGroup: KbwCropGroup | null;
  kc: { ini: number; mid: number; end: number };
  /** Maksymalna głębokość korzeni Zr,max [m]. */
  zrMax: number;
  /** Ułamek p (FAO-56 tab. 22) przed korektą o ETc. */
  p: number;
  /** Ozima – przed startem wegetacji (od jesieni) Kc = kc.ini, a nie Kc gleby bez roślin. */
  winter: boolean;
  /** Siew / ruszenie wegetacji [P]. */
  seasonStart: MonthDay;
  /** Długości faz FAO-56 [dni]: początkowa, rozwoju, środkowa, końcowa [P]. */
  stages: [ini: number, dev: number, mid: number, late: number];
  /** Okno oceny NDVI/NDMI (pełne pokrycie) – krok 7. */
  satelliteWindow: { start: MonthDay; end: MonthDay };
  /** Okresy, w których NDVI nie mówi o suszy (np. kwitnienie rzepaku) – wtedy tylko NDMI. */
  ndviExcluded?: { start: MonthDay; end: MonthDay }[];
  /** Uwaga do interpretacji krzywej satelitarnej. */
  satelliteCaveat: string;
  cnCover: CnCover;
};

// Kc gleby bez roślin poza sezonem (ściernisko / ugór) [P].
export const OFF_SEASON_KC = 0.3;
// Zr na początku sezonu – teoria, krok 5a [P].
export const ZR_START = 0.3;

const WINTER_CEREAL = {
  faoCrop: "pszenica ozima",
  kbwGroup: "zboza_ozime",
  kc: { ini: 0.4, mid: 1.15, end: 0.325 },
  zrMax: 1.65,
  p: 0.55,
  winter: true,
  seasonStart: [3, 15],
  stages: [30, 35, 45, 25],
  satelliteWindow: { start: [4, 1], end: [6, 15] },
  satelliteCaveat:
    "Od połowy czerwca dojrzewanie i zasychanie, żniwa w lipcu – spadek NDVI nie oznacza suszy.",
  cnCover: "zboza",
} as const satisfies Omit<CropParams, "id" | "label">;

const SPRING_CEREAL = {
  faoCrop: "jęczmień (jary)",
  kbwGroup: "zboza_jare",
  kc: { ini: 0.3, mid: 1.15, end: 0.25 },
  zrMax: 1.25,
  p: 0.55,
  winter: false,
  seasonStart: [4, 1],
  stages: [20, 30, 40, 25],
  satelliteWindow: { start: [5, 15], end: [7, 15] },
  satelliteCaveat:
    "Dojrzewanie od lipca, żniwa w lipcu–sierpniu – spadek NDVI nie oznacza suszy.",
  cnCover: "zboza",
} as const satisfies Omit<CropParams, "id" | "label">;

export const CROPS: readonly CropParams[] = [
  { id: "pszenica-ozima", label: "Pszenica ozima", ...WINTER_CEREAL },
  { id: "pszenica-jara", label: "Pszenica jara", ...SPRING_CEREAL },
  { id: "zyto", label: "Żyto", ...WINTER_CEREAL },
  { id: "jeczmien", label: "Jęczmień", ...SPRING_CEREAL },
  { id: "pszenzyto", label: "Pszenżyto", ...WINTER_CEREAL },
  { id: "owies", label: "Owies", ...SPRING_CEREAL },
  {
    id: "kukurydza",
    label: "Kukurydza",
    faoCrop: "kukurydza na ziarno",
    kbwGroup: "kukurydza_ziarno",
    kc: { ini: 0.3, mid: 1.2, end: 0.475 },
    zrMax: 1.35,
    p: 0.55,
    winter: false,
    seasonStart: [4, 25],
    stages: [30, 40, 50, 40],
    satelliteWindow: { start: [7, 1], end: [9, 15] },
    satelliteCaveat:
      "Do połowy czerwca pokrycie małe – niskie NDVI to gleba, nie stres.",
    cnCover: "okopowe",
  },
  {
    id: "rzepak",
    label: "Rzepak",
    faoCrop: "rzepak",
    kbwGroup: "rzepak",
    kc: { ini: 0.35, mid: 1.075, end: 0.35 },
    zrMax: 1.25,
    p: 0.6,
    winter: true,
    seasonStart: [3, 15],
    stages: [20, 30, 50, 30],
    satelliteWindow: { start: [4, 1], end: [6, 30] },
    ndviExcluded: [{ start: [5, 1], end: [5, 31] }],
    satelliteCaveat:
      "W maju żółte kwiaty obniżają NDVI – w tym czasie oceniamy tylko NDMI.",
    cnCover: "zboza",
  },
  {
    id: "ziemniaki",
    label: "Ziemniaki",
    faoCrop: "ziemniak",
    kbwGroup: "ziemniak",
    kc: { ini: 0.5, mid: 1.15, end: 0.75 },
    zrMax: 0.5,
    p: 0.35,
    winter: false,
    seasonStart: [4, 20],
    stages: [25, 30, 45, 30],
    satelliteWindow: { start: [6, 15], end: [7, 31] },
    satelliteCaveat: "Zasychanie naci przed zbiorem obniża NDVI.",
    cnCover: "okopowe",
  },
  {
    id: "buraki-cukrowe",
    label: "Buraki cukrowe",
    faoCrop: "burak cukrowy",
    kbwGroup: "burak_cukrowy",
    kc: { ini: 0.35, mid: 1.2, end: 0.7 },
    zrMax: 0.95,
    p: 0.55,
    winter: false,
    seasonStart: [4, 5],
    stages: [30, 45, 75, 40],
    satelliteWindow: { start: [6, 15], end: [9, 30] },
    satelliteCaveat:
      "W maju i czerwcu pokrycie małe – niskie NDVI to gleba, nie stres.",
    cnCover: "okopowe",
  },
  {
    id: "uzytki-zielone",
    label: "Użytki zielone",
    faoCrop: "łąka / pastwisko",
    kbwGroup: null,
    kc: { ini: 0.4, mid: 0.95, end: 0.85 },
    zrMax: 1.0,
    p: 0.6,
    winter: false,
    seasonStart: [4, 1],
    stages: [20, 20, 140, 30],
    satelliteWindow: { start: [4, 1], end: [9, 30] },
    satelliteCaveat:
      "Pokos daje nagły spadek NDVI w ciągu kilku dni – to koszenie, nie susza.",
    cnCover: "laki",
  },
];

const normalize = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, "-");

// Szuka uprawy po slugu lub etykiecie z UI (bez względu na wielkość liter i polskie znaki).
export function findCrop(input: string): CropParams | undefined {
  const key = normalize(input);
  return CROPS.find((c) => c.id === key || normalize(c.label) === key);
}

// Numer CN dla gleby średnio wilgotnej (klasa II) – e-poradnik CDR tab. 1, warunki dobre [M].
// Indeksy: grupa glebowa A, B, C, D. „ugor” – po zbiorze, bez okrywy (tylko warunki złe).
export const CN_TABLE: Record<
  CnCover | "ugor",
  [number, number, number, number]
> = {
  zboza: [63, 75, 83, 87],
  okopowe: [67, 78, 85, 89],
  laki: [30, 58, 71, 78],
  ugor: [77, 86, 91, 94],
};

// Uprawa wzdłuż warstwic – ta sama tabela, kolumna „wzdłuż warstwic” [M] (teoria, krok 11a).
// Łąki i ugór: tabela nie rozróżnia kierunku uprawy.
export const CN_CONTOUR: typeof CN_TABLE = {
  ...CN_TABLE,
  zboza: [61, 73, 81, 84],
  okopowe: [65, 75, 82, 86],
};
