import { z } from "zod";
import { looked } from "@/product/drives";
import { api } from "@/server/api";

/** Which photos a person has gone through. With `done` the marks become holes, and photos without one are deleted. */
export const POST = api(async ({ ws, params, body }) => {
  const { track: _, ...drive } = looked(ws, params.id, await body(z.object({ photos: z.array(z.string().max(64)).max(200).default([]), done: z.boolean().default(false) })));
  return { drive };
});
