import { describe, expect, it } from "vitest";
import { fit } from "../../src/engine/sheet.ts";

describe("the drawn map", () => {
  const places = [{ lat: 42.6, lon: -99.4 }, { lat: 42.62, lon: -99.35 }, { lat: 42.61, lon: -99.36 }];
  it("keeps every place out of the strip where the zoom buttons are", () => {
    const s = fit(places, 800, 600, { pad: 40, right: 120 });
    for (const p of places) { const { x, y } = s.at(p); expect(x).toBeGreaterThanOrEqual(39.9); expect(x).toBeLessThanOrEqual(640.1); expect(y).toBeGreaterThanOrEqual(39.9); expect(y).toBeLessThanOrEqual(560.1); }
  });
  it("turns a point on the map back into its place", () => {
    const s = fit(places, 800, 600, { pad: 40, right: 120 }), q = s.at(places[2]), b = s.back(q.x, q.y);
    expect(b.lat).toBeCloseTo(places[2].lat, 7); expect(b.lon).toBeCloseTo(places[2].lon, 7);
  });
});
