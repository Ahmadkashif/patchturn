/** Road maps a town already has: GeoJSON, or a zipped shapefile such as the free county road files of the US Census. */
import { unzipSync } from "fflate";
import { flat, lengthOf, type Line, metres, type Place, real } from "./geo.ts";
import type { RoadClass } from "./order.ts";

export type RoadIn = { name: string; class: RoadClass; lines: Line[]; metres: number };
const NAMES = ["fullname", "name", "road_name", "roadname", "street", "st_name", "str_name", "label", "full_name"];
const pick = (p: Record<string, unknown>, names: string[]) => { for (const [k, v] of Object.entries(p)) if (names.includes(k.toLowerCase()) && typeof v === "string" && v.trim()) return v.trim(); return ""; };
/** Census road codes and OpenStreetMap words. Everything else starts as a local road, and the town changes it. */
function classOf(p: Record<string, unknown>): RoadClass | null {
  const code = pick(p, ["mtfcc"]), osm = pick(p, ["highway", "fclass"]);
  if (/^S(1500|16|17[1-3]|18|2)/.test(code) || /^(footway|path|cycleway|steps|track|bridleway|pedestrian|construction|proposed)/.test(osm)) return null; // not a road a town patches
  if (/^S1[12]/.test(code) || /^(motorway|trunk|primary|secondary)/.test(osm)) return "main";
  if (/^S17[4-8]/.test(code) || /^service/.test(osm)) return "quiet";
  return "local";
}
type Feature = { props: Record<string, unknown>; lines: Line[] };

function geojson(text: string): Feature[] {
  let j: { type?: string; features?: { properties?: Record<string, unknown>; geometry?: { type: string; coordinates: unknown } }[]; crs?: { properties?: { name?: string } } };
  try { j = JSON.parse(text); } catch { throw new Error("We can't read this file. It should be a GeoJSON file or a zipped shapefile."); }
  if (j?.type !== "FeatureCollection" || !Array.isArray(j.features)) throw new Error("This file has no list of roads. It should be a GeoJSON FeatureCollection.");
  const crs = j.crs?.properties?.name ?? "";
  if (crs && !/CRS84|4326|4269/.test(crs)) throw new Error("This file uses a local map grid. Save it again with latitude and longitude (WGS 84).");
  const line = (c: unknown): Line => (Array.isArray(c) ? c.map((q) => ({ lon: Number(q?.[0]), lat: Number(q?.[1]) })) : []);
  return j.features.flatMap((f) => {
    const g = f?.geometry;
    const lines = g?.type === "LineString" ? [line(g.coordinates)] : g?.type === "MultiLineString" && Array.isArray(g.coordinates) ? g.coordinates.map(line) : [];
    return lines.length ? [{ props: f.properties ?? {}, lines }] : [];
  });
}

/** Reads the lines and names of a shapefile. Layout: ESRI Shapefile Technical Description, July 1998. */
function shapefile(zip: Uint8Array): Feature[] {
  let total = 0;
  const files = unzipSync(zip, { filter: (f) => { if (!/\.(shp|dbf|prj)$/i.test(f.name)) return false; total += f.originalSize; if (total > 150e6) throw new Error("This map is too big. Cut it to your town first."); return true; } });
  const get = (end: string) => Object.entries(files).find(([n]) => n.toLowerCase().endsWith(end) && !n.includes("__MACOSX"))?.[1];
  const shp = get(".shp"), dbf = get(".dbf"), prj = get(".prj");
  if (!shp || !dbf) throw new Error("The zip needs the .shp and .dbf files of one road map.");
  if (prj && /^\s*PROJCS/i.test(new TextDecoder().decode(prj))) throw new Error("This map uses a local map grid. Save it again with latitude and longitude (WGS 84 or NAD 83).");
  const v = new DataView(shp.buffer, shp.byteOffset, shp.byteLength), d = new DataView(dbf.buffer, dbf.byteOffset, dbf.byteLength);
  if (v.byteLength < 100 || v.getInt32(0) !== 9994) throw new Error("This is not a shapefile we can read.");
  const rows = d.getUint32(4, true), head = d.getUint16(8, true), size = d.getUint16(10, true), latin = new TextDecoder("utf-8");
  const fields: { name: string; at: number; len: number }[] = [];
  for (let p = 32, at = 1; p + 32 <= head && d.getUint8(p) !== 13; p += 32) { const len = d.getUint8(p + 16); fields.push({ name: latin.decode(dbf.subarray(p, p + 11)).replace(/\0.*$/s, ""), at, len }); at += len; }
  const out: Feature[] = [];
  for (let p = 100, n = 0; p + 12 <= v.byteLength && n < rows; n++) {
    const len = v.getInt32(p + 4) * 2, q = p + 8;
    if (len < 4 || q + len > v.byteLength) break;
    if ([3, 13, 23].includes(v.getInt32(q, true))) {
      const parts = v.getInt32(q + 36, true), pts = v.getInt32(q + 40, true), at = q + 44 + parts * 4;
      if (parts < 0 || pts < 0 || at + pts * 16 > q + len) throw new Error("This shapefile is damaged.");
      const starts = Array.from({ length: parts }, (_, i) => v.getInt32(q + 44 + i * 4, true));
      const lines = starts.map((s, i) => Array.from({ length: Math.max(0, (starts[i + 1] ?? pts) - s) }, (_, k): Place => ({ lon: v.getFloat64(at + (s + k) * 16, true), lat: v.getFloat64(at + (s + k) * 16 + 8, true) })));
      const r = head + n * size;
      out.push({ props: Object.fromEntries(fields.map((f) => [f.name, latin.decode(dbf.subarray(r + f.at, r + f.at + f.len)).trim()])), lines });
    }
    p = q + len;
  }
  return out;
}

/** One entry for each road name, whatever number of pieces the map has. `near` keeps only pieces within so many metres of a place. */
export function readRoads(bytes: Uint8Array, near?: { place: Place; metres: number }): RoadIn[] {
  const found = bytes[0] === 0x50 && bytes[1] === 0x4b ? shapefile(bytes) : geojson(new TextDecoder().decode(bytes));
  const by = new Map<string, RoadIn>();
  let odd = 0;
  for (const f of found) {
    const kind = classOf(f.props);
    if (!kind) continue;
    const name = pick(f.props, NAMES).slice(0, 100) || "Road without a name";
    for (const l of f.lines) {
      if (l.length < 2) continue;
      if (!l.every(real)) { odd++; continue; }
      if (near && !l.some((p) => metres(p, near.place) <= near.metres)) continue;
      const r = by.get(name) ?? { name, class: kind, lines: [], metres: 0 };
      r.lines.push(l.map((p) => ({ lat: +p.lat.toFixed(6), lon: +p.lon.toFixed(6) }))); r.metres += lengthOf(l);
      if (kind === "main") r.class = "main";
      by.set(name, r);
    }
  }
  if (!by.size) throw new Error(odd ? "The places in this map are not latitude and longitude. Save it again as WGS 84." : near && found.length ? "None of the roads in this map are that close to your yard. Check the yard, or raise the distance." : "We found no roads in this map.");
  return [...by.values()].sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true }));
}

/** The road a place is on, if one is near enough. */
export function roadAt<T extends { lines: Line[] }>(p: Place, roads: T[], reach = 25): T | null {
  let best: T | null = null, off = reach;
  for (const r of roads) for (const l of r.lines) {
    // A quick look at the box around the line first.
    const pad = reach / 111_000, padX = pad / Math.max(0.1, Math.cos((p.lat * Math.PI) / 180));
    let n = -90, s = 90, e = -180, w = 180;
    for (const q of l) { if (q.lat > n) n = q.lat; if (q.lat < s) s = q.lat; if (q.lon > e) e = q.lon; if (q.lon < w) w = q.lon; }
    if (p.lat > n + pad || p.lat < s - pad || p.lon > e + padX || p.lon < w - padX) continue;
    const f = flat(p);
    for (let i = 1; i < l.length; i++) {
      const a = f.to(l[i - 1]), b = f.to(l[i]), dx = b.x - a.x, dy = b.y - a.y, len = dx * dx + dy * dy, t = len ? Math.min(1, Math.max(0, -(a.x * dx + a.y * dy) / len)) : 0, d = Math.hypot(a.x + t * dx, a.y + t * dy);
      if (d <= off) { off = d; best = r; }
    }
  }
  return best;
}
