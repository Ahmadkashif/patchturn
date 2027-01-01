import { expect, test } from "vitest";
import { db } from "@/server/db";
import { openShare } from "@/server/share";
import { Browser, type Person, signUp } from "./helpers";
import { hole, run } from "./isolation-cases";

const tokenIn = (url: string) => url.split("/s/")[1];
async function shared() {
  const p = await signUp(), r = await run(p), stop = JSON.parse(r.stops)[0] as string;
  const ask = (what: string, extra = {}) => p.ok("POST", "/api/shares", { kind: "run", id: r.id, do: what, ...extra });
  const token = tokenIn((await ask("make")).link.url);
  return { p, note: r, ask, token, stop };
}
const DAY = new Date(Date.now() - 86400_000).toISOString().slice(0, 10);
const patch = (token: string, hole: string, more = {}, b = new Browser()) => b.post(`/api/shared/${token}`, { hole, who: "Sam", on: DAY, minutes: 20, bags: 2, depth_in: 2.5, ...more });
/** A link that works says "not on this run" for a made-up hole. One that doesn't says the link is gone. */
const answer = async (token: string, _ = "", b = new Browser()) => { const r = await patch(token, "no-such-hole", {}, b), x = await r.json(); return { status: r.status === 404 && x.code !== "link_gone" ? 200 : r.status }; };
const title = (token: string) => openShare<{ name: string }>(token, "run", "10.9.9.9").row.name;

test("the crew marks a hole on its own run patched, and no other hole", async () => {
  const { p, token, stop } = await shared(), other = await hole(p, "Private");
  expect(token).toMatch(/^[\w-]{22}$/);
  db().prepare("update hole set found_on = '2026-01-05' where workspace_id = ?").run(p.ws);
  expect((await patch(token, other.id)).status).toBe(404);
  expect((await patch(token, stop, { who: " " })).status).toBe(400);
  expect((await patch(token, stop)).status).toBe(200);
  expect((await patch(token, stop)).status).toBe(409);
  const rows = db().prepare("select state, patched_name, depth_mm, bags from hole where workspace_id = ? order by number").all(p.ws);
  expect(rows).toEqual([{ state: "patched", patched_name: "Sam", depth_mm: 64, bags: 2 }, { state: "open", patched_name: null, depth_mm: null, bags: null }]);
  expect(db().prepare("select user_name from audit where workspace_id = ? and action = 'hole.patched'").get(p.ws)).toEqual({ user_name: "Sam (by link)" });
  expect((await new Browser().get(`/api/shared/${token}?photo=${other.id}`)).status).toBe(404);
});

test("a member can see the same link again, though the database can't show it", async () => {
  const { ask, token } = await shared();
  expect(tokenIn((await ask("make")).link.url)).toBe(token);
  for (const t of ["share", "audit", "outbox"]) expect(JSON.stringify(db().prepare(`select * from ${t}`).all())).not.toContain(token);
});

test("switching off, renewing and ending all kill the old address", async () => {
  const { ask, token } = await shared();
  const second = tokenIn((await ask("renew")).link.url);
  expect(second).not.toBe(token);
  expect([(await answer(token)).status, (await answer(second)).status]).toEqual([404, 200]);
  expect((await ask("stop")).link).toBeNull();
  expect((await answer(second)).status).toBe(404);
  const third = tokenIn((await ask("make")).link.url);
  expect([token, second]).not.toContain(third);
  db().prepare("update share set expires_at = '2020-01-01'").run();
  expect((await answer(third)).status).toBe(404);
  expect(() => title(third)).toThrow("does not work any more");
});

test("extending keeps the address", async () => {
  const { ask, token } = await shared();
  const { link } = await ask("extend", { days: 400 });
  expect(tokenIn(link.url)).toBe(token);
  expect(new Date(link.expiresAt).getTime()).toBeGreaterThan(Date.now() + 399 * 86400_000);
});

test("a link stops when its record or workspace is deleted", async () => {
  const { p, note, token } = await shared();
  await p.ok("DELETE", `/api/runs/${note.id}`);
  expect((await answer(token)).status).toBe(404);
  const other = await shared();
  await other.p.ok("POST", "/api/auth/organization/delete", { organizationId: other.p.ws });
  expect((await answer(other.token)).status).toBe(404);
});

test("nobody can make, stop or see a link to another workspace's record", async () => {
  const { note, token } = await shared();
  const b: Person = await signUp();
  for (const what of ["make", "renew", "extend", "stop"]) expect([what, (await b.post("/api/shares", { kind: "run", id: note.id, do: what })).status]).toEqual([what, 404]);
  expect((await answer(token)).status).toBe(200);
});

test("only listed tables can be shared, and a link opens only its own kind", async () => {
  const { p, token } = await shared();
  for (const kind of ["file", "user", "audit"]) expect((await p.post("/api/shares", { kind, id: "x", do: "make" })).status).toBe(400);
  expect(() => openShare(token, "file", "10.9.9.8")).toThrow("does not work any more");
});

test("after the secret changes, old links work until a member asks for the link again", async () => {
  const { ask, token } = await shared();
  process.env.AUTH_SECRET = "another secret that is long enough to use";
  try {
    expect(title(token)).toBe("SECRET-A run");
    const now = tokenIn((await ask("make")).link.url);
    expect(now).not.toBe(token);
    expect(title(now)).toBe("SECRET-A run");
    expect(() => title(token)).toThrow();
  } finally { delete process.env.AUTH_SECRET; }
});

test("answers are limited by link, guesses by address, and other sites can't answer", async () => {
  const { token } = await shared();
  const evil = new Browser();
  evil.origin = "https://evil.example.com";
  expect((await answer(token, "OK", evil)).status).toBe(403);
  const byLink: number[] = [];
  for (let i = 0; i < 31; i++) byLink.push((await answer(token)).status);
  expect([byLink[0], byLink.at(-1)]).toEqual([200, 429]);
  const one = new Browser();
  const guesses: number[] = [];
  for (let i = 0; i < 121; i++) guesses.push((await answer("A".repeat(22), "OK", one)).status);
  expect([guesses[0], guesses.at(-1)]).toEqual([404, 429]);
});
