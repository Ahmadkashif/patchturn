import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Do, ShareLink } from "@/client/account-forms";
import { RoadMap } from "@/client/map";
import { RunForm } from "@/client/run-form";
import { RunStops } from "@/client/run-stops";
import { date, plural, usd } from "@/client/say";
import { runView } from "@/product/runs";
import { roadsOf } from "@/product/town";
import { askOwner, canDelete, runsBefore } from "@/product/finished";
import type { RunRow } from "@/product/types";
import { pageWorkspace } from "@/server/page";
import { getShare } from "@/server/share";
import { dayOf } from "@/server/zone";

export const metadata: Metadata = { title: "One run" };
export default async function Page({ params }: PageProps<"/app/runs/[id]">) {
  const { id } = await params, ws = await pageWorkspace();
  if (!ws.data.find<RunRow>("run", id)) notFound();
  const v = runView(ws.id, id), done = v.run.state === "done", way = [...(v.yard ? [v.yard] : []), ...v.stops.map(({ lat, lon }) => ({ lat, lon }))];
  const mayDelete = canDelete(ws, v.run), old = runsBefore(ws.data, id);
  return (
    <>
      <h1>{v.run.name}</h1>
      <div className="two">
        <div className="stack">
          <RoadMap roads={roadsOf(ws.data)} yard={v.yard} way={way} height={460} label="The stops of this run, in driving order" marks={v.stops.map((s, i) => ({ id: s.id, lat: s.lat, lon: s.lon, label: String(i + 1), say: `Stop ${i + 1}: hole ${s.number}, ${s.road}`, href: `/app/holes/${s.id}`, state: s.state === "patched" ? "patched" as const : "open" as const }))} />
          <p><small>The order keeps the straight lines between stops short. It doesn&apos;t know your turns or closed roads, so change it where you know better.</small></p>
          <section className="panel stack" aria-labelledby="gi"><h2 id="gi">Give it to the crew</h2>
            <p><a className="btn go" href={`/api/runs/${id}/paper`} target="_blank" rel="noopener">Open the PDF to print</a></p>
            <p>Or send a link. The crew opens it on a phone without an account, sees the photos, and marks each hole patched.</p>
            <ShareLink kind="run" id={id} link={getShare(ws, "run", id)} />
          </section>
        </div>
        <div>
          <section className="panel" aria-labelledby="su" style={{ marginBottom: "1rem" }}><h2 id="su">{date(v.run.day, true)}{done && ", done"}</h2>
            <p>{v.left ? `${plural(v.left, "hole")} left to patch: about ${Math.max(0.2, Math.round(v.minutes / 6) / 10)} hours of patching and ${plural(v.bags, "bag")}, without driving.` : "Everything on this run is patched."} {usd(v.cost)} for the whole run at your rates.</p>
            <div className="row"><Do path={`/api/runs/${id}`} method="PATCH" body={{ state: done ? "open" : "done" }}>{done ? "Open it again" : "Close this run"}</Do>{mayDelete && <Do path={`/api/runs/${id}`} method="DELETE" confirm="Delete this run? The holes stay on the list." then="/app/runs">Delete run</Do>}</div>
            {!mayDelete && <p style={{ marginTop: "1rem" }}><small>This run was closed or given to the crew, so it is part of your records. {askOwner(ws)}</small></p>}
            <details style={{ marginTop: "1rem" }}><summary><b>Change the name or day</b></summary><div style={{ marginTop: "1rem" }}><RunForm id={id} name={v.run.name} day={v.run.day} /></div></details>
          </section>
          {old.length > 0 && <section className="panel" aria-labelledby="rb" style={{ marginBottom: "1rem" }}><h2 id="rb">What this run said before</h2><ul>{old.map((b) => <li key={b.id}>{b.name}, {date(b.day, true)}. Holes {(JSON.parse(b.stops) as number[]).join(", ")}. <small>Changed by {b.changed_name} on {date(dayOf(ws, b.created_at), true)}.</small></li>)}</ul></section>}
          <RunStops run={id} done={done} stops={v.stops.map((s) => ({ id: s.id, number: s.number, road: s.road, state: s.state, width_m: s.width_m, width_by: s.width_by, depth_mm: s.depth_mm, note: s.note, patched_on: s.patched_on, patched_name: s.patched_name, photo: s.photo && { file_id: s.photo.file_id, x: s.photo.x, y: s.photo.y, w: s.photo.w, h: s.photo.h, pw: s.photo.pw, ph: s.photo.ph } }))} />
        </div>
      </div>
    </>
  );
}
