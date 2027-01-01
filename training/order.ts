/**
 * Compares our patch order with simple orders on MADE-UP towns. There is no open record of which hole hurt whom, so this can only
 * say what follows from the assumptions below. They were written down before the first run and are not taken from any town.
 *   node training/order.ts > docs/order-result.json
 *
 * Harm: every day a hole is open, vehicles a day on that road x width (m) x depth over 25 mm (0.2 at least, 1 at 50 mm).
 * A crew patches 10 holes a week for 26 weeks. New holes come faster than that at first, so the order matters.
 * No order is told the true depth, width or traffic. "All-knowing" is, and shows the best that could be done day by day.
 */
import { patchOrder, type RoadClass } from "../src/engine/order.ts";

const TOWNS = 200, WEEKS = 26, CREW = 10;
/** Vehicles a day in the middle of each class, and how far roads of one class differ (sd of the logarithm). */
const WORLDS = {
  usual: { traffic: { main: 4000, bus: 1200, local: 400, quiet: 80 }, spread: 0.6, note: "Main roads carry ten times a local road" },
  flat: { traffic: { main: 1000, bus: 700, local: 400, quiet: 200 }, spread: 0.6, note: "Roads differ much less, so the road says less" },
  wrong: { traffic: { main: 500, bus: 500, local: 500, quiet: 500 }, spread: 0.8, note: "The kind of road says nothing about traffic. Bad for our order on purpose" },
} as const;
function random(seed: number) { let a = seed >>> 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
type Hole = { id: string; road: RoadClass; cars: number; w: number; d: number; from: number; seen: number | null; widthM: number; box: number; depthMm: number | null; calls: number };
const day = (n: number) => new Date(Date.UTC(2026, 2, 1) + n * 86_400_000).toISOString().slice(0, 10);
const harm = (h: Hole) => h.cars * h.w * Math.max(0.2, (h.d - 25) / 25);
const by = (f: (h: Hole) => number) => (open: Hole[]) => [...open].sort((a, b) => f(b) - f(a) || a.seen! - b.seen! || a.id.localeCompare(b.id));
const ORDERS: Record<string, (open: Hole[], today: number) => Hole[]> = {
  ours: (open, today) => { const at = new Map(open.map((h) => [h.id, h])); return patchOrder(open.map((h) => ({ id: h.id, road: h.road, widthM: h.widthM, depthMm: h.depthMm, calls: h.calls, found: day(h.seen!) })), day(today)).map((r) => at.get(r.id)!); },
  "largest box in the photo first": by((h) => h.box),
  "widest hole first": by((h) => h.widthM),
  "oldest report first": by((h) => -h.seen!),
  "most calls first": by((h) => h.calls),
  "main roads first, then oldest": by((h) => ({ main: 3, bus: 2, local: 1, quiet: 0 })[h.road]),
  "all-knowing": by(harm),
};
function town(seed: number, world: (typeof WORLDS)[keyof typeof WORLDS], order: (open: Hole[], today: number) => Hole[]) {
  // The town's luck is drawn first and is the same for every order.
  const r = random(seed), normal = () => Math.sqrt(-2 * Math.log(1 - r())) * Math.cos(2 * Math.PI * r());
  const roads = Array.from({ length: 60 }, () => { const x = r(), c: RoadClass = x < 0.1 ? "main" : x < 0.3 ? "bus" : x < 0.8 ? "local" : "quiet"; return { c, cars: world.traffic[c] * Math.exp(world.spread * normal()) }; });
  const holes: Hole[] = [], luck: number[][] = [];
  for (let n = 0; n < 380; n++) {
    const road = roads[Math.floor(r() * 60)], w = Math.min(1.5, 0.35 * Math.exp(0.5 * normal())), d = Math.min(150, 45 * (w / 0.35) ** 0.4 * Math.exp(0.35 * normal())), from = n < 80 ? 0 : Math.floor(r() * WEEKS * 7);
    const near = 5 + 10 * r(); // how far away it was in its best photo, in metres
    holes.push({ id: `h${String(n).padStart(3, "0")}`, road: road.c, cars: road.cars, w, d, from, seen: null, widthM: w * Math.exp(0.2 * normal()), box: (w / near) ** 2, depthMm: r() < 0.1 ? d : null, calls: 0 });
    luck.push([r(), r()]);
  }
  const rain = random(seed + 9e6), call = holes.map(() => Array.from({ length: WEEKS }, () => rain()));
  let sum = 0; const done = new Set<string>();
  for (let t = 0; t < WEEKS * 7; t++) {
    for (const [i, h] of holes.entries()) {
      if (done.has(h.id) || h.from > t) continue;
      sum += harm(h);
      // A drive every four weeks shows seven holes in ten. A call comes more often where more people drive and the hole is worse.
      if (t % 28 === 0 && h.seen === null && luck[i][(t / 28) % 2] < 0.7) h.seen = t;
      if (t % 7 === 3 && call[i][Math.floor(t / 7)] < 1 - Math.exp(-harm(h) / 6000)) { h.calls++; h.seen ??= t; }
    }
    if (t % 7 === 4) for (const h of order(holes.filter((x) => x.seen !== null && !done.has(x.id)), t).slice(0, CREW)) done.add(h.id);
  }
  return sum;
}
const mid = (a: number[]) => { const s = [...a].sort((x, y) => x - y); return (s[Math.floor((s.length - 1) / 2)] + s[Math.floor(s.length / 2)]) / 2; };
const out: Record<string, unknown> = {};
for (const [name, world] of Object.entries(WORLDS)) {
  const got = Object.fromEntries(Object.entries(ORDERS).map(([k, f]) => [k, Array.from({ length: TOWNS }, (_, i) => town(26_000 + i, world, f))]));
  out[name] = { note: world.note, against: Object.fromEntries(Object.keys(ORDERS).filter((k) => k !== "ours").map((k) => [k, { harmWithOursPercent: +(100 * mid(got.ours.map((x, i) => x / got[k][i]))).toFixed(1), townsWhereOursIsBetter: got.ours.filter((x, i) => x < got[k][i]).length }])) };
}
console.log(JSON.stringify({ about: "Made-up towns. harmWithOursPercent is the middle town's harm with our order as a share of the harm with the other order: under 100 means ours is better.", towns: TOWNS, weeks: WEEKS, patchedAWeek: CREW, ...out }, null, 1));
