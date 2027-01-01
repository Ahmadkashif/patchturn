/** The measured results, as the scripts in training/ wrote them. Every number on the site comes from here. */
import data from "./results.json" with { type: "json" };
type Score = { ap50: number; photos: number; holes: number; photos_with_holes: number; found: number; found_share: number; false_alarms: number; false_alarms_per_100_photos: number };
const sets = data.sets as { set: string; ours: Score; simple: Score }[];
export const score = (name: "it" | "br-test" | "iq-test") => sets.find((s) => s.set === name)!;
export const RESULTS = data;
const COUNTRY = [
  { set: "it", name: "Italy", about: "No photo from this country was in the training." },
  { set: "br-test", name: "Brazil", about: "Other roads of this country were in the training." },
  { set: "iq-test", name: "Iraq", about: "Other roads of this country were in the training." },
] as const;
/** The country where it found the smallest share comes first. */
export const WORST = COUNTRY.map((c) => ({ ...c, ...score(c.set) })).sort((a, b) => a.ours.found_share - b.ours.found_share);
/** About 25 feet between photos on a drive. */
export const PHOTOS_A_MILE = 211;
