// Daty jako liczba dni od 1970-01-01 (UTC) – bez stref czasowych i godzin.

import type { MonthDay } from "./crops";

const MS_PER_DAY = 86_400_000;

export function toDay(iso: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) throw new Error(`Niepoprawna data: ${iso}`);
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const d = new Date(t);
  if (d.getUTCMonth() !== +m[2] - 1 || d.getUTCDate() !== +m[3]) {
    throw new Error(`Niepoprawna data: ${iso}`);
  }
  return t / MS_PER_DAY;
}

export function fromDay(day: number): string {
  return new Date(day * MS_PER_DAY).toISOString().slice(0, 10);
}

export function dayOf(year: number, [month, dayOfMonth]: MonthDay): number {
  return Date.UTC(year, month - 1, dayOfMonth) / MS_PER_DAY;
}

export function partsOf(day: number): {
  year: number;
  month: number;
  day: number;
} {
  const d = new Date(day * MS_PER_DAY);
  return {
    year: d.getUTCFullYear(),
    month: d.getUTCMonth() + 1,
    day: d.getUTCDate(),
  };
}

// Ten sam dzień kalendarzowy w innym roku (29.II → 28.II w latach nieprzestępnych).
export function sameDateInYear(day: number, year: number): number {
  const p = partsOf(day);
  const lastDay = new Date(Date.UTC(year, p.month, 0)).getUTCDate();
  return dayOf(year, [p.month, Math.min(p.day, lastDay)]);
}

// Koniec ostatniej pełnej dekady (10., 20., ostatni dzień miesiąca) ≤ day.
export function lastCompletedDekadEnd(day: number): number {
  const p = partsOf(day);
  const lastDay = new Date(Date.UTC(p.year, p.month, 0)).getUTCDate();
  if (p.day === lastDay) return day;
  if (p.day >= 20) return dayOf(p.year, [p.month, 20]);
  if (p.day >= 10) return dayOf(p.year, [p.month, 10]);
  return dayOf(p.year, [p.month, 1]) - 1; // koniec poprzedniego miesiąca
}

// Rok sezonu bilansu: sezon trwa od 1.III do końca lutego roku następnego.
// Start 1.III przy D_r = 0 – gleba po zimie zwykle nasycona (teoria, krok 6).
export function seasonYearOf(day: number): number {
  const p = partsOf(day);
  return p.month >= 3 ? p.year : p.year - 1;
}

export function seasonStartDay(seasonYear: number): number {
  return dayOf(seasonYear, [3, 1]);
}

export function isWithin(day: number, start: number, end: number): boolean {
  return day >= start && day <= end;
}
