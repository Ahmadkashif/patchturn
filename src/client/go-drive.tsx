"use client";
import { useEffect, useRef, useState } from "react";
import { bearing, metres, offset } from "@/engine/geo";
import type { Camera } from "@/engine/ground";
import type { Fix } from "@/engine/track";
import { endLocal, jpegOf, type LocalShot, newId, putDrive, putShot, saveTrack, sendWaiting, viewAcross } from "./waiting";

/** One photo about every this many metres, so a hole is seen two or three times on the way past. */
export const STEP = 8;
type State = "ready" | "asking" | "looking" | "driving" | "ended";

/** On a tap we keep this many photos from before it, because the truck may be past the hole already, and one after it. */
const BACK = 2;
export function GoDrive({ workspace, camera, tap: tapFirst }: { workspace: string; camera: Camera; /** Start with photos only where somebody taps. */ tap: boolean }) {
  const [tap, setTap] = useState(tapFirst), [taps, setTaps] = useState(0);
  const video = useRef<HTMLVideoElement>(null), [state, setState] = useState<State>("ready"), [say, setSay] = useState(""), [n, setN] = useState({ photos: 0, m: 0, mph: 0 }), [horizon, setHorizon] = useState(camera.horizon), [gps, setGps] = useState("");
  const live = useRef<{ id: string; track: Fix[]; last: Fix | null; heading: number | null; watch: number; stream: MediaStream; lock?: { release(): Promise<void> }; busy: boolean; camera: Camera; saved: number; m: number; photos: number; tap: boolean; recent: LocalShot[]; want: number } | null>(null);
  useEffect(() => () => { const l = live.current; if (l) { navigator.geolocation.clearWatch(l.watch); l.stream.getTracks().forEach((t) => t.stop()); void endLocal(l.id, l.track); } }, []);

  async function look() {
    setSay(""); setState("asking");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } } });
      video.current!.srcObject = stream; await video.current!.play();
      live.current = { id: newId(), track: [], last: null, heading: null, watch: 0, stream, busy: false, camera, saved: 0, m: 0, photos: 0, tap, recent: [], want: 0 };
      setState("looking");
    } catch (e) { setState("ready"); setSay((e as Error).name === "NotAllowedError" ? "The camera is blocked for this site. Allow it in your browser's settings, then try again." : "We could not open a camera. Is another app using it?"); }
  }
  async function go() {
    const l = live.current!, v = video.current!;
    if (!navigator.geolocation) { setSay("This device can't tell where it is, so holes would have no place. Use a phone with GPS."); return; }
    l.tap = tap; l.camera = { ...camera, horizon, view: viewAcross(camera.view, v.videoWidth, v.videoHeight) };
    try { await putDrive({ id: l.id, workspace, source: "phone", at: Date.now(), camera: l.camera, track: [], ended: false, sent: 0 }); } catch { setSay("This browser won't store photos. Leave private browsing, or free some space."); return; }
    setState("driving");
    try { l.lock = await (navigator as Navigator & { wakeLock?: { request(k: "screen"): Promise<{ release(): Promise<void> }> } }).wakeLock?.request("screen"); } catch { /* the phone keeps its own screen setting */ }
    l.watch = navigator.geolocation.watchPosition((g) => void fix(g), (e) => setGps(e.code === 1 ? "Location is blocked for this site. Allow it, then start again." : "Waiting for GPS. Photos start when the phone knows where it is."), { enableHighAccuracy: true, maximumAge: 0 });
  }
  async function fix(g: GeolocationPosition) {
    const l = live.current; if (!l) return;
    const f: Fix = { lat: g.coords.latitude, lon: g.coords.longitude, t: Math.round(g.timestamp), off: g.coords.accuracy };
    if (g.coords.accuracy > 50) { setGps(`GPS is only good to ${Math.round(g.coords.accuracy * 3.281)} feet here. Waiting for better.`); return; }
    setGps("");
    if (l.track.length && f.t <= l.track.at(-1)!.t) return;
    const before = l.track.at(-1); l.track.push(f);
    const from = l.track.findLast((p) => metres(p, f) >= 5);
    l.heading = from ? bearing(from, f) : l.heading;
    if (before) l.m += metres(before, f);
    if (l.track.length - l.saved >= 30) { l.saved = l.track.length; void saveTrack(l.id, l.track); }
    const mph = (g.coords.speed ?? (before ? metres(before, f) / ((f.t - before.t) / 1000) : 0)) * 2.237;
    setN({ photos: l.photos, m: l.m, mph });
    // Phones tell us the place once a second. In between, the truck covers up to three steps, so we take those too.
    const speed = Math.max(0, g.coords.speed ?? (before ? metres(before, f) / ((f.t - before.t) / 1000) : 0));
    if (l.last && metres(l.last, f) < STEP * 0.75) return;
    l.last = f;
    const extra = Math.min(3, Math.max(1, Math.round(speed / STEP)));
    for (let i = 0; i < extra; i++) { if (i) await new Promise((r) => setTimeout(r, 1000 / extra)); if (live.current !== l) return; await shoot(l, f, speed); }
    if (l.photos % 5 < extra) void sendWaiting(workspace);
  }
  async function shoot(l: NonNullable<typeof live.current>, f: Fix, speed: number) {
    if (l.busy) return; l.busy = true;
    try {
      const v = video.current!, t = Date.now(), ahead = Math.min(2, Math.max(0, (t - f.t) / 1000)) * speed, h = l.heading;
      const place = h === null ? f : offset(f, h, ahead, 0), photo = await jpegOf(v, v.videoWidth, v.videoHeight, 1920, 0.78);
      const shot = { id: newId(), drive: l.id, t, lat: place.lat, lon: place.lon, heading: h, photo };
      if (l.tap && !l.want) { l.recent = [...l.recent, shot].slice(-BACK); return; }
      l.want = Math.max(0, l.want - 1);
      await keep(l, [shot]);
    } catch (e) { setSay((e as Error).name === "QuotaExceededError" ? "This phone is full. End the drive, and it goes up when you have a signal." : "One photo could not be saved."); } finally { l.busy = false; }
  }
  async function keep(l: NonNullable<typeof live.current>, shots: LocalShot[]) { for (const s of shots) { await putShot(s); l.photos++; } setN((x) => ({ ...x, photos: l.photos })); }
  async function here() {
    const l = live.current!, some = l.recent; l.recent = []; l.want = 1; setTaps((x) => x + 1);
    try { await keep(l, some); } catch { setSay("One photo could not be saved."); }
    void sendWaiting(workspace);
  }
  async function end() {
    const l = live.current!; live.current = null;
    navigator.geolocation.clearWatch(l.watch); l.stream.getTracks().forEach((t) => t.stop()); void l.lock?.release();
    await endLocal(l.id, l.track); setState("ended"); window.dispatchEvent(new Event("patchturn-waiting"));
  }
  return (
    <section className="panel live stack" aria-labelledby="go">
      <h2 id="go">Drive with this phone</h2>
      {state === "ready" && <><ol><li>Fix the phone to the dashboard or windshield, sideways, with a clear view of the road.</li><li>Open the camera here and set the line on the horizon.</li><li>Press Start and drive your normal route in daylight, on a dry road.</li></ol><p>Leave this page open while you drive. No signal is needed: photos wait on the phone and go up later. Use a mount, and don&apos;t touch the phone while you drive.</p></>}
      <div style={{ position: "relative" }} hidden={state === "ready" || state === "ended"}>
        <video ref={video} muted playsInline aria-label="What the camera sees" />
        {state === "looking" && <div className="hz" style={{ top: `${horizon * 100}%` }} />}
      </div>
      {state === "asking" && <p>Opening the camera. Say yes if your browser asks.</p>}
      {state === "looking" && <>
        <p data-part="field"><label htmlFor="hz">Horizon line</label><input id="hz" type="range" min="0.15" max="0.75" step="0.01" value={horizon} onChange={(e) => setHorizon(+e.target.value)} /><small>Put the dashed line where a long flat road would meet the sky. Sizes are measured from it.</small></p>
        <fieldset className="stack"><legend>When to take photos</legend>
          <label><input type="radio" name="when" checked={!tap} onChange={() => setTap(false)} /> All the way, about every 25 feet</label>
          <label><input type="radio" name="when" checked={tap} onChange={() => setTap(true)} /> Only where a passenger taps the screen</label></fieldset>
        <button type="button" className="go" onClick={go}>Start</button></>}
      {state === "ready" && <button type="button" className="go" onClick={look}>Open the camera</button>}
      {state === "driving" && <><dl className="facts"><div><dt>photos taken</dt><dd className="big">{n.photos}</dd></div><div><dt>miles</dt><dd className="big">{(n.m / 1609.344).toFixed(1)}</dd></div><div><dt>mph</dt><dd className="big">{Math.round(n.mph)}</dd></div></dl>
        {tap && <><button type="button" className="tap" onClick={here}>Hole here</button><p role="status">{taps ? `${taps} marked. ` : ""}For the passenger. Tap as you come up to a hole or just after it.</p></>}
        {n.mph > 40 && <p>Holes are harder to see in photos above 40 mph.</p>}
        <button type="button" className="go" onClick={end}>End the drive</button></>}
      {state === "ended" && <><p>{n.photos ? "The drive is saved on this phone. It goes up from the list below." : tap && !taps ? "No photo was kept, because nobody tapped the screen." : "No photo was taken, because the phone never knew it was moving. Check that location is allowed, then try again."}</p><button type="button" onClick={() => { setN({ photos: 0, m: 0, mph: 0 }); setTaps(0); setState("ready"); }}>Start another drive</button></>}
      <p role="status">{gps}</p><p role="alert">{say}</p>
    </section>
  );
}
