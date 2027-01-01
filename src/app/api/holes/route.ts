import { z } from "zod";
import { place, width_in, depth_in, word } from "@/product/forms";
import { addHole } from "@/product/holes";
import { patchList } from "@/product/town";
import { api } from "@/server/api";

export const GET = api(({ ws }) => ({ holes: patchList(ws) }));
/** A hole someone called in, or one staff saw. */
export const POST = api(async ({ ws, body }) => {
  const x = await body(z.object({ ...place, source: z.enum(["call", "staff"]), width_in: width_in.default(null), depth_in: depth_in.default(null), note: word(500).default("") }));
  return { hole: addHole(ws, { lat: x.lat, lon: x.lon, source: x.source, note: x.note, width_m: x.width_in === null ? null : x.width_in * 0.0254, depth_mm: x.depth_in === null ? null : Math.round(x.depth_in * 25.4) }) };
});
