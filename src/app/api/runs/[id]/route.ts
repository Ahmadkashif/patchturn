import { z } from "zod";
import { day, word } from "@/product/forms";
import { changeRun, runView } from "@/product/runs";
import { assertCanDelete, WHY } from "@/product/finished";
import type { RunRow } from "@/product/types";
import { api } from "@/server/api";

export const GET = api(({ ws, params }) => runView(ws.id, params.id));
export const PATCH = api(async ({ ws, params, body }) => ({ run: changeRun(ws, params.id, await body(z.object({ name: word(80).min(1).optional(), day: day.optional(), holes: z.array(z.string()).max(200).optional(), stops: z.array(z.string()).max(400).optional(), state: z.enum(["open", "done"]).optional() }))) }));
/** The holes stay on the list. */
export const DELETE = api(({ ws, params }) => { assertCanDelete(ws, ws.data.get<RunRow>("run", params.id, "That run"), WHY.run); ws.record("run.deleted", ws.data.remove<RunRow>("run", params.id).name); });
