/** What goes on paper: the day's run for the crew, and the year for the board. */
import fontkit from "@pdf-lib/fontkit";
import { strToU8, zipSync } from "fflate";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { type Color, PDFDocument, type PDFFont, type PDFPage, rgb } from "pdf-lib";
import sharp from "sharp";
import { closeUp } from "../engine/crop.ts";
import { depthOf, sizeOf } from "../engine/order.ts";
import { fit } from "../engine/sheet.ts";
import type { YearSum } from "../engine/year.ts";
import { readFile } from "../server/files.ts";
import { scoped } from "../server/scoped.ts";
import type { RunView } from "./runs.ts";
import { today } from "../server/zone.ts";
import { holesOf, patchList, roadsOf } from "./town.ts";

type Town = { id: string; name: string; sample: boolean };
export const longDate = (d: string) => new Date(`${d}T00:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
export const width = (m: number | null, by: "photo" | "person" = "photo") => (m === null ? "size not known" : `${by === "photo" ? "about " : ""}${Math.max(1, Math.round(m / 0.0254))} in across`);
export const depth = (mm: number | null) => (mm === null ? "" : `${+(mm / 25.4).toFixed(1)} in deep, ${depthOf(mm)} severity`);

const INK = rgb(0.11, 0.13, 0.14), SOFT = rgb(0.33, 0.36, 0.38), PAINT = rgb(0.78, 0.02, 0.36), LINE = rgb(0.72, 0.74, 0.74), WHITE = rgb(1, 1, 1);

async function book(title: string, foot: string) {
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const face = (f: string) => pdf.embedFont(readFileSync(join(process.cwd(), "assets/fonts", f)), { subset: true });
  const [text, bold] = await Promise.all([face("Overpass-Regular.ttf"), face("Overpass-ExtraBold.ttf")]);
  pdf.setTitle(title); pdf.setLanguage("en"); pdf.setCreator("Patchturn");
  const W = 612, H = 792, L = 44, R = W - 44;
  const b = {
    pdf, W, H, L, R, text, bold, page: undefined as unknown as PDFPage, y: 0,
    put(s: string, x: number, size: number, { font = text, color = INK as Color, right = false, mid = false } = {}) { b.page.drawText(s, { x: right ? x - font.widthOfTextAtSize(s, size) : mid ? x - font.widthOfTextAtSize(s, size) / 2 : x, y: b.y, size, font, color }); },
    cut(s: string, w: number, size: number, font: PDFFont = text) { let t = s; while (t && font.widthOfTextAtSize(t, size) > w) t = t.slice(0, -1); return t === s ? s : `${t.slice(0, -2).trimEnd()}...`; },
    wrap(s: string, w: number, size: number) { const out = [""]; for (const word of s.split(/\s+/)) { const t = out.at(-1) ? `${out.at(-1)} ${word}` : word; if (text.widthOfTextAtSize(t, size) <= w) out[out.length - 1] = t; else out.push(b.cut(word, w, size)); } return out; },
    next() { b.page = pdf.addPage([W, H]); b.y = H - 54; },
    room(h: number) { if (b.y - h < 52) b.next(); },
    rule(color: Color = LINE) { b.page.drawLine({ start: { x: L, y: b.y }, end: { x: R, y: b.y }, thickness: 0.6, color }); },
    async save() { const all = pdf.getPages(); all.forEach((p, i) => { b.page = p; b.wrap(foot, R - L - 50, 8).forEach((l, k, a) => { b.y = 24 + (a.length - 1 - k) * 10; b.put(l, L, 8, { color: SOFT }); }); b.y = 24; b.put(`${i + 1} of ${all.length}`, R, 8, { color: SOFT, right: true }); }); return pdf.save(); },
  };
  b.next();
  return b;
}
type Book = Awaited<ReturnType<typeof book>>;

/** Roads and numbered marks. */
function map(b: Book, ws: string, marks: { lat: number; lon: number; label: string }[], h: number, { path = false, yard = null as { lat: number; lon: number } | null } = {}) {
  const w = b.R - b.L, s = fit([...marks, ...(yard ? [yard] : [])], w, h, { least: 300 }), top = b.y;
  b.page.drawRectangle({ x: b.L, y: top - h, width: w, height: h, borderColor: LINE, borderWidth: 0.8 });
  for (const r of roadsOf(scoped(ws))) for (const l of r.lines) {
    // Pieces outside the frame are left out, piece by piece.
    const pts = l.map(s.at);
    for (let i = 1; i < pts.length; i++) { const c = clip(pts[i - 1], pts[i], w, h); if (c) b.page.drawLine({ start: { x: b.L + c[0].x, y: top - c[0].y }, end: { x: b.L + c[1].x, y: top - c[1].y }, thickness: r.class === "main" ? 2.2 : 1.1, color: LINE }); }
  }
  const at = marks.map((m) => ({ ...s.at(m), label: m.label }));
  if (path) { const way = [...(yard ? [s.at(yard)] : []), ...at]; way.forEach((p, i) => { if (i) b.page.drawLine({ start: { x: b.L + way[i - 1].x, y: top - way[i - 1].y }, end: { x: b.L + p.x, y: top - p.y }, thickness: 0.8, color: INK, dashArray: [3, 3] }); }); }
  if (yard) { const p = s.at(yard); b.page.drawRectangle({ x: b.L + p.x - 5, y: top - p.y - 5, width: 10, height: 10, color: INK }); b.y = top - p.y - 16; b.put("Yard", b.L + p.x, 8, { mid: true }); }
  for (const p of at) { b.page.drawCircle({ x: b.L + p.x, y: top - p.y, size: 8, color: PAINT, borderColor: WHITE, borderWidth: 1 }); b.y = top - p.y - 3.2; b.put(p.label, b.L + p.x, 9, { font: b.bold, color: WHITE, mid: true }); }
  b.y = top - h;
}
type Pt = { x: number; y: number };
export function clip(a: Pt, c: Pt, w: number, h: number): [Pt, Pt] | null {
  let t0 = 0, t1 = 1;
  const dx = c.x - a.x, dy = c.y - a.y;
  for (const [p, q] of [[-dx, a.x], [dx, w - a.x], [-dy, a.y], [dy, h - a.y]]) { if (p === 0) { if (q < 0) return null; } else { const r = q / p; if (p < 0) t0 = Math.max(t0, r); else t1 = Math.min(t1, r); } }
  return t0 > t1 ? null : [{ x: a.x + t0 * dx, y: a.y + t0 * dy }, { x: a.x + t1 * dx, y: a.y + t1 * dy }];
}

export async function runPdf(t: Town, v: RunView): Promise<Uint8Array> {
  const b = await book(v.run.name, `${t.name}. Made with Patchturn on ${longDate(today(t))}. Widths marked "about" are measured from a photo. No depth comes from a photo.`);
  b.put(b.cut(v.run.name, b.R - b.L, 24, b.bold), b.L, 24, { font: b.bold }); b.y -= 20;
  b.put(`${longDate(v.run.day)}. ${v.stops.length} holes. Plan for about ${Math.max(1, Math.round(v.minutes / 6) / 10)} hours of patching and ${v.bags} bags.${t.sample ? " SAMPLE DATA" : ""}`, b.L, 11, { color: SOFT }); b.y -= 14;
  map(b, t.id, v.stops.map((s, i) => ({ lat: s.lat, lon: s.lon, label: String(i + 1) })), 230, { path: true, yard: v.yard }); b.y -= 14;
  b.put("The dashed line joins the stops by straight lines. It does not know your turns or closed roads.", b.L, 8.5, { color: SOFT }); b.y -= 20;
  for (const [i, s] of v.stops.entries()) {
    b.room(104);
    const top = b.y;
    let x = b.L + 26;
    b.page.drawCircle({ x: b.L + 9, y: top - 7, size: 9, color: s.state === "patched" ? SOFT : PAINT }); b.y = top - 10.5; b.put(String(i + 1), b.L + 9, 10, { font: b.bold, color: WHITE, mid: true });
    if (s.photo) try {
      const { data } = readFile(t.id, s.photo.file_id), { pw, ph } = s.photo, v = closeUp(s.photo, pw, ph, 178 / 84), jpg = await sharp(data).extract({ left: Math.floor(v.x * pw), top: Math.floor(v.y * ph), width: Math.floor(v.w * pw), height: Math.floor(v.h * ph) }).resize(420).jpeg({ quality: 74 }).toBuffer(), im = await b.pdf.embedJpg(jpg), ww = 178, hh = 84;
      b.page.drawImage(im, { x, y: top - hh, width: ww, height: hh });
      b.page.drawRectangle({ x: x + ((s.photo.x - v.x) / v.w) * ww, y: top - ((s.photo.y + s.photo.h - v.y) / v.h) * hh, width: (s.photo.w / v.w) * ww, height: (s.photo.h / v.h) * hh, borderColor: PAINT, borderWidth: 1.4 });
    } catch { /* the photo was deleted */ }
    x += 190;
    b.y = top - 9; b.put(b.cut(`Hole ${s.number}, ${s.road}`, b.R - x, 12, b.bold), x, 12, { font: b.bold }); b.y -= 14;
    b.put(b.cut([width(s.width_m, s.width_by), depth(s.depth_mm)].filter(Boolean).join(", "), b.R - x, 10), x, 10); b.y -= 13;
    b.put(`${s.lat.toFixed(5)}, ${s.lon.toFixed(5)}`, x, 9, { color: SOFT }); b.y -= 12;
    if (s.note) for (const l of b.wrap(s.note, b.R - x, 9).slice(0, 2)) { b.put(l, x, 9, { color: SOFT }); b.y -= 11; }
    if (s.state === "patched") { b.y = top - 74; b.put(`Patched ${longDate(s.patched_on!)} by ${s.patched_name}`, x, 10, { font: b.bold }); }
    else {
      b.y = top - 74; b.page.drawRectangle({ x, y: b.y - 1, width: 10, height: 10, borderColor: INK, borderWidth: 1 }); b.put("Patched", x + 15, 9.5);
      [["Depth, in", 78], ["Bags", 142], ["Minutes", 188]].forEach(([l, dx]) => { b.put(l as string, x + (dx as number), 9.5); const e = x + (dx as number) + b.text.widthOfTextAtSize(l as string, 9.5) + 3; b.page.drawLine({ start: { x: e, y: b.y - 1 }, end: { x: e + 18, y: b.y - 1 }, thickness: 0.8, color: INK }); });
    }
    b.y = top - 92; b.rule(); b.y -= 12;
  }
  return b.save();
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export async function yearPdf(t: Town, y: YearSum): Promise<Uint8Array> {
  const b = await book(`Roads ${y.year}, ${t.name}`, `Made with Patchturn on ${longDate(today(t))}. Every hole counted here was checked by a person. Costs use the town's own rates.`);
  b.put(b.cut(`Potholes in ${y.year}`, b.R - b.L, 26, b.bold), b.L, 26, { font: b.bold }); b.y -= 20;
  b.put(`${b.cut(t.name, 380, 12)}${t.sample ? ". SAMPLE DATA" : ""}`, b.L, 12, { color: SOFT }); b.y -= 34;
  const facts: [string, string][] = [[String(y.found), "found"], [String(y.patched), "patched"], [y.days === null ? "-" : String(y.days), "days open, middle of the patched"], [money(y.cost), "spent on patches"], [String(y.open), "still open"], [money(y.openCost), "to patch those"]];
  facts.forEach(([n, l], i) => { const x = b.L + (i % 3) * 178, y0 = b.y - Math.floor(i / 3) * 50, keep = b.y; b.y = y0; b.put(n, x, 24, { font: b.bold }); b.y = y0 - 13; b.put(l, x, 9.5, { color: SOFT }); b.y = keep; }); b.y -= 92;
  b.put("Found and patched in each month", b.L, 13, { font: b.bold }); b.y -= 14;
  const top = b.y, high = 84, most = Math.max(1, ...y.months.flatMap((m) => [m.found, m.patched])), step = (b.R - b.L) / 12;
  y.months.forEach((m, i) => {
    const x = b.L + i * step, bar = (n: number, dx: number, color: Color) => { const h = (n / most) * (high - 14); if (n) b.page.drawRectangle({ x: x + dx, y: top - high, width: 14, height: Math.max(1, h), color }); b.y = top - high + h + 3; if (n) b.put(String(n), x + dx + 7, 8, { mid: true }); };
    bar(m.found, 4, PAINT); bar(m.patched, 20, INK); b.y = top - high - 11; b.put(MONTHS[i], x + 19, 8.5, { mid: true, color: SOFT });
  });
  b.y = top - high; b.rule(INK); b.y -= 26;
  b.page.drawRectangle({ x: b.L, y: b.y - 1, width: 9, height: 9, color: PAINT }); b.put("found", b.L + 13, 9.5); b.page.drawRectangle({ x: b.L + 52, y: b.y - 1, width: 9, height: 9, color: INK }); b.put("patched", b.L + 65, 9.5); b.y -= 26;
  b.put("Road by road", b.L, 13, { font: b.bold }); b.y -= 16;
  const cols: [string, number][] = [["Miles", 250], ["Found", 300], ["Patched", 356], ["Came back", 416], ["Open", 460], ["Spent", b.R - b.L]];
  const head = () => { b.put("Road", b.L, 9, { font: b.bold }); for (const [c, x] of cols) b.put(c, b.L + x, 9, { font: b.bold, right: true }); b.y -= 5; b.rule(INK); b.y -= 13; };
  head();
  if (!y.roads.length) { b.put("Nothing was found or patched this year.", b.L, 10); b.y -= 14; }
  for (const r of y.roads) {
    if (b.y < 70) { b.next(); head(); }
    b.put(b.cut(r.road, 205, 10), b.L, 10);
    [r.miles === null ? "-" : r.miles.toFixed(2), r.found, r.patched, r.back, r.open, money(r.cost)].forEach((c, i) => b.put(String(c), b.L + cols[i][1], 10, { right: true }));
    b.y -= 14.5;
  }
  b.y -= 8; b.room(40);
  for (const l of b.wrap(`"Came back" means a new hole was found where one had been patched. ${y.uncosted ? `${y.uncosted} patched holes have no cost. ` : ""}This is a count of potholes, not an engineer's rating of the pavement.`, b.R - b.L, 9)) { b.put(l, b.L, 9, { color: SOFT }); b.y -= 12; }
  return b.save();
}

type Cell = string | number | null;
/** A small spreadsheet writer. Text is stored as text, so nothing typed by a person can run as a formula. */
export function xlsx(sheets: { name: string; rows: Cell[][] }[]): Uint8Array {
  const esc = (s: string) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  const col = (i: number): string => (i >= 26 ? col(Math.floor(i / 26) - 1) : "") + String.fromCharCode(65 + (i % 26));
  const x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', main = "http://schemas.openxmlformats.org/spreadsheetml/2006/main", rel = "http://schemas.openxmlformats.org/officeDocument/2006/relationships", pkg = "http://schemas.openxmlformats.org/package/2006";
  const files: Record<string, string> = {
    "[Content_Types].xml": `${x}<Types xmlns="${pkg}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join("")}</Types>`,
    "_rels/.rels": `${x}<Relationships xmlns="${pkg}/relationships"><Relationship Id="r1" Type="${rel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    "xl/workbook.xml": `${x}<workbook xmlns="${main}" xmlns:r="${rel}"><sheets>${sheets.map((s, i) => `<sheet name="${esc(s.name)}" sheetId="${i + 1}" r:id="r${i + 1}"/>`).join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `${x}<Relationships xmlns="${pkg}/relationships">${sheets.map((_, i) => `<Relationship Id="r${i + 1}" Type="${rel}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}<Relationship Id="rs" Type="${rel}/styles" Target="styles.xml"/></Relationships>`,
    "xl/styles.xml": `${x}<styleSheet xmlns="${main}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>`,
  };
  sheets.forEach((s, n) => {
    const widths = (s.rows[0] ?? []).map((_, c) => Math.min(60, 2 + Math.max(...s.rows.slice(0, 200).map((r) => String(r[c] ?? "").length))));
    files[`xl/worksheets/sheet${n + 1}.xml`] = `${x}<worksheet xmlns="${main}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>${widths.length ? `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("")}</cols>` : ""}<sheetData>${s.rows.map((r, i) => `<row r="${i + 1}">${r.map((v, c) => (v === null ? "" : typeof v === "number" ? `<c r="${col(c)}${i + 1}"><v>${v}</v></c>` : `<c r="${col(c)}${i + 1}" t="inlineStr"${i ? "" : ' s="1"'}><is><t xml:space="preserve">${esc(v)}</t></is></c>`)).join("")}</row>`).join("")}</sheetData></worksheet>`;
  });
  return zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])));
}

export function yearXlsx(t: Town, y: YearSum): Uint8Array {
  const data = scoped(t.id), roads = new Map(roadsOf(data).map((r) => [r.id, r.name])), list = new Map(patchList({ id: t.id, data }).map((h) => [h.id, h]));
  const say = { check: "to check", open: "on the list", patched: "patched", no: "not a hole" };
  return xlsx([
    { name: String(y.year), rows: [["What", "Number"], ["Found", y.found], ["Patched", y.patched], ["Came back after a patch", y.back], ["Days open, middle of the patched", y.days], ["Spent on patches, USD", y.cost], ["Still open", y.open], ["To patch those, USD", y.openCost], ["Patched without a cost", y.uncosted]] },
    { name: "Roads", rows: [["Road", "Miles", "Found", "Patched", "Came back", "Open", "Spent, USD"], ...y.roads.map((r): Cell[] => [r.road, r.miles, r.found, r.patched, r.back, r.open, r.cost])] },
    { name: "All holes", rows: [["Hole", "Road", "Latitude", "Longitude", "State", "Place on the list", "Points", "Found", "Last seen", "Times seen", "Calls", "Width, in", "Width from", "Size", "Depth, in", "Depth measured by", "Checked by", "Patched", "Patched by", "Minutes", "Bags", "Cost, USD", "Note"],
      ...holesOf(data).map((h): Cell[] => [h.number, (h.road_id && roads.get(h.road_id)) || "", h.lat, h.lon, say[h.state], list.get(h.id)?.rank ?? null, list.get(h.id)?.points ?? null, h.found_on, h.last_seen, h.times, h.calls, h.width_m === null ? null : Math.round(h.width_m / 0.0254), h.width_by, h.width_m === null ? "" : sizeOf(h.width_m), h.depth_mm === null ? null : +(h.depth_mm / 25.4).toFixed(1), h.depth_name, h.kept_name, h.patched_on, h.patched_name, h.minutes, h.bags, h.cost, h.note])] },
  ]);
}
