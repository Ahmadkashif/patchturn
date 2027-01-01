import { wake } from "@/product/reader";
import { type Person, upload } from "./helpers";

export const spot = (note = "", more = {}) => ({ lat: 42.1, lon: -75.9, source: "staff", note, ...more });
export const hole = async (p: Person, note = "SECRET-A", more = {}) => (await p.ok("POST", "/api/holes", spot(note, more))).hole as { id: string; number: number };
export const png = Uint8Array.from(atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="), (c) => c.charCodeAt(0));
export const drive = async (p: Person, id = crypto.randomUUID()) => (await p.ok("POST", "/api/drives", { client_id: id, source: "photos", at: Date.parse("2026-04-01T16:00:00Z") })).drive as { id: string };
export const roads = upload("roads.geojson", JSON.stringify({ type: "FeatureCollection", features: [{ type: "Feature", properties: { name: "SECRET-A Road" }, geometry: { type: "LineString", coordinates: [[-75.9, 42.0], [-75.9, 42.2]] } }] }));
export const run = async (p: Person) => (await p.ok("POST", "/api/runs", { name: "SECRET-A run", day: "2026-04-01", holes: [(await hole(p)).id] })).run as { id: string; stops: string };

/**
 * One line for each address with an id in it. `make` creates the thing as its owner and returns its address.
 * The isolation test tries every method on it from another workspace. A route that is missing here fails the test.
 */
export const cases: Record<string, { make: (p: Person) => Promise<string>; change?: unknown }> = {
  "/api/files/[id]": { make: async (p) => `/api/files/${(await p.ok("POST", "/api/files", upload("secret.png", png))).file.id}` },
  "/api/drives/[id]": { make: async (p) => `/api/drives/${(await drive(p)).id}`, change: { track: [] } },
  "/api/drives/[id]/shots": { make: async (p) => `/api/drives/${(await drive(p)).id}/shots`, change: upload("x.png", png) },
  "/api/holes/[id]": { make: async (p) => `/api/holes/${(await hole(p)).id}`, change: { note: "stolen" } },
  "/api/holes/[id]/patch": { make: async (p) => `/api/holes/${(await hole(p)).id}/patch`, change: { on: "2026-12-30" } },
  "/api/photos/[id]": { make: async (p) => { const d = await drive(p), f = new FormData(); f.set("photo", new File([png], "p.png")); f.set("client_id", "one"); f.set("t", "1775000000000"); for (const k of ["lat", "lon", "heading"]) f.set(k, ""); const id = (await p.ok("POST", `/api/drives/${d.id}/shots`, f)).id; await wake(); return `/api/photos/${id}`; } },
  "/api/photos/[id]/marks": { make: async (p) => { const d = await drive(p), f = new FormData(); f.set("photo", new File([png], "p.png")); f.set("client_id", "one"); f.set("t", "1775000000000"); for (const k of ["lat", "lon", "heading"]) f.set(k, ""); const id = (await p.ok("POST", `/api/drives/${d.id}/shots`, f)).id; await wake(); return `/api/photos/${id}/marks`; }, change: { marks: [] } },
  "/api/drives/[id]/look": { make: async (p) => `/api/drives/${(await drive(p)).id}/look`, change: { photos: [], done: true } },
  "/api/roads/[id]": { make: async (p) => { await p.ok("POST", "/api/roads", roads); const { db } = await import("@/server/db"); return `/api/roads/${(db().prepare("select id from road where workspace_id = ?").get(p.ws) as { id: string }).id}`; }, change: { name: "stolen" } },
  "/api/runs/[id]": { make: async (p) => `/api/runs/${(await run(p)).id}`, change: { name: "stolen" } },
  "/api/runs/[id]/paper": { make: async (p) => `/api/runs/${(await run(p)).id}/paper` },
};

/** Routes that do not need a workspace. Everything else must answer 401 to a stranger. */
export const open = ["/api/auth/[...all]", "/api/health", "/api/sample", "/api/billing/webhook", "/api/shared/[token]", "/api/contact"];
