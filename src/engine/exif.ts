/** The place, time and direction a phone writes into a JPEG. Reads only what it needs. Exif 2.32, CIPA DC-008. */
export type PhotoPlace = { lat: number | null; lon: number | null; t: number | null; heading: number | null };

export function readExif(file: Uint8Array): PhotoPlace {
  const none: PhotoPlace = { lat: null, lon: null, t: null, heading: null }, v = new DataView(file.buffer, file.byteOffset, file.byteLength);
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return none;
  for (let p = 2; p + 4 <= v.byteLength && v.getUint8(p) === 0xff; p += 2 + v.getUint16(p + 2)) {
    if (v.getUint16(p) === 0xffda) break;
    if (v.getUint16(p) !== 0xffe1 || p + 18 > v.byteLength || v.getUint32(p + 4) !== 0x45786966) continue;
    try { return tiff(new DataView(v.buffer, v.byteOffset + p + 10, Math.min(v.getUint16(p + 2) - 8, v.byteLength - p - 10))); } catch { return none; }
  }
  return none;
}
function tiff(v: DataView): PhotoPlace {
  const le = v.getUint16(0) === 0x4949, u16 = (p: number) => v.getUint16(p, le), u32 = (p: number) => v.getUint32(p, le);
  const SIZE: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };
  const dir = (at: number) => { const out = new Map<number, { type: number; n: number; p: number }>(); for (let i = 0, n = u16(at); i < n && i < 500; i++) { const e = at + 2 + i * 12, type = u16(e + 2), c = u32(e + 4); out.set(u16(e), { type, n: c, p: (SIZE[type] ?? 1) * c > 4 ? u32(e + 8) : e + 8 }); } return out; };
  const text = (e?: { n: number; p: number }) => { if (!e) return ""; let s = ""; for (let i = 0; i < Math.min(e.n, 40); i++) { const c = v.getUint8(e.p + i); if (c) s += String.fromCharCode(c); } return s; };
  const ratio = (e: { p: number }, i = 0) => u32(e.p + i * 8) / u32(e.p + i * 8 + 4);
  const zero = dir(u32(4)), exif = zero.has(0x8769) ? dir(u32(zero.get(0x8769)!.p)) : new Map(), gps = zero.has(0x8825) ? dir(u32(zero.get(0x8825)!.p)) : new Map();
  const angle = (tag: number, ref: number, neg: string) => { const e = gps.get(tag); if (!e || e.n < 3) return null; const d = ratio(e) + ratio(e, 1) / 60 + ratio(e, 2) / 3600; return Number.isFinite(d) ? d * (text(gps.get(ref)) === neg ? -1 : 1) : null; };
  let lat = angle(2, 1, "S"), lon = angle(4, 3, "W");
  if (lat === null || lon === null || (lat === 0 && lon === 0) || Math.abs(lat) > 85 || Math.abs(lon) > 180) lat = lon = null;
  const date = text(gps.get(0x1d)), time = gps.get(7), taken = text(exif.get(0x9003)), zone = text(exif.get(0x9011));
  let t: number | null = null;
  if (date && time?.n === 3) t = Date.parse(`${date.replaceAll(":", "-")}T00:00:00Z`) + (ratio(time) * 3600 + ratio(time, 1) * 60 + ratio(time, 2)) * 1000;
  // The camera's own clock has no zone in older files. Then we read it as the zone of this device.
  if (t === null || !Number.isFinite(t)) t = taken ? Date.parse(`${taken.slice(0, 10).replaceAll(":", "-")}T${taken.slice(11, 19)}${/^[+-]\d\d:\d\d$/.test(zone) ? zone : ""}`) : null;
  const h = gps.get(0x11), heading = h ? ratio(h) : null;
  return { lat, lon, t: t !== null && Number.isFinite(t) ? Math.round(t) : null, heading: heading !== null && heading >= 0 && heading <= 360 ? heading : null };
}
