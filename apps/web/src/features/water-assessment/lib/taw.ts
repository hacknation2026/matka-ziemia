// Krok 5 – „pojemność wiadra”: kategoria IUNG → WOD (= TAW dla 1,5 m) [L✓] IUNG-PIB (Ślusarczyk 1979),
// skalowanie przez Zr [P], RAW = p · TAW z korektą p o ETc [L✓] FAO-56 równ. 83 i przypis 2 tab. 22.

import type { SoilCategory } from "./kbwThresholds";

/** Przedziały WOD [mm]; dla kat. I i IV granice umowne 80 i 250 mm [P]. */
export const WOD_RANGES: Record<SoilCategory, [number, number]> = {
  I: [80, 127.5],
  II: [127.5, 169.9],
  III: [170, 202.5],
  IV: [202.5, 250],
};

export const SOIL_DESCRIPTIONS: Record<SoilCategory, string> = {
  I: "bardzo podatna – piasek luźny, piasek słabo gliniasty",
  II: "podatna – piasek gliniasty lekki i mocny",
  III: "średnio podatna – glina lekka, pył gliniasty, pył zwykły",
  IV: "mało podatna – glina średnia i ciężka, pył ilasty, iły",
};

const NON_AGRI: Record<number, string> = {
  11: "las",
  12: "wody",
  13: "zabudowa",
  14: "drogi",
};

export type SoilInfo =
  | {
      kind: "mineral";
      code: number;
      category: SoilCategory;
      description: string;
      /** TAW_kat [mm] – środek przedziału WOD oraz granice (niepewność, krok 14). */
      taw: { mid: number; min: number; max: number };
      /** Grupa glebowa A–D metody SCS-CN: I→A, II→B, III→C, IV→D [P]. */
      cnGroup: 0 | 1 | 2 | 3;
    }
  | { kind: "organic"; code: 5 }
  | { kind: "non_agricultural"; code: number; landUse: string }
  | { kind: "unknown"; code: number | null };

export function soilFromIungCode(code: number | null): SoilInfo {
  if (code !== null && code >= 1 && code <= 4) {
    const category = (["I", "II", "III", "IV"] as const)[code - 1];
    const [min, max] = WOD_RANGES[category];
    return {
      kind: "mineral",
      code,
      category,
      description: SOIL_DESCRIPTIONS[category],
      taw: { mid: Math.round(((min + max) / 2) * 10) / 10, min, max },
      cnGroup: (code - 1) as 0 | 1 | 2 | 3,
    };
  }
  if (code === 5) return { kind: "organic", code: 5 };
  if (code !== null && NON_AGRI[code]) {
    return { kind: "non_agricultural", code, landUse: NON_AGRI[code] };
  }
  return { kind: "unknown", code };
}

export function tawForRootDepth(tawKat: number, zr: number): number {
  return tawKat * Math.min(1, zr / 1.5);
}

export function depletionFraction(pTab: number, etc: number): number {
  return Math.min(0.8, Math.max(0.1, pTab + 0.04 * (5 - etc)));
}

export function rawFor(taw: number, pTab: number, etc: number): number {
  return depletionFraction(pTab, etc) * taw;
}
