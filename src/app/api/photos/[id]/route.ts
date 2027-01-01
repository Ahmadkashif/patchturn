import { dropPhotos } from "@/product/holes";
import { assertCanDelete, photoFinished, WHY } from "@/product/finished";
import type { DriveRow, ShotRow } from "@/product/types";
import { api } from "@/server/api";
import { db } from "@/server/db";

/** Deletes one picture for good. The hole and its place stay. */
export const DELETE = api(({ ws, params }) => {
  const p = ws.data.get<ShotRow>("shot", params.id, "That photo"), d = ws.data.get<DriveRow>("drive", p.drive_id);
  assertCanDelete(ws, photoFinished(ws.id, "shot_id", p.id), WHY.photo);
  // Nobody has said yet what the marks on it are, so they go with it.
  if (d.state === "look") db().prepare("delete from sighting where shot_id = ? and workspace_id = ?").run(p.id, ws.id);
  dropPhotos(ws.id, [params.id], { always: true }); ws.record("photo.deleted"); });
