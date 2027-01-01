import type { Metadata } from "next";
import { CameraForm, PointsTable, Rates, Yard } from "@/client/town-forms";
import { POINTS } from "@/engine/order";
import { roadsOf, townOf } from "@/product/town";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Town settings" };
export default async function Page() {
  const ws = await pageWorkspace(), t = townOf(ws.data);
  return (
    <>
      <h1>Town settings</h1>
      <div className="two even">
        <div><section className="panel" aria-labelledby="ra"><h2 id="ra">What a patch costs you</h2><Rates t={t} /></section>
          <section className="panel" aria-labelledby="ya"><h2 id="ya">Where the yard is</h2><p>Runs start and end here.</p><Yard yard={t.yard} roads={roadsOf(ws.data)} /></section></div>
        <div><section className="panel" aria-labelledby="points"><h2 id="points">How the order is made</h2><p>Each hole gets points. The most points go first. They are a starting point that we chose, so change them to fit your town. You can also move any hole by hand.</p><PointsTable p={t.points} usual={JSON.stringify(t.points) === JSON.stringify(POINTS)} /></section>
          <section className="panel" aria-labelledby="ca"><h2 id="ca">The phone in the truck</h2><CameraForm camera={t.camera} /></section></div>
      </div>
    </>
  );
}
