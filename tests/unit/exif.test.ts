import { expect, test } from "vitest";
import { readExif } from "@/engine/exif";

/** A JPEG that is only its header, with the tags a phone writes. */
export function jpeg(gps: [number, number, number, number[] | string][], le: boolean) {
  const b = new DataView(new ArrayBuffer(600)), o = 12;
  b.setUint32(0, 0xffd8ffe1); b.setUint16(4, 594); b.setUint32(6, 0x45786966);
  const w16 = (p: number, x: number) => b.setUint16(o + p, x, le), w32 = (p: number, x: number) => b.setUint32(o + p, x, le);
  b.setUint16(o, le ? 0x4949 : 0x4d4d); w16(2, 42); w32(4, 8); w16(8, 1); w16(10, 0x8825); w16(12, 4); w32(14, 1); w32(18, 30); w16(30, gps.length);
  let data = 30 + 2 + gps.length * 12 + 4;
  gps.forEach(([tag, type, n, x], i) => {
    const e = 32 + i * 12;
    w16(e, tag); w16(e + 2, type); w32(e + 4, n);
    if (typeof x === "string") { const p = n > 4 ? data : e + 8; if (n > 4) { w32(e + 8, data); data += n; } for (let k = 0; k < x.length; k++) b.setUint8(o + p + k, x.charCodeAt(k)); }
    else { w32(e + 8, data); for (const q of x) { w32(data, q); data += 4; } }
  });
  return new Uint8Array(b.buffer);
}
const tags: [number, number, number, number[] | string][] = [[1, 2, 2, "N"], [2, 5, 3, [42, 1, 30, 1, 3600, 100]], [3, 2, 2, "W"], [4, 5, 3, [75, 1, 15, 1, 0, 1]], [7, 5, 3, [14, 1, 5, 1, 30, 1]], [0x11, 5, 1, [900, 10]], [0x1d, 2, 11, "2026:04:02"]];

test.each([true, false])("place, time and direction from a photo, whichever byte order (%s)", (le) => {
  const p = readExif(jpeg(tags, le));
  expect(p.lat).toBeCloseTo(42.51, 6); expect(p.lon).toBeCloseTo(-75.25, 6); expect(p.heading).toBe(90); expect(p.t).toBe(Date.UTC(2026, 3, 2, 14, 5, 30));
});
test("a photo without a place, a broken one and a text file give nothing", () => {
  const none = { lat: null, lon: null, t: null, heading: null };
  expect(readExif(jpeg([[1, 2, 2, "N"]], true))).toEqual(none);
  expect(readExif(jpeg(tags, true).subarray(0, 90))).toEqual(none);
  expect(readExif(new TextEncoder().encode("hello"))).toEqual(none);
});
