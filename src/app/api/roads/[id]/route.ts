import { z } from "zod";
import { word } from "@/product/forms";
import type { RoadRow } from "@/product/types";
import { api } from "@/server/api";

export const PATCH = api(async ({ ws, params, body }) => {
  const x = await body(z.object({ name: word(100).min(1).optional(), class: z.enum(["main", "bus", "local", "quiet"]).optional() })), old = ws.data.get<RoadRow>("road", params.id, "That road"), road = ws.data.update<RoadRow>("road", params.id, x);
  ws.record("road.changed", old.name, `${old.name}, ${old.class}`, `${road.name}, ${road.class}`);
});
export const DELETE = api(({ ws, params }) => { ws.record("road.deleted", ws.data.remove<RoadRow>("road", params.id, "That road").name); });
