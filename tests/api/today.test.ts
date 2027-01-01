import { afterEach, expect, test, vi } from "vitest";
import { db } from "@/server/db";
import { scoped } from "@/server/scoped";
import { momentOf, timeOf } from "@/product/clock";
import type { DriveRow, HoleRow } from "@/product/types";
import { Browser, type Person, signUp } from "./helpers";
import { hole, run } from "./isolation-cases";

vi.mock("@/product/reader", () => ({ wake: async () => {} }));
afterEach(() => { vi.useRealTimers(); });
const clock = (now: string) => vi.useFakeTimers({ toFake: ["Date"], now: new Date(now) });
const add = (day: string, n: number) => new Date(Date.parse(day) + n * 86400_000).toISOString().slice(0, 10);
const at = async (zone: string, now: string) => { clock(now); const p = await signUp(); await p.ok("PUT", "/api/workspace/zone", { zone }); return p; };
const row = (p: Person, id: string) => scoped(p.ws).get<HoleRow>("hole", id);
const drive = async (p: Person, when: number) => (await p.ok<{ drive: DriveRow }>("POST", "/api/drives", { client_id: crypto.randomUUID(), source: "phone", at: when })).drive;

// In the first two the day in UTC is one ahead, and in the last one it is one behind.
test.each([["America/New_York", "2027-01-15T01:00:00Z", "2027-01-14"], ["America/Los_Angeles", "2027-01-15T01:00:00Z", "2027-01-14"], ["Asia/Tokyo", "2027-01-14T20:00:00Z", "2027-01-15"]])("%s: holes, patches, drives and the crew's link go by the day there", async (zone, now, day) => {
  const p = await at(zone, now), h = await hole(p), patch = (on: string) => p.call("POST", `/api/holes/${h.id}/patch`, { on });
  expect(row(p, h.id).found_on).toBe(day);
  expect((await patch(add(day, 1))).status).toBe(400);
  expect((await patch(day)).status).toBe(200);
  expect((await drive(p, Date.now())).day).toBe(day);
  expect((await drive(p, Date.now() + 3 * 86400_000)).day, "a phone whose clock runs ahead keeps its drive").toBe(day);
  // The crew sends no day.
  const r = await run(p), stop = JSON.parse(r.stops)[0] as string, { link } = await p.ok("POST", "/api/shares", { kind: "run", id: r.id, do: "make" }), crew = `/api/shared/${link.url.split("/s/")[1]}`;
  expect((await new Browser().post(crew, { hole: stop, who: "Sam", on: add(day, 1) })).status).toBe(400);
  expect((await new Browser().post(crew, { hole: stop, who: "Sam" })).status).toBe(200);
  expect(row(p, stop).patched_on).toBe(day);
});

test("on the last evening of the year, the year is still the old one", async () => {
  const p = await at("America/New_York", "2027-01-01T02:00:00Z");
  expect((await p.get("/api/year?year=2026&as=xlsx")).status).toBe(200);
  expect((await p.get("/api/year?year=2027&as=xlsx")).status).toBe(400);
  expect((await p.get("/api/year?as=xlsx")).headers.get("content-disposition")).toContain("2026");
});

test("a new zone doesn't move a day that is already saved", async () => {
  const p = await signUp(), h = await hole(p); await p.ok("POST", `/api/holes/${h.id}/patch`, {}); await drive(p, Date.parse("2026-04-02T01:00:00Z"));
  const saved = () => ["hole", "drive"].map((t) => db().prepare(`select * from "${t}" where workspace_id = ?`).all(p.ws)), before = saved();
  for (const zone of ["Pacific/Honolulu", "Pacific/Auckland"]) { await p.ok("PUT", "/api/workspace/zone", { zone }); expect(saved()).toEqual(before); }
});

test("a hole added before the zone was moved west can still be patched the same evening", async () => {
  const p = await at("Asia/Tokyo", "2027-01-14T20:00:00Z"), h = await hole(p); await p.ok("PUT", "/api/workspace/zone", { zone: "America/Chicago" });
  expect((await p.call("POST", `/api/holes/${h.id}/patch`, { on: "2027-01-13" })).status).toBe(400);
  expect((await p.call("POST", `/api/holes/${h.id}/patch`, { on: "2027-01-14" })).status).toBe(200);
});

test("times are shown as the town's clock shows them", async () => {
  const p = await signUp(), ws = { id: p.ws }; await p.ok("PUT", "/api/workspace/zone", { zone: "America/Chicago" });
  expect(timeOf(ws, "2027-01-15T01:05:00Z").replace(/\s/g, " ")).toBe("Jan 14, 2027, 7:05 PM");
  for (const [day, hour, utc] of [["2026-07-01", 9, "2026-07-01T14:00:00.000Z"], ["2026-12-01", 9, "2026-12-01T15:00:00.000Z"], ["2026-03-08", 9, "2026-03-08T14:00:00.000Z"]] as const) expect(new Date(momentOf(ws, day, hour)).toISOString()).toBe(utc);
});
