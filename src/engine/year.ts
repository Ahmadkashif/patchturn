/** The numbers for the board, for one calendar year. */
import { type Size, sizeOf } from "./order.ts";

export type Rates = { people: number; hourly: number; bag_cost: number; minutes: Record<Size, number>; bags: Record<Size, number> };
/** What a patch should cost at the town's own rates. A hole without a size counts as medium. */
export const estimate = (r: Rates, widthM: number | null) => costOf(r, r.minutes[widthM === null ? "medium" : sizeOf(widthM)], r.bags[widthM === null ? "medium" : sizeOf(widthM)]);
export const costOf = (r: Pick<Rates, "people" | "hourly" | "bag_cost">, minutes: number, bags: number) => Math.round(((r.people * r.hourly * minutes) / 60 + bags * r.bag_cost) * 100) / 100;

export type ForYear = { state: string; found_on: string; patched_on: string | null; cost: number | null; width_m: number | null; road: string; came_from: string | null };
const DAY = 86_400_000, days = (a: string, b: string) => Math.max(0, Math.round((Date.parse(b) - Date.parse(a)) / DAY));
const middle = (a: number[]) => { if (!a.length) return null; const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

export type YearSum = { year: number; found: number; patched: number; back: number; open: number; openCost: number; cost: number; uncosted: number; days: number | null; months: { found: number; patched: number }[]; roads: { road: string; found: number; patched: number; back: number; open: number; cost: number; miles: number | null }[] };
/** Holes nobody has checked, and marks a person threw out, are not in here. `asOf` is the last day that counts. */
export function yearOf(holes: ForYear[], year: number, rates: Rates, miles: Record<string, number>, asOf: string): YearSum {
  const y = String(year), end = asOf < `${y}-12-31` ? asOf : `${y}-12-31`, real = holes.filter((h) => (h.state === "open" || h.state === "patched") && h.found_on <= end);
  const inYear = (d: string | null) => !!d && d.startsWith(y) && d <= end;
  const sum = (hs: ForYear[]) => {
    const patched = hs.filter((h) => inYear(h.patched_on)), open = hs.filter((h) => !h.patched_on || h.patched_on > end);
    return { found: hs.filter((h) => inYear(h.found_on)).length, patched: patched.length, back: hs.filter((h) => h.came_from && inYear(h.found_on)).length, open: open.length, cost: Math.round(patched.reduce((n, h) => n + (h.cost ?? 0), 0) * 100) / 100, patchedRows: patched, openRows: open };
  };
  const all = sum(real), months = Array.from({ length: 12 }, () => ({ found: 0, patched: 0 }));
  for (const h of real) { if (inYear(h.found_on)) months[+h.found_on.slice(5, 7) - 1].found++; if (inYear(h.patched_on)) months[+h.patched_on!.slice(5, 7) - 1].patched++; }
  const { patchedRows, openRows, ...t } = all;
  return {
    year, ...t, openCost: Math.round(openRows.reduce((n, h) => n + estimate(rates, h.width_m), 0) * 100) / 100, uncosted: patchedRows.filter((h) => h.cost === null).length, days: middle(patchedRows.map((h) => days(h.found_on, h.patched_on!))), months,
    roads: [...Map.groupBy(real, (h) => h.road)].map(([road, hs]) => { const { patchedRows: _, openRows: __, ...r } = sum(hs); return { road, ...r, miles: miles[road] ?? null }; }).filter((r) => r.found || r.patched || r.open).sort((a, b) => b.found - a.found || b.cost - a.cost || a.road.localeCompare(b.road)),
  };
}
