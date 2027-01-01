/** Places on the ground. No web code here. Distances are in metres, angles in degrees clockwise from north. */
export type Place = { lat: number; lon: number };
export type XY = { x: number; y: number };

const R = 6_371_008.8, RAD = Math.PI / 180;

/** Flat metres around `origin`, x east and y north. Good to well under 0.1% over a town. */
export const flat = (origin: Place) => {
  const k = Math.cos(origin.lat * RAD) * R * RAD;
  return {
    to: (p: Place): XY => ({ x: (p.lon - origin.lon) * k, y: (p.lat - origin.lat) * R * RAD }),
    from: (q: XY): Place => ({ lat: origin.lat + q.y / (R * RAD), lon: origin.lon + q.x / k }),
  };
};
export const metres = (a: Place, b: Place) => {
  const q = flat({ lat: (a.lat + b.lat) / 2, lon: a.lon }).to(b), p = flat({ lat: (a.lat + b.lat) / 2, lon: a.lon }).to(a);
  return Math.hypot(q.x - p.x, q.y - p.y);
};
export const bearing = (a: Place, b: Place) => {
  const q = flat(a).to(b);
  return (Math.atan2(q.x, q.y) / RAD + 360) % 360;
};
/** Smallest turn between two directions, 0 to 180. */
export const turn = (a: number, b: number) => Math.abs(((a - b + 540) % 360) - 180);
/** The place `ahead` metres in front of and `right` metres to the right of someone facing `heading`. */
export const offset = (p: Place, heading: number, ahead: number, right: number): Place => {
  const s = Math.sin(heading * RAD), c = Math.cos(heading * RAD);
  return flat(p).from({ x: ahead * s + right * c, y: ahead * c - right * s });
};
export const real = (p: Place) => Number.isFinite(p.lat) && Number.isFinite(p.lon) && Math.abs(p.lat) <= 85 && Math.abs(p.lon) <= 180 && !(p.lat === 0 && p.lon === 0);

export type Line = Place[];
/** Nearest point of a line: how far off it is, how far along the line, and which way the line runs there. */
export function nearest(p: Place, line: Line): { off: number; along: number; heading: number } | null {
  if (line.length < 2) return null;
  const f = flat(p);
  let best: { off: number; along: number; heading: number } | null = null, run = 0;
  for (let i = 1; i < line.length; i++) {
    const a = f.to(line[i - 1]), b = f.to(line[i]), dx = b.x - a.x, dy = b.y - a.y, len = Math.hypot(dx, dy);
    if (len === 0) continue;
    const t = Math.min(1, Math.max(0, -(a.x * dx + a.y * dy) / (len * len))), off = Math.hypot(a.x + t * dx, a.y + t * dy);
    if (!best || off < best.off) best = { off, along: run + t * len, heading: (Math.atan2(dx, dy) / RAD + 360) % 360 };
    run += len;
  }
  return best;
}
export const lengthOf = (line: Line) => line.reduce((n, p, i) => (i ? n + metres(line[i - 1], p) : 0), 0);
