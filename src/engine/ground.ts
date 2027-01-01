/**
 * From a box in the photo to a place and a width on the road.
 * This assumes a flat road and a level phone, so it is a rough size, good for sorting and not for buying asphalt.
 */
export type Box = { x: number; y: number; w: number; h: number };
/** Set once for each phone and truck. `horizon` is the share of the photo above the horizon line. */
export type Camera = { heightM: number; horizon: number; /** Angle of view across the photo, in degrees. */ view: number };
export type OnRoad = { ahead: number; right: number; widthM: number; lengthM: number };

/** Boxes are in shares of the photo, 0 to 1. `shape` is width divided by height of the photo. */
export function onRoad(b: Box, cam: Camera, shape: number): OnRoad | null {
  // In units of the photo's height, so one focal length serves both directions.
  const focal = shape / 2 / Math.tan((cam.view * Math.PI) / 360);
  const near = b.y + b.h - cam.horizon, far = b.y - cam.horizon;
  if (near <= 0.02) return null; // at or above the horizon: not on the road
  const dNear = (cam.heightM * focal) / near, dFar = far > 0.01 ? (cam.heightM * focal) / far : Infinity;
  const mid = b.y + b.h / 2 - cam.horizon, ahead = mid > 0.01 ? (cam.heightM * focal) / mid : dNear;
  return { ahead, right: ((b.x + b.w / 2 - 0.5) * shape * ahead) / focal, widthM: (b.w * shape * ahead) / focal, lengthM: Math.min(dFar - dNear, 20) };
}
/** The box a round hole of this width would fill, with its middle at x, y of the photo. The other way round from `onRoad`. */
export function boxAt(x: number, y: number, widthM: number, cam: Camera, shape: number): Box | null {
  const focal = shape / 2 / Math.tan((cam.view * Math.PI) / 360), down = y - cam.horizon;
  if (down <= 0.02) return null;
  const ahead = (cam.heightM * focal) / down, r = Math.min(widthM / 2, ahead * 0.45), w = (widthM * focal) / (shape * ahead), h = (cam.heightM * focal) / (ahead - r) - (cam.heightM * focal) / (ahead + r);
  return { x: x - w / 2, y: y - h / 2, w, h };
}
/** Past this a hole is a few pixels and its size is a guess. */
export const FARTHEST = 25;
