import { depthOf, sizeOf } from "@/engine/order";

export const inch = (m: number) => Math.max(1, Math.round(m / 0.0254));
export const across = (m: number | null, by: "photo" | "person" = "photo") => (m === null ? "Size not known" : `${by === "photo" ? "About " : ""}${inch(m)} in across, ${sizeOf(m)}`);
export const deep = (mm: number | null) => (mm === null ? "Depth not measured" : `${+(mm / 25.4).toFixed(1)} in deep, ${depthOf(mm)} severity`);
export const date = (d: string, year = false) => new Date(`${d.slice(0, 10)}T00:00:00Z`).toLocaleDateString("en-US", { day: "numeric", month: "short", ...(year ? { year: "numeric" } : {}), timeZone: "UTC" });
export const usd = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });
export const CLASS = { main: "Main road", bus: "School bus route", local: "Local road", quiet: "Dead end or little used" } as const;
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** A moment as a day on this device. Only for what has not been sent yet. The server knows the town's day. */
export const localDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
