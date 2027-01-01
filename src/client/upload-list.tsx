"use client";
import { useCallback, useEffect, useState } from "react";
import { date, localDay, plural } from "./say";
import { dropDrive, type LocalDrive, drives, endLocal, sendWaiting, waitingOf } from "./waiting";

type Row = LocalDrive & { left: number };
/** What still waits on this device, and what just went up. */
export function UploadList({ workspace }: { workspace: string }) {
  const [rows, setRows] = useState<Row[]>([]), [done, setDone] = useState<string[]>([]), [asking, setAsking] = useState("");
  const read = useCallback(async () => { const all = await drives(workspace).catch(() => []); setRows(await Promise.all(all.map(async (d) => ({ ...d, left: await waitingOf(d.id) })))); }, [workspace]);
  const send = useCallback(async () => { await read(); await sendWaiting(workspace, (p) => { if (p.done && p.server) setDone((x) => [...x, p.server!]); void read(); }).catch(() => {}); await read(); }, [read, workspace]);
  useEffect(() => {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/sw.js").catch(() => {});
    void send();
    const t = setInterval(() => void send(), 15_000), now = () => void send();
    window.addEventListener("online", now); window.addEventListener("patchturn-waiting", now);
    return () => { clearInterval(t); window.removeEventListener("online", now); window.removeEventListener("patchturn-waiting", now); };
  }, [send]);
  if (!rows.length && !done.length) return null;
  return (
    <section className="panel stack" aria-labelledby="up">
      <h2 id="up">Going up from this device</h2>
      {rows.map((d) => <div key={d.id} className="stack">
        <p>{d.source === "phone" ? "Drive" : d.source === "video" ? "Video" : "Photos"} of {date(localDay(new Date(d.at)))}: {d.left ? `${plural(d.left, "photo")} still to send` : "all photos sent"}{!d.ended && ", still open"}.</p>
        <progress max={d.sent + d.left || 1} value={d.sent} aria-label={`Sent so far, drive of ${date(localDay(new Date(d.at)))}`} />
        {d.error && <p role="alert">{d.error}</p>}
        <div className="row">
          {!d.ended && <button type="button" onClick={async () => { await endLocal(d.id, d.track); void send(); }}>This drive has ended, send it</button>}
          {asking === d.id ? <span role="group" aria-label="Delete this drive from the device?">Delete what is on this device? <button type="button" onClick={async () => { await dropDrive(d.id); setAsking(""); void read(); }}>Yes, delete</button> <button type="button" autoFocus onClick={() => setAsking("")}>Keep it</button></span> : <button type="button" className="quiet" onClick={() => setAsking(d.id)}>Delete from this device</button>}
        </div>
      </div>)}
      {rows.length > 0 && <p><small>Keep this page open until everything is sent.</small></p>}
      {done.map((id) => <p key={id} role="status"><span className="done">Sent.</span> <a href={`/app/drives/${id}`}>Open this drive</a></p>)}
    </section>
  );
}
