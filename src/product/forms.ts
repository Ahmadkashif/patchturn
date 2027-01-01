/** What a request may hold. */
import { z } from "zod";
import { isDay } from "./town.ts";

export const day = z.string().refine(isDay, "Choose a day.");
export const lat = z.number().min(-85).max(85), lon = z.number().min(-180).max(180);
export const place = { lat, lon };
export const word = (max: number) => z.string().trim().max(max);
export const Fix = z.object({ ...place, t: z.number().int().min(9e11).max(5e12), off: z.number().min(0).max(1e6).optional() });
export const Camera = z.object({ heightM: z.number().min(0.6).max(3.5), horizon: z.number().min(0.1).max(0.8), view: z.number().min(30).max(125) });
export const width_in = z.number().min(1, "A width is 1 inch or more.").max(240, "That is over 20 feet wide.").nullable();
export const depth_in = z.number().min(0.1).max(24, "That is over 2 feet deep. Check the number.").nullable();
/** Without a day it is today, in the town's time zone. */
export const PatchForm = z.object({ on: day.optional(), minutes: z.number().int().min(1).max(1440).nullable().default(null), bags: z.number().min(0).max(500).nullable().default(null), depth_in: depth_in.default(null), note: word(300).optional() });
const n = (max: number) => z.number().int().min(0).max(max);
export const PointsForm = z.object({
  road: z.object({ main: n(100), bus: n(100), local: n(100), quiet: n(100) }), size: z.object({ small: n(100), medium: n(100), large: n(100) }), depth: z.object({ low: n(100), moderate: n(100), high: n(100) }),
  call: n(100), mostCalls: n(20), perWeek: n(50), mostWeeks: n(104),
});
