import { z } from "zod";
import { wake } from "@/product/reader";
import type { DriveRow, ShotRow } from "@/product/types";
import { api, form } from "@/server/api";
import { db } from "@/server/db";
import { Oops } from "@/server/errors";
import { saveFile } from "@/server/files";

const num = (min: number, max: number) => z.preprocess((v) => (v === "" || v === null ? null : Number(v)), z.number().min(min).max(max).nullable());
const Shot = z.object({ client_id: z.string().min(1).max(64), t: z.preprocess(Number, z.number().int().min(9e11).max(5e12)), lat: num(-85, 85), lon: num(-180, 180), heading: num(0, 360) });

export const POST = api(async ({ ws, req, params }) => {
  const d = ws.data.get<DriveRow>("drive", params.id, "That drive"), f = await form(req), file = f.get("photo");
  const s = Shot.parse(Object.fromEntries(["client_id", "t", "lat", "lon", "heading"].map((k) => [k, f.get(k)])));
  const before = () => db().prepare("select id from shot where drive_id = ? and client_id = ? and workspace_id = ?").get(d.id, s.client_id, ws.id) as Pick<ShotRow, "id"> | undefined;
  const old = before();
  if (old) return { id: old.id };
  if (d.state !== "open") throw new Oops(409, "This drive has ended. Start a new one.", "drive_ended");
  if (!(file instanceof File)) throw new Oops(400, "Choose a photo.");
  if ((s.lat === null) !== (s.lon === null)) throw new Oops(400, "A place needs both a latitude and a longitude.");
  const saved = await saveFile(ws.id, ws.userId, file, ["image/jpeg", "image/png", "image/webp"]);
  const again = before(); // the same photo can arrive twice at once
  const row = again ?? ws.data.insert<ShotRow>("shot", { ...s, drive_id: d.id, file_id: saved.id });
  if (again) (await import("@/server/files")).deleteFile(ws.id, saved.id);
  void wake();
  return { id: row.id };
});
