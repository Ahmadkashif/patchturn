"use client";
import Link from "next/link";
import { useAct } from "./act";
import { Painted } from "./photo";
import { across, date, deep } from "./say";

export type StopRow = { id: string; number: number; road: string; state: string; width_m: number | null; width_by: "photo" | "person"; depth_mm: number | null; note: string; patched_on: string | null; patched_name: string | null; photo: { file_id: string; x: number; y: number; w: number; h: number; pw: number; ph: number } | null };
export function RunStops({ run, stops, done }: { run: string; stops: StopRow[]; done: boolean }) {
  const { act, busy, error } = useAct();
  const move = (i: number, by: number) => { const ids = stops.map((s) => s.id); [ids[i], ids[i + by]] = [ids[i + by], ids[i]]; void act(`/api/runs/${run}`, { stops: ids }, "PATCH"); };
  return (
    <>
      <p role="alert">{error}</p>
      <ol className="list">{stops.map((s, i) => (
        <li key={s.id} className={s.photo ? "hole" : "hole bare"}>
          <div className="rank">{i + 1}</div>
          <div><h3><Link href={`/app/holes/${s.id}`}>{s.road}</Link></h3><p>Hole {s.number}. {across(s.width_m, s.width_by)}. {deep(s.depth_mm)}.</p>{s.note && <p><small>{s.note}</small></p>}{s.state === "patched" && <p className="done">Patched {date(s.patched_on!)} by {s.patched_name}</p>}</div>
          {s.photo ? <Painted close s={s.photo} alt={`Photo of hole ${s.number}`} /> : null}
          {!done && <div className="row">
            <button type="button" disabled={busy || i === 0} onClick={() => move(i, -1)} aria-label={`Up: hole ${s.number}`}>Up</button><button type="button" disabled={busy || i === stops.length - 1} onClick={() => move(i, 1)} aria-label={`Down: hole ${s.number}`}>Down</button>
            {s.state !== "patched" && stops.length > 1 && <button type="button" className="quiet" disabled={busy} onClick={() => void act(`/api/runs/${run}`, { stops: stops.filter((x) => x.id !== s.id).map((x) => x.id) }, "PATCH")} aria-label={`Take off: hole ${s.number}`}>Take off</button>}
          </div>}
        </li>
      ))}</ol>
    </>
  );
}
