/** Draws what the product would blur on a fixed sample of photos, so a person can count what it missed.
 *  node training/blur-sheets.ts OUT-DIR COUNT LABELS.json FOLDER   (photos with a hole only, since only those are kept) */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
import { findOthers } from "../src/product/look.ts";

const [out, count, labels, dir] = process.argv.slice(2), all = JSON.parse(readFileSync(labels, "utf8")) as Record<string, unknown[]>;
// Evenly spread over the recordings, because photos in a row show the same street.
const holed = Object.keys(all).filter((n) => all[n].length).sort(), names = Array.from({ length: +count }, (_, i) => holed[Math.floor((i + 0.5) * holed.length / +count)]);
mkdirSync(out, { recursive: true });
const W = 640, H = 700, ROW = 3, list: string[] = [];
for (let i = 0; i < names.length; i += ROW) {
  const cells = await Promise.all(names.slice(i, i + ROW).map(async (n, k) => {
    const { road, boxes } = await findOthers(readFileSync(`${dir}/${n}`)), f = Math.min(W / road.w, H / road.h), w = Math.round(road.w * f), h = Math.round(road.h * f);
    list.push(`${i + k + 1} ${n} ${boxes.length}`);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${boxes.map((b) => `<rect x="${b.x * w}" y="${b.y * h}" width="${b.w * w}" height="${b.h * h}" fill="none" stroke="#f0f" stroke-width="2"/>`).join("")}<rect width="46" height="26" fill="#000"/><text x="6" y="20" fill="#fff" font-size="20">${i + k + 1}</text></svg>`;
    return { input: await sharp(await sharp(road.data, { raw: { width: road.w, height: road.h, channels: 3 } }).resize(w, h).png().toBuffer()).composite([{ input: Buffer.from(svg) }]).png().toBuffer(), left: k * W, top: 0 };
  }));
  await sharp({ create: { width: ROW * W, height: H, channels: 3, background: "#222" } }).composite(cells).jpeg({ quality: 88 }).toFile(`${out}/s${String(i / ROW + 1).padStart(2, "0")}.jpg`);
}
writeFileSync(`${out}/list.txt`, list.join("\n"));
console.log(names.length, "photos");
