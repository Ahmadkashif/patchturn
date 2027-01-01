import { expect, test } from "vitest";
import { readFileSync } from "node:fs";
import { allowed, BARS, finder, FINDER } from "@/product/finder";
import { boxAt, onRoad } from "@/engine/ground";
import { WORST } from "@/product/results";

const sets = (it: [number, number], br: [number, number] = [0.9, 1], iq: [number, number] = [0.9, 1]) => ([["it", it], ["br-test", br], ["iq-test", iq]] as const).map(([set, [f, a]]) => ({ set, ours: { found_share: f, false_alarms_per_100_photos: a } }));

test("what the finder may do follows the bars that were written down before the scores", () => {
  const rule = JSON.parse(readFileSync("docs/rules.json", "utf8")).what_the_finder_may_do;
  for (const k of ["marks", "suggests"] as const) expect(BARS[k]).toEqual({ found: rule[k].found_share_at_least, alarms: rule[k].false_alarms_per_100_photos_at_most, in: rule[k].must_hold_in });
  expect(allowed(sets([0.5, 10], [0.5, 10], [0.5, 10]))).toBe("marks");
  expect(allowed(sets([0.8, 5], [0.8, 5], [0.3, 5])), "one weak country is enough to stop it").toBe("suggests");
  expect(allowed(sets([0.5, 10.1]))).toBe("suggests");
  expect(allowed(sets([0.24, 5]))).toBe("off");
  expect(allowed(sets([0.4, 25.1]))).toBe("off");
  expect(allowed([]), "without scores it does nothing").toBe("off");
});
test("a setting can ask for less than the results allow, never for more", () => {
  expect(finder("off")).toBe("off");
  for (const ask of ["marks", "", "anything", undefined]) expect(finder(ask)).toBe(FINDER);
});
test("the worst country comes first on the site", () => {
  expect(WORST.map((w) => w.ours.found_share)).toEqual(WORST.map((w) => w.ours.found_share).sort((a, b) => a - b));
});
test("a mark of a given width covers that width on the road", () => {
  const cam = { heightM: 1.4, horizon: 0.4, view: 72 };
  for (const y of [0.55, 0.7, 0.9]) expect(onRoad(boxAt(0.5, y, 0.5, cam, 16 / 9)!, cam, 16 / 9)!.widthM).toBeCloseTo(0.5, 1);
  expect(boxAt(0.5, 0.41, 0.5, cam, 16 / 9)).toBeNull();
});
