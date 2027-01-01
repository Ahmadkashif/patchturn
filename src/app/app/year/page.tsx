import type { Metadata } from "next";
import Link from "next/link";
import { plural, usd } from "@/client/say";
import { yearFor } from "@/product/town";
import { pageWorkspace } from "@/server/page";
import { today } from "@/server/zone";

export const metadata: Metadata = { title: "The year" };
const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
/** In early January the new year is still empty, so the page opens on the last one. */
const blank = (y: ReturnType<typeof yearFor>) => !y.found && !y.patched;
export default async function Page({ searchParams }: PageProps<"/app/year">) {
  const ws = await pageWorkspace(), now = +today(ws).slice(0, 4), asked = Number((await searchParams).year), picked = Number.isInteger(asked) && asked >= 2000 && asked <= now, before = !picked && blank(yearFor(ws.id, now)) && !blank(yearFor(ws.id, now - 1)), year = picked ? asked : before ? now - 1 : now, y = yearFor(ws.id, year), most = Math.max(1, ...y.months.flatMap((m) => [m.found, m.patched]));
  return (
    <>
      <div className="row split" style={{ marginBottom: "1rem" }}><h1 style={{ margin: 0 }}>Potholes in {year}</h1><div className="row">{year > 2000 && <Link className="btn quiet" href={`/app/year?year=${year - 1}`}>{String(year - 1)}</Link>}{year < now && <Link className="btn quiet" href={`/app/year?year=${year + 1}`}>{String(year + 1)}</Link>}<a className="btn go" href={`/api/year?year=${year}`} target="_blank" rel="noopener">PDF for the board</a><a className="btn" href={`/api/year?year=${year}&as=xlsx`} download>Spreadsheet</a></div></div>
      <div className="panel">
        <dl className="facts"><div><dt>found</dt><dd className="big">{y.found}</dd></div><div><dt>patched</dt><dd className="big">{y.patched}</dd></div><div><dt>days open, middle of the patched</dt><dd className="big">{y.days ?? "-"}</dd></div><div><dt>spent on patches</dt><dd className="big">{usd(y.cost)}</dd></div><div><dt>still open, {usd(y.openCost)} to patch</dt><dd className="big">{y.open}</dd></div></dl>
        {y.uncosted > 0 && <p>{plural(y.uncosted, "patched hole")} had no cost.</p>}
        <h2>Month by month</h2>
        <p className="row" aria-hidden="true"><span><i style={{ display: "inline-block", width: 14, height: 14, background: "var(--paint)" }} /> found</span><span><i style={{ display: "inline-block", width: 14, height: 14, background: "var(--road)" }} /> patched</span></p>
        <div className="scroll" tabIndex={0} role="region" aria-label="Chart by month"><svg viewBox="0 0 960 220" role="img" aria-label="Holes found and patched in each month. The same numbers are in the table below." style={{ minWidth: 640, width: "100%" }}>
          {y.months.map((m, i) => { const x = i * 80, h = (n: number) => (n / most) * 160; return <g key={M[i]}>{([[m.found, 12, "#c4055b"], [m.patched, 42, "#3b4347"]] as const).map(([n, dx, c]) => <g key={dx}><title>{`${M[i]}: ${n} ${dx === 12 ? "found" : "patched"}`}</title><rect x={x + dx} y={186 - h(n)} width={26} height={h(n)} fill={c} />{n > 0 && <text x={x + dx + 13} y={180 - h(n)} fontSize="15" textAnchor="middle" fill="#1b2225">{n}</text>}</g>)}<text x={x + 40} y={208} fontSize="16" textAnchor="middle" fill="#4d575b">{M[i]}</text></g>; })}
          <line x1="0" x2="960" y1="186.5" y2="186.5" stroke="#1b2225" />
        </svg></div>
        <details><summary>The same numbers as a table</summary><div className="scroll" tabIndex={0} role="region" aria-label="Table by month"><table><thead><tr><th scope="col">Month</th><th scope="col" className="n">Found</th><th scope="col" className="n">Patched</th></tr></thead><tbody>{y.months.map((m, i) => <tr key={M[i]}><td>{M[i]}</td><td className="n">{m.found}</td><td className="n">{m.patched}</td></tr>)}</tbody></table></div></details>
      </div>
      <div className="panel" style={{ marginTop: "1rem" }}><h2>Road by road</h2>
        {y.roads.length ? <div className="scroll" tabIndex={0} role="region" aria-label="Table by road"><table><caption className="vh">Each road in {year}</caption><thead><tr><th scope="col">Road</th><th scope="col" className="n">Miles</th><th scope="col" className="n">Found</th><th scope="col" className="n">Patched</th><th scope="col" className="n">Came back</th><th scope="col" className="n">Open</th><th scope="col" className="n">Spent</th></tr></thead><tbody>{y.roads.map((r) => <tr key={r.road}><td>{r.road}</td><td className="n">{r.miles?.toFixed(2) ?? "-"}</td><td className="n">{r.found}</td><td className="n">{r.patched}</td><td className="n">{r.back}</td><td className="n">{r.open}</td><td className="n">{usd(r.cost)}</td></tr>)}</tbody></table></div> : <p>Nothing was found or patched in {year}.</p>}
        <p style={{ marginTop: "1rem" }}><small>&quot;Came back&quot; means a new hole was found where one had been patched. This is a count of potholes, not an engineer&apos;s rating of the pavement.</small></p></div>
    </>
  );
}
