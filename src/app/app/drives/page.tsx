import type { Metadata } from "next";
import Link from "next/link";
import { date, plural } from "@/client/say";
import { UploadList } from "@/client/upload-list";
import { counts, finish } from "@/product/drives";
import { wake } from "@/product/reader";
import type { DriveRow } from "@/product/types";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Drives" };
export default async function Page() {
  const ws = await pageWorkspace(), all = ws.data.list<DriveRow>("drive", { order: "day", desc: true, limit: 500 });
  if (all.some((d) => d.state === "open" || d.state === "reading")) { for (const d of all) if (d.state === "reading") finish(d.id); void wake(); }
  const how = { phone: "Phone", video: "Video", photos: "Photos" };
  return (
    <>
      <div className="row split" style={{ marginBottom: "1rem" }}><h1 style={{ margin: 0 }}>Drives</h1><Link className="btn go" href="/app/drives/new">Start a drive</Link></div>
      <UploadList workspace={ws.id} />
      <div className="panel scroll">{all.length ? <table className="drv"><caption className="vh">All drives, newest first</caption><thead><tr><th scope="col">Day</th><th scope="col">Driver</th><th scope="col">From</th><th scope="col" className="n">Miles</th><th scope="col" className="n">Photos</th><th scope="col">Found</th></tr></thead><tbody>{all.map((d) => { const c = counts(d.id); return (
        <tr key={d.id}><td><Link href={`/app/drives/${d.id}`}>{date(d.day, true)}</Link></td><td>{d.driver}</td><td>{how[d.source]}</td><td className="n" data-u="miles">{d.metres ? (d.metres / 1609.344).toFixed(1) : ""}</td><td className="n" data-u="photos">{c.photos}</td><td>{d.state === "done" ? `${plural(d.seen, "hole")}, ${d.fresh} new` : d.state === "open" ? "Still coming in" : d.state === "look" ? <Link href={`/app/drives/${d.id}/look`}>Photos to go through</Link> : `Reading, ${c.waiting} left`}</td></tr>); })}</tbody></table> : <p>No drives yet. Start one with a phone, or add a video or photos.</p>}</div>
    </>
  );
}
