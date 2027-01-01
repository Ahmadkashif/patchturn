/** Runs the product's own photo code over a folder and writes every box it sees, in shares of the whole photo.
 *  node training/find.ts FOLDER OUT.json [LEAST] */
import { existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { findHoles } from "../src/product/look.ts";

const [dir, out, least = "0.02"] = process.argv.slice(2), names = readdirSync(dir).filter((n) => /\.(jpe?g|png)$/i.test(n)).sort();
const done: Record<string, { w: number; h: number; boxes: number[][] }> = existsSync(`${out}.part`) ? JSON.parse(readFileSync(`${out}.part`, "utf8")) : {};
const r = (n: number) => Math.round(n * 1e5) / 1e5;
let n = 0;
for (const name of names) {
  if (done[name]) continue;
  const f = await findHoles(readFileSync(`${dir}/${name}`), Number(least));
  done[name] = { w: f.w, h: f.h, boxes: f.holes.map((b) => [b.x, f.top + b.y * (1 - f.top), b.w, b.h * (1 - f.top), b.score].map(r)) };
  if (++n % 200 === 0) { writeFileSync(`${out}.part`, JSON.stringify(done)); console.log(n, "of", names.length); }
}
writeFileSync(`${out}.part`, JSON.stringify(done));
renameSync(`${out}.part`, out);
console.log("done", names.length);
