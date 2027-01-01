import type { Metadata } from "next";
import Link from "next/link";
import { Do } from "@/client/account-forms";
import { RoadMap } from "@/client/map";
import { RoadFile, RoadTable } from "@/client/road-forms";
import { MILE, roadsOf, townOf } from "@/product/town";
import { pageWorkspace } from "@/server/page";
import { standing } from "@/server/plans";

export const metadata: Metadata = { title: "Roads" };
export default async function Page() {
  const ws = await pageWorkspace(), roads = roadsOf(ws.data), { yard } = townOf(ws.data), miles = roads.reduce((n, r) => n + r.metres, 0) / MILE;
  return (
    <>
      <h1>Roads</h1>
      <div className="two">
        <div className="stack">
          {roads.length > 0 && <RoadMap roads={roads} yard={yard} label="Your roads" height={480} />}
          <section className="panel" aria-labelledby="af"><h2 id="af">{roads.length ? "Add or update from a file" : "Add your roads from a file"}</h2>
            <p>With road names on the map, each hole goes to its road by itself, and the year page adds up road by road.</p>
            <RoadFile yard={!!yard} />
            <details style={{ marginTop: "1rem" }}><summary><b>Where to get a file for free</b></summary><ol style={{ marginTop: ".75rem" }}><li>Your county&apos;s GIS office often has a road centerline file. Ask for a shapefile or GeoJSON.</li><li>Or use the US Census Bureau&apos;s road files: search the web for &quot;TIGER/Line shapefiles roads&quot;, choose your county, and add the zip here as it is.</li></ol><p>In those files, state and county highways come in as main roads and the rest as local. Mark your school bus routes and dead ends here.</p></details>
          </section>
        </div>
        <section className="panel" aria-labelledby="yo"><h2 id="yo">{roads.length ? `${roads.length} roads, ${miles.toFixed(1)} miles` : "No roads yet"}</h2>
          {roads.length > 0 ? <><p>Your plan covers {standing(ws.id).plan.limits.miles} miles. The kind of road counts in the patch order. <Link href="/app/town#points">See the points</Link></p><RoadTable rows={roads.map((r) => ({ id: r.id, name: r.name, class: r.class, miles: r.metres / MILE }))} /><div style={{ marginTop: "1rem" }}><Do path="/api/roads" method="DELETE" confirm="Delete all roads? The holes stay, without a road name.">Delete all roads</Do></div></> : <p>You can work without them. Holes then have a place on the map but no road name.</p>}
        </section>
      </div>
    </>
  );
}
