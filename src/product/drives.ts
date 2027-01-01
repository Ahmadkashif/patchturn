/** Drives: photos come in, are read, and become holes to check. */
import { type Box, type Camera, FARTHEST, onRoad } from "../engine/ground.ts";
import { type Known, joinDrive, matchKnown, type Seen } from "../engine/join.ts";
import { roadAt } from "../engine/roads.ts";
import { metres, type Place } from "../engine/geo.ts";
import { clean, driven, type Fix } from "../engine/track.ts";
import { db } from "../server/db.ts";
import { Oops } from "../server/errors.ts";
import { deleteFile } from "../server/files.ts";
import { type Scoped, scoped } from "../server/scoped.ts";
import type { Workspace } from "../server/workspace.ts";
import { dayOf, today } from "../server/zone.ts";
import { assertCanDelete, photoFinished, WHY } from "./finished.ts";
import { finder } from "./finder.ts";
import { dropPhotos } from "./holes.ts";
import { holesOf, nextNumber, roadsOf, townOf } from "./town.ts";
import type { DriveRow, HoleRow, ShotRow, SightingRow } from "./types.ts";

export function startDrive(ws: Workspace, x: { client_id: string; source: DriveRow["source"]; at: number; camera?: Camera }): DriveRow {
  const old = db().prepare("select * from drive where workspace_id = ? and client_id = ?").get(ws.id, x.client_id) as DriveRow | undefined;
  if (old) return old;
  // The day it was in the town when the drive began. A phone whose clock runs ahead must not lose its drive, so a later day counts as today.
  const began = dayOf(ws, x.at), now = today(ws), day = began > now ? now : began;
  const d = ws.data.insert<DriveRow>("drive", { client_id: x.client_id, source: x.source, day, driver: ws.userName, finder: finder(), camera: x.camera ?? townOf(ws.data).camera });
  ws.record("drive.added", day, undefined, { phone: "with the phone", video: "from a video", photos: "from photos" }[x.source]);
  return d;
}
export const counts = (driveId: string) => db().prepare("select count(*) photos, coalesce(sum(state = 'waiting'), 0) waiting from shot where drive_id = ?").get(driveId) as { photos: number; waiting: number };

/** The phone has sent everything. Holes are worked out when the last photo is read. */
export function endDrive(ws: Workspace, id: string, track: Fix[]): DriveRow {
  const d = ws.data.get<DriveRow>("drive", id, "That drive");
  if (d.state !== "open") return d;
  const good = clean(track);
  // Every point is kept to about a metre. A town's day of driving is a few thousand of them.
  ws.data.update("drive", id, { state: "reading", track: good.map((f) => [+f.lat.toFixed(6), +f.lon.toFixed(6), f.t]), metres: driven(good) });
  finish(id);
  return ws.data.get<DriveRow>("drive", id);
}

/** A box on the road part, which is what we keep, to its place and width on the road. `shape` is width divided by height of that part. */
export function onTheRoad(b: Box, top: number, shape: number, camera: Camera) {
  const g = onRoad({ x: b.x, w: b.w, y: top + b.y * (1 - top), h: b.h * (1 - top) }, camera, shape * (1 - top));
  return { ahead: g?.ahead ?? null, right_m: g?.right ?? null, width_m: g?.widthM ?? null };
}

/** Runs once for each drive, when it has ended and no photo waits. */
export function finish(driveId: string) {
  const d = db().prepare("select * from drive where id = ?").get(driveId) as (DriveRow & { workspace_id: string }) | undefined;
  if (d?.state !== "reading" || counts(driveId).waiting) return;
  // Unless the finder may work alone, a person goes through the photos first.
  if (d.finder !== "marks" && db().prepare("select 1 from shot where drive_id = ? and file_id is not null and lat is not null").get(driveId)) { thin(d); db().prepare("update drive set state = 'look' where id = ?").run(driveId); return; }
  close(d);
}
/** Works out the holes, and drops the photos that show none. */
function close(d: DriveRow & { workspace_id: string }, who: string | null = null) {
  const driveId = d.id;
  db().transaction(() => { if (d.finder !== "marks") db().prepare("delete from sighting where drive_id = ? and by = 'finder'").run(driveId); settle(scoped(d.workspace_id), d, who); })();
  // Photos whose sightings led to nothing are not kept.
  dropPhotos(d.workspace_id, (db().prepare("select id from shot where drive_id = ? and file_id is not null").all(driveId) as { id: string }[]).map((s) => s.id));
}

/** Photos closer together than this show the same stretch, so a person needs to look at only one of them. The others are deleted. */
const APART = 14;
function thin(d: DriveRow & { workspace_id: string }) {
  const shots = db().prepare("select id, lat, lon, exists (select 1 from sighting s where s.shot_id = shot.id) hint from shot where drive_id = ? and file_id is not null order by t, id").all(d.id) as { id: string; lat: number | null; lon: number | null; hint: number }[], drop: string[] = [];
  let last: Place | null = null;
  for (const p of shots) {
    const here = p.lat === null ? null : { lat: p.lat, lon: p.lon! };
    if (!here || (!p.hint && last && metres(last, here) < APART)) drop.push(p.id); else last = here;
  }
  dropPhotos(d.workspace_id, drop, { always: true });
}
export type ToLook = Pick<ShotRow, "id" | "w" | "h" | "top" | "looked"> & { file_id: string; marks: SightingRow[]; hints: SightingRow[] };
export function toLook(ws: { id: string; data: Scoped }, driveId: string): ToLook[] {
  const shots = db().prepare("select * from shot where drive_id = ? and workspace_id = ? and file_id is not null and lat is not null order by t, id").all(driveId, ws.id) as (ShotRow & { file_id: string })[], by = new Map<string, SightingRow[]>();
  for (const s of db().prepare("select * from sighting where drive_id = ? and workspace_id = ? order by id").all(driveId, ws.id) as SightingRow[]) by.set(s.shot_id, [...(by.get(s.shot_id) ?? []), s]);
  return shots.map((p) => {
    const all = by.get(p.id) ?? [];
    return { id: p.id, file_id: p.file_id, w: p.w, h: p.h, top: p.top, looked: p.looked, marks: all.filter((s) => s.by === "person"), hints: all.filter((s) => s.by === "finder") };
  });
}
/** The marks a person made on one photo. They replace the ones made before. */
export function markPhoto(ws: Workspace, shotId: string, boxes: Box[]) {
  const p = ws.data.get<ShotRow>("shot", shotId, "That photo"), d = ws.data.get<DriveRow>("drive", p.drive_id, "That drive"), camera = JSON.parse(d.camera) as Camera;
  if (d.state !== "look") throw new Oops(409, "This drive is done. Add the hole on the map.");
  if (!p.file_id) throw new Oops(409, "That photo was deleted.");
  db().transaction(() => {
    db().prepare("delete from sighting where shot_id = ? and workspace_id = ? and by = 'person'").run(shotId, ws.id);
    for (const b of boxes) {
      const g = onTheRoad(b, p.top!, p.w! / p.h!, camera);
      // A mark at the horizon has no distance. It still is a hole a person saw, so it goes at the far end of what the photo shows.
      ws.data.insert("sighting", { shot_id: shotId, drive_id: d.id, ...b, score: 1, by: "person", ahead: Math.min(g.ahead ?? FARTHEST, FARTHEST), right_m: g.right_m ?? 0, width_m: g.width_m ?? 0.46 });
    }
  })();
}
export function looked(ws: Pick<Workspace, "id" | "data" | "userName" | "record">, driveId: string, x: { photos: string[]; done: boolean }): DriveRow {
  const d = ws.data.get<DriveRow & { workspace_id: string }>("drive", driveId, "That drive");
  if (d.state !== "look") throw new Oops(409, d.state === "done" ? "Someone has finished this drive already." : "The photos of this drive are still being read.");
  const put = db().prepare("update shot set looked = 1 where id = ? and drive_id = ? and workspace_id = ?");
  for (const id of x.photos) put.run(id, driveId, ws.id);
  if (!x.done) return d;
  const left = toLook(ws, driveId).filter((p) => !p.looked).length;
  if (left) throw new Oops(409, `${left} ${left === 1 ? "photo has" : "photos have"} not been looked at yet.`);
  close(d, ws.userName);
  const out = ws.data.get<DriveRow>("drive", driveId);
  ws.record("drive.looked", d.day, undefined, `${out.seen} ${out.seen === 1 ? "hole" : "holes"} marked`);
  return out;
}

/** `who`: the person who marked the holes. Without one, the finder did, and every new hole waits to be checked. */
function settle(data: Scoped, d: DriveRow & { workspace_id: string }, who: string | null) {
  const rows = db().prepare("select s.*, p.lat, p.lon, p.heading, p.t from sighting s join shot p on p.id = s.shot_id where s.drive_id = ? order by p.t, s.id").all(d.id) as (SightingRow & Pick<ShotRow, "lat" | "lon" | "heading" | "t">)[];
  const seen: Seen[] = rows.filter((r) => r.lat !== null && r.ahead !== null).map((r) => ({ id: r.id, kind: "pothole", photo: r.shot_id, t: r.t, from: { lat: r.lat!, lon: r.lon! }, heading: r.heading ?? 0,
    // Without a direction we only know where the phone was, so the hole is put there.
    ahead: r.heading === null ? 0 : r.ahead!, right: r.heading === null ? 0 : r.right_m!, widthM: r.width_m!, score: r.score }));
  const holes = joinDrive(seen).filter(sure), known = holesOf(data), by = new Map(known.map((h) => [h.id, h])), roads = roadsOf(data);
  // A patched hole and a new one can lie on the same spot. The one still open goes first.
  // Where a person has now marked a hole, an earlier "not a hole" on that spot no longer counts.
  const alive = known.filter((h) => (h.state !== "patched" || !known.some((o) => o.came_from === h.id)) && !(who && h.state === "no"));
  const kept = who ? { state: "open" as const, kept_name: who, kept_at: new Date().toISOString() } : {};
  let fresh = 0, number = nextNumber(d.workspace_id);
  for (const m of matchKnown(holes, alive.map((h): Known => ({ id: h.id, kind: "pothole", place: h, heading: h.heading, widthM: h.width_m ?? 0.4 })))) {
    const old = m.known ? by.get(m.known)! : null, back = old?.state === "patched" && d.day > old.patched_on!;
    let id: string;
    if (old && m.sure && !back) {
      id = old.id;
      // Later drives give a newer size, unless a person measured it.
      data.update("hole", id, { ...(old.state === "check" ? kept : {}), times: old.times + 1, last_seen: d.day > old.last_seen ? d.day : old.last_seen, found_on: d.day < old.found_on ? d.day : old.found_on, score: Math.max(old.score ?? 0, m.hole.score), ...(old.width_by === "photo" && d.day >= old.last_seen && old.state !== "patched" ? { width_m: m.hole.widthM } : {}) });
    } else {
      fresh++;
      // A hole that may be one we have waits for an answer, whoever marked it.
      const twin = old && !back && old.state !== "no" ? old.id : null;
      id = data.insert<HoleRow>("hole", { number: number++, lat: m.hole.place.lat, lon: m.hole.place.lon, heading: m.hole.heading, road_id: roadAt(m.hole.place, roads)?.id ?? null, state: "check", source: "drive", width_m: m.hole.widthM, score: m.hole.score, found_on: d.day, last_seen: d.day, maybe_of: twin, came_from: back ? old!.id : null, ...(twin ? {} : kept) }).id;
    }
    const put = db().prepare("update sighting set hole_id = ? where id = ?");
    for (const s of m.hole.seen) put.run(id, s.id);
  }
  data.update("drive", d.id, { state: "done", seen: holes.length, fresh, unplaced: (db().prepare("select count(*) n from shot where drive_id = ? and lat is null").get(d.id) as { n: number }).n, unread: (db().prepare("select count(*) n from shot where drive_id = ? and state = 'failed'").get(d.id) as { n: number }).n, done_at: new Date().toISOString() });
}
/** One weak sighting is most often a shadow or a stain. Both numbers were set on tuning photos: see docs/METHOD.md. */
export const ONE = 0.47, TWO = 0.31;
const sure = (h: { seen: Seen[]; score: number }) => h.score >= ONE || h.seen.filter((s) => s.score >= TWO).length >= 2;

/** Takes a drive out with its photos, and the holes that only it saw and nobody has checked. */
export function removeDrive(ws: Workspace, id: string) {
  const d = ws.data.get<DriveRow>("drive", id, "That drive");
  assertCanDelete(ws, photoFinished(ws.id, "drive_id", id), WHY.drive);
  const files = (db().prepare("select file_id from shot where drive_id = ? and file_id is not null").all(id) as { file_id: string }[]).map((f) => f.file_id);
  const only = db().prepare("select h.id from hole h where h.workspace_id = ? and h.state = 'check' and exists (select 1 from sighting s where s.hole_id = h.id and s.drive_id = ?) and not exists (select 1 from sighting s where s.hole_id = h.id and s.drive_id <> ?)").all(ws.id, id, id) as { id: string }[];
  db().transaction(() => { for (const h of only) ws.data.remove("hole", h.id); ws.data.remove("drive", id); })();
  for (const f of files) deleteFile(ws.id, f);
  ws.record("drive.deleted", d.day, undefined, `${files.length} photos deleted`);
}
