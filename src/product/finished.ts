import { db } from "../server/db.ts";
import { Oops } from "../server/errors.ts";
import type { Scoped } from "../server/scoped.ts";
import type { Workspace } from "../server/workspace.ts";
import type { HoleRow, PatchBefore, RunBefore, RunRow } from "./types.ts";

/** The database marks a record the first time it is finished. The mark stays when someone opens the record again. */
export type Finished = { finished_at: string | null };
export const canDelete = (ws: Pick<Workspace, "role">, row: Finished) => ws.role === "owner" || !row.finished_at;

/** Says who can do it. Everyone in a workspace sees these names on the Workspace page. */
export function askOwner(ws: Pick<Workspace, "id">, todo = "delete it") {
  const names = (db().prepare("select u.name from member m join user u on u.id = m.userId where m.organizationId = ? and m.role = 'owner' order by m.createdAt").all(ws.id) as { name: string }[]).map((o) => o.name);
  return `Only an owner can ${todo}. Ask ${names.length > 3 ? `${names.slice(0, 3).join(", ")} or another owner` : names.join(" or ")}.`;
}
/** Only an owner can delete a record that was finished once, or any of its photos. */
export function assertCanDelete(ws: Pick<Workspace, "id" | "role">, row: Finished, why: string, todo?: string) {
  if (!canDelete(ws, row)) throw new Oops(403, `${why} ${askOwner(ws, todo)}`, "owner_only");
}
export const WHY = {
  hole: "This hole was marked patched, so it is part of your records.",
  run: "This run was closed or given to the crew, so it is part of your records.",
  photo: "This photo shows a hole that was marked patched.",
  drive: "This drive has photos of a hole that was marked patched.",
};
/** A photo, or a whole drive, is finished when a hole in it was patched once. */
export const photoFinished = (workspaceId: string, by: "shot_id" | "drive_id", id: string): Finished =>
  db().prepare(`select min(h.finished_at) finished_at from sighting s join hole h on h.id = s.hole_id join shot p on p.id = s.shot_id where s.${by} = ? and s.workspace_id = ? and p.file_id is not null`).get(id, workspaceId) as Finished;

/** Call before a patched hole changes. The patch as it was stays on the hole's page. */
export function keepPatch(data: Scoped, h: HoleRow, who: string) {
  if (h.state !== "patched") return;
  data.insert("patch_before", { hole_id: h.id, patched_on: h.patched_on, patched_name: h.patched_name, minutes: h.minutes, bags: h.bags, cost: h.cost, width_m: h.width_m, depth_mm: h.depth_mm, road: h.patched_road, lat: h.lat, lon: h.lon, note: h.note, changed_name: who });
}
/** Call before a run changes that was closed or given to the crew. */
export function keepRun(data: Scoped, r: RunRow, who: string) {
  if (!r.finished_at) return;
  data.insert("run_before", { run_id: r.id, name: r.name, day: r.day, stops: (JSON.parse(r.stops) as string[]).flatMap((s) => data.find<HoleRow>("hole", s)?.number ?? []), changed_name: who });
}
export const patchesBefore = (data: Scoped, hole: string) => data.list<PatchBefore>("patch_before", { where: { hole_id: hole }, desc: true });
export const runsBefore = (data: Scoped, run: string) => data.list<RunBefore>("run_before", { where: { run_id: run }, desc: true });
