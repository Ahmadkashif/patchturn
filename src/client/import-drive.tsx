"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { readExif } from "@/engine/exif";
import { bearing, metres, type Place } from "@/engine/geo";
import type { Camera } from "@/engine/ground";
import { at, driven, type Fix, readGpx } from "@/engine/track";
import { STEP } from "./go-drive";
import { type MapRoad, RoadMap } from "./map";
import { plural } from "./say";
import { endLocal, jpegOf, newId, putDrive, putShot, viewAcross } from "./waiting";

const wake = () => window.dispatchEvent(new Event("patchturn-waiting"));

/** Photos that carry their own place, from any phone or camera. */
export function ImportPhotos({ workspace, camera }: { workspace: string; camera: Camera }) {
  const [say, setSay] = useState(""), [busy, setBusy] = useState(false), [bad, setBad] = useState("");
  async function take(files: File[]) {
    setBusy(true); setBad(""); setSay("Reading the photos...");
    try {
      const all: { f: File; lat: number; lon: number; t: number; heading: number | null }[] = [], no: string[] = [];
      for (const f of files) { const e = readExif(new Uint8Array(await f.slice(0, 256_000).arrayBuffer())); if (e.lat === null || e.lon === null) no.push(f.name); else all.push({ f, lat: e.lat, lon: e.lon, t: e.t ?? f.lastModified, heading: e.heading }); }
      if (!all.length) throw new Error("None of these photos says where it was taken. Turn on location for the camera app, or add the holes on the map by hand.");
      all.sort((a, b) => a.t - b.t);
      const id = newId(), first = await createImageBitmap(all[0].f);
      await putDrive({ id, workspace, source: "photos", at: all[0].t, camera: { ...camera, view: viewAcross(camera.view, first.width, first.height) }, track: [], ended: false, sent: 0 });
      let n = 0;
      for (const [i, p] of all.entries()) {
        let im: ImageBitmap; try { im = await createImageBitmap(p.f); } catch { no.push(p.f.name); continue; }
        // A photo taken while driving points the way to the next one.
        const near = [all[i + 1], all[i - 1]].find((q) => q && Math.abs(q.t - p.t) < 10_000 && metres(q, p) > 3), way = near ? (near.t > p.t ? bearing(p, near) : bearing(near, p)) : null;
        await putShot({ id: newId(), drive: id, t: p.t, lat: p.lat, lon: p.lon, heading: p.heading ?? way, photo: await jpegOf(im, im.width, im.height, 1920) }); im.close();
        setSay(`Getting photo ${++n} of ${all.length} ready...`);
      }
      const track = all.length > 1 && all.slice(1).every((p, i) => p.t - all[i].t < 10_000) ? all.map(({ lat, lon, t }) => ({ lat, lon, t })) : [];
      await endLocal(id, track); wake();
      setSay(`${plural(n, "photo")} ready. They go up from the list on this page.`);
      if (no.length) setBad(`Left out, because they have no location or could not be opened: ${no.slice(0, 8).join(", ")}${no.length > 8 ? ` and ${no.length - 8} more` : ""}.`);
    } catch (e) { setSay(""); setBad((e as Error).message); }
    setBusy(false);
  }
  return (
    <section className="panel" aria-labelledby="ph">
      <h2 id="ph">Add photos</h2>
      <p>Photos of the road from a phone that saves the location. Take them standing or driving, with the hole in the lower half.</p>
      <p data-part="field"><label htmlFor="photos">Photos (JPEG)</label><input id="photos" type="file" accept="image/jpeg" multiple disabled={busy} onChange={(e) => { const f = [...(e.target.files ?? [])]; e.target.value = ""; if (f.length) void take(f); }} /></p>
      <p role="status">{say}</p><p role="alert">{bad}</p>
    </section>
  );
}

/** A dash camera video, and the track the camera or a GPS app saved on the same drive. Both are read here. The video itself is never sent. */
export function ImportVideo({ workspace, camera, roads }: { workspace: string; camera: Camera; roads: MapRoad[] }) {
  const video = useRef<HTMLVideoElement>(null), [url, setUrl] = useState(""), [track, setTrack] = useState<Fix[]>([]), [start, setStart] = useState(0), [now, setNow] = useState(0), [length, setLength] = useState(0), [horizon, setHorizon] = useState(camera.horizon), [say, setSay] = useState(""), [bad, setBad] = useState(""), [part, setPart] = useState<number | null>(null), stop = useRef(false), made = useRef(0);
  useEffect(() => () => { stop.current = true; if (url) URL.revokeObjectURL(url); }, [url]);
  const spot = useMemo(() => (track.length ? at(track, start + now * 1000) : null), [track, start, now]);
  const begin = (t: Fix[], len: number) => { if (!t.length || !len) return; const guess = made.current - len * 1000, last = t.at(-1)!.t; setStart(guess >= t[0].t - 5000 && guess <= last ? guess : t[0].t); };
  function takeVideo(f: File | undefined) { if (!f) return; setBad(""); setSay(""); made.current = f.lastModified; setLength(0); setNow(0); setUrl(URL.createObjectURL(f)); }
  async function takeTrack(f: File | undefined) { if (!f) return; setBad(""); try { const t = readGpx(await f.text()); setTrack(t); begin(t, length); } catch (e) { setTrack([]); setBad((e as Error).message); } }
  const seek = (v: HTMLVideoElement, s: number) => new Promise<void>((ok, no) => { const t = setTimeout(() => no(new Error("This video stopped answering. Convert it to MP4 and try again.")), 15_000); v.onseeked = () => { clearTimeout(t); ok(); }; v.currentTime = s; });
  const lo = track.length ? track[0].t : 0, hi = track.length ? track.at(-1)!.t : 1;
  async function go() {
    const v = video.current!; stop.current = false; setBad(""); setPart(0);
    const id = newId();
    try {
      const times: { s: number; p: NonNullable<ReturnType<typeof at>> }[] = [];
      let last: Place | null = null;
      for (let s = 0; s < length; s += 0.1) { const p = at(track, start + s * 1000); if (p && (!last || metres(last, p) >= STEP)) { times.push({ s, p }); last = p; } }
      if (!times.length) throw new Error("The track and the video don't overlap. Move the second slider until the map fits the picture.");
      await putDrive({ id, workspace, source: "video", at: start, camera: { ...camera, horizon, view: viewAcross(camera.view, v.videoWidth, v.videoHeight) }, track: [], ended: false, sent: 0 });
      for (const [i, { s, p }] of times.entries()) {
        if (stop.current) { const { dropDrive } = await import("./waiting"); await dropDrive(id); setPart(null); setSay("Stopped. Nothing was kept."); return; }
        await seek(v, s);
        await putShot({ id: newId(), drive: id, t: start + s * 1000, lat: p.lat, lon: p.lon, heading: p.heading, photo: await jpegOf(v, v.videoWidth, v.videoHeight, 1920) });
        setPart((i + 1) / times.length);
        if (i % 20 === 19) wake();
      }
      await endLocal(id, track.filter((f) => f.t >= start - 2000 && f.t <= start + length * 1000 + 2000)); wake();
      setSay(`${plural(times.length, "photo")} taken from the video. They go up from the list on this page.`);
    } catch (e) { setBad((e as Error).message); }
    setPart(null);
  }
  return (
    <section className="panel stack" aria-labelledby="vi">
      <h2 id="vi">Add a video</h2>
      <p>A dash camera video and the GPS track (GPX) of the same drive. The video stays on this computer. Only single pictures go up.</p>
      <p data-part="field"><label htmlFor="video">Video</label><input id="video" type="file" accept="video/*" disabled={part !== null} onChange={(e) => takeVideo(e.target.files?.[0])} /></p>
      <p data-part="field"><label htmlFor="gpx">GPS track (GPX)</label><input id="gpx" type="file" accept=".gpx,application/gpx+xml,text/xml" disabled={part !== null} onChange={(e) => void takeTrack(e.target.files?.[0])} /></p>
      {url && <div style={{ position: "relative" }}><video ref={video} src={url} muted playsInline preload="auto" aria-label="Your video" onLoadedMetadata={(e) => { const l = e.currentTarget.duration; if (!Number.isFinite(l)) { setBad("This video doesn't say how long it is. Convert it to MP4 and try again."); return; } setLength(l); begin(track, l); }} onError={() => setBad("This browser can't play that video. Convert it to MP4 (H.264) and try again.")} /><div className="hz" style={{ top: `${horizon * 100}%` }} /></div>}
      {length > 0 && track.length > 0 && <>
        <p>Move through the video to a crossing you know. Then move the track until the map shows the same place.</p>
        <p data-part="field"><label htmlFor="vt">Place in the video</label><input id="vt" type="range" min="0" max={length} step="0.1" value={now} disabled={part !== null} onChange={(e) => { setNow(+e.target.value); if (video.current) video.current.currentTime = +e.target.value; }} /></p>
        <p data-part="field"><label htmlFor="ts">Place on the track when the video starts</label><input id="ts" type="range" min={lo} max={hi} step="100" value={Math.min(hi, Math.max(lo, start))} disabled={part !== null} aria-valuetext={`${Math.round((start - lo) / 1000)} seconds into the track`} onChange={(e) => setStart(+e.target.value)} /><small>{Math.round((start - lo) / 100) / 10} seconds into the track</small></p>
        <p data-part="field"><label htmlFor="vh">Horizon line</label><input id="vh" type="range" min="0.15" max="0.75" step="0.01" value={horizon} disabled={part !== null} onChange={(e) => setHorizon(+e.target.value)} /><small>Put the dashed line where a long flat road would meet the sky.</small></p>
        <RoadMap roads={roads} track={track} marks={spot ? [{ ...spot, id: "truck", label: "", say: "Where the truck is at this moment of the video" }] : []} height={300} label="The track, and where the truck is at this moment of the video" />
        <p>{spot ? `${(driven(track) / 1609.344).toFixed(1)} miles of track.` : "The track doesn't cover this moment of the video."}</p>
        {part === null ? <button type="button" className="go" onClick={go}>Use this video</button> : <><progress value={part} max={1} aria-label="Pictures taken from the video" /><button type="button" onClick={() => { stop.current = true; }}>Stop</button></>}
      </>}
      <p role="status">{say}</p><p role="alert">{bad}</p>
    </section>
  );
}
