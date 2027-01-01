import type { Metadata } from "next";
import Link from "next/link";
import { date } from "@/client/say";
import type { HoleRow, RunRow } from "@/product/types";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Runs" };
export default async function Page() {
  const ws = await pageWorkspace(), runs = ws.data.list<RunRow>("run", { order: "day", desc: true, limit: 500 });
  return (
    <>
      <h1>Runs</h1>
      {runs.length ? <div className="panel scroll"><table><caption className="vh">All runs, newest first</caption><thead><tr><th scope="col">Run</th><th scope="col">Day</th><th scope="col">Made by</th><th scope="col">Patched</th></tr></thead><tbody>{runs.map((r) => { const s = JSON.parse(r.stops) as string[], done = s.filter((h) => ws.data.find<HoleRow>("hole", h)?.state === "patched").length; return <tr key={r.id}><td><Link href={`/app/runs/${r.id}`}>{r.name}</Link></td><td>{date(r.day, true)}</td><td>{r.made_name}</td><td>{done === s.length ? <span className="done">All {s.length}</span> : `${done} of ${s.length}`}</td></tr>; })}</tbody></table></div>
        : <div className="panel"><p>No runs yet. A run is the holes for one day, in driving order.</p><p style={{ margin: 0 }}><Link href="/app">Choose holes on the patch list</Link></p></div>}
    </>
  );
}
