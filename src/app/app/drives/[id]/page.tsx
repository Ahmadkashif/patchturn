import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { RoadMap } from "@/client/map";
import { Painted } from "@/client/photo";
import { across, date, plural } from "@/client/say";
import { StillReading } from "@/client/still-reading";
import { counts, finish, toLook } from "@/product/drives";
import { wake } from "@/product/reader";
import { db } from "@/server/db";
import { askOwner, canDelete, photoFinished } from "@/product/finished";
import { roadsOf, sightingsOf } from "@/product/town";
import type { DriveRow, HoleRow } from "@/product/types";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "One drive" };
const STATE = { check: "waits to be checked", open: "on the list", patched: "patched", no: "thrown out" };
export default async function Page({ params }: PageProps<"/app/drives/[id]">) {
  const { id } = await params, ws = await pageWorkspace();
  finish(id);
  const d = ws.data.find<DriveRow>("drive", id);
  if (!d) notFound();
  const c = counts(id), roads = roadsOf(ws.data), names = new Map(roads.map((r) => [r.id, r.name])), blurred = (db().prepare("select coalesce(sum(blurred), 0) n from shot where drive_id = ? and file_id is not null").get(id) as { n: number }).n;
  if (d.state === "open" || d.state === "reading") void wake();
  const look = d.state === "look" ? toLook(ws, id) : [], left = look.filter((p) => !p.looked).length;
  const holes = db().prepare("select distinct h.* from hole h join sighting s on s.hole_id = h.id where s.drive_id = ? and h.workspace_id = ? order by h.number").all(id, ws.id) as HoleRow[], check = holes.filter((h) => h.state === "check").length;
  const track = (JSON.parse(d.track) as [number, number, number][]).map(([lat, lon]) => ({ lat, lon }));
  return (
    <>
      <h1>Drive of {date(d.day, true)}</h1>
      {d.state === "look" ? (
        <div className="two">
          <div className="stick"><RoadMap roads={roads} track={track} label="The route of this drive" height={480} marks={[]} /></div>
          <section className="panel stack" aria-labelledby="lk"><h2 id="lk">{left ? `${plural(left, "photo")} to go through` : "Every photo has been looked at"}</h2>
            <p>{d.driver}. {plural(c.photos, "photo")}{d.metres ? ` over ${(d.metres / 1609.344).toFixed(1)} miles` : ""}. {look.length < c.photos && `We kept ${look.length}, enough to see every stretch once. `}People and vehicles in them are blurred, but the blur can miss some.</p>
            <p>Tap the holes you see. When you are done, they go on your list, and photos without a hole are deleted.{d.finder === "suggests" && " The finder has drawn some hints. It misses many holes, so don't rely on them."}</p>
            <p><Link className="btn go" href={`/app/drives/${id}/look`}>{left === look.length ? "Go through the photos" : left ? "Carry on" : "Finish"}</Link></p>
            <Do path={`/api/drives/${id}`} method="DELETE" confirm="Delete this drive and all its photos?" then="/app/drives">Delete drive</Do>
          </section>
        </div>
      ) : d.state !== "done" ? <StillReading id={id} {...c} state={d.state} /> : (
        <div className="two">
          <div className="stick"><RoadMap roads={roads} track={track} label="The route of this drive and the holes seen on it" height={480} marks={holes.filter((h) => h.state !== "no").map((h) => ({ ...h, label: String(h.number), say: `Hole ${h.number}, ${STATE[h.state]}`, href: `/app/holes/${h.id}`, state: h.state as "open" }))} /></div>
          <div>
            <section className="panel" aria-labelledby="re"><h2 id="re">{plural(holes.length, "hole")} seen, {d.fresh} new</h2>
              <p>{d.driver}. {plural(c.photos, "photo")}{d.metres ? ` over ${(d.metres / 1609.344).toFixed(1)} miles` : ""}. Photos without a hole were deleted.{blurred > 0 && ` ${blurred} ${blurred === 1 ? "person or vehicle was" : "people or vehicles were"} blurred in the ones we kept.`}</p>
              {d.unplaced > 0 && <p><b>{plural(d.unplaced, "photo")} had no place</b>, so nothing in {d.unplaced === 1 ? "it" : "them"} could go on the map.</p>}
              {d.unread > 0 && <p><b>{plural(d.unread, "photo")} could not be read.</b></p>}
              {check > 0 && <p><Link className="btn go" href="/app/check">{`Check ${plural(check, "hole")}`}</Link></p>}
              {holes.length === 0 && <p>{d.finder === "marks" ? "Nothing was found. It can miss holes, above all small ones, wet ones and ones in shade." : "Nobody marked a hole in these photos."} Add any you saw <Link href="/app/holes/new">by hand</Link>.</p>}
              {canDelete(ws, photoFinished(ws.id, "drive_id", id)) ? <Do path={`/api/drives/${id}`} method="DELETE" confirm="Delete this drive, its photos, and the holes only it saw that nobody has checked?" then="/app/drives">Delete drive</Do> : <p><small>This drive has photos of a hole that was marked patched. {askOwner(ws)}</small></p>}
            </section>
            <ul className="list" style={{ marginTop: "1rem" }}>{holes.map((h) => { const s = sightingsOf(ws.id, h.id).find((x) => x.drive_id === id); return <li key={h.id} className={s ? "hole" : "hole bare"}><div className="rank">{h.number}</div><div><h3><Link href={`/app/holes/${h.id}`}>{(h.road_id && names.get(h.road_id)) ?? "Road not set"}</Link></h3><p>{across(h.width_m, h.width_by)}.</p><p>{STATE[h.state].replace(/^./, (c) => c.toUpperCase())}.</p></div>{s && <Painted close s={s} alt={`Hole ${h.number}`} />}</li>; })}</ul>
          </div>
        </div>
      )}
    </>
  );
}
