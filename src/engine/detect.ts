/** Turns a photo into the finder's input, and its raw answer into boxes. No web code, no picture library. */
import type { Box } from "./ground.ts";

/** Trained at this many pixels, in whatever shape the road part has. */
export const AREA = 832 * 320;
/** The road part of a photo starts this far down. Wide photos: the lower two thirds. Upright ones: the lower 60%. */
export const topOf = (w: number, h: number) => (w >= h ? 1 / 3 : 0.4);
export function inputShape(w: number, h: number, area = AREA) {
  const a = w / h, high = Math.sqrt(area / a), snap = (n: number) => Math.max(32, Math.round(n / 32) * 32);
  return { w: snap(high * a), h: snap(high) };
}
export type Found = Box & { score: number; kind: number };
export type Maps = { data: Float32Array; dims: readonly number[] }[];
const sig = (v: number) => 1 / (1 + Math.exp(-v));

/** RGB bytes to the input the finder was trained on: blue, green, red planes, 0 to 255. */
export function planes(rgb: Uint8Array, w: number, h: number): Float32Array {
  const n = w * h, out = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { out[i] = rgb[i * 3 + 2]; out[n + i] = rgb[i * 3 + 1]; out[2 * n + i] = rgb[i * 3]; }
  return out;
}
export const overlap = (a: Box, b: Box) => {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x), h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  if (w <= 0 || h <= 0) return 0;
  return (w * h) / (a.w * a.h + b.w * b.h - w * h);
};
/** Boxes in shares of the input, best first, with copies of the same box dropped. */
export function read(maps: Maps, W: number, H: number, least: number, same = 0.5): Found[] {
  const all: Found[] = [];
  for (const { data, dims } of maps) {
    const [, c, gh, gw] = dims, n = gh * gw, step = H / gh;
    for (let i = 0; i < n; i++) {
      const obj = sig(data[4 * n + i]);
      if (obj < least) continue;
      let kind = 0, top = -Infinity;
      for (let k = 5; k < c; k++) if (data[k * n + i] > top) { top = data[k * n + i]; kind = k - 5; }
      const score = obj * sig(top);
      if (score < least) continue;
      const w = Math.exp(Math.min(8, data[2 * n + i])) * step, h = Math.exp(Math.min(8, data[3 * n + i])) * step, cx = (data[i] + (i % gw)) * step, cy = (data[n + i] + Math.floor(i / gw)) * step;
      const x0 = Math.max(0, cx - w / 2) / W, y0 = Math.max(0, cy - h / 2) / H, x1 = Math.min(W, cx + w / 2) / W, y1 = Math.min(H, cy + h / 2) / H;
      if (x1 > x0 && y1 > y0) all.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0, score, kind });
    }
  }
  const out: Found[] = [];
  for (const b of all.sort((p, q) => q.score - p.score)) if (!out.some((o) => o.kind === b.kind && overlap(o, b) > same)) out.push(b);
  return out;
}
