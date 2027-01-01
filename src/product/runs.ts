import { sizeOf } from "../engine/order.ts";
import { driveOrder } from "../engine/run.ts";
import { Oops } from "../server/errors.ts";
import { type Scoped, scoped } from "../server/scoped.ts";
import type { Workspace } from "../server/workspace.ts";
import { keepRun } from "./finished.ts";
import { estimate } from "../engine/year.ts";
import { photosOf, roadsOf, type Shown, townOf } from "./town.ts";
import type { HoleRow, RunRow } from "./types.ts";

const stopsOf = (r: RunRow) => JSON.parse(r.stops) as string[];
const open = (data: Scoped, ids: string[], except?: string) => {
  const taken = new Map(data.list<RunRow>("run", { where: { state: "open" } }).filter((r) => r.id !== except).flatMap((r) => stopsOf(r).map((s) => [s, r.name] as const)));
  return [...new Set(ids)].map((id) => {
    const h = data.get<HoleRow>("hole", id, "One of those holes");
    if (h.state !== "open") throw new Oops(409, `Hole ${h.number} has to be checked by a person before it can go on a run.`);
    if (taken.has(id)) throw new Oops(409, `Hole ${h.number} is already on the run "${taken.get(id)}".`);
    return h;
  });
};
const inOrder = (data: Scoped, holes: HoleRow[]) => driveOrder(holes.map((h) => ({ id: h.id, place: h })), townOf(data).yard).map((s) => s.id);

export function makeRun(ws: Workspace, x: { name: string; day: string; holes: string[] }): RunRow {
  const holes = open(ws.data, x.holes);
  const r = ws.data.insert<RunRow>("run", { name: x.name, day: x.day, stops: inOrder(ws.data, holes), made_name: ws.userName });
  ws.record("run.made", x.name, undefined, `${holes.length} holes`);
  return r;
}
export function changeRun(ws: Workspace, id: string, x: { name?: string; day?: string; holes?: string[]; stops?: string[]; state?: "open" | "done" }): RunRow {
  const r = ws.data.get<RunRow>("run", id, "That run"), set: Record<string, unknown> = {};
  if (x.name) set.name = x.name;
  if (x.day) set.day = x.day;
  if (x.stops) { // the same stops in another order, or fewer of them
    const now = stopsOf(r);
    if (!x.stops.length) throw new Oops(400, "A run needs a hole. Delete the run instead.");
    if (new Set(x.stops).size !== x.stops.length || x.stops.some((s) => !now.includes(s))) throw new Oops(409, "This run was changed by someone else. Reload the page.");
    set.stops = x.stops;
  }
  if (x.holes) { const more = open(ws.data, x.holes, id), old = stopsOf(r).filter((s) => ws.data.find<HoleRow>("hole", s)?.state === "open").map((s) => ws.data.get<HoleRow>("hole", s)); set.stops = [...stopsOf(r).filter((s) => !old.some((o) => o.id === s)), ...inOrder(ws.data, [...new Map([...old, ...more].map((h) => [h.id, h])).values()])]; }
  if (x.state) set.state = x.state;
  if (set.name || set.day || set.stops) keepRun(ws.data, r, ws.userName);
  ws.record("run.changed", r.name, undefined, [x.name && `name ${x.name}`, x.day && `day ${x.day}`, (x.stops || x.holes) && `${(set.stops as string[]).length} holes`, x.state].filter(Boolean).join(", "));
  return ws.data.update<RunRow>("run", id, set);
}

export type Stop = HoleRow & { road: string; photo: Shown | null; estimate: number };
export type RunView = { run: RunRow; stops: Stop[]; left: number; minutes: number; bags: number; cost: number; yard: { lat: number; lon: number } | null };
/** Everything the page, the paper and the crew's phone show, from one place. */
export function runView(workspaceId: string, id: string): RunView {
  const data = scoped(workspaceId), run = data.get<RunRow>("run", id, "That run"), town = townOf(data), roads = new Map(roadsOf(data).map((r) => [r.id, r.name])), photos = photosOf(workspaceId);
  const stops = stopsOf(run).flatMap((s): Stop[] => { const h = data.find<HoleRow>("hole", s); return h ? [{ ...h, road: (h.road_id && roads.get(h.road_id)) || h.patched_road || "Road not set", photo: photos.get(h.id) ?? null, estimate: h.state === "patched" ? (h.cost ?? 0) : estimate(town, h.width_m) }] : []; });
  const size = (h: HoleRow) => (h.width_m === null ? "medium" : sizeOf(h.width_m)), todo = stops.filter((s) => s.state === "open");
  return { run, stops, left: todo.length, minutes: todo.reduce((n, h) => n + town.minutes[size(h)], 0), bags: todo.reduce((n, h) => n + town.bags[size(h)], 0), cost: Math.round(stops.reduce((n, s) => n + s.estimate, 0) * 100) / 100, yard: town.yard };
}
