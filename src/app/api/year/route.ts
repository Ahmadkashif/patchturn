import { yearPdf, yearXlsx } from "@/product/paper";
import { yearFor } from "@/product/town";
import { api, download } from "@/server/api";
import { Oops } from "@/server/errors";
import { today } from "@/server/zone";

export const GET = api(async ({ ws, req }) => {
  const q = new URL(req.url).searchParams, year = Number(q.get("year") ?? today(ws).slice(0, 4)), as = q.get("as") ?? "pdf";
  if (!Number.isInteger(year) || year < 2000 || year > Number(today(ws).slice(0, 4))) throw new Oops(400, "Choose a year.");
  const y = yearFor(ws.id, year), town = { id: ws.id, name: ws.name, sample: ws.sample };
  if (as === "xlsx") return download(new Uint8Array(yearXlsx(town, y)), `Roads ${year}.xlsx`, "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  return download(new Uint8Array(await yearPdf(town, y)), `Roads ${year}.pdf`, "application/pdf", { inline: true });
});
