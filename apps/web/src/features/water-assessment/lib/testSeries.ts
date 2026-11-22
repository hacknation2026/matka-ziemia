// Syntetyczny szereg meteo do testów: deterministyczny generator, sezonowe ET0.
import { toDay } from "./dates";
import type { DailySeries } from "./meteo";

export function syntheticSeries(
  endDate: string,
  opts: {
    precip?: (day: number, i: number) => number;
    et0?: (day: number) => number;
  } = {},
  startDate = "2010-01-01",
): DailySeries {
  const startDay = toDay(startDate);
  const n = toDay(endDate) - startDay + 1;
  let seed = 42;
  const rand = () => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  };
  const precip: number[] = [];
  const et0: number[] = [];
  for (let i = 0; i < n; i++) {
    const day = startDay + i;
    const doy = ((day % 365.25) + 365.25) % 365.25;
    // ET0: ~0.3 mm zimą, ~4 mm w lipcu
    const e = opts.et0
      ? opts.et0(day)
      : 2.1 - 1.9 * Math.cos(((doy - 15) / 365.25) * 2 * Math.PI);
    const r = rand();
    const p = opts.precip
      ? opts.precip(day, i)
      : r < 0.55
        ? 0
        : -Math.log(rand() + 1e-9) * 3.5;
    precip.push(p);
    et0.push(Math.max(0, e));
  }
  return { startDay, precip, et0, gapDays: 0, filledFromForecast: 0 };
}
