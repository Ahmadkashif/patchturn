/** A day's holes in a short driving order, by straight lines. We don't have the town's turns and one-way streets. */
import { flat, type Place } from "./geo.ts";

export function driveOrder<T extends { place: Place }>(stops: T[], start: Place | null): T[] {
  if (stops.length < 2) return [...stops];
  const f = flat(start ?? stops[0].place), pts = stops.map((s) => f.to(s.place)), home = start ? { x: 0, y: 0 } : null;
  const d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);
  const length = (o: number[]) => o.reduce((n, k, i) => n + (i ? d(pts[o[i - 1]], pts[k]) : home ? d(home, pts[k]) : 0), 0) + (home ? d(pts[o.at(-1)!], home) : 0);
  let best: number[] = [];
  // Without a yard any hole can be the first, so try a few.
  for (const first of home ? [-1] : pts.map((_, i) => i).slice(0, 12)) {
    const left = new Set(pts.keys()), o: number[] = [];
    let at = home ?? pts[first];
    if (first >= 0) { o.push(first); left.delete(first); }
    while (left.size) { const k = [...left].reduce((a, b) => (d(at, pts[b]) < d(at, pts[a]) ? b : a)); o.push(k); left.delete(k); at = pts[k]; }
    for (let again = true; again; ) {
      again = false;
      for (let i = 0; i < o.length - 1; i++) for (let j = i + 1; j < o.length; j++) {
        const n = [...o.slice(0, i), ...o.slice(i, j + 1).reverse(), ...o.slice(j + 1)];
        if (length(n) < length(o) - 1e-6) { o.splice(0, o.length, ...n); again = true; }
      }
    }
    if (!best.length || length(o) < length(best)) best = o;
  }
  return best.map((i) => stops[i]);
}
