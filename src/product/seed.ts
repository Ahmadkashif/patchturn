/** Alder Falls, a made-up town for "try the sample town" and `npm run seed`. Its streets, people, days and costs are invented.
 *  The photos are real road photos from Brazil (see DATA_LICENSES.md), with holes marked on them. How the drives are read follows what the finder is allowed to do. */
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { flat, lengthOf, type Line, offset, type Place } from "../engine/geo.ts";
import { type Box, type Camera, onRoad } from "../engine/ground.ts";
import type { RoadClass } from "../engine/order.ts";
import { type Actor, record } from "../server/audit.ts";
import { db } from "../server/db.ts";
import { saveFile } from "../server/files.ts";
import type { Scoped } from "../server/scoped.ts";
import { finish, looked } from "./drives.ts";
import { finder } from "./finder.ts";
import { addHole, changeHole, patchHole } from "./holes.ts";
import { makeRun } from "./runs.ts";
import { today } from "../server/zone.ts";
import { momentOf } from "./clock.ts";
import { holesOf, townOf } from "./town.ts";
import type { HoleRow, RoadRow } from "./types.ts";

/** Metres east and north of the yard. */
type XY = [number, number];
const ROADS: Record<string, { class: RoadClass; line: XY[] }> = {
  "Main Street": { class: "main", line: [[-2600, -260], [-1900, -120], [-1200, -60], [-500, 40], [0, 60], [600, 40], [1300, 120], [2100, 380], [2900, 460]] },
  "County Road 12": { class: "main", line: [[-60, -2700], [-120, -1900], [-20, -1100], [0, -500], [0, 60], [40, 700], [220, 1500], [180, 2300]] },
  "Mill Road": { class: "bus", line: [[-1200, -60], [-1260, 500], [-1080, 1050], [-700, 1500], [220, 1500]] },
  "Creek Road": { class: "bus", line: [[1300, 120], [1420, -420], [1250, -1000], [820, -1420], [-20, -1100]] },
  "School Street": { class: "bus", line: [[-500, 40], [-480, 420], [-460, 820], [40, 700]] },
  "Church Street": { class: "local", line: [[-500, 40], [-510, -300], [0, -500]] },
  "Orchard Road": { class: "local", line: [[2100, 380], [2000, 980], [1500, 1500], [900, 1640], [220, 1500]] },
  "Depot Street": { class: "local", line: [[600, 40], [620, -340], [0, -500]] },
  "Maple Avenue": { class: "local", line: [[600, 40], [640, 420], [560, 760], [40, 700]] },
  "Cedar Street": { class: "local", line: [[300, 50], [310, 400], [600, 430]] },
  "Quarry Road": { class: "local", line: [[-1900, -120], [-2020, -800], [-1700, -1400], [-900, -1700], [-120, -1900]] },
  "Hillcrest Drive": { class: "local", line: [[1300, 120], [1240, 620], [980, 900], [560, 760]] },
  "Tannery Lane": { class: "quiet", line: [[1420, -420], [1900, -560], [2150, -480]] },
  "Birch Court": { class: "quiet", line: [[-1080, 1050], [-1420, 1240], [-1500, 1420]] },
};
const YARD: Place = { lat: 42.61, lon: -99.35 }, STEP = 8, CLOSE = 3.6;
/** How the sample photos were taken: a camera on a survey truck, looking down at the road. */
const CAMERA: Camera = { heightM: 1.4, horizon: 0.3, view: 85 };

/** `at`: how far along the road, 0 to 1. `then`: what people did with the holes in these photos. */
type Spot = { photos: string[]; at: number; then: "open" | "patched" | "no" | "check"; days?: number; minutes?: number; bags?: number; depth?: number; note?: string };
type Drive = { ago: number; who: string; route: { road: string; spots?: Spot[] }[] };
/** Photos of road without a hole, for the drive that a person still has to go through. */
const EMPTY = ["008206", "008240", "008321", "008393", "008467", "008767", "008839"];
const DRIVES: Drive[] = [
  { ago: 72, who: "Dana Whitlock", route: [
    { road: "Main Street", spots: [{ photos: ["008304"], at: 0.31, then: "patched", days: 6, minutes: 15, bags: 2, depth: 2 }] },
    { road: "Maple Avenue" },
    { road: "County Road 12", spots: [{ photos: ["008333"], at: 0.72, then: "patched", days: 9, minutes: 20, bags: 2, depth: 2.5 }] },
  ] },
  { ago: 44, who: "Dana Whitlock", route: [
    { road: "Mill Road", spots: [{ photos: ["008538"], at: 0.4, then: "patched", days: 12, minutes: 10, bags: 2 }] },
    { road: "Orchard Road", spots: [{ photos: ["008335"], at: 0.55, then: "patched", days: 12, minutes: 25, bags: 3 }] },
    { road: "Creek Road", spots: [{ photos: ["008777"], at: 0.35, then: "patched", days: 13, minutes: 45, bags: 7, depth: 3 }] },
  ] },
  { ago: 23, who: "Luis Ortega", route: [
    { road: "Main Street", spots: [{ photos: ["008476", "008477"], at: 0.62, then: "open", depth: 3, note: "In the wheel path, just past the diner" }] },
    { road: "School Street", spots: [{ photos: ["008750"], at: 0.45, then: "open", note: "Across from the bus loop" }] },
    { road: "Quarry Road", spots: [{ photos: ["008778"], at: 0.5, then: "open" }] },
    { road: "Church Street", spots: [{ photos: ["008473"], at: 0.6, then: "no" }] },
  ] },
  { ago: 3, who: "Dana Whitlock", route: [
    { road: "County Road 12", spots: [{ photos: ["008479"], at: 0.23, then: "open", depth: 2.5 }, { photos: ["008333"], at: 0.72, then: "check" }] },
    { road: "Creek Road", spots: [{ photos: ["008788"], at: 0.7, then: "open" }] },
    { road: "Hillcrest Drive", spots: [{ photos: ["008481"], at: 0.3, then: "check" }] },
    { road: "Depot Street", spots: [{ photos: ["008296"], at: 0.42, then: "check" }, ...EMPTY.slice(0, 5).map((p, i): Spot => ({ photos: [p], at: 0.55 + i * 0.08, then: "check" }))] },
    { road: "Tannery Lane", spots: [{ photos: ["008253"], at: 0.5, then: "check" }, ...EMPTY.slice(5).map((p, i): Spot => ({ photos: [p], at: 0.1 + i * 0.2, then: "check" }))] },
  ] },
];
/** Holes people told the town about. No photo, so the size is what somebody measured, or nothing. */
const TOLD: { road: string; at: number; ago: number; by: "call" | "staff"; width?: number; depth?: number; calls?: number; note: string; patched?: [days: number, minutes: number, bags: number] }[] = [
  { road: "Main Street", at: 0.86, ago: 318, by: "call", width: 20, note: "By the feed store", patched: [4, 25, 4] },
  { road: "Church Street", at: 0.3, ago: 309, by: "staff", width: 12, note: "", patched: [13, 10, 1] },
  { road: "County Road 12", at: 0.12, ago: 296, by: "call", width: 28, depth: 3, calls: 2, note: "Plow caught the edge", patched: [3, 40, 6] },
  { road: "Mill Road", at: 0.8, ago: 288, by: "staff", width: 15, note: "", patched: [11, 15, 2] },
  { road: "Quarry Road", at: 0.2, ago: 281, by: "call", width: 18, note: "", patched: [19, 15, 3] },
  { road: "Depot Street", at: 0.7, ago: 266, by: "staff", width: 9, note: "", patched: [22, 10, 1] },
  { road: "Main Street", at: 0.12, ago: 262, by: "staff", width: 26, note: "", patched: [5, 30, 5] },
  { road: "Creek Road", at: 0.9, ago: 247, by: "call", width: 16, calls: 3, note: "Near the bridge", patched: [6, 15, 2] },
  { road: "Orchard Road", at: 0.2, ago: 231, by: "staff", width: 14, note: "", patched: [27, 15, 2] },
  { road: "School Street", at: 0.8, ago: 204, by: "call", width: 13, note: "", patched: [2, 10, 2] },
  { road: "Cedar Street", at: 0.5, ago: 166, by: "staff", width: 11, note: "", patched: [31, 10, 1] },
  { road: "Main Street", at: 0.48, ago: 121, by: "call", width: 17, note: "", patched: [4, 15, 2] },
  { road: "Hillcrest Drive", at: 0.75, ago: 37, by: "call", width: 10, note: "End of the driveway at number 41" },
  { road: "Cedar Street", at: 0.2, ago: 30, by: "call", width: 16, calls: 2, note: "Two people hit it on Sunday" },
  { road: "Mill Road", at: 0.62, ago: 12, by: "staff", width: 25, depth: 1.5, note: "Edge of the old patch" },
  { road: "Birch Court", at: 0.6, ago: 51, by: "staff", width: 24, note: "" },
  { road: "Orchard Road", at: 0.85, ago: 8, by: "call", note: "Caller says a big one by the barn" },
];
type Photo = { w: number; h: number; full: [number, number]; top: number; hidden: number; boxes: (Box & { score: number })[] };

/** The place and direction so many metres along a line. */
function along(line: Line, m: number): Place & { heading: number } {
  for (let i = 1, run = 0; i < line.length; i++) {
    const part = lengthOf([line[i - 1], line[i]]), k = (m - run) / part;
    if (k <= 1 || i === line.length - 1) {
      const a = line[i - 1], b = line[i], q = flat(a).to(b), t = Math.min(1, Math.max(0, k));
      return { lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t, heading: ((Math.atan2(q.x, q.y) * 180) / Math.PI + 360) % 360 };
    }
    run += part;
  }
  return { ...line[0], heading: 0 };
}

export async function seedSample({ id: ws, data }: { id: string; data: Scoped }) {
  const folder = join(process.cwd(), "assets/sample"), photos = JSON.parse(readFileSync(join(folder, "sample.json"), "utf8")) as Record<string, Photo>;
  const back = (days: number) => new Date(Date.parse(today({ id: ws })) - days * 86400_000).toISOString().slice(0, 10), noon = (day: string, h = 9) => momentOf({ id: ws }, day, h);
  const mode = finder(), waits = (i: number) => mode !== "marks" && i === DRIVES.length - 1;
  const f = flat(YARD), lines = Object.fromEntries(Object.entries(ROADS).map(([n, r]) => [n, r.line.map(([x, y]) => { const p = f.from({ x, y }); return { lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6) }; })]));
  // Files first, because saving them can't be part of one database step.
  const files = new Map<string, string>();
  for (const [i, d] of DRIVES.entries()) for (const s of d.route.flatMap((r) => r.spots ?? [])) for (const p of s.photos) files.set(`${i} ${p}`, (await saveFile(ws, null, { name: "road.jpg", bytes: readFileSync(join(folder, `${p}.jpg`)) })).id);

  /** Does something as a person of this town, on a day in the past. */
  const as = <T,>(who: string, day: string, hour: number, act: (w: { id: string; data: Scoped; userId: string; userName: string; record: (...a: [string, (string | null)?, unknown?, unknown?]) => void }) => T): T => {
    const actor: Actor = { workspaceId: ws, userId: null, userName: who }, last = (db().prepare("select coalesce(max(id), 0) n from audit").get() as { n: number }).n;
    const out = act({ id: ws, data, userId: "", userName: who, record: (...a) => record(actor, ...a) });
    db().prepare("update audit set at = ? where id > ? and workspace_id = ?").run(new Date(noon(day, hour)).toISOString(), last, ws);
    return out;
  };
  const dated = (h: HoleRow, day: string) => data.update("hole", h.id, { found_on: day, last_seen: day, kept_at: new Date(noon(day, 10)).toISOString() });

  db().transaction(() => {
    db().prepare("update organization set name = 'Alder Falls, sample town' where id = ?").run(ws);
    data.update("town", townOf(data).id, { yard_lat: YARD.lat, yard_lon: YARD.lon, people: 2, hourly: 31, bag_cost: 14, camera: CAMERA });
    for (const [name, r] of Object.entries(ROADS)) data.insert<RoadRow>("road", { name, class: r.class, lines: [lines[name]], metres: lengthOf(lines[name]) });

    const days: { ago: number; act: () => void }[] = [];
    for (const t of TOLD) days.push({ ago: t.ago, act: () => {
      const day = back(t.ago), p = along(lines[t.road], lengthOf(lines[t.road]) * t.at), at = offset(p, p.heading, 0, 1.4);
      const h = as(t.by === "call" ? "Pat Nowak" : "Luis Ortega", day, 10, (w) => addHole(w, { lat: at.lat, lon: at.lon, source: t.by, width_m: t.width ? t.width * 0.0254 : null, depth_mm: t.depth ? Math.round(t.depth * 25.4) : null, note: t.note }));
      dated(h, day);
      if (t.calls) data.update("hole", h.id, { calls: t.calls });
      if (t.patched) days.push({ ago: t.ago - t.patched[0], act: () => { as("Luis Ortega", back(t.ago - t.patched![0]), 13, (w) => patchHole(w, h.id, { on: back(t.ago - t.patched![0]), minutes: t.patched![1], bags: t.patched![2], depth_in: null })); } });
    } });
    for (const [i, d] of DRIVES.entries()) days.push({ ago: d.ago, act: () => {
      const day = back(d.ago), shot = db().prepare("insert into shot (id, workspace_id, drive_id, client_id, t, lat, lon, heading, w, h, top, state, file_id, blurred) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'read', ?, ?)");
      const drive = as(d.who, day, 9, (w) => { const x = data.insert<{ id: string }>("drive", { client_id: `sample-drive-${i}`, source: "phone", day, driver: d.who, finder: mode, camera: CAMERA }); w.record("drive.added", day, undefined, "with the phone"); return x; });
      const track: [number, number, number][] = [], spots: { spot: Spot; ids: string[] }[] = [];
      let t = noon(day), length = 0, end: Place = YARD;
      for (const r of d.route) {
        // The truck goes in at the nearer end of the road.
        const whole = lines[r.road], line = flat(end).to(whole[0]), other = flat(end).to(whole.at(-1)!), go = Math.hypot(line.x, line.y) <= Math.hypot(other.x, other.y) ? whole : [...whole].reverse(), size = lengthOf(go);
        t += 40_000;
        const stops = (r.spots ?? []).map((s) => ({ s, m: (go === whole ? s.at : 1 - s.at) * size, ids: [] as string[] })).sort((a, b) => a.m - b.m);
        // Photos of one spot follow each other more closely, as the truck went slower there.
        const at = [...Array.from({ length: Math.floor(size / STEP) + 1 }, (_, i) => ({ m: i * STEP, stop: undefined as (typeof stops)[number] | undefined })).filter((x) => !stops.some((s) => x.m > s.m - 3 && x.m < s.m + s.s.photos.length * CLOSE)), ...stops.flatMap((stop) => stop.s.photos.map((_, i) => ({ m: stop.m + i * CLOSE, stop })))].sort((a, b) => a.m - b.m);
        for (const { m, stop } of at) {
          const p = along(go, m); t += 750;
          track.push([+p.lat.toFixed(6), +p.lon.toFixed(6), t]);
          const name = stop?.s.photos[stop.ids.length], id = randomUUID(), photo = name ? photos[name] : null;
          shot.run(id, ws, drive.id, `s${track.length}`, t, p.lat, p.lon, p.heading, photo?.w ?? null, photo?.h ?? null, photo?.top ?? null, name ? files.get(`${i} ${name}`) : null, photo?.hidden ?? 0);
          if (!photo) continue;
          stop!.ids.push(id);
          // In a drive that waits for a person, only the finder's hints are there. In the others the person has marked the holes.
          if (waits(i) ? mode === "off" : mode !== "marks" && stop!.s.then === "no") continue;
          for (const b of photo.boxes) { const g = onRoad({ x: b.x, w: b.w, y: photo.top + b.y * (1 - photo.top), h: b.h * (1 - photo.top) }, CAMERA, photo.full[0] / photo.full[1]); data.insert("sighting", { shot_id: id, drive_id: drive.id, x: b.x, y: b.y, w: b.w, h: b.h, score: b.score, by: mode === "marks" || waits(i) ? "finder" : "person", ahead: g?.ahead ?? null, right_m: g?.right ?? null, width_m: g?.widthM ?? null }); }
        }
        spots.push(...stops.map((s) => ({ spot: s.s, ids: s.ids })));
        length += size; end = go.at(-1)!;
      }
      data.update("drive", drive.id, { state: "reading", track, metres: length });
      finish(drive.id);
      if (waits(i)) return;
      if (mode !== "marks") as("Dana Whitlock", day, 14, (w) => looked(w, drive.id, { photos: (db().prepare("select id from shot where drive_id = ? and file_id is not null").all(drive.id) as { id: string }[]).map((s) => s.id), done: true }));
      data.update("drive", drive.id, { done_at: new Date(t + 600_000).toISOString() });
      for (const { spot, ids } of spots) {
        const holes = db().prepare(`select distinct h.* from hole h join sighting s on s.hole_id = h.id where h.state = '${mode === "marks" ? "check" : "open"}' and s.shot_id in (${ids.map(() => "?").join(",")}) order by h.width_m desc`).all(...ids) as HoleRow[];
        if (spot.then === "check") continue;
        for (const [n, h] of holes.entries()) {
          as("Dana Whitlock", day, 14, (w) => { if (mode === "marks") changeHole(w, h.id, { state: spot.then === "no" ? "no" : "open" }); if (n === 0 && spot.note) changeHole(w, h.id, { note: spot.note }); if (n === 0 && spot.depth) changeHole(w, h.id, { depth_in: spot.depth }); });
          data.update("hole", h.id, { kept_at: new Date(noon(day, 14)).toISOString() });
          if (spot.then === "patched") days.push({ ago: d.ago - spot.days!, act: () => { const on = back(d.ago - spot.days!); as("Luis Ortega", on, 13, (w) => patchHole(w, h.id, { on, minutes: n ? 5 : (spot.minutes ?? null), bags: n ? 1 : (spot.bags ?? null), depth_in: null })); } });
        }
      }
    } });
    const name = new Map(data.list<RoadRow>("road").map((r) => [r.id, r.name])), on = (...roads: string[]) => holesOf(data, "open").filter((h) => h.road_id && roads.includes(name.get(h.road_id)!)).map((h) => h.id);
    days.push({ ago: 34, act: () => { as("Dana Whitlock", back(34), 15, (w) => makeRun(w as never, { name: "North and east", day: back(32), holes: on("Mill Road", "Orchard Road", "Creek Road") })); } });
    // Oldest first. What a day brings about later, such as a patch, joins the list.
    for (let next = days.sort((a, b) => b.ago - a.ago).shift(); next; next = days.sort((a, b) => b.ago - a.ago).shift()) next.act();

    // Yesterday's run, partly done.
    const run = as("Dana Whitlock", back(2), 15, (w) => makeRun(w as never, { name: "School routes first", day: back(1), holes: on("Main Street", "School Street", "Cedar Street", "Creek Road") }));
    const first = (JSON.parse(run.stops) as string[]).slice(0, 2);
    for (const id of first) as("Luis Ortega", back(1), 13, (w) => patchHole(w, id, { on: back(1), minutes: 20, bags: 3, depth_in: 2.5 }));
  })();
}
