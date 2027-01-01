import { runPdf } from "@/product/paper";
import { runView } from "@/product/runs";
import { api, download } from "@/server/api";

export const GET = api(async ({ ws, params }) => { const v = runView(ws.id, params.id); return download(new Uint8Array(await runPdf({ id: ws.id, name: ws.name, sample: ws.sample }, v)), `${v.run.name}.pdf`, "application/pdf", { inline: true }); });
