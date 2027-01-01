import { z } from "zod";
import { day, word } from "@/product/forms";
import { makeRun } from "@/product/runs";
import { api } from "@/server/api";

export const POST = api(async ({ ws, body }) => ({ run: makeRun(ws, await body(z.object({ name: word(80).min(1, "Give the run a name."), day, holes: z.array(z.string()).min(1, "Choose at least one hole.").max(200) }))) }));
