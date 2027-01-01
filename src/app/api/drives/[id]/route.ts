import { z } from "zod";
import { counts, endDrive, finish, removeDrive } from "@/product/drives";
import { Fix } from "@/product/forms";
import { wake } from "@/product/reader";
import type { DriveRow } from "@/product/types";
import { api } from "@/server/api";

export const GET = api(({ ws, params }) => {
  const { track: _, ...d } = ws.data.get<DriveRow>("drive", params.id, "That drive"), c = counts(d.id);
  if (c.waiting) void wake(); else finish(d.id);
  return { drive: d, ...c };
});
/** Everything was sent. `track` is where the truck was. */
export const PATCH = api(async ({ ws, params, body }) => {
  const { track } = await body(z.object({ track: z.array(Fix).max(20_000) }));
  const { track: _, ...drive } = endDrive(ws, params.id, track);
  return { drive };
});
export const DELETE = api(({ ws, params }) => removeDrive(ws, params.id));
