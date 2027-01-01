import { dayOf, zoneOf } from "../server/zone.ts";

type In = { id: string };
/** A moment as "January 14, 2027, 8:05 PM" in the town's own time zone. */
export const timeOf = (ws: In, moment: string) => new Intl.DateTimeFormat("en-US", { timeZone: zoneOf(ws).zone, month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" }).format(new Date(moment));
/** The moment when it is this hour on this day in the town. */
export function momentOf(ws: In, day: string, hour: number): number {
  const want = Date.parse(`${day}T${String(hour).padStart(2, "0")}:00:00Z`), f = new Intl.DateTimeFormat("en-US", { timeZone: zoneOf(ws).zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
  const shown = (t: number) => { const p = Object.fromEntries(f.formatToParts(t).map((x) => [x.type, x.value])); return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute); };
  const first = want - (shown(want) - want);
  return first - (shown(first) - want); // once more, for a day when the clock changes
}
export { dayOf };
