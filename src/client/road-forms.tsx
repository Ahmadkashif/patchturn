"use client";
import { useState } from "react";
import { useAct } from "./act";
import { Field, Form } from "./form";
import { CLASS } from "./say";
import { send } from "./send";

export const RoadFile = ({ yard }: { yard: boolean }) => (
  <Form button="Read the file" action={async (_, f) => { const x = await send<{ roads: number; miles: number }>("/api/roads", new FormData(f)); setTimeout(() => window.location.reload(), 1500); return `${x.roads} roads, ${x.miles} miles.`; }}>
    <Field label="Road map file" name="file" type="file" accept=".zip,.json,.geojson" hint="A zipped shapefile or a GeoJSON file, up to 20 MB." />
    <Field label="Keep only roads within this many miles of the yard" name="miles" type="number" min={0.5} max={60} step={0.5} required={false} disabled={!yard} hint={yard ? "Leave empty to keep them all. A county file holds far more than your town." : "Set where the yard is first, under Town settings, to use this."} />
  </Form>
);
type Row = { id: string; name: string; class: string; miles: number };
export function RoadTable({ rows }: { rows: Row[] }) {
  const { act, busy, error } = useAct(), [q, setQ] = useState(""), [n, setN] = useState(50), found = rows.filter((r) => r.name.toLowerCase().includes(q.toLowerCase()));
  return (
    <div className="stack">
      <p data-part="field"><label htmlFor="rq">Find a road</label><input id="rq" type="search" value={q} onChange={(e) => setQ(e.target.value)} /></p>
      <p role="alert">{error}</p>
      <div className="scroll" tabIndex={0} role="region" aria-label="Your roads"><table className="rds"><caption className="vh">Your roads and what kind each one is</caption><thead><tr><th scope="col">Road</th><th scope="col" className="n">Miles</th><th scope="col">Kind</th><th scope="col"><span className="vh">Delete</span></th></tr></thead><tbody>{found.slice(0, n).map((r) => <tr key={r.id}><td>{r.name}</td><td className="n" data-u="miles">{r.miles.toFixed(2)}</td><td><select aria-label={`Kind of road: ${r.name}`} value={r.class} disabled={busy} onChange={(e) => void act(`/api/roads/${r.id}`, { class: e.target.value }, "PATCH")}>{Object.entries(CLASS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></td><td><button type="button" className="quiet" disabled={busy} aria-label={`Delete ${r.name}`} onClick={() => void act(`/api/roads/${r.id}`, {}, "DELETE")}>Delete</button></td></tr>)}</tbody></table></div>
      {!found.length && <p>No road has that name.</p>}
      {found.length > n && <button type="button" onClick={() => setN(n + 100)}>{`Show more, ${found.length - n} left`}</button>}
    </div>
  );
}
