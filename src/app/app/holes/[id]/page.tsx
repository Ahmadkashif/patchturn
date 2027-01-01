import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Do } from "@/client/account-forms";
import { EditHole, JoinHole, MoveHole, PatchHole, PinHole } from "@/client/hole-forms";
import { RoadMap } from "@/client/map";
import { Painted } from "@/client/photo";
import { across, date, deep, inch, plural, usd } from "@/client/say";
import { db } from "@/server/db";
import { metres } from "@/engine/geo";
import { estimate } from "@/engine/year";
import { holesOf, patchList, roadsOf, sightingsOf, townOf } from "@/product/town";
import { askOwner, canDelete, patchesBefore, photoFinished } from "@/product/finished";
import type { HoleRow, RunRow } from "@/product/types";
import { clear, sayAction } from "@/product/words";
import type { AuditRow } from "@/server/audit";
import { pageWorkspace } from "@/server/page";
import { dayOf, today } from "@/server/zone";

export const metadata: Metadata = { title: "One hole" };
const STATE = { check: "Waits to be checked", open: "On the patch list", patched: "Patched", no: "Thrown out, not a hole" };

export default async function Page({ params }: PageProps<"/app/holes/[id]">) {
  const { id } = await params, ws = await pageWorkspace(), h = ws.data.find<HoleRow>("hole", id);
  if (!h) notFound();
  const roads = roadsOf(ws.data), road = roads.find((r) => r.id === h.road_id), list = patchList(ws), mine = list.find((x) => x.id === id), seen = sightingsOf(ws.id, id), before = h.came_from ? ws.data.find<HoleRow>("hole", h.came_from) : undefined;
  const run = ws.data.list<RunRow>("run", { where: { state: "open" } }).find((r) => (JSON.parse(r.stops) as string[]).includes(id));
  // Entries close enough to be the same hole, nearest first.
  const near = h.state === "check" || h.state === "open" ? holesOf(ws.data).filter((x) => x.id !== id && (x.state === "check" || x.state === "open")).map((x) => ({ x, off: metres(h, x) })).filter((n) => n.off <= 60).sort((a, b) => a.off - b.off).slice(0, 12) : [];
  const past = db().prepare("select * from audit where workspace_id = ? and subject = ? order by id desc limit 60").all(ws.id, `Hole ${h.number}`) as AuditRow[];
  const mayDelete = canDelete(ws, h), old = patchesBefore(ws.data, id);
  return (
    <>
      <h1>Hole {h.number}, {road?.name ?? h.patched_road ?? "road not set"}</h1>
      <div className="two one-hole">
        <div className="stack">
          {seen.length ? seen.map((s, i) => (
            <figure key={s.id} style={{ margin: 0 }}><Painted s={s} alt={`Hole ${h.number}, photo ${i + 1}`} lazy={i > 0} />
              <figcaption className="row split"><small>{date(s.day, true)}{s.ahead === null ? "" : `, from about ${Math.round(s.ahead * 3.281)} feet away`}</small>{canDelete(ws, photoFinished(ws.id, "shot_id", s.shot_id)) && <Do path={`/api/photos/${s.shot_id}`} method="DELETE" confirm="Delete this photo for good?">Delete photo</Do>}</figcaption></figure>
          )) : <div className="no-photo">No photo. This hole was added by hand, or its photos were deleted.</div>}
          <RoadMap roads={roads} label={`Where hole ${h.number} is`} height={340} marks={[{ ...h, label: String(h.number), say: `Hole ${h.number}`, state: h.state === "no" ? "check" : h.state }]} />
          <p>{h.lat.toFixed(5)}, {h.lon.toFixed(5)}. <a href={`geo:${h.lat},${h.lon}`}>Open in the phone&apos;s map app</a></p>
          <details className="panel"><summary><b>The place on the map is wrong</b></summary><div style={{ marginTop: "1rem" }}><MoveHole id={id} at={{ lat: h.lat, lon: h.lon }} roads={roads} /></div></details>
          {old.length > 0 && <section className="panel" aria-labelledby="eb"><h2 id="eb">What the patch said before</h2><ul>{old.map((b) => <li key={b.id}>Patched {date(b.patched_on, true)} by {b.patched_name}{b.minutes !== null && `, ${b.minutes} minutes`}{b.bags !== null && `, ${plural(b.bags, "bag")}`}{b.cost !== null && `, ${usd(b.cost)}`}. {b.width_m === null ? "Size not known" : `${inch(b.width_m)} in across`}, {deep(b.depth_mm).toLowerCase()}, {b.road ?? "road not set"}, at {b.lat.toFixed(5)}, {b.lon.toFixed(5)}.{b.note && ` Note: ${b.note}.`} <small>Changed by {b.changed_name} on {date(dayOf(ws, b.created_at), true)}.</small></li>)}</ul></section>}
          <section className="panel last" aria-labelledby="hi"><h2 id="hi">What happened</h2>{past.length ? <ul>{past.map((a) => <li key={a.id}>{date(dayOf(ws, a.at), true)}: {a.user_name} {sayAction(a.action)} it{clear(a.after) && `: ${clear(a.after)}`}{clear(a.before) && ` (was ${clear(a.before)})`}</li>)}</ul> : <p>Nobody has changed it yet.</p>}</section>
        </div>
        <div>
          <section className="panel stack" aria-labelledby="now">
            <h2 id="now">{STATE[h.state]}{mine && `, number ${mine.rank} of ${list.length}`}</h2>
            <p>{across(h.width_m, h.width_by)}. {deep(h.depth_mm)}{h.depth_name && `, measured by ${h.depth_name}`}.</p>
            <p>Found {date(h.found_on, true)}{h.times > 1 && `, last seen ${date(h.last_seen, true)} (${h.times} drives)`}. {plural(h.calls, "call")}.{h.kept_name && h.state !== "check" && ` Checked by ${h.kept_name}.`}</p>
            {before && <p><b>This spot was patched before.</b> See <Link href={`/app/holes/${before.id}`}>hole {before.number}</Link>{before.patched_on && `, patched ${date(before.patched_on, true)}`}.</p>}
            {h.note && <p>{h.note}</p>}
            {mine && <table><caption className="vh">Why it is number {mine.rank}</caption><thead><tr><th scope="col">Why it is number {mine.rank}</th><th scope="col" className="n">Points</th></tr></thead><tbody>{mine.why.map((w) => <tr key={w.text}><td>{w.text}</td><td className="n">{w.points}</td></tr>)}<tr><td><b>Total</b></td><td className="n"><b>{mine.points}</b></td></tr></tbody></table>}
            {mine && <p>About {usd(estimate(townOf(ws.data), h.width_m))} to patch.</p>}
            {h.state === "patched" && <p className="done">Patched {date(h.patched_on!, true)} by {h.patched_name}{h.minutes !== null && `, ${h.minutes} minutes`}{h.bags !== null && `, ${plural(h.bags, "bag")}`}{h.cost !== null && `, ${usd(h.cost)}`}.</p>}
            {run && <p>On the run <Link href={`/app/runs/${run.id}`}>{run.name}</Link>.</p>}
            <div className="row">
              {h.state === "check" && <><Do path={`/api/holes/${id}`} method="PATCH" body={{ state: "open" }}>Put it on the list</Do><Do path={`/api/holes/${id}`} method="PATCH" body={{ state: "no" }}>Not a hole</Do></>}
              {h.state === "open" && <><Do path={`/api/holes/${id}`} method="PATCH" body={{ call: true }}>Add a call</Do>{!run && <Do path={`/api/holes/${id}`} method="PATCH" body={{ state: "no" }} confirm="Take this hole off the list?">Not a hole</Do>}</>}
              {h.state === "patched" && <Do path={`/api/holes/${id}`} method="PATCH" body={{ state: "open" }} confirm="Put it back on the list?">Not patched after all</Do>}
              {h.state === "no" && <Do path={`/api/holes/${id}`} method="PATCH" body={{ state: "check" }}>Check it again</Do>}
              {!run && mayDelete && <Do path={`/api/holes/${id}`} method="DELETE" confirm="Delete this hole, its photos and its place for good?" then="/app">Delete</Do>}
            </div>
            {!mayDelete && <p><small>This hole was marked patched, so it and its photos are part of your records. {askOwner(ws, "delete them")}</small></p>}
          </section>
          {h.state === "open" && <section className="panel" aria-labelledby="pa"><h2 id="pa">Patch it</h2><PatchHole id={id} foundOn={h.found_on} today={today(ws)} /></section>}
          {h.state === "open" && <details className="panel"><summary><b>Move it on the list</b></summary><div style={{ marginTop: "1rem" }}><PinHole id={id} pinned={h.pinned} of={list.length} /></div></details>}
          {near.length > 0 && <details className="panel"><summary><b>Join with another hole</b></summary><div style={{ marginTop: "1rem" }}><JoinHole id={id} near={near.map(({ x, off }) => ({ id: x.id, say: `Hole ${x.number}, ${Math.max(1, Math.round(off * 3.281))} feet away` }))} /></div></details>}
          <details className="panel"><summary><b>Change size, depth, road or note</b></summary><div style={{ marginTop: "1rem" }}><EditHole id={id} width_in={h.width_m === null ? null : inch(h.width_m)} depth_in={h.depth_mm === null ? null : +(h.depth_mm / 25.4).toFixed(1)} note={h.note} road_id={h.road_id} roads={roads.map(({ id, name }) => ({ id, name }))} /></div></details>
        </div>
      </div>
    </>
  );
}
