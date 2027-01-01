import { z } from "zod";
import { Camera, place, PointsForm } from "@/product/forms";
import { POINTS } from "@/engine/order";
import { townOf } from "@/product/town";
import { api } from "@/server/api";

const three = (max: number) => z.object({ small: z.number().min(0).max(max), medium: z.number().min(0).max(max), large: z.number().min(0).max(max) });
const Change = z.object({ yard: z.object(place).nullable().optional(), people: z.number().int().min(1).max(50).optional(), hourly: z.number().min(0).max(1000).optional(), bag_cost: z.number().min(0).max(1000).optional(), minutes: three(1440).optional(), bags: three(500).optional(), points: PointsForm.nullable().optional(), camera: Camera.optional() });
export const GET = api(({ ws }) => ({ town: townOf(ws.data) }));
export const PATCH = api(async ({ ws, body }) => {
  const { yard, points, ...x } = await body(Change), t = townOf(ws.data);
  ws.data.update("town", t.id, { ...x, ...(yard === undefined ? {} : { yard_lat: yard?.lat ?? null, yard_lon: yard?.lon ?? null }), ...(points === undefined ? {} : { points: points && JSON.stringify(points) !== JSON.stringify(POINTS) ? points : null }) });
  ws.record("town.changed", undefined, undefined, Object.keys({ ...x, ...(yard === undefined ? {} : { yard }), ...(points === undefined ? {} : { points }) }).join(", "));
  return { town: townOf(ws.data) };
});
