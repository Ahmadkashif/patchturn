import { z } from "zod";
import { startDrive } from "@/product/drives";
import { Camera } from "@/product/forms";
import { api } from "@/server/api";

/** The same drive sent twice, as a phone with a bad signal does, stays one drive. */
export const POST = api(async ({ ws, body }) => ({ drive: startDrive(ws, await body(z.object({ client_id: z.string().min(8).max(64), source: z.enum(["phone", "video", "photos"]), at: z.number().min(9e11).max(5e12), camera: Camera.optional() }))) }));
