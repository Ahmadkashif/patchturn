import { PatchForm } from "@/product/forms";
import { patchHole } from "@/product/holes";
import { api } from "@/server/api";

export const POST = api(async ({ ws, params, body }) => ({ hole: patchHole(ws, params.id, await body(PatchForm)) }));
