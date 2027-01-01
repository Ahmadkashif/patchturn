import type { Metadata } from "next";
import Link from "next/link";
import { type ListRow, PatchList } from "@/client/patch-list";
import { plural, usd } from "@/client/say";
import { db } from "@/server/db";
import { holesOf, patchList, photosOf, roadsOf, townOf } from "@/product/town";
import type { RunRow } from "@/product/types";
import { pageWorkspace } from "@/server/page";
import { today } from "@/server/zone";

export const metadata: Metadata = { title: "Patch list" };

export default async function Page() {
  const ws = await pageWorkspace(), list = patchList(ws), town = townOf(ws.data), roads = roadsOf(ws.data), photos = photosOf(ws.id), check = holesOf(ws.data, "check").length;
  const look = (db().prepare("select count(*) n from drive where workspace_id = ? and state = 'look'").get(ws.id) as { n: number }).n;
  const runs = new Map(ws.data.list<RunRow>("run", { where: { state: "open" } }).flatMap((r) => (JSON.parse(r.stops) as string[]).map((s) => [s, { id: r.id, name: r.name }] as const)));
  const drives = (db().prepare("select count(*) n from drive where workspace_id = ?").get(ws.id) as { n: number }).n;
  const rows: ListRow[] = list.map((h) => { const s = photos.get(h.id); return { id: h.id, number: h.number, road: h.road, lat: h.lat, lon: h.lon, rank: h.rank, points: h.points, why: h.why, width_m: h.width_m, width_by: h.width_by, depth_mm: h.depth_mm, pinned: h.pinned, found_on: h.found_on, note: h.note, run: runs.get(h.id) ?? null, seen: s ? { file_id: s.file_id, x: s.x, y: s.y, w: s.w, h: s.h, pw: s.pw, ph: s.ph } : null }; });
  const first = !roads.length || !town.hourly || !drives;
  return (
    <>
      <div className="row split" style={{ marginBottom: "1rem" }}>
        <div><h1 style={{ marginBottom: ".2em" }}>{rows.length ? `${plural(rows.length, "hole")} to patch, first one first` : "Patch list"}</h1>{rows.length > 0 && <p style={{ margin: 0 }}>About {usd(list.reduce((n, h) => n + h.estimate, 0))} to patch them all{town.hourly ? "" : ", counted without wages until you set your rates"}.</p>}</div>
        <div className="row"><Link className="btn go" href="/app/drives/new">Start a drive</Link><Link className="btn" href="/app/holes/new">Add a hole</Link></div>
      </div>
      {check > 0 && <p className="panel" style={{ maxWidth: "none", marginBottom: "1rem" }}><Link href="/app/check"><b>{plural(check, "hole")} {check === 1 ? "waits" : "wait"} for you to check.</b></Link> They come on this list when you keep them.</p>}
      {look > 0 && <p className="panel" style={{ maxWidth: "none", marginBottom: "1rem" }}><Link href="/app/check"><b>The photos of {plural(look, "drive")} wait for you to mark the holes.</b></Link></p>}
      {first && <section className="panel" aria-labelledby="st" style={{ marginBottom: "1rem" }}><h2 id="st">Getting started</h2><ol>
        <li>{town.hourly ? <span className="done">Done:</span> : null} <Link href="/app/town">Set your crew&apos;s rate and where the yard is</Link></li>
        <li>{roads.length ? <span className="done">Done:</span> : null} <Link href="/app/roads">Add your roads</Link>. You can skip this. Then holes have a place on the map but no road name.</li>
        <li>{drives ? <span className="done">Done:</span> : null} <Link href="/app/drives/new">Drive your normal route with a phone</Link>, or add a video or photos</li></ol></section>}
      {rows.length ? <PatchList rows={rows} roads={roads} yard={town.yard} today={today(ws)} /> : !first && <p className="panel">Nothing waits for a patch.</p>}
    </>
  );
}
