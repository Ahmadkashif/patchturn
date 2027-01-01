import { z } from "zod";
import { PatchForm, word } from "@/product/forms";
import { patchHole } from "@/product/holes";
import { photosOf } from "@/product/town";
import type { RunRow } from "@/product/types";
import { visitor } from "@/server/api";
import { Oops } from "@/server/errors";
import { readFile } from "@/server/files";
import { scoped } from "@/server/scoped";

/** The crew marks a hole on their run as patched, with their name. Nothing else can be changed by the link. */
export const POST = visitor<RunRow>("run", async ({ visit, body }) => {
  const x = await body(PatchForm.extend({ hole: z.string(), who: word(60).min(1, "Type your name.") }));
  if (!(JSON.parse(visit.row.stops) as string[]).includes(x.hole)) throw new Oops(404, "That hole is not on this run any more. Reload the page.");
  patchHole({ id: visit.workspaceId, data: scoped(visit.workspaceId), userName: x.who, record: (action, ...rest) => visit.record(x.who, action, ...rest) }, x.hole, x);
});
/** The one photo of a hole on this run. */
export const GET = visitor<RunRow>("run", ({ visit, req }) => {
  const hole = new URL(req.url).searchParams.get("photo") ?? "", s = (JSON.parse(visit.row.stops) as string[]).includes(hole) ? photosOf(visit.workspaceId, hole).get(hole) : undefined;
  if (!s) throw new Oops(404, "There is no photo of that hole.");
  return new Response(new Uint8Array(readFile(visit.workspaceId, s.file_id).data), { headers: { "content-type": "image/jpeg", "cache-control": "private, max-age=300", "x-content-type-options": "nosniff" } });
});
