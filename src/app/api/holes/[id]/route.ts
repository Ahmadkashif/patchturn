import { z } from "zod";
import { depth_in, lat, lon, width_in, word } from "@/product/forms";
import { changeHole, removeHole } from "@/product/holes";
import { api } from "@/server/api";

const Change = z.object({ state: z.enum(["check", "open", "no"]).optional(), width_in: width_in.optional(), depth_in: depth_in.optional(), note: word(500).optional(), pinned: z.number().int().min(1).max(9999).nullable().optional(), call: z.literal(true).optional(), same_as: z.string().optional(), not_same: z.literal(true).optional(), lat: lat.optional(), lon: lon.optional(), road_id: z.string().nullable().optional() });
export const PATCH = api(async ({ ws, params, body }) => ({ hole: changeHole(ws, params.id, await body(Change)) }));
export const DELETE = api(({ ws, params }) => removeHole(ws, params.id));
