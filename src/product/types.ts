import type { Camera } from "../engine/ground.ts";
import type { Line, Place } from "../engine/geo.ts";
import type { Finder } from "./finder.ts";
import type { Points, RoadClass, Size } from "../engine/order.ts";

export type TownRow = { id: string; yard_lat: number | null; yard_lon: number | null; people: number; hourly: number; bag_cost: number; minutes: string; bags: string; points: string | null; camera: string };
export type Town = { id: string; yard: Place | null; people: number; hourly: number; bag_cost: number; minutes: Record<Size, number>; bags: Record<Size, number>; points: Points; camera: Camera };
export type RoadRow = { id: string; name: string; class: RoadClass; lines: string; metres: number };
export type Road = Omit<RoadRow, "lines"> & { lines: Line[] };
export type DriveRow = { id: string; client_id: string; source: "phone" | "video" | "photos"; state: "open" | "reading" | "look" | "done"; finder: Finder; day: string; driver: string; track: string; metres: number; camera: string; seen: number; fresh: number; unread: number; unplaced: number; done_at: string | null; created_at: string };
export type ShotRow = { id: string; workspace_id: string; drive_id: string; client_id: string; t: number; lat: number | null; lon: number | null; heading: number | null; w: number | null; h: number | null; top: number | null; looked: number; state: "waiting" | "read" | "failed"; file_id: string | null; blurred: number };
export type SightingRow = { id: string; shot_id: string; drive_id: string; hole_id: string | null; x: number; y: number; w: number; h: number; score: number; by: "finder" | "person"; ahead: number | null; right_m: number | null; width_m: number | null };
export type HoleRow = {
  id: string; number: number; lat: number; lon: number; heading: number | null; road_id: string | null; state: "check" | "open" | "patched" | "no"; source: "drive" | "call" | "staff";
  width_m: number | null; width_by: "photo" | "person"; depth_mm: number | null; score: number | null; found_on: string; last_seen: string; times: number; calls: number; pinned: number | null; note: string; maybe_of: string | null;
  kept_name: string | null; kept_at: string | null; depth_name: string | null; patched_on: string | null; patched_name: string | null; minutes: number | null; bags: number | null; cost: number | null; came_from: string | null; created_at: string; finished_at: string | null; patched_road: string | null;
};
export type RunRow = { id: string; name: string; day: string; state: "open" | "done"; stops: string; made_name: string; created_at: string; finished_at: string | null };
export type PatchBefore = Pick<HoleRow, "minutes" | "bags" | "cost" | "width_m" | "depth_mm" | "lat" | "lon" | "note"> & { id: string; hole_id: string; patched_on: string; patched_name: string; road: string | null; changed_name: string; created_at: string };
/** `stops` holds hole numbers. */
export type RunBefore = { id: string; run_id: string; name: string; day: string; stops: string; changed_name: string; created_at: string };
