import { CrewStop } from "@/client/crew-stop";
import { RoadMap } from "@/client/map";
import { Painted } from "@/client/photo";
import { quiet } from "@/client/quiet";
import { across, date, deep, plural } from "@/client/say";
import { runView } from "@/product/runs";
import { roadsOf } from "@/product/town";
import type { RunRow } from "@/product/types";
import { pageShare } from "@/server/page";
import { scoped } from "@/server/scoped";

// The name in the browser's history says nothing about us or the town.
export const metadata = quiet("Your stops");
export default async function Page({ params }: PageProps<"/s/[token]">) {
  const { token } = await params, { row, workspaceId, workspaceName } = await pageShare<RunRow>("run", token), v = runView(workspaceId, row.id);
  return (
    <>
      <header className="bar app-bar"><p className="town">{workspaceName}</p></header>
      <main id="main" className="app" style={{ maxWidth: "46rem" }}>
        <h1>{row.name}</h1>
        <p>{date(row.day, true)}. {v.left ? `${plural(v.left, "hole")} left of ${v.stops.length}. Bring about ${plural(v.bags, "bag")}.` : "Everything is patched. Thank you."}</p>
        <RoadMap roads={roadsOf(scoped(workspaceId))} yard={v.yard} way={[...(v.yard ? [v.yard] : []), ...v.stops.map(({ lat, lon }) => ({ lat, lon }))]} label="Your stops in order" height={320} marks={v.stops.map((s, i) => ({ id: s.id, lat: s.lat, lon: s.lon, label: String(i + 1), say: `Stop ${i + 1}`, state: s.state === "patched" ? "patched" as const : "open" as const }))} />
        <ol className="stops stack" style={{ marginTop: "1rem" }}>{v.stops.map((s, i) => (
          <li key={s.id} className="panel stack" style={{ maxWidth: "none" }}>
            <h2>{i + 1}. {s.road}</h2>
            {s.photo && <Painted s={s.photo} alt={`Photo of hole ${s.number}`} src={`/api/shared/${token}?photo=${s.id}`} />}
            <p>Hole {s.number}. {across(s.width_m, s.width_by)}.{s.depth_mm !== null && ` ${deep(s.depth_mm)}.`} {s.note}</p>
            <p><a href={`geo:${s.lat},${s.lon}?q=${s.lat},${s.lon}`}>{s.lat.toFixed(5)}, {s.lon.toFixed(5)}</a></p>
            {s.state === "patched" ? <p className="done">Patched {date(s.patched_on!)} by {s.patched_name}</p> : s.state === "open" ? <CrewStop token={token} hole={s.id} number={s.number} /> : <p>The office is checking this one again. Skip it for now.</p>}
          </li>))}</ol>
      </main>
    </>
  );
}
