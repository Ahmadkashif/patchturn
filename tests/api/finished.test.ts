import { expect, test, vi } from "vitest";
import { unzipSync, strFromU8 } from "fflate";
import { db } from "@/server/db";
import { saveFile } from "@/server/files";
import { scoped } from "@/server/scoped";
import type { HoleRow, RunRow } from "@/product/types";
import { patchesBefore, runsBefore } from "@/product/finished";
import { yearFor } from "@/product/town";
import { hole, png, roads } from "./isolation-cases";
import { join, type Person, signUp } from "./helpers";

vi.mock("@/product/reader", () => ({ wake: async () => {} }));
const town = async () => { const owner = await signUp(); return { owner, member: await join(owner) }; };
const one = (p: Person, id: string) => scoped(p.ws).get<HoleRow>("hole", id);
const patch = (p: Person, id: string, more = {}) => p.ok("POST", `/api/holes/${id}/patch`, { minutes: 20, bags: 2, ...more });
/** A drive with one kept photo that shows this hole. */
async function seen(p: Person, holeId: string) {
  const { drive } = await p.ok("POST", "/api/drives", { client_id: crypto.randomUUID(), source: "photos", at: Date.parse("2026-04-01T16:00:00Z") }), f = await saveFile(p.ws, null, { name: "road.png", bytes: png }), data = scoped(p.ws);
  const shot = data.insert<{ id: string }>("shot", { drive_id: drive.id, client_id: "a", t: 1, lat: 42.1, lon: -75.9, state: "read", file_id: f.id, w: 1, h: 1, top: 0 });
  data.insert("sighting", { shot_id: shot.id, drive_id: drive.id, hole_id: holeId, x: 0, y: 0, w: 1, h: 1, score: 1, by: "person" });
  return { drive: drive.id as string, shot: shot.id };
}

test("anyone can delete a hole nobody patched, and only an owner one that was patched, with its photos and its drive", async () => {
  const { owner, member } = await town(), a = await hole(member, "a"), b = await hole(member, "b"), { drive, shot } = await seen(member, b.id);
  expect((await member.call("DELETE", `/api/holes/${a.id}`)).status).toBe(200);
  await patch(member, b.id);
  expect(one(owner, b.id).finished_at).toBeTruthy();
  for (const at of [`/api/holes/${b.id}`, `/api/photos/${shot}`, `/api/drives/${drive}`]) {
    const r = await member.call("DELETE", at);
    expect([at, r.status]).toEqual([at, 403]);
    expect((await r.json()).error).toContain(`Ask ${owner.email.split("@")[0]}.`);
  }
  // Putting it back on the list doesn't open a way around it.
  await member.ok("PATCH", `/api/holes/${b.id}`, { state: "open" });
  expect((await member.call("DELETE", `/api/holes/${b.id}`)).status).toBe(403);
  const first = await hole(member, "c"); db().prepare("update hole set number = 0 where id = ?").run(first.id);
  expect((await member.call("PATCH", `/api/holes/${b.id}`, { same_as: first.id })).status, "joining it into another would delete it too").toBe(403);
  for (const at of [`/api/photos/${shot}`, `/api/drives/${drive}`, `/api/holes/${b.id}`]) expect([at, (await owner.call("DELETE", at)).status]).toEqual([at, 200]);
});

test("a patch that is changed or taken back leaves what it said before, once for each change", async () => {
  const { owner, member } = await town(), h = await hole(member, "by the diner", { width_in: 18 });
  await patch(member, h.id);
  await member.ok("PATCH", `/api/holes/${h.id}`, { call: true });
  expect(patchesBefore(scoped(owner.ws), h.id)).toEqual([]);
  await member.ok("PATCH", `/api/holes/${h.id}`, { width_in: 30 });
  await member.ok("PATCH", `/api/holes/${h.id}`, { state: "open" });
  await patch(owner, h.id, { bags: 5 });
  const old = patchesBefore(scoped(owner.ws), h.id);
  expect(old.map((b) => [Math.round(b.width_m! / 0.0254), b.bags, b.minutes]).sort()).toEqual([[18, 2, 20], [30, 2, 20]]);
  expect(old.every((b) => b.patched_name === member.email.split("@")[0] && b.changed_name === member.email.split("@")[0])).toBe(true);
  const zip = unzipSync(new Uint8Array(await (await owner.get("/api/workspace/export")).arrayBuffer()));
  expect(Object.keys(zip).some((n) => n.includes("patch_before") || strFromU8(zip[n]).includes("patch_before")), Object.keys(zip).join()).toBe(true);
});

test("a run can be deleted by a member until it is closed or a link to it was made", async () => {
  const { owner, member } = await town(), make = async (name: string) => (await member.ok("POST", "/api/runs", { name, day: "2026-04-06", holes: [(await hole(member, name)).id] })).run as RunRow, del = async (p: Person, r: RunRow) => (await p.call("DELETE", `/api/runs/${r.id}`)).status;
  expect(await del(member, await make("draft"))).toBe(200);
  const closed = await make("closed"), given = await make("given");
  await member.ok("PATCH", `/api/runs/${closed.id}`, { state: "done" }); await member.ok("PATCH", `/api/runs/${closed.id}`, { state: "open" });
  await member.ok("POST", "/api/shares", { kind: "run", id: given.id, do: "make" }); await member.ok("POST", "/api/shares", { kind: "run", id: given.id, do: "stop" });
  for (const r of [closed, given]) expect([r.name, await del(member, r)]).toEqual([r.name, 403]);
  await member.ok("PATCH", `/api/runs/${given.id}`, { name: "given again", holes: [(await hole(member, "late")).id] });
  expect(runsBefore(scoped(owner.ws), given.id)).toMatchObject([{ name: "given", day: "2026-04-06", stops: expect.stringMatching(/^\[\d+\]$/) }]);
  for (const r of [closed, given]) expect([r.name, await del(owner, r)]).toEqual([r.name, 200]);
});

test("a patched hole keeps its road's name when the road is taken off the map", async () => {
  const p = await signUp(); await p.ok("POST", "/api/roads", roads);
  const h = await hole(p), day = new Date().getFullYear();
  await patch(p, h.id); await p.ok("DELETE", "/api/roads");
  expect(one(p, h.id)).toMatchObject({ road_id: null, patched_road: "SECRET-A Road" });
  expect([yearFor(p.ws, day), yearFor(p.ws, day - 1)].flatMap((y) => y.roads.map((r) => r.road))).toContain("SECRET-A Road");
});
