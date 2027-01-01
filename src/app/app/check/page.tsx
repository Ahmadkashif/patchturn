import type { Metadata } from "next";
import Link from "next/link";
import { CheckOne } from "@/client/check-one";
import { metres } from "@/engine/geo";
import { holesOf, photosOf, roadsOf, sightingsOf } from "@/product/town";
import { date, plural } from "@/client/say";
import { toLook } from "@/product/drives";
import type { DriveRow, HoleRow } from "@/product/types";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "What needs a look" };

export default async function Page() {
  const ws = await pageWorkspace(), all = holesOf(ws.data, "check"), h = all[0], drives = ws.data.list<DriveRow>("drive", { where: { state: "look" }, order: "day" });
  const look = drives.map((d) => { const left = toLook(ws, d.id).filter((p) => !p.looked).length; return <section key={d.id} className="panel row split" style={{ marginBottom: "1rem", maxWidth: "none" }} aria-label={`Drive of ${date(d.day)}`}><p style={{ margin: 0 }}><b>Drive of {date(d.day)}</b> by {d.driver}. {left ? `${plural(left, "photo")} to go through.` : "Every photo has been looked at."}</p><Link className="btn go" href={`/app/drives/${d.id}/look`}>{left ? "Mark the holes" : "Finish"}</Link></section>; });
  if (!h) return <><h1>What needs a look</h1>{look}{!look.length && <div className="panel"><p>Nothing waits to be checked.</p><p style={{ margin: 0 }}><Link href="/app">Go to the patch list</Link></p></div>}</>;
  const maybe = h.maybe_of ? ws.data.find<HoleRow>("hole", h.maybe_of) : undefined, back = h.came_from ? ws.data.find<HoleRow>("hole", h.came_from) : undefined;
  const road = roadsOf(ws.data).find((r) => r.id === h.road_id)?.name ?? null;
  return <><h1>What needs a look</h1>{look}<CheckOne key={h.id} left={all.length} h={{ id: h.id, number: h.number, road, found_on: h.found_on, times: h.times, width_m: h.width_m, score: h.score, seen: sightingsOf(ws.id, h.id).slice(0, 5), maybe: maybe ? { id: maybe.id, number: maybe.number, state: maybe.state, metres: metres(h, maybe), seen: photosOf(ws.id, maybe.id).get(maybe.id) ?? null } : null, back: back ? { number: back.number, patched_on: back.patched_on } : null }} /></>;
}
