/**
 * Which hole first. Points are added up in the open, so a superintendent can check, argue and change them.
 * No part of this knows how deep a hole is unless a person measured it.
 */
export type Size = "small" | "medium" | "large";
export type RoadClass = "main" | "bus" | "local" | "quiet";
export type Points = { road: Record<RoadClass, number>; size: { small: number; medium: number; large: number }; depth: { low: number; moderate: number; high: number }; call: number; mostCalls: number; perWeek: number; mostWeeks: number };
export const POINTS: Points = {
  road: { main: 30, bus: 25, local: 10, quiet: 0 },
  size: { small: 5, medium: 15, large: 30 },
  depth: { low: 0, moderate: 15, high: 35 },
  call: 5, mostCalls: 3, perWeek: 2, mostWeeks: 5,
};
export type ForOrder = { id: string; road: RoadClass | null; widthM: number | null; depthMm: number | null; calls: number; found: string; /** Moved by hand: 1 is first. */ pinned?: number | null };
export type Ranked = { id: string; points: number; why: { text: string; points: number }[] };

/** Classes for the width across the hole. Ours, not a federal rule. */
export const sizeOf = (widthM: number) => (widthM < 0.3 ? "small" : widthM < 0.6 ? "medium" : "large");
/** FHWA Distress Identification Manual, FHWA-HRT-13-092, chapter 1, distress 8: under 25 mm, 25 to 50 mm, over 50 mm. */
export const depthOf = (mm: number) => (mm < 25 ? "low" : mm <= 50 ? "moderate" : "high");
const ROAD: Record<RoadClass, string> = { main: "Main road", bus: "School bus route", local: "Local road", quiet: "Dead end or little used" };

export function points(h: ForOrder, today: string, p: Points = POINTS): Ranked {
  const why: Ranked["why"] = [];
  const road = h.road ?? "local";
  why.push({ text: h.road ? ROAD[road] : "Road not set, counted as local", points: p.road[road] });
  if (h.widthM !== null) { const s = sizeOf(h.widthM); why.push({ text: { small: "Small hole", medium: "Medium hole", large: "Large hole" }[s], points: p.size[s] }); }
  else why.push({ text: "Size not known, counted as medium", points: p.size.medium });
  if (h.depthMm !== null) { const d = depthOf(h.depthMm); why.push({ text: `Measured ${+(h.depthMm / 25.4).toFixed(1)} in deep, ${d} severity`, points: p.depth[d] }); }
  if (h.calls > 0) why.push({ text: h.calls === 1 ? "1 call" : `${h.calls} calls`, points: p.call * Math.min(h.calls, p.mostCalls) });
  const weeks = Math.floor(Math.max(0, Date.parse(today) - Date.parse(h.found)) / (7 * 86_400_000));
  if (weeks > 0) why.push({ text: weeks === 1 ? "Open 1 week" : `Open ${weeks} weeks`, points: p.perWeek * Math.min(weeks, p.mostWeeks) });
  return { id: h.id, points: why.reduce((n, w) => n + w.points, 0), why };
}

/** Most points first. Ties go to the hole found first. Holes moved by hand keep the place they were given. */
export function patchOrder(holes: ForOrder[], today: string, p: Points = POINTS): Ranked[] {
  const all = holes.map((h) => ({ h, r: points(h, today, p) }));
  const free = all.filter((x) => !x.h.pinned).sort((a, b) => b.r.points - a.r.points || a.h.found.localeCompare(b.h.found) || a.h.id.localeCompare(b.h.id));
  for (const x of all.filter((y) => y.h.pinned).sort((a, b) => a.h.pinned! - b.h.pinned! || a.h.id.localeCompare(b.h.id))) free.splice(Math.min(x.h.pinned! - 1, free.length), 0, x);
  return free.map((x) => x.r);
}
