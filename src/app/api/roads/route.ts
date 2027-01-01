import { z } from "zod";
import { MILE, placeOnRoads, townOf } from "@/product/town";
import { type RoadIn, readRoads } from "@/engine/roads";
import { api, form } from "@/server/api";
import { db } from "@/server/db";
import { Oops } from "@/server/errors";
import { standing } from "@/server/plans";
import type { RoadRow } from "@/product/types";

/** Reads a road map file. Roads we already have keep the kind the town gave them. */
export const POST = api(async ({ ws, req }) => {
  const f = await form(req), file = f.get("file"), miles = z.preprocess((v) => (v === "" || v === null ? null : Number(v)), z.number().min(0.5).max(60).nullable()).parse(f.get("miles")), { yard } = townOf(ws.data);
  if (!(file instanceof File) || !file.size) throw new Oops(400, "Choose a road map file.");
  if (miles !== null && !yard) throw new Oops(400, "Set where your yard is first. Then we can keep only the roads near it.");
  let roads: RoadIn[];
  try { roads = readRoads(new Uint8Array(await file.arrayBuffer()), miles === null ? undefined : { place: yard!, metres: miles * MILE }); } catch (e) { throw new Oops(400, e instanceof RangeError || (e as Error).name === "TypeError" ? "This file is damaged. Download it again." : (e as Error).message); }
  const old = new Map(ws.data.list<RoadRow>("road", { limit: 20_000 }).map((r) => [r.name, r])), total = [...roads, ...[...old.values()].filter((r) => !roads.some((n) => n.name === r.name))].reduce((n, r) => n + r.metres, 0) / MILE, { plan } = standing(ws.id);
  if (total > plan.limits.miles) throw new Oops(402, `That makes ${Math.round(total)} miles of road. Your ${plan.name} plan covers ${plan.limits.miles}. Keep only the roads near your yard, or choose a bigger plan.`, "plan_limit");
  db().transaction(() => {
    for (const r of roads) { const o = old.get(r.name); if (o) ws.data.update("road", o.id, { lines: r.lines, metres: r.metres }); else ws.data.insert("road", r); }
  })();
  placeOnRoads(ws.data);
  ws.record("roads.added", file.name.slice(0, 100), undefined, `${roads.length} roads`);
  return { roads: roads.length, miles: Math.round(roads.reduce((n, r) => n + r.metres, 0) / MILE * 10) / 10 };
});
/** Takes all roads out, to start again with another file. */
export const DELETE = api(({ ws }) => { const n = db().prepare("delete from road where workspace_id = ?").run(ws.id).changes; ws.record("roads.deleted", undefined, undefined, `${n} roads`); });
