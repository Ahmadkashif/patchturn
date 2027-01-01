"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { type MapRoad, RoadMap } from "./map";
import { Painted } from "./photo";
import { across, date, deep, plural } from "./say";
import { useAct } from "./act";

export type ListRow = { id: string; number: number; road: string | null; lat: number; lon: number; rank: number; points: number; why: { text: string; points: number }[]; width_m: number | null; width_by: "photo" | "person"; depth_mm: number | null; pinned: number | null; found_on: string; note: string; run: { id: string; name: string } | null; seen: { file_id: string; x: number; y: number; w: number; h: number; pw: number; ph: number } | null };

export function PatchList({ rows, roads, yard, today }: { today: string; rows: ListRow[]; roads: MapRoad[]; yard: { lat: number; lon: number } | null }) {
  const [on, setOn] = useState<Set<string>>(new Set()), [road, setRoad] = useState(""), { act, busy, error } = useAct();
  const names = useMemo(() => [...new Set(rows.map((r) => r.road ?? "Road not set"))].sort(), [rows]), shown = rows.filter((r) => !road || (r.road ?? "Road not set") === road), free = shown.filter((r) => !r.run);
  const flip = (id: string) => setOn((s) => { const n = new Set(s); if (!n.delete(id)) n.add(id); return n; });
  const picked = rows.filter((r) => on.has(r.id) && !r.run);
  return (
    <div className="two">
      <div className="stick stack">
        <RoadMap roads={roads} yard={yard} label="Map of the holes on the list, numbered in patch order" height={560} marks={shown.map((r) => ({ id: r.id, lat: r.lat, lon: r.lon, label: String(r.rank), say: `Number ${r.rank}: hole ${r.number}, ${r.road ?? "road not set"}`, href: `/app/holes/${r.id}` }))} />
      </div>
      <div>
        <form className="panel stack" style={{ maxWidth: "none", marginBottom: "1rem" }} onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void act<{ run: { id: string } }>("/api/runs", { name: f.get("name"), day: f.get("day"), holes: picked.map((r) => r.id) }, "POST", (x) => `/app/runs/${x.run.id}`); }}>
          <h2>Make a run</h2>
          <p>{picked.length ? `${plural(picked.length, "hole")} chosen.` : "Tick the holes the crew should patch, or take the first ones."}</p>
          <div className="row">{[5, 10].filter((n) => free.length >= n).map((n) => <button key={n} type="button" onClick={() => setOn(new Set(free.slice(0, n).map((r) => r.id)))}>{`Take the first ${n}`}</button>)}{on.size > 0 && <button type="button" className="quiet" onClick={() => setOn(new Set())}>Clear</button>}</div>
          {picked.length > 0 && <><div className="row" style={{ alignItems: "end" }}><p data-part="field" style={{ flex: "1 1 10rem", margin: 0 }}><label htmlFor="rn">Name</label><input id="rn" name="name" required maxLength={80} defaultValue={`Patches ${date(today)}`} /></p><p data-part="field" style={{ flex: "1 1 9rem", margin: 0 }}><label htmlFor="rd">Day</label><input id="rd" name="day" type="date" required defaultValue={today} /></p></div><button type="submit" className="go" disabled={busy}>{`Make a run of ${plural(picked.length, "hole")}`}</button></>}
          <p role="alert">{error}</p>
        </form>
        {names.length > 1 && <p data-part="field"><label htmlFor="rf">Show</label><select id="rf" value={road} onChange={(e) => setRoad(e.target.value)}><option value="">All roads</option>{names.map((n) => <option key={n}>{n}</option>)}</select></p>}
        <ol className="list">{shown.map((r) => (
          <li key={r.id} className={r.seen ? "hole" : "hole bare"}>
            <div className="rank">{r.rank}</div>
            <div>
              <h3><Link href={`/app/holes/${r.id}`}>{r.road ?? "Road not set"}</Link></h3>
              <p>Hole {r.number}. {across(r.width_m, r.width_by)}. {deep(r.depth_mm)}.</p>
              <ul className="why" aria-label="Why it is here">{r.pinned ? <li><b>Moved here by hand</b></li> : null}{r.why.filter((w) => w.points > 0).map((w) => <li key={w.text}>{w.text} <b>{w.points}</b></li>)}<li>Total <b>{r.points}</b></li></ul>
              {r.note && <p><small>{r.note}</small></p>}
            </div>
            {r.seen ? <Painted close s={r.seen} alt={`Photo of hole ${r.number}`} /> : null}
            <div className="row">
              {r.run ? <p>On the run <Link href={`/app/runs/${r.run.id}`}>{r.run.name}</Link></p> : <label className="tick"><input type="checkbox" checked={on.has(r.id)} onChange={() => flip(r.id)} />Add to a run</label>}
              {r.rank > 1 && !r.run && <button type="button" className="quiet" disabled={busy} onClick={() => void act(`/api/holes/${r.id}`, { pinned: 1 }, "PATCH")}>Put first<span className="vh">{`: hole ${r.number}`}</span></button>}
              {r.pinned && <button type="button" className="quiet" disabled={busy} onClick={() => void act(`/api/holes/${r.id}`, { pinned: null }, "PATCH")}>Back by points<span className="vh">{`: hole ${r.number}`}</span></button>}
            </div>
          </li>
        ))}</ol>
      </div>
    </div>
  );
}
