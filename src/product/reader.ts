/** Reads photos one at a time in the background. A photo with no hole is deleted at once, unless a person will go through the photos. In those we keep, people and vehicles are blurred before the photo is kept. */
import type { Camera } from "../engine/ground.ts";
import { db } from "../server/db.ts";
import { deleteFile, readFile, saveFile } from "../server/files.ts";
import { scoped } from "../server/scoped.ts";
import { finish, onTheRoad } from "./drives.ts";
import type { Finder } from "./finder.ts";
import { readPhoto, Unreadable } from "./look.ts";
import type { ShotRow } from "./types.ts";

const kept = globalThis as typeof globalThis & { __reading?: Promise<void> | null };

async function one(p: ShotRow) {
  const data = scoped(p.workspace_id), first = p.file_id!;
  try {
    const d = db().prepare("select camera, finder from drive where id = ?").get(p.drive_id) as { camera: string; finder: Finder }, camera = JSON.parse(d.camera) as Camera, r = await readPhoto(readFile(p.workspace_id, first).data, { find: d.finder !== "off", keep: d.finder !== "marks" });
    const file = r.jpeg && data.find("shot", p.id) ? await saveFile(p.workspace_id, null, { name: "road.jpg", bytes: new Uint8Array(r.jpeg) }) : null;
    db().transaction(() => {
      if (!data.find("shot", p.id)) return; // the drive was deleted while we read
      for (const b of r.holes) data.insert("sighting", { shot_id: p.id, drive_id: p.drive_id, x: b.x, y: b.y, w: b.w, h: b.h, score: b.score, ...onTheRoad(b, r.top, r.w / r.h, camera) });
      data.update("shot", p.id, { state: "read", file_id: file?.id ?? null, w: r.w, h: r.h, top: r.top, blurred: r.hidden });
    })();
    if (file && !data.find("shot", p.id)) deleteFile(p.workspace_id, file.id);
  } catch (e) {
    if (!(e instanceof Unreadable)) console.error("Reading a photo failed", p.id, e);
    if (data.find("shot", p.id)) data.update("shot", p.id, { state: "failed", file_id: null });
  }
  // The original goes in every case.
  try { deleteFile(p.workspace_id, first); } catch { /* it went with its drive */ }
}

/** Starts reading if nothing reads yet. Photos waiting from before a restart are taken too. Towns take turns, so one long drive doesn't hold up the others. */
export function wake(): Promise<void> {
  return (kept.__reading ??= (async () => {
    const turn = new Map<string, number>();
    let n = 0;
    for (;;) {
      const waiting = db().prepare("select workspace_id, min(created_at) from shot where state = 'waiting' and file_id is not null group by workspace_id").all() as { workspace_id: string }[];
      if (!waiting.length) break;
      const ws = waiting.sort((a, b) => (turn.get(a.workspace_id) ?? 0) - (turn.get(b.workspace_id) ?? 0))[0].workspace_id;
      turn.set(ws, ++n);
      const p = db().prepare("select * from shot where workspace_id = ? and state = 'waiting' and file_id is not null order by created_at, t limit 1").get(ws) as ShotRow;
      await one(p);
      finish(p.drive_id);
    }
  })().catch((e) => console.error("Reader", e)).finally(() => { kept.__reading = null; }));
}
