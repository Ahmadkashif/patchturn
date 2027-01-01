/** Runs the two finders on one photo. Nothing here touches the database, so the measuring scripts run this same code. */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import type * as Ort from "onnxruntime-node";
import sharp from "sharp";
import { AREA, type Found, inputShape, type Maps, planes, read, topOf } from "../engine/detect.ts";

export const MODEL = "patchturn-1", OTHERS = "yolox-tiny-coco";
/** The least score worth looking at. Set on tuning photos: see docs/METHOD.md. */
export const LEAST = 0.31;
/** People and vehicles are blurred on a weaker sign than we would need to name them. */
const BLUR_LEAST = 0.15;
/** Person, bicycle, car, motorcycle, bus, truck in the COCO list. Not train: it takes long kerbs for trains, and the blur then covers the road. */
const HIDE = [0, 1, 2, 3, 5, 7];

const kept = globalThis as typeof globalThis & { __models?: Map<string, Promise<Ort.InferenceSession>> };
/** This library sends usage data to its maker unless told not to, and it reads that setting when it loads. */
const runtime = () => { process.env.ORT_DISABLE_TELEMETRY = "1"; return import("onnxruntime-node"); };
function session(name: string) {
  const all = (kept.__models ??= new Map());
  if (!all.has(name)) all.set(name, runtime().then((ort) => ort.InferenceSession.create(readFileSync(join(process.cwd(), "models", `${name}.onnx`)), { intraOpNumThreads: 4, graphOptimizationLevel: "all" })));
  return all.get(name)!;
}
type Img = { data: Buffer; w: number; h: number };
async function look(name: string, im: Img, area: number, least: number, same?: number): Promise<Found[]> {
  const s = inputShape(im.w, im.h, area), small = await sharp(im.data, { raw: { width: im.w, height: im.h, channels: 3 } }).resize(s.w, s.h, { fit: "fill" }).raw().toBuffer();
  const { Tensor } = await runtime(), out = await (await session(name)).run({ photo: new Tensor("float32", planes(small, s.w, s.h), [1, 3, s.h, s.w]) });
  return read(["a", "b", "c"].map((k) => ({ data: out[k].data as Float32Array, dims: out[k].dims })) as Maps, s.w, s.h, least, same);
}

export class Unreadable extends Error {}
export type Read = { holes: Found[]; jpeg: Buffer | null; w: number; h: number; full: { w: number; h: number }; top: number; hidden: number };
async function roadPart(bytes: Uint8Array) {
  const { data, info } = await sharp(bytes, { limitInputPixels: 60e6 }).rotate().resize(1920, 1920, { fit: "inside", withoutEnlargement: true }).removeAlpha().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true }).catch(() => { throw new Unreadable(); });
  const w = info.width, H = info.height, cut = Math.round(H * topOf(w, H)), h = H - cut;
  if (w < 320 || h < 120) throw new Unreadable();
  return { road: { data: data.subarray(cut * w * 3), w, h } as Img, w, H, cut, h };
}
/** Holes only, for measuring. */
export async function findHoles(bytes: Uint8Array, least: number) {
  const { road, w, H, cut } = await roadPart(bytes);
  return { w, h: H, top: cut / H, holes: await look(MODEL, road, AREA, least) };
}
const others = async (road: Img) => (await look(OTHERS, road, 960 * 384, BLUR_LEAST, 0.7)).filter((f) => HIDE.includes(f.kind));
/** What would be blurred, with the road part itself, for measuring the blur by eye. */
export async function findOthers(bytes: Uint8Array) { const { road } = await roadPart(bytes); return { road, boxes: await others(road) }; }
/** Boxes are in shares of the road part, which is also the picture that is kept. */
export async function readPhoto(bytes: Uint8Array, { least = LEAST, find = true, keep = false }: { least?: number; /** Off when the finder is switched off. */ find?: boolean; /** Keep the picture without a find too, because a person will look at it. */ keep?: boolean } = {}): Promise<Read> {
  const { road, w, H, cut, h } = await roadPart(bytes), holes = find ? await look(MODEL, road, AREA, least) : [];
  if (!holes.length && !keep) return { holes, jpeg: null, w, h, full: { w, h: H }, top: cut / H, hidden: 0 };
  const hide = await others(road);
  const k = Math.min(1, 1280 / w), W2 = Math.round(w * k), H2 = Math.round(h * k), clear = await sharp(road.data, { raw: { width: w, height: h, channels: 3 } }).resize(W2, H2, { fit: "fill" }).raw().toBuffer();
  const covers = await Promise.all(hide.flatMap((b) => {
    // A little wider than the box, because a plate or a face often sits at its edge.
    const p = 0.06, x0 = Math.max(0, Math.floor((b.x - b.w * p) * W2)), y0 = Math.max(0, Math.floor((b.y - b.h * p) * H2)), x1 = Math.min(W2, Math.ceil((b.x + b.w * (1 + p)) * W2)), y1 = Math.min(H2, Math.ceil((b.y + b.h * (1 + p)) * H2)), bw = x1 - x0, bh = y1 - y0;
    if (bw < 2 || bh < 2) return [];
    const cell = Math.max(8, Math.round(Math.max(bw, bh) / 9));
    return [(async () => {
      const tiny = await sharp(clear, { raw: { width: W2, height: H2, channels: 3 } }).extract({ left: x0, top: y0, width: bw, height: bh }).resize(Math.max(1, Math.round(bw / cell)), Math.max(1, Math.round(bh / cell)), { fit: "fill", kernel: "cubic" }).raw().toBuffer({ resolveWithObject: true });
      return { input: await sharp(tiny.data, { raw: { width: tiny.info.width, height: tiny.info.height, channels: 3 } }).resize(bw, bh, { fit: "fill", kernel: "cubic" }).png().toBuffer(), left: x0, top: y0 };
    })()];
  }));
  // Written again from the pixels, so the place and time data of the original file are gone.
  const jpeg = await sharp(clear, { raw: { width: W2, height: H2, channels: 3 } }).composite(covers).jpeg({ quality: 76, mozjpeg: true }).toBuffer();
  return { holes, jpeg, w: W2, h: H2, full: { w, h: H }, top: cut / H, hidden: covers.length };
}
