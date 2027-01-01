"use client";
/** Drives and photos that wait on this device until there is a signal. Kept in the browser's own database. */
import type { Camera } from "@/engine/ground";
import type { Fix } from "@/engine/track";

export type LocalDrive = { id: string; workspace: string; source: "phone" | "video" | "photos"; at: number; camera: Camera; track: Fix[]; ended: boolean; server?: string; error?: string; sent: number };
export type LocalShot = { id: string; drive: string; t: number; lat: number | null; lon: number | null; heading: number | null; photo: Blob };

const open = () => new Promise<IDBDatabase>((ok, no) => {
  const r = indexedDB.open("patchturn", 1);
  r.onupgradeneeded = () => { r.result.createObjectStore("drive", { keyPath: "id" }); r.result.createObjectStore("shot", { keyPath: "id" }).createIndex("drive", "drive"); };
  r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
});
async function run<T>(store: "drive" | "shot", mode: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const d = await open();
  try { return await new Promise<T>((ok, no) => { const t = d.transaction(store, mode), r = f(t.objectStore(store)); t.oncomplete = () => ok(r.result); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); }
}
export const putDrive = (d: LocalDrive) => run("drive", "readwrite", (s) => s.put(d));
export const putShot = (p: LocalShot) => run("shot", "readwrite", (s) => s.put(p));
export const drives = (workspace: string) => run<LocalDrive[]>("drive", "readonly", (s) => s.getAll()).then((a) => a.filter((d) => d.workspace === workspace));
export const waitingOf = (drive: string) => run<number>("shot", "readonly", (s) => s.index("drive").count(drive));
const someOf = (drive: string, n: number) => run<LocalShot[]>("shot", "readonly", (s) => s.index("drive").getAll(drive, n));
/** Changes only the given parts, because the camera and the sender both write to a drive. */
async function change(id: string, x: Partial<LocalDrive>) {
  const d = await open();
  try { await new Promise<void>((ok, no) => { const t = d.transaction("drive", "readwrite"), s = t.objectStore("drive"), r = s.get(id); r.onsuccess = () => { if (r.result) s.put({ ...r.result, ...x }); }; t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); }
}
export const endLocal = (id: string, track: Fix[]) => change(id, { track, ended: true, error: undefined });
export const saveTrack = (id: string, track: Fix[]) => change(id, { track });
export async function dropDrive(id: string) {
  const d = await open();
  try { await new Promise<void>((ok, no) => { const t = d.transaction(["drive", "shot"], "readwrite"); t.objectStore("drive").delete(id); const c = t.objectStore("shot").index("drive").openCursor(id); c.onsuccess = () => { if (c.result) { c.result.delete(); c.result.continue(); } }; t.oncomplete = () => ok(); t.onerror = t.onabort = () => no(t.error); }); } finally { d.close(); }
}
/** On sign-out: the next person on this phone sees nothing. */
export async function forgetPages() { try { for (const k of await caches.keys()) await caches.delete(k); } catch { /* storage switched off */ } }

class Refused extends Error {}
/** A lost signal throws a TypeError. A "no" from the server throws Refused, with words to show. */
async function ask<T>(path: string, method: string, body: FormData | object): Promise<T> {
  const r = await fetch(path, body instanceof FormData ? { method, body } : { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  if (r.status === 429 || r.status >= 500) throw new TypeError("later");
  const out = await r.json().catch(() => ({}));
  if (!r.ok) throw new Refused(r.status === 401 ? "You are signed out. Sign in, and this drive goes up." : (out.error ?? "The server refused this drive."));
  return out as T;
}
export type Progress = { drive: string; server?: string; done?: boolean };
/** Sends what waits. Safe to call at any time: only one page sends at once, and what was sent twice is stored once. */
export async function sendWaiting(workspace: string, tell: (p: Progress) => void = () => {}): Promise<void> {
  await navigator.locks.request("patchturn-send", { ifAvailable: true }, async (lock) => {
    if (!lock) return;
    for (const d of await drives(workspace)) {
      try {
        const server = d.server ?? (await ask<{ drive: { id: string } }>("/api/drives", "POST", { client_id: d.id, source: d.source, at: Math.round(d.at), camera: d.camera })).drive.id;
        if (!d.server) await change(d.id, { server, error: undefined });
        let sent = d.sent;
        for (;;) {
          const some = await someOf(d.id, 3);
          if (!some.length) break;
          await Promise.all(some.map(async (p) => {
            const f = new FormData();
            f.set("client_id", p.id); f.set("t", String(Math.round(p.t))); for (const k of ["lat", "lon", "heading"] as const) f.set(k, p[k] === null ? "" : String(p[k]));
            f.set("photo", p.photo, "photo.jpg");
            await ask(`/api/drives/${server}/shots`, "POST", f);
            await run("shot", "readwrite", (s) => s.delete(p.id));
          }));
          await change(d.id, { sent: (sent += some.length) });
          tell({ drive: d.id, server });
        }
        const now = (await drives(workspace)).find((x) => x.id === d.id);
        if (now?.ended && !(await waitingOf(d.id))) {
          await ask(`/api/drives/${server}`, "PATCH", { track: now.track.slice(0, 20_000).map(({ lat, lon, t, off }) => ({ lat, lon, t: Math.round(t), ...(off === undefined ? {} : { off }) })) });
          await dropDrive(d.id);
          tell({ drive: d.id, server, done: true });
        }
      } catch (e) {
        if (!(e instanceof Refused)) return; // no signal: try again later
        await change(d.id, { error: e.message });
        tell({ drive: d.id });
      }
    }
  });
}
export const newId = () => crypto.randomUUID();
/** The camera's angle is known along the long side of the photo. This gives it across the photo. */
export const viewAcross = (long: number, w: number, h: number) => (w >= h ? long : Math.max(30, (Math.atan(Math.tan((long * Math.PI) / 360) * (w / h)) * 360) / Math.PI));
export async function jpegOf(src: CanvasImageSource, w: number, h: number, most: number, quality = 0.8): Promise<Blob> {
  const k = Math.min(1, most / Math.max(w, h)), c = document.createElement("canvas");
  c.width = Math.round(w * k); c.height = Math.round(h * k);
  c.getContext("2d")!.drawImage(src, 0, 0, c.width, c.height);
  return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("This device could not save the photo."))), "image/jpeg", quality));
}
