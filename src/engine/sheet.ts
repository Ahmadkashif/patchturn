/** Fits places onto a flat sheet, for the map on the screen and on paper. North is up. */
import { flat, type Line, type Place } from "./geo.ts";

export type Sheet = { w: number; h: number; at: (p: Place) => { x: number; y: number }; back: (x: number, y: number) => Place; perMetre: number };
export function fit(places: Place[], w: number, h: number, { pad = 24, least = 200, right = 0 } = {}): Sheet {
  const all = places.length ? places : [{ lat: 0, lon: 0 }], f = flat(all[0]);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of all) { const q = f.to(p); x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); }
  const k = Math.min((w - right - 2 * pad) / Math.max(least, x1 - x0), (h - 2 * pad) / Math.max(least, y1 - y0)), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return { w, h, perMetre: k, at: (p) => { const q = f.to(p); return { x: (w - right) / 2 + (q.x - cx) * k, y: h / 2 - (q.y - cy) * k }; }, back: (x, y) => f.from({ x: cx + (x - (w - right) / 2) / k, y: cy - (y - h / 2) / k }) };
}
/** An SVG path, with points closer than half a unit left out. */
export function pathOf(line: Line, s: Sheet): string {
  let out = "", lx = NaN, ly = NaN;
  line.forEach((p, i) => { const { x, y } = s.at(p); if (i && i < line.length - 1 && Math.hypot(x - lx, y - ly) < 0.5) return; out += `${out ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`; lx = x; ly = y; });
  return out;
}
