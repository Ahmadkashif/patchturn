import { beforeEach, expect, test, vi } from "vitest";
import sharp from "sharp";
import { unzipSync, strFromU8 } from "fflate";
import { offset } from "@/engine/geo";
import { db } from "@/server/db";
import { deleteFile, saveFile } from "@/server/files";
import { scoped } from "@/server/scoped";
import type { HoleRow, RunRow, ShotRow } from "@/product/types";
import { yearFor } from "@/product/town";
import { hole } from "./isolation-cases";
import { type Person, signUp } from "./helpers";

// The model has its own tests. Here the photos are "read" by hand, so every step after it can be checked exactly.
vi.mock("@/product/reader", () => ({ wake: async () => {} }));

// What the finder may do comes from its scores. Here each test says which of the three it is about.
const may = vi.hoisted(() => ({ now: "marks" as "marks" | "suggests" | "off" }));
vi.mock("@/product/finder", () => ({ finder: () => may.now }));
beforeEach(() => { may.now = "marks"; });

const START = { lat: 42.1, lon: -75.9 }, T = Date.UTC(2026, 3, 2, 14);
const jpg = await sharp({ create: { width: 640, height: 360, channels: 3, background: "#777" } }).jpeg().toBuffer();
type Hole = { ahead: number; right: number; score?: number };
/** A drive north with a photo every 8 metres. Holes are given by metres along the road. */
async function drive(p: Person, holes: Hole[], { day = "2026-04-02", id = crypto.randomUUID() as string, length = 80, heading = 0 as number | null } = {}) {
  const { drive: d } = await p.ok("POST", "/api/drives", { client_id: id, source: "phone", at: Date.parse(`${day}T16:00:00Z`) }), track = [];
  for (let m = 0; m <= length; m += 8) {
    const at = offset(START, 0, m, 0), f = new FormData();
    track.push({ ...at, t: T + (m / 8) * 1000 });
    f.set("photo", new File([jpg], "photo.jpg")); f.set("client_id", `s${m}`); f.set("t", String(T + (m / 8) * 1000)); f.set("lat", String(at.lat)); f.set("lon", String(at.lon)); f.set("heading", heading === null ? "" : String(heading));
    const { id: shot } = await p.ok("POST", `/api/drives/${d.id}/shots`, f), near = holes.filter((h) => h.ahead - m >= 4 && h.ahead - m <= 20), whole = may.now !== "marks";
    const data = scoped(p.ws), kept = near.length || whole ? await saveFile(p.ws, null, { name: "road.jpg", bytes: jpg }) : null;
    const first = data.get<ShotRow>("shot", shot).file_id!;
    data.update("shot", shot, { state: "read", file_id: kept?.id ?? null, w: 640, h: 240, top: 1 / 3 });
    deleteFile(p.ws, first);
    if (may.now !== "off") for (const h of near) data.insert("sighting", { shot_id: shot, drive_id: d.id, x: 0.4, y: 0.4, w: 0.1, h: 0.05, score: h.score ?? 0.8, ahead: h.ahead - m, right_m: h.right, width_m: 0.5 });
  }
  await p.ok("PATCH", `/api/drives/${d.id}`, { track });
  return (await p.ok("GET", `/api/drives/${d.id}`)).drive as { id: string; state: string; seen: number; fresh: number };
}
const holes = (p: Person) => scoped(p.ws).list<HoleRow>("hole", { order: "number" });
const state = (p: Person, id: string, s: string) => p.ok("PATCH", `/api/holes/${id}`, { state: s });

test("many sightings of one hole become one hole to check, and two holes side by side stay two", async () => {
  const p = await signUp();
  expect(await drive(p, [{ ahead: 30, right: 1 }, { ahead: 60, right: -1.2 }, { ahead: 60, right: 1.6 }])).toMatchObject({ state: "done", seen: 3, fresh: 3 });
  expect(holes(p).map((h) => [h.number, h.state])).toEqual([[1, "check"], [2, "check"], [3, "check"]]);
});

test("a hole is on the list only after a person kept it, and only then can it go on a run", async () => {
  const p = await signUp();
  await drive(p, [{ ahead: 30, right: 1 }]);
  const [h] = holes(p), run = () => p.post("/api/runs", { name: "Monday", day: "2026-04-06", holes: [h.id] });
  expect((await p.ok("GET", "/api/holes")).holes).toEqual([]);
  expect((await run()).status).toBe(409);
  await state(p, h.id, "open");
  expect((await p.ok("GET", "/api/holes")).holes).toMatchObject([{ rank: 1, kept_name: p.email.split("@")[0] }]);
  expect((await run()).status).toBe(200);
  expect((await run()).status, "a hole is on one open run at a time").toBe(409);
});

test("the next drive adds to the same hole, and never asks again about what was thrown out", async () => {
  const p = await signUp(), road = [{ ahead: 30, right: 1 }, { ahead: 60, right: 1 }];
  await drive(p, road);
  await state(p, holes(p)[0].id, "open"); await state(p, holes(p)[1].id, "no");
  expect(await drive(p, road, { day: "2026-04-09" })).toMatchObject({ seen: 2, fresh: 0 });
  expect(holes(p).map((h) => [h.state, h.times, h.last_seen])).toEqual([["open", 2, "2026-04-09"], ["no", 2, "2026-04-09"]]);
});

test("a hole on a patched spot is a new hole that points at the old one, and the year counts it as come back", async () => {
  const p = await signUp();
  await drive(p, [{ ahead: 30, right: 1 }]);
  await state(p, holes(p)[0].id, "open");
  await p.ok("POST", `/api/holes/${holes(p)[0].id}/patch`, { on: "2026-04-05", minutes: 15, bags: 2 });
  await drive(p, [{ ahead: 30, right: 1 }], { day: "2026-05-05" });
  const [old, back] = holes(p);
  expect(back).toMatchObject({ state: "check", came_from: old.id });
  await state(p, back.id, "open");
  expect(yearFor(p.ws, 2026)).toMatchObject({ found: 2, patched: 1, back: 1, open: 1, days: 3 });
  // A third drive goes to the open one, not to the patched one.
  expect(await drive(p, [{ ahead: 30, right: 1 }], { day: "2026-05-12" })).toMatchObject({ fresh: 0 });
});

test("one weak sighting is dropped with its photo, and photos without a hole are not kept", async () => {
  const p = await signUp();
  await drive(p, [{ ahead: 5, right: 0, score: 0.35 }]);
  expect(holes(p)).toEqual([]);
  expect(db().prepare("select count(*) n from file where workspace_id = ?").get(p.ws)).toEqual({ n: 0 });
});

test("the same drive and photo sent twice are stored once", async () => {
  const p = await signUp(), id = crypto.randomUUID();
  const one = await p.ok("POST", "/api/drives", { client_id: id, source: "phone", at: Date.parse("2026-04-02T16:00:00Z") }), two = await p.ok("POST", "/api/drives", { client_id: id, source: "phone", at: Date.parse("2026-04-02T16:00:00Z") });
  expect(two.drive.id).toBe(one.drive.id);
  const send = () => { const f = new FormData(); f.set("photo", new File([jpg], "p.jpg")); f.set("client_id", "a"); f.set("t", String(T)); f.set("lat", "42.1"); f.set("lon", "-75.9"); f.set("heading", "0"); return p.ok("POST", `/api/drives/${one.drive.id}/shots`, f); };
  const ids = await Promise.all([send(), send(), send()]);
  expect(new Set(ids.map((x) => x.id)).size).toBe(1);
  expect(db().prepare("select count(*) n from file where workspace_id = ?").get(p.ws)).toEqual({ n: 1 });
});

test("without a direction a hole is put where the phone was", async () => {
  const p = await signUp();
  await drive(p, [{ ahead: 30, right: 3 }], { heading: null });
  expect(holes(p).every((h) => Math.abs(h.lon - START.lon) < 1e-6)).toBe(true);
});

test("deleting a drive takes its photos and the holes nobody checked, and leaves the kept ones", async () => {
  const p = await signUp(), d = await drive(p, [{ ahead: 30, right: 1 }, { ahead: 60, right: 1 }]);
  await state(p, holes(p)[0].id, "open");
  await p.ok("DELETE", `/api/drives/${d.id}`);
  expect(holes(p).map((h) => h.state)).toEqual(["open"]);
  expect(db().prepare("select count(*) n from shot where workspace_id = ?").get(p.ws)).toEqual({ n: 0 });
  expect((db().prepare("select count(*) n from file where workspace_id = ?").get(p.ws) as { n: number }).n).toBe(0);
});

test("deleting a drive whose photos were not read yet takes those too", async () => {
  const p = await signUp(), { drive: d } = await p.ok("POST", "/api/drives", { client_id: "drive-one", source: "phone", at: Date.parse("2026-04-02T16:00:00Z") }), f = new FormData();
  for (const [k, v] of Object.entries({ client_id: "a", t: String(T), lat: "42.1", lon: "-75.9", heading: "0" })) f.set(k, v);
  f.set("photo", new File([jpg], "p.jpg"));
  await p.ok("POST", `/api/drives/${d.id}/shots`, f);
  await p.ok("DELETE", `/api/drives/${d.id}`);
  expect(db().prepare("select count(*) n from file where workspace_id = ?").get(p.ws)).toEqual({ n: 0 });
});

test("a deleted photo is gone, and the hole stays", async () => {
  const p = await signUp();
  await drive(p, [{ ahead: 30, right: 1 }]);
  const s = db().prepare("select id, file_id from shot where workspace_id = ? and file_id is not null").all(p.ws) as Pick<ShotRow, "id" | "file_id">[];
  await p.ok("DELETE", `/api/photos/${s[0].id}`);
  expect((await p.get(`/api/files/${s[0].file_id}`)).status).toBe(404);
  expect(holes(p)).toHaveLength(1);
});

test("what the crew typed gives the cost, and what they left out uses the town's usual numbers", async () => {
  const p = await signUp();
  await p.ok("PATCH", "/api/town", { people: 2, hourly: 30, bag_cost: 12 });
  const a = await hole(p, "a", { width_in: 18 }), b = await hole(p, "b", { width_in: 18 }), on = new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10);
  await p.ok("POST", `/api/holes/${a.id}/patch`, { on, minutes: 30, bags: 3, depth_in: 2.5 });
  await p.ok("POST", `/api/holes/${b.id}/patch`, { on });
  // 2 people x $30 x half an hour + 3 bags x $12, then the usual 15 minutes and 2 bags of a medium hole.
  expect(holes(p).map((h) => [h.cost, h.depth_mm])).toEqual([[66, 64], [39, null]]);
  const none = await p.post(`/api/holes/${a.id}/patch`, { on });
  expect(none.status).toBe(409);
});

test("two entries that are one hole are joined, and the older number stays", async () => {
  const p = await signUp(), a = await hole(p, "first", { source: "call" }), b = await hole(p, "second", { source: "call", width_in: 20 });
  await p.ok("PATCH", `/api/holes/${b.id}`, { same_as: a.id });
  expect(holes(p)).toMatchObject([{ number: 1, calls: 2, note: "first. second" }]);
  expect(holes(p)[0].width_m).toBeCloseTo(0.508, 3);
});

test("a run can be put in another order or shortened, and closes itself when all is patched", async () => {
  const p = await signUp(), a = await hole(p, "a"), b = await hole(p, "b", { lat: 42.12 }), c = await hole(p, "c", { lat: 42.11 }), on = new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10);
  const { run } = await p.ok("POST", "/api/runs", { name: "R", day: on, holes: [a.id, b.id, c.id] }), stops = () => JSON.parse(scoped(p.ws).get<RunRow>("run", run.id).stops);
  expect(stops()).toEqual([a.id, c.id, b.id]);
  await p.ok("PATCH", `/api/runs/${run.id}`, { stops: [b.id, a.id] });
  expect(stops()).toEqual([b.id, a.id]);
  expect((await p.call("PATCH", `/api/runs/${run.id}`, { stops: [c.id] })).status).toBe(409);
  for (const h of [a, b]) await p.ok("POST", `/api/holes/${h.id}/patch`, { on });
  expect(scoped(p.ws).get<RunRow>("run", run.id).state).toBe("done");
});

test("the screen, the PDF and the spreadsheet of a year agree", async () => {
  const { getDocument } = await import("pdfjs-dist/legacy/build/pdf.mjs");
  const text = async (b: ArrayBuffer) => { const d = await getDocument({ data: new Uint8Array(b), verbosity: 0 }).promise; let s = ""; for (let i = 1; i <= d.numPages; i++) s += (await (await d.getPage(i)).getTextContent()).items.map((x) => ("str" in x ? x.str : "")).join(" "); return s.replace(/\s+/g, " "); };
  const p = await signUp("Town of Example");
  await p.ok("PATCH", "/api/town", { people: 3, hourly: 40, bag_cost: 15 });
  const on = new Date(Date.now() - 5 * 3600_000).toISOString().slice(0, 10), year = +on.slice(0, 4);
  const a = await hole(p, "By the = school", { width_in: 30 }); await hole(p, "=2+2", { width_in: 8 });
  await p.ok("POST", `/api/holes/${a.id}/patch`, { on, minutes: 60, bags: 6 });
  const y = yearFor(p.ws, year);
  expect(y).toMatchObject({ found: 2, patched: 1, cost: 210, open: 1, openCost: 35 });
  const pdf = await text(await (await p.get(`/api/year?year=${year}`)).arrayBuffer());
  expect(pdf).toMatch(/2 found/); expect(pdf).toContain("$210"); expect(pdf).toContain("$35");
  const zip = unzipSync(new Uint8Array(await (await p.get(`/api/year?year=${year}&as=xlsx`)).arrayBuffer())), sheets = Object.entries(zip).filter(([k]) => k.includes("worksheets/")).map(([, v]) => strFromU8(v)).join("");
  expect(sheets).toContain("<v>210</v>"); expect(sheets).toContain("=2+2"); expect(sheets).not.toContain("<f>");
  const h = await hole(p, "Stop one", { width_in: 14, depth_in: 1.5 }), { run } = await p.ok("POST", "/api/runs", { name: "Tuesday patches", day: on, holes: [h.id] });
  const paper = await text(await (await p.get(`/api/runs/${run.id}/paper`)).arrayBuffer());
  for (const s of ["Tuesday patches", "Hole 3", "14 in across", "1.5 in deep, moderate severity", "Stop one", "42.10000, -75.90000"]) expect(paper).toContain(s);
});

/** The photos a person goes through, in the order of the drive. */
const photos = (p: Person, d: string) => db().prepare("select id, file_id, lat from shot where drive_id = ? and workspace_id = ? and file_id is not null order by t").all(d, p.ws) as { id: string; file_id: string; lat: number }[];
const files = (p: Person) => (db().prepare("select count(*) n from file where workspace_id = ?").get(p.ws) as { n: number }).n;
const MARK = { x: 0.48, y: 0.5, w: 0.05, h: 0.05 };

test.each(["suggests", "off"] as const)("finder on %s: a person goes through the photos, and what they mark is on the list under their name", async (mode) => {
  may.now = mode;
  const p = await signUp(), d = await drive(p, [{ ahead: 30, right: 1 }]);
  expect(d.state).toBe("look");
  expect(holes(p), "nothing is a hole before a person said so").toEqual([]);
  const all = photos(p, d.id);
  expect(all.length).toBeGreaterThan(4);
  expect(files(p)).toBe(all.length);
  const look = (x: object) => p.post(`/api/drives/${d.id}/look`, x);
  expect((await look({ done: true })).status, "not before every photo was looked at").toBe(409);
  await p.ok("PUT", `/api/photos/${all[2].id}/marks`, { marks: [MARK] });
  await p.ok("PUT", `/api/photos/${all[2].id}/marks`, { marks: [MARK, { ...MARK, x: 0.1 }] });
  await p.ok("PUT", `/api/photos/${all[2].id}/marks`, { marks: [MARK] });
  expect((await look({ photos: all.map((x) => x.id), done: true })).status).toBe(200);
  expect(holes(p)).toMatchObject([{ state: "open", kept_name: p.email.split("@")[0], width_by: "photo" }]);
  expect(holes(p)[0].lat).toBeGreaterThan(all[2].lat);
  expect(photos(p, d.id).map((x) => x.id), "only the photo with the hole is left").toEqual([all[2].id]);
  expect(files(p)).toBe(1);
  expect((await look({ done: true })).status, "once only").toBe(409);
  expect((await p.call("PUT", `/api/photos/${all[2].id}/marks`, { marks: [] })).status).toBe(409);
});

test("a person's marks: the same hole on the next drive stays one, and a hole thrown out earlier can come back", async () => {
  may.now = "off";
  const p = await signUp();
  const go = async (day: string) => { const d = await drive(p, [], { day }), all = photos(p, d.id); await p.ok("PUT", `/api/photos/${all[1].id}/marks`, { marks: [MARK] }); return (await p.ok("POST", `/api/drives/${d.id}/look`, { photos: all.map((x) => x.id), done: true })).drive; };
  expect(await go("2026-04-02")).toMatchObject({ seen: 1, fresh: 1 });
  expect(await go("2026-04-09")).toMatchObject({ seen: 1, fresh: 0 });
  await state(p, holes(p)[0].id, "no");
  expect(await go("2026-04-16")).toMatchObject({ seen: 1, fresh: 1 });
  expect(holes(p).map((h) => h.state)).toEqual(["no", "open"]);
});

test("a drive nobody marked anything on leaves no photo, and a deleted photo takes its marks along", async () => {
  may.now = "off";
  const p = await signUp(), d = await drive(p, []), all = photos(p, d.id);
  await p.ok("PUT", `/api/photos/${all[0].id}/marks`, { marks: [MARK] });
  await p.ok("DELETE", `/api/photos/${all[0].id}`);
  await p.ok("POST", `/api/drives/${d.id}/look`, { photos: all.map((x) => x.id), done: true });
  expect(holes(p)).toEqual([]); expect(files(p)).toBe(0);
});

test("a mark at the horizon or outside the photo", async () => {
  may.now = "off";
  const p = await signUp(), d = await drive(p, []), all = photos(p, d.id), put = (marks: object[]) => p.call("PUT", `/api/photos/${all[0].id}/marks`, { marks });
  expect((await put([{ x: 0.98, y: 0.5, w: 0.05, h: 0.05 }])).status).toBe(400);
  expect((await put([{ x: 0.4, y: 0, w: 0.05, h: 0.01 }])).status).toBe(200);
  await p.ok("POST", `/api/drives/${d.id}/look`, { photos: all.map((x) => x.id), done: true });
  expect(holes(p), "a hole a person marked is never dropped").toHaveLength(1);
});
