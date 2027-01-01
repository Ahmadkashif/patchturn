/** The town's settings and roads, and the list in patch order. */
import type { Place } from "../engine/geo.ts";
import { type ForOrder, patchOrder, POINTS, type Ranked } from "../engine/order.ts";
import { roadAt } from "../engine/roads.ts";
import { estimate, type ForYear, yearOf } from "../engine/year.ts";
import { db } from "../server/db.ts";
import { type Scoped, scoped } from "../server/scoped.ts";
import { today } from "../server/zone.ts";
import type { HoleRow, Road, RoadRow, SightingRow, Town, TownRow } from "./types.ts";

export const MILE = 1609.344;
export const isDay = (s: string) => /^\d{4}-\d\d-\d\d$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

export function townOf(data: Scoped): Town {
  const t = data.list<TownRow>("town")[0] ?? data.insert<TownRow>("town", {});
  return { id: t.id, yard: t.yard_lat === null ? null : { lat: t.yard_lat, lon: t.yard_lon! }, people: t.people, hourly: t.hourly, bag_cost: t.bag_cost, minutes: JSON.parse(t.minutes), bags: JSON.parse(t.bags), points: t.points ? JSON.parse(t.points) : POINTS, camera: JSON.parse(t.camera) };
}
export const roadsOf = (data: Scoped): Road[] => data.list<RoadRow>("road", { order: "name", limit: 20_000 }).map((r) => ({ ...r, lines: JSON.parse(r.lines) }));
export const holesOf = (data: Scoped, state?: HoleRow["state"]) => data.list<HoleRow>("hole", { where: state ? { state } : {}, order: "number", limit: 50_000 });

/** After the map changed: every hole goes to the road it lies on. */
export function placeOnRoads(data: Scoped) {
  const roads = roadsOf(data);
  db().transaction(() => { for (const h of holesOf(data)) { const id = roadAt(h, roads)?.id ?? null; if (id !== h.road_id) data.update("hole", h.id, { road_id: id }); } })();
}

export type Listed = HoleRow & { road: string | null; rank: number; points: number; why: Ranked["why"]; estimate: number; photo: string | null };
/** Every hole that waits for a patch, first one first. */
export function patchList(ws: { id: string; data: Scoped }): Listed[] {
  const town = townOf(ws.data), roads = new Map(ws.data.list<RoadRow>("road", { limit: 20_000 }).map((r) => [r.id, r])), holes = new Map(holesOf(ws.data, "open").map((h) => [h.id, h])), photos = photosOf(ws.id);
  const given: ForOrder[] = [...holes.values()].map((h) => ({ id: h.id, road: h.road_id ? roads.get(h.road_id)!.class : null, widthM: h.width_m, depthMm: h.depth_mm, calls: h.calls, found: h.found_on, pinned: h.pinned }));
  return patchOrder(given, today(ws), town.points).map((r, i) => { const h = holes.get(r.id)!; return { ...h, road: h.road_id ? roads.get(h.road_id)!.name : null, rank: i + 1, points: r.points, why: r.why, estimate: estimate(town, h.width_m), photo: photos.get(h.id)?.file_id ?? null }; });
}

export type Shown = SightingRow & { file_id: string; day: string; pw: number; ph: number };
/** The sighting that shows a hole best: the surest one among those not too far away. */
export function photosOf(workspaceId: string, holeId?: string): Map<string, Shown> {
  const out = new Map<string, Shown>();
  for (const r of rowsOf(workspaceId, holeId)) if (!out.has(r.hole_id!)) out.set(r.hole_id!, r);
  return out;
}
/** Every photo of one hole, best first, one for each photo. */
export const sightingsOf = (workspaceId: string, holeId: string) => rowsOf(workspaceId, holeId).filter((r, i, all) => all.findIndex((x) => x.shot_id === r.shot_id) === i);
const rowsOf = (workspaceId: string, holeId?: string) =>
  db().prepare(`select s.*, p.file_id, p.w pw, p.h ph, d.day from sighting s join shot p on p.id = s.shot_id join drive d on d.id = s.drive_id
    where s.workspace_id = ? and p.file_id is not null and s.hole_id ${holeId ? "= ?" : "is not null"} order by s.score * (case when coalesce(s.ahead, 9) between 4 and 14 then 1 else 0.7 end) desc, s.id`).all(...(holeId ? [workspaceId, holeId] : [workspaceId])) as Shown[];
export const nextNumber = (workspaceId: string) => (db().prepare("select coalesce(max(number), 0) + 1 n from hole where workspace_id = ?").get(workspaceId) as { n: number }).n;
export const roadIdAt = (data: Scoped, p: Place) => roadAt(p, roadsOf(data))?.id ?? null;

export function yearFor(workspaceId: string, year: number) {
  const data = scoped(workspaceId), roads = roadsOf(data), name = new Map(roads.map((r) => [r.id, r.name]));
  const holes: ForYear[] = holesOf(data).map((h) => ({ ...h, road: (h.road_id && name.get(h.road_id)) || h.patched_road || "Road not set" }));
  return yearOf(holes, year, townOf(data), Object.fromEntries(roads.map((r) => [r.name, Math.round((r.metres / MILE) * 100) / 100])), today({ id: workspaceId }));
}
