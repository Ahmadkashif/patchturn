/** Where the truck was at each moment. */
import { bearing, metres, type Place, real } from "./geo.ts";

/** `t` in milliseconds since 1970, `off` the phone's own guess of its error in metres. */
export type Fix = Place & { t: number; off?: number };
export type Spot = Place & { heading: number; speed: number };

/** A gap longer than this has no known place in it. */
export const LONGEST_GAP = 15_000;
/** Below this the direction from GPS is noise, so the last good direction is kept. */
const CRAWL = 1.5;

/** Sorts, drops repeats, bad places and jumps no truck can make. */
export function clean(fixes: Fix[], worst = 50): Fix[] {
  const out: Fix[] = [];
  for (const f of [...fixes].filter((x) => real(x) && Number.isFinite(x.t) && (x.off ?? 0) <= worst).sort((a, b) => a.t - b.t)) {
    const last = out.at(-1);
    if (last && f.t === last.t) continue;
    if (last && f.t - last.t < 60_000 && metres(last, f) / ((f.t - last.t) / 1000) > 60) continue;
    out.push(f);
  }
  return out;
}

/** Place, direction and speed at a moment, or null when the track doesn't cover it. */
export function at(track: Fix[], t: number): Spot | null {
  if (track.length < 2 || t < track[0].t || t > track.at(-1)!.t) return null;
  let lo = 0, hi = track.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (track[m].t <= t) lo = m; else hi = m; }
  const a = track[lo], b = track[hi];
  if (b.t - a.t > LONGEST_GAP) return null;
  const k = (t - a.t) / (b.t - a.t), speed = metres(a, b) / ((b.t - a.t) / 1000);
  // The direction is taken over at least 5 metres, back from here, so GPS noise doesn't spin the truck.
  let from = lo;
  while (from > 0 && metres(track[from], b) < 5 && b.t - track[from].t < 60_000) from--;
  let heading = bearing(track[from], b);
  if (speed < CRAWL && metres(track[from], b) < 5) {
    let to = hi;
    while (to < track.length - 1 && metres(a, track[to]) < 5) to++;
    heading = bearing(a, track[to]);
  }
  return { lat: a.lat + (b.lat - a.lat) * k, lon: a.lon + (b.lon - a.lon) * k, heading, speed };
}

const LIMIT = 200_000;
/** Reads the track points of a GPX file. Points without a time can't be matched to a video, so they are refused. */
export function readGpx(text: string): Fix[] {
  const out: Fix[] = [];
  let seen = 0;
  for (const m of text.matchAll(/<(?:\w+:)?trkpt\b([^>]*)>([\s\S]*?)<\/(?:\w+:)?trkpt>/g)) {
    if (++seen > LIMIT) throw new Error("This track has more than 200,000 points. Split it into days.");
    const lat = /\blat\s*=\s*["']([^"']+)["']/.exec(m[1])?.[1], lon = /\blon\s*=\s*["']([^"']+)["']/.exec(m[1])?.[1], time = /<(?:\w+:)?time>\s*([^<]+?)\s*</.exec(m[2])?.[1];
    if (lat === undefined || lon === undefined || !time) continue;
    // A time without a zone is UTC in GPX. JavaScript would read it as local time.
    const t = Date.parse(/(?:Z|[+-]\d\d:?\d\d)$/i.test(time) ? time : `${time}Z`);
    out.push({ lat: Number(lat), lon: Number(lon), t });
  }
  if (!seen) throw new Error("There is no track in this file. We need a GPX file with track points.");
  if (!out.length) throw new Error("The points in this track have no time, so they can't be matched to the video.");
  return clean(out);
}
/** Metres driven, leaving out gaps. */
export const driven = (track: Fix[]) => track.reduce((n, f, i) => (i && f.t - track[i - 1].t <= LONGEST_GAP ? n + metres(track[i - 1], f) : n), 0);
