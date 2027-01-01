import type { Box } from "./ground.ts";
/** The part of a photo to show in a small picture, so the hole can be seen. In shares of the photo. */
export function closeUp(b: Box, pw: number, ph: number, shape = 1.9): Box {
  const w = Math.min(1, (ph / pw) * shape, Math.max(0.3, b.w * 2.2, b.h * 2 * (ph / pw) * shape)), h = (w * pw) / ph / shape, inside = (n: number, most: number) => Math.min(most, Math.max(0, n));
  return { x: inside(b.x + b.w / 2 - w / 2, 1 - w), y: inside(b.y + b.h / 2 - h / 2, 1 - h), w, h };
}
