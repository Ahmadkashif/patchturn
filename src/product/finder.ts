/**
 * What the finder may do by itself. The bars were written in docs/rules.json before the training had ended, and before any test photo was scored.
 * marks: photos without a find are deleted, and people check the finds.
 * suggests: a person goes through every photo. The finder's marks are only hints.
 * off: a person goes through every photo, and no hint is drawn.
 */
import { RESULTS } from "./results.ts";

export type Finder = "marks" | "suggests" | "off";
export const BARS = {
  marks: { found: 0.5, alarms: 10, in: ["it", "br-test", "iq-test"] },
  suggests: { found: 0.25, alarms: 25, in: ["it"] },
};
type Result = { set: string; ours: { found_share: number; false_alarms_per_100_photos: number } };
export function allowed(sets: Result[]): Finder {
  const holds = (b: (typeof BARS)["marks"]) => b.in.every((n) => { const s = sets.find((x) => x.set === n)?.ours; return !!s && s.found_share >= b.found && s.false_alarms_per_100_photos <= b.alarms; });
  return holds(BARS.marks) ? "marks" : holds(BARS.suggests) ? "suggests" : "off";
}
/** What the results allow. The website speaks of this one. */
export const FINDER = allowed(RESULTS.sets);
/** What it does on this server. PATCHTURN_FINDER can ask for less than the results allow, never for more. */
export function finder(ask = process.env.PATCHTURN_FINDER): Finder {
  const all: Finder[] = ["off", "suggests", "marks"], n = all.indexOf(ask?.trim() as Finder);
  return n < 0 ? FINDER : all[Math.min(n, all.indexOf(FINDER))];
}
