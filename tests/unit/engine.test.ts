import { expect, test } from "vitest";
import { bearing, flat, metres, nearest, offset, type Place, turn } from "@/engine/geo";
import { onRoad } from "@/engine/ground";
import { joinDrive, type Known, matchKnown, type Seen } from "@/engine/join";
import { depthOf, type ForOrder, patchOrder, points, sizeOf } from "@/engine/order";
import { driveOrder } from "@/engine/run";
import { at, clean, driven, readGpx } from "@/engine/track";

const O: Place = { lat: 42.1, lon: -75.2 };
const spot = (x: number, y: number) => flat(O).from({ x, y });

test("places go to metres and back", () => {
  expect(metres(O, spot(300, 400))).toBeCloseTo(500, 0);
  expect(bearing(O, spot(100, 0))).toBeCloseTo(90, 1);
  expect(turn(350, 10)).toBe(20);
  const p = flat(O).to(offset(O, 90, 10, 2)); // facing east, right is south
  expect(p.x).toBeCloseTo(10, 3); expect(p.y).toBeCloseTo(-2, 3);
  expect(nearest(spot(50, 3), [spot(0, 0), spot(100, 0)])).toMatchObject({ off: expect.closeTo(3, 1), along: expect.closeTo(50, 1) });
  expect(nearest(O, [O])).toBeNull();
});

test("a track gives the place between two fixes, but not inside a gap or outside the drive", () => {
  const t = clean([{ ...spot(0, 100), t: 10_000 }, { ...O, t: 0 }, { ...spot(0, 100), t: 10_000 }, { ...spot(0, 900), t: 60_000 }]);
  expect(t).toHaveLength(3);
  const p = at(t, 5000)!;
  expect(flat(O).to(p).y).toBeCloseTo(50, 1);
  expect(p.speed).toBeCloseTo(10, 1); expect(turn(p.heading, 0)).toBeLessThan(0.1);
  expect(at(t, 30_000)).toBeNull(); expect(at(t, 99_000)).toBeNull();
  expect(driven(t)).toBeCloseTo(100, 0);
});

test("a jump no truck can make is dropped, and standing still keeps the direction", () => {
  expect(clean([{ ...O, t: 0 }, { ...spot(5000, 0), t: 1000 }, { ...spot(0, 10), t: 2000 }])).toHaveLength(2);
  const wait = clean([{ ...O, t: 0 }, { ...spot(0, 20), t: 2000 }, { ...spot(0.4, 20.1), t: 4000 }, { ...spot(-0.3, 19.9), t: 6000 }]);
  expect(turn(at(wait, 5000)!.heading, 0)).toBeLessThan(10);
});

test("GPX: times without a zone are UTC, points without a time are refused with a reason", () => {
  const g = (time: string) => `<gpx><trk><trkseg><trkpt lat="42.1" lon="-75.2">${time}</trkpt><trkpt lat="42.1001" lon="-75.2"><time>2026-05-01T12:00:01Z</time></trkpt></trkseg></trk></gpx>`;
  expect(readGpx(g("<time>2026-05-01T12:00:00</time>"))[0].t).toBe(Date.UTC(2026, 4, 1, 12));
  expect(readGpx(g("<time>2026-05-01T08:00:00-04:00</time>"))[0].t).toBe(Date.UTC(2026, 4, 1, 12));
  expect(() => readGpx("<gpx></gpx>")).toThrow("no track");
  expect(() => readGpx('<gpx><trkpt lat="1" lon="2"></trkpt></gpx>')).toThrow("no time");
});

test("a box becomes a distance and a width, and nothing above the horizon is on the road", () => {
  const cam = { heightM: 1.4, horizon: 0.45, view: 65 }, f = 16 / 9 / 2 / Math.tan((65 * Math.PI) / 360);
  // A hole 0.5 m wide and 0.4 m long, 8 m ahead and 1 m to the right, drawn by hand from the same flat road.
  const y = (d: number) => 0.45 + (1.4 * f) / d, x = (r: number, d: number) => 0.5 + (r * f) / d / (16 / 9);
  const got = onRoad({ x: x(0.75, 8), y: y(8.2), w: x(1.25, 8) - x(0.75, 8), h: y(7.8) - y(8.2) }, cam, 16 / 9)!;
  expect(got.ahead).toBeCloseTo(8, 1); expect(got.right).toBeCloseTo(1, 1); expect(got.widthM).toBeCloseTo(0.5, 2); expect(got.lengthM).toBeCloseTo(0.4, 1);
  expect(onRoad({ x: 0.4, y: 0.2, w: 0.1, h: 0.1 }, cam, 16 / 9)).toBeNull();
});

/** Drives north past holes at [across, along] and takes a photo every `step` metres. */
function pass(holes: [number, number][], { step = 5, shift = [0, 0], t0 = 0, noise = 0, back = false } = {}): Seen[] {
  const out: Seen[] = [], r = (() => { let s = 7 + t0; return () => ((s = (s * 16807) % 2147483647) / 2147483647 - 0.5) * 2; })();
  for (let k = 0; k <= 20; k++) {
    const y = back ? 100 - k * step : k * step, sign = back ? -1 : 1;
    holes.forEach(([hx, hy], i) => {
      const ahead = (hy - y) * sign, right = hx * sign;
      if (ahead > 3 && ahead < 20) out.push({ id: `${t0}-${k}-${i}`, kind: "pothole", photo: `${t0}-${k}`, t: t0 + k * 500, from: spot(shift[0], y + shift[1]), heading: back ? 180 : 0, ahead: ahead * (1 + noise * r()), right: right * (1 + noise * r()), widthM: 0.4 + i * 0.05, score: 0.6 });
    });
  }
  return out;
}

test("one hole in many photos is one hole, close to where it is", () => {
  const seen = pass([[1, 50]], { noise: 0.15 }), got = joinDrive(seen);
  expect(seen.length).toBeGreaterThan(2); expect(got).toHaveLength(1);
  expect(metres(got[0].place, spot(1, 50))).toBeLessThan(1);
});

test("two holes side by side, and two in a row, stay two", () => {
  expect(joinDrive(pass([[-0.8, 50], [1, 50]], { noise: 0.05 }))).toHaveLength(2);
  expect(joinDrive(pass([[1, 50], [1, 56]], { noise: 0.05 }))).toHaveLength(2);
});

test("a second drive finds the hole we know, and asks when it can't be sure", () => {
  const known = (h: [number, number][]): Known[] => joinDrive(pass(h)).map((x, i) => ({ id: `k${i}`, kind: x.kind, place: x.place, heading: x.heading, widthM: x.widthM }));
  const again = joinDrive(pass([[1, 50]], { shift: [2, -3], t0: 9e6 }));
  expect(matchKnown(again, known([[1, 50]]))).toMatchObject([{ known: "k0", sure: true }]);
  expect(matchKnown(again, known([[1, 90]]))).toMatchObject([{ known: null, sure: true }]);
  // Two known holes within reach: joined to one, but a person is asked.
  expect(matchKnown(again, known([[1, 50], [1, 55]]))[0].sure).toBe(false);
  // From the other direction the lane is not certain.
  expect(matchKnown(joinDrive(pass([[1, 50]], { back: true, t0: 9e6 })), known([[1, 50]]))).toMatchObject([{ known: "k0", sure: false }]);
});

const hole = (id: string, x: Partial<ForOrder> = {}): ForOrder => ({ id, road: "local", widthM: 0.4, depthMm: null, calls: 0, found: "2026-04-01", ...x });
test("the order adds up in the open and says why", () => {
  const got = patchOrder([hole("a"), hole("b", { road: "main", widthM: 0.7 }), hole("c", { calls: 9 }), hole("d", { depthMm: 60 })], "2026-04-16");
  expect(got.map((g) => g.id)).toEqual(["b", "d", "c", "a"]);
  for (const g of got) expect(g.why.reduce((n, w) => n + w.points, 0)).toBe(g.points);
  expect(got[1].why.map((w) => w.text)).toContain("Measured 2.4 in deep, high severity");
  expect(got[3].why.map((w) => w.text).join()).not.toMatch(/deep|depth/);
  expect(points(hole("x", { found: "2020-01-01" }), "2026-04-16").points).toBe(10 + 15 + 10);
});
test("a hole moved by hand stays where it was put", () => {
  const h = [hole("a", { road: "main" }), hole("b", { road: "bus" }), hole("c", { road: "quiet", pinned: 1 })];
  expect(patchOrder(h, "2026-04-02").map((g) => g.id)).toEqual(["c", "a", "b"]);
});
test("severity follows the federal depths, size our own classes", () => {
  expect([24, 25, 50, 51].map(depthOf)).toEqual(["low", "moderate", "moderate", "high"]);
  expect([0.29, 0.3, 0.6].map(sizeOf)).toEqual(["small", "medium", "large"]);
});
test("a run is driven without zigzag", () => {
  const stops = [0, 900, 100, 700, 300].map((x) => ({ place: spot(x, 0), x }));
  expect(driveOrder(stops, O).map((s) => s.x).filter((x) => x <= 900)).toHaveLength(5);
  const o = driveOrder(stops, null).map((s) => s.x);
  expect([o, [...o].reverse()]).toContainEqual([0, 100, 300, 700, 900]);
});
