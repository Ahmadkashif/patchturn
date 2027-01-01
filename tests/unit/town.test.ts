import { strToU8, zipSync } from "fflate";
import { expect, test } from "vitest";
import { inputShape, planes, read, topOf } from "@/engine/detect";
import { readRoads, roadAt } from "@/engine/roads";
import { costOf, estimate, type ForYear, type Rates, yearOf } from "@/engine/year";

const json = (features: unknown[], more = {}) => strToU8(JSON.stringify({ type: "FeatureCollection", ...more, features }));
const road = (props: object, coordinates: number[][], type = "LineString") => ({ type: "Feature", properties: props, geometry: { type, coordinates } });
/** A small real shapefile, byte by byte. */
function shp(names: [string, string][], lines: number[][][], prj = "GEOGCS[]") {
  const recs = lines.map((l, i) => { const b = new DataView(new ArrayBuffer(8 + 48 + l.length * 16)); b.setInt32(0, i + 1); b.setInt32(4, (48 + l.length * 16) / 2); b.setInt32(8, 3, true); b.setInt32(44, 1, true); b.setInt32(48, l.length, true); l.forEach(([x, y], k) => { b.setFloat64(56 + k * 16, x, true); b.setFloat64(64 + k * 16, y, true); }); return new Uint8Array(b.buffer); });
  const head = new DataView(new ArrayBuffer(100)); head.setInt32(0, 9994);
  const d = new DataView(new ArrayBuffer(32 + 64 + 1)); d.setUint32(4, names.length, true); d.setUint16(8, 97, true); d.setUint16(10, 26, true); d.setUint8(96, 13);
  const db = new Uint8Array(d.buffer); db.set(strToU8("FULLNAME"), 32); db[48] = 20; db.set(strToU8("MTFCC"), 64); db[80] = 5;
  const rows = names.map(([n, m]) => strToU8(` ${n.padEnd(20)}${m.padEnd(5)}`));
  return zipSync({ "a/roads.shp": Buffer.concat([new Uint8Array(head.buffer), ...recs]), "a/roads.dbf": Buffer.concat([db, ...rows]), "a/roads.prj": strToU8(prj) });
}

test("GeoJSON roads: pieces with one name become one road, paths are left out", () => {
  const got = readRoads(json([road({ NAME: "Mill Rd" }, [[-75, 42], [-75, 42.01]]), road({ NAME: "Mill Rd" }, [[-75, 42.01], [-75, 42.02]]), road({ name: "Trail", highway: "footway" }, [[-75, 42], [-75.1, 42]]), road({ name: "Route 9", highway: "primary" }, [[-75, 42], [-75.01, 42]])]));
  expect(got.map((r) => [r.name, r.class, r.lines.length, Math.round(r.metres / 10)])).toEqual([["Mill Rd", "local", 2, 222], ["Route 9", "main", 1, 83]]);
});
test("a zipped shapefile gives the same roads", () => {
  const got = readRoads(shp([["Mill Rd", "S1400"], ["State Rte 9", "S1200"], ["Creek walk", "S1710"]], [[[-75, 42], [-75, 42.01]], [[-75, 42], [-75.01, 42]], [[-75, 42], [-75.01, 42]]]));
  expect(got.map((r) => [r.name, r.class])).toEqual([["Mill Rd", "local"], ["State Rte 9", "main"]]);
  expect(got[0].lines[0][1]).toEqual({ lat: 42.01, lon: -75 });
});
test("maps we can't use are refused in plain words", () => {
  expect(() => readRoads(strToU8("hello"))).toThrow("GeoJSON file or a zipped shapefile");
  expect(() => readRoads(json([road({ name: "A" }, [[500000, 4600000], [500100, 4600000]])]))).toThrow("WGS 84");
  expect(() => readRoads(shp([["A", "S1400"]], [[[1, 2], [1, 3]]], "PROJCS[]"))).toThrow("local map grid");
  expect(() => readRoads(json([]))).toThrow("no roads");
  expect(() => readRoads(json([road({ name: "A" }, [[-75, 42], [-75, 42.01]])]), { place: { lat: 10, lon: 10 }, metres: 5000 })).toThrow("that close to your yard");
});
test("a hole goes to the nearest road, or to none when it is far off", () => {
  const roads = readRoads(json([road({ name: "A" }, [[-75, 42], [-75, 42.01]]), road({ name: "B" }, [[-75.0004, 42], [-75.0004, 42.01]])]));
  expect(roadAt({ lat: 42.005, lon: -75.0001 }, roads)?.name).toBe("A");
  expect(roadAt({ lat: 42.005, lon: -75.0003 }, roads)?.name).toBe("B");
  expect(roadAt({ lat: 42.005, lon: -75.002 }, roads)).toBeNull();
});

const rates: Rates = { people: 2, hourly: 30, bag_cost: 12, minutes: { small: 10, medium: 20, large: 30 }, bags: { small: 1, medium: 2, large: 4 } };
test("a patch costs people, time and bags at the town's own rates", () => {
  expect(costOf(rates, 20, 2)).toBe(44); expect(estimate(rates, 0.2)).toBe(22); expect(estimate(rates, null)).toBe(44); expect(estimate(rates, 0.9)).toBe(78);
});
test("the year counts what was found and patched in it, and what was open at its end", () => {
  const h = (x: Partial<ForYear>): ForYear => ({ state: "open", found_on: "2026-03-01", patched_on: null, cost: null, width_m: 0.4, road: "A", came_from: null, ...x });
  const y = yearOf([h({}), h({ state: "patched", patched_on: "2026-03-11", cost: 40 }), h({ state: "patched", found_on: "2025-12-30", patched_on: "2026-01-03", cost: null, road: "B" }), h({ state: "patched", patched_on: "2027-01-05", cost: 99, came_from: "x" }), h({ state: "no" }), h({ state: "check" }), h({ found_on: "2027-02-01" })], 2026, rates, { A: 1.5 }, "2027-06-01");
  expect(y).toMatchObject({ found: 3, patched: 2, back: 1, open: 2, openCost: 88, cost: 40, uncosted: 1, days: 7 });
  expect(y.months[2]).toEqual({ found: 3, patched: 1 });
  expect(y.roads.map((r) => [r.road, r.found, r.patched, r.open, r.miles])).toEqual([["A", 3, 1, 2, 1.5], ["B", 0, 1, 0, null]]);
});

test("the finder's raw answer becomes boxes, and copies are dropped", () => {
  const W = 64, H = 32, gw = 8, gh = 4, n = gw * gh, data = new Float32Array(6 * n).fill(-9);
  const at = (i: number, obj: number) => { data[i] = 0.5; data[n + i] = 0.5; data[2 * n + i] = Math.log(2); data[3 * n + i] = 0; data[4 * n + i] = obj; data[5 * n + i] = 9; };
  at(9, 3); at(10, 1);
  const got = read([{ data, dims: [1, 6, gh, gw] }], W, H, 0.3);
  expect(got).toHaveLength(2); // side by side, one third shared
  expect(got[0]).toMatchObject({ x: expect.closeTo(4 / 64), y: expect.closeTo(8 / 32), w: expect.closeTo(16 / 64), h: expect.closeTo(8 / 32), score: expect.closeTo(0.952, 2) });
  expect(read([{ data, dims: [1, 6, gh, gw] }], W, H, 0.3, 0.3)).toHaveLength(1);
});
test("the finder sees the road part at the size it was trained on", () => {
  expect(inputShape(1920, 720)).toEqual({ w: 832, h: 320 }); expect(topOf(720, 1280)).toBe(0.4);
  expect([...planes(Uint8Array.from([1, 2, 3, 4, 5, 6]), 2, 1)]).toEqual([3, 6, 2, 5, 1, 4]);
});
