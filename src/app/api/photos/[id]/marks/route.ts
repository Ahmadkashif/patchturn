import { z } from "zod";
import { markPhoto } from "@/product/drives";
import { api } from "@/server/api";

const share = z.number().min(0).max(1);
const Mark = z.object({ x: share, y: share, w: z.number().min(0.005).max(1), h: z.number().min(0.003).max(1) }).refine((b) => b.x + b.w <= 1.001 && b.y + b.h <= 1.001, "A mark has to lie inside the photo.");
/** All the marks a person made on this photo, in shares of it. */
export const PUT = api(async ({ ws, params, body }) => markPhoto(ws, params.id, (await body(z.object({ marks: z.array(Mark).max(40) }))).marks));
