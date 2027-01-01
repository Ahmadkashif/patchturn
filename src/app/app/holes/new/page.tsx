import type { Metadata } from "next";
import { AddHole } from "@/client/hole-forms";
import { patchList, roadsOf, townOf } from "@/product/town";
import { pageWorkspace } from "@/server/page";

export const metadata: Metadata = { title: "Add a hole" };
export default async function Page() {
  const ws = await pageWorkspace();
  return <><h1>Add a hole</h1><div className="panel" style={{ maxWidth: "44rem" }}><AddHole roads={roadsOf(ws.data)} yard={townOf(ws.data).yard} marks={patchList(ws).map((h) => ({ id: h.id, lat: h.lat, lon: h.lon, label: String(h.number), say: `Hole ${h.number}, already on the list` }))} /></div></>;
}
