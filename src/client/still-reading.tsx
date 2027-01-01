"use client";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { plural } from "./say";

/** Shows the true count, and opens the result when the last photo is read. */
export function StillReading({ id, photos: p0, waiting: w0, state: s0 }: { id: string; photos: number; waiting: number; state: string }) {
  const [s, set] = useState({ photos: p0, waiting: w0, state: s0 }), router = useRouter();
  useEffect(() => {
    const t = setInterval(async () => { const r = await fetch(`/api/drives/${id}`).catch(() => null); if (!r?.ok) return; const x = await r.json(); set({ photos: x.photos, waiting: x.waiting, state: x.drive.state }); if (x.drive.state === "done" || x.drive.state === "look") { clearInterval(t); router.refresh(); } }, 2000);
    return () => clearInterval(t);
  }, [id, router]);
  return <div className="panel stack"><p role="status">{s.state === "open" ? `Photos are still coming in from the phone. ${plural(s.photos - s.waiting, "photo")} read so far.` : `Reading the photos: ${s.photos - s.waiting} of ${s.photos}.`}</p><progress max={s.photos || 1} value={s.photos - s.waiting} aria-label="Photos read" /></div>;
}
