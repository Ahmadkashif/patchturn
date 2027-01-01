/**
 * One hole is seen in several photos, and again on the next drive. This turns sightings into holes.
 * Two boxes in the same photo are never the same hole.
 */
import { flat, metres, offset, type Place, turn } from "./geo.ts";

export type Seen = {
  id: string; kind: string;
  /** The photo it is in, and when that was taken. */
  photo: string; t: number;
  /** Where the camera was, which way it faced, and where the box lies on the road from there. */
  from: Place; heading: number; ahead: number; right: number;
  widthM: number; score: number;
};
export type Hole = { kind: string; seen: Seen[]; place: Place; widthM: number; heading: number; score: number };

export const placeOf = (s: Seen) => offset(s.from, s.heading, s.ahead, s.right);
const middle = (a: number[]) => { const s = [...a].sort((x, y) => x - y), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** The nearer the truck, the better the place and the size, so close sightings count for more. */
function sum(seen: Seen[]): Hole {
  const best = [...seen].sort((a, b) => a.ahead - b.ahead), near = best.filter((s) => s.ahead <= best[0].ahead * 1.6).slice(0, 5), f = flat(best[0].from);
  let x = 0, y = 0, w = 0;
  for (const s of near) { const p = f.to(placeOf(s)), k = 1 / Math.max(2, s.ahead) ** 2; x += p.x * k; y += p.y * k; w += k; }
  return { kind: best[0].kind, seen: [...seen].sort((a, b) => a.t - b.t), place: f.from({ x: x / w, y: y / w }), widthM: middle(near.map((s) => s.widthM)), heading: best[0].heading, score: Math.max(...seen.map((s) => s.score)) };
}

/** Takes the closest pairs first, each side once. */
function pairs(n: number, m: number, cost: (i: number, j: number) => number): [number, number, number][] {
  const all: [number, number, number][] = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const c = cost(i, j); if (c <= 1) all.push([i, j, c]); }
  const a = new Set<number>(), b = new Set<number>();
  return all.sort((p, q) => p[2] - q[2]).filter(([i, j]) => !a.has(i) && !b.has(j) && (a.add(i), b.add(j), true));
}

export type Within = {
  /** How far two sightings of one hole may lie apart along the road and across it: a fixed part plus a share of the distance to the hole. */
  along: number; alongShare: number; across: number; acrossShare: number;
  /** A hole not seen for this many metres of driving is finished. */
  behind: number;
};
export const WITHIN: Within = { along: 1.5, alongShare: 0.3, across: 0.6, acrossShare: 0.1, behind: 30 };

/** All sightings of one drive to holes. */
export function joinDrive(seen: Seen[], g: Within = WITHIN): Hole[] {
  const photos = [...Map.groupBy(seen, (s) => s.photo).values()].sort((a, b) => a[0].t - b[0].t);
  let open: Seen[][] = [];
  const done: Seen[][] = [];
  for (const now of photos) {
    const here = now[0].from;
    open = open.filter((o) => metres(o.at(-1)!.from, here) <= g.behind && now[0].t - o.at(-1)!.t < 120_000 ? true : (done.push(o), false));
    const f = flat(here), rad = (now[0].heading * Math.PI) / 180, s = Math.sin(rad), c = Math.cos(rad);
    const local = (o: Seen) => { const q = f.to(placeOf(o)); return { ahead: q.x * s + q.y * c, right: q.x * c - q.y * s }; };
    const got = pairs(now.length, open.length, (i, j) => {
      const a = now[i], last = open[j].at(-1)!;
      if (a.kind !== last.kind || turn(a.heading, last.heading) > 60) return 9;
      const b = local(last), far = Math.max(a.ahead, last.ahead);
      return Math.hypot((a.ahead - b.ahead) / (g.along + g.alongShare * far), (a.right - b.right) / (g.across + g.acrossShare * far));
    });
    const used = new Set(got.map(([i]) => i));
    for (const [i, j] of got) open[j].push(now[i]);
    now.forEach((a, i) => { if (!used.has(i)) open.push([a]); });
  }
  return [...done, ...open].map(sum);
}

export type Known = { id: string; kind: string; place: Place; heading: number | null; widthM: number };
export type Match = { hole: Hole; known: string | null; /** False: a person should say whether these are one hole. */ sure: boolean };
/** Two phones, or one phone on two days, put the same hole up to about this far apart. */
export const DRIFT = 8;

/** With weak GPS it can be more. Out to here we ask a person instead of making a second entry. */
export const ASK = 16;

/** Holes of a new drive against the holes we already know. */
export function matchKnown(fresh: Hole[], known: Known[], drift = DRIFT, ask = Math.max(drift, ASK)): Match[] {
  const apart = (h: Hole, k: Known) => metres(h.place, k.place);
  const got = pairs(fresh.length, known.length, (i, j) => {
    const h = fresh[i], k = known[j];
    if (h.kind !== k.kind) return 9;
    const size = Math.abs(Math.log(Math.max(0.05, h.widthM) / Math.max(0.05, k.widthM)));
    return apart(h, k) > ask ? 9 : Math.min(1, (apart(h, k) / ask) * 0.7 + Math.min(1, size) * 0.3);
  });
  const by = new Map(got.map(([i, j]) => [i, j]));
  return fresh.map((hole, i) => {
    const j = by.get(i);
    if (j === undefined) return { hole, known: null, sure: !known.some((k) => k.kind === hole.kind && apart(hole, k) <= drift) };
    const k = known[j];
    // Sure only when nothing else is near enough to be mixed up with, and the truck went the same way.
    const alone = !known.some((o, x) => x !== j && o.kind === k.kind && metres(o.place, k.place) <= drift) && !fresh.some((o, x) => x !== i && o.kind === hole.kind && metres(o.place, hole.place) <= drift);
    return { hole, known: k.id, sure: alone && apart(hole, k) <= drift && (k.heading === null || turn(k.heading, hole.heading) <= 60) };
  });
}
