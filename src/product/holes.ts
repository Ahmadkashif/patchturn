/** What people do with holes. A machine only ever makes a hole that waits to be checked. */
import type { Place } from "../engine/geo.ts";
import { costOf, estimate } from "../engine/year.ts";
import { sizeOf } from "../engine/order.ts";
import { db } from "../server/db.ts";
import { Oops } from "../server/errors.ts";
import { deleteFile } from "../server/files.ts";
import type { Scoped } from "../server/scoped.ts";
import type { Workspace } from "../server/workspace.ts";
import { today } from "../server/zone.ts";
import { assertCanDelete, keepPatch, WHY } from "./finished.ts";
import { nextNumber, roadIdAt, townOf } from "./town.ts";
import type { HoleRow, RunRow } from "./types.ts";

export const inches = (m: number) => Math.round(m / 0.0254);
export const named = (h: Pick<HoleRow, "number">) => `Hole ${h.number}`;
const get = (ws: { data: Scoped }, id: string) => ws.data.get<HoleRow>("hole", id, "That hole");
type Acts = Pick<Workspace, "id" | "data" | "userName" | "record">;
/** Someone who may also delete. What that is depends on the role. */
type Deletes = Acts & Pick<Workspace, "role">;

export function addHole(ws: Acts, x: Place & { source: "call" | "staff"; width_m: number | null; depth_mm: number | null; note: string }): HoleRow {
  return db().transaction(() => {
    const h = ws.data.insert<HoleRow>("hole", { number: nextNumber(ws.id), lat: x.lat, lon: x.lon, road_id: roadIdAt(ws.data, x), state: "open", source: x.source, width_m: x.width_m, width_by: "person", depth_mm: x.depth_mm, depth_name: x.depth_mm === null ? null : ws.userName, found_on: today(ws), last_seen: today(ws), times: 0, calls: x.source === "call" ? 1 : 0, note: x.note, kept_name: ws.userName, kept_at: new Date().toISOString() });
    ws.record("hole.added", named(h), undefined, x.source === "call" ? "from a call" : "by staff");
    return h;
  })();
}

export type Change = { state?: "check" | "open" | "no"; width_in?: number | null; depth_in?: number | null; note?: string; pinned?: number | null; call?: true; same_as?: string; not_same?: true; lat?: number; lon?: number; road_id?: string | null };
export function changeHole(ws: Acts & Partial<Pick<Workspace, "role">>, id: string, c: Change): HoleRow {
  const h = get(ws, id), set: Record<string, unknown> = {}, says: [string, unknown, unknown][] = [];
  if (c.same_as) return joinHoles({ ...ws, role: ws.role ?? "member" }, id, c.same_as);
  if (c.not_same) { set.maybe_of = null; says.push(["hole.another", undefined, "not the same as the one near it"]); }
  if (c.width_in !== undefined) { set.width_m = c.width_in === null ? null : c.width_in * 0.0254; set.width_by = "person"; says.push(["hole.width", h.width_m === null ? "not known" : `${inches(h.width_m)} in`, c.width_in === null ? "not known" : `${c.width_in} in`]); }
  if (c.depth_in !== undefined) { set.depth_mm = c.depth_in === null ? null : Math.round(c.depth_in * 25.4); set.depth_name = c.depth_in === null ? null : ws.userName; says.push(["hole.depth", h.depth_mm === null ? "not measured" : `${(h.depth_mm / 25.4).toFixed(1)} in`, c.depth_in === null ? "not measured" : `${c.depth_in} in`]); }
  if (c.note !== undefined && c.note !== h.note) { set.note = c.note; says.push(["hole.note", h.note, c.note]); }
  if (c.call) { set.calls = h.calls + 1; says.push(["hole.call", h.calls, h.calls + 1]); }
  if (c.lat !== undefined && c.lon !== undefined) { set.lat = c.lat; set.lon = c.lon; set.road_id = roadIdAt(ws.data, { lat: c.lat, lon: c.lon }); says.push(["hole.moved", `${h.lat.toFixed(5)}, ${h.lon.toFixed(5)}`, `${c.lat.toFixed(5)}, ${c.lon.toFixed(5)}`]); }
  if (c.road_id !== undefined) { if (c.road_id) ws.data.get("road", c.road_id, "That road"); set.road_id = c.road_id; says.push(["hole.road", undefined, c.road_id ? ws.data.get<{ name: string }>("road", c.road_id).name : "not set"]); }
  if (c.pinned !== undefined) { if (h.state !== "open") throw new Oops(409, "Only a hole on the list can be moved."); set.pinned = c.pinned; says.push([c.pinned ? "hole.pinned" : "hole.unpinned", undefined, c.pinned ? `place ${c.pinned}` : "back to its place by points"]); }
  if (c.state && c.state !== h.state) {
    if (h.state === "patched") {
      if (c.state !== "open") throw new Oops(409, "This hole is patched. Put it back on the list first.");
      Object.assign(set, { state: "open", patched_road: null, patched_on: null, patched_name: null, minutes: null, bags: null, cost: null });
      says.push(["hole.unpatched", `patched ${h.patched_on} by ${h.patched_name}`, "back on the list"]);
    } else {
      Object.assign(set, { state: c.state, maybe_of: c.state === "open" ? null : h.maybe_of, pinned: null });
      Object.assign(set, c.state === "check" ? { kept_name: null, kept_at: null } : { kept_name: ws.userName, kept_at: new Date().toISOString() });
      says.push([{ open: "hole.kept", no: "hole.thrown_out", check: "hole.back_to_check" }[c.state], undefined, undefined]);
    }
  }
  if (!says.length) return h;
  // A call adds to a count. Everything else changes what the patch says.
  const touches = Object.keys(set).some((k) => k !== "calls");
  return db().transaction(() => { if (touches) keepPatch(ws.data, h, ws.userName); const n = ws.data.update<HoleRow>("hole", id, set); for (const [a, b, x] of says) ws.record(a, named(h), b, x); return n; })();
}

/** Two entries that are one hole. The older entry stays and takes the photos of the other. */
export function joinHoles(ws: Deletes, a: string, b: string): HoleRow {
  if (a === b) throw new Oops(400, "Choose another hole.");
  const one = get(ws, a), two = get(ws, b), [keep, drop] = one.number < two.number ? [one, two] : [two, one];
  for (const h of [one, two]) if (h.state === "no") throw new Oops(409, `${named(h)} was thrown out. Bring it back first.`);
  if (drop.state === "patched" || (keep.state === "patched" && drop.state !== "check")) throw new Oops(409, "One of these is patched, so they can't be joined.");
  assertCanDelete(ws, drop, `${named(drop)} was marked patched before, so it is part of your records.`, "join it with another");
  if (runWith(ws.data, drop.id)) throw new Oops(409, `${named(drop)} is on an open run. Take it off the run first.`);
  // A width that a person measured goes before one worked out from a photo.
  const wide = [keep, drop].find((h) => h.width_m !== null && h.width_by === "person") ?? (drop.width_m !== null ? drop : keep);
  return db().transaction(() => {
    keepPatch(ws.data, keep, ws.userName);
    db().prepare("update sighting set hole_id = ? where hole_id = ? and workspace_id = ?").run(keep.id, drop.id, ws.id);
    db().prepare("update hole set maybe_of = null where maybe_of in (?, ?) and workspace_id = ?").run(keep.id, drop.id, ws.id);
    const live = keep.state === "patched" ? {} : { state: keep.state === "open" || drop.state === "open" ? "open" : "check", kept_name: keep.kept_name ?? drop.kept_name, kept_at: keep.kept_at ?? drop.kept_at };
    const out = ws.data.update<HoleRow>("hole", keep.id, { ...live, maybe_of: null, times: keep.times + drop.times, calls: keep.calls + drop.calls, last_seen: keep.last_seen > drop.last_seen ? keep.last_seen : drop.last_seen, found_on: keep.found_on < drop.found_on ? keep.found_on : drop.found_on,
      width_m: wide.width_m, width_by: wide.width_by, depth_mm: keep.depth_mm ?? drop.depth_mm, depth_name: keep.depth_mm === null ? drop.depth_name : keep.depth_name, note: [keep.note, drop.note].filter(Boolean).join(". ") });
    ws.data.remove("hole", drop.id);
    ws.record("hole.joined", named(keep), undefined, `took in ${named(drop).toLowerCase()}`);
    return out;
  })();
}

const runWith = (data: Scoped, holeId: string) => data.list<RunRow>("run", { where: { state: "open" } }).find((r) => (JSON.parse(r.stops) as string[]).includes(holeId));

export type Patch = { on?: string; minutes: number | null; bags: number | null; depth_in: number | null; note?: string };
type Who = { id: string; data: Scoped; userName: string; record: (action: string, subject?: string | null, before?: unknown, after?: unknown) => void };
export function patchHole(ws: Who, id: string, p: Patch): HoleRow {
  const h = get(ws, id), town = townOf(ws.data);
  if (h.state !== "open") throw new Oops(409, h.state === "patched" ? `${named(h)} is already marked patched.` : `${named(h)} has to be checked by a person first.`);
  const now = today(ws), on = p.on ?? now;
  if (on > now) throw new Oops(400, "The patch day can't be in the future.");
  // After a change of time zone a hole can carry tomorrow's day. It can still be patched today.
  if (on < h.found_on && on !== now) throw new Oops(400, `This hole was found on ${h.found_on}. The patch can't be before that.`);
  const size = h.width_m === null ? "medium" : sizeOf(h.width_m), typed = p.minutes !== null || p.bags !== null;
  // What the crew typed counts. For what they left out we use the town's usual numbers.
  const cost = typed ? costOf(town, p.minutes ?? town.minutes[size], p.bags ?? town.bags[size]) : estimate(town, h.width_m);
  return db().transaction(() => {
    const out = ws.data.update<HoleRow>("hole", id, { state: "patched", patched_on: on, patched_name: ws.userName, patched_road: h.road_id ? (ws.data.find<{ name: string }>("road", h.road_id)?.name ?? null) : null, minutes: p.minutes, bags: p.bags, cost, pinned: null, note: p.note ? [h.note, p.note].filter(Boolean).join(". ") : h.note, ...(p.depth_in === null ? {} : { depth_mm: Math.round(p.depth_in * 25.4), depth_name: ws.userName }) });
    ws.record("hole.patched", named(h), undefined, [on, p.minutes !== null && `${p.minutes} min`, p.bags !== null && `${p.bags} bags`, p.depth_in !== null && `${p.depth_in} in deep`].filter(Boolean).join(", "));
    const run = runWith(ws.data, id);
    if (run && (JSON.parse(run.stops) as string[]).every((s) => ws.data.find<HoleRow>("hole", s)?.state !== "open")) ws.data.update("run", run.id, { state: "done" });
    return out;
  })();
}

export function removeHole(ws: Deletes, id: string) {
  const h = get(ws, id);
  assertCanDelete(ws, h, WHY.hole);
  if (runWith(ws.data, id)) throw new Oops(409, "This hole is on an open run. Take it off the run first.");
  const shots = db().prepare("select distinct shot_id from sighting where hole_id = ? and workspace_id = ?").all(id, ws.id) as { shot_id: string }[];
  db().transaction(() => { db().prepare("delete from sighting where hole_id = ? and workspace_id = ?").run(id, ws.id); ws.data.remove("hole", id); })();
  dropPhotos(ws.id, shots.map((s) => s.shot_id));
  ws.record("hole.deleted", named(h));
}
/** Deletes the pictures of these photos when no hole needs them any more. */
export function dropPhotos(workspaceId: string, shots: string[], { always = false } = {}) {
  for (const id of shots) {
    const p = db().prepare("select file_id from shot where id = ? and workspace_id = ?").get(id, workspaceId) as { file_id: string | null } | undefined;
    if (!p?.file_id || (!always && db().prepare("select 1 from sighting where shot_id = ? and hole_id is not null").get(id))) continue;
    db().prepare("update shot set file_id = null where id = ? and workspace_id = ?").run(id, workspaceId);
    deleteFile(workspaceId, p.file_id);
  }
}
