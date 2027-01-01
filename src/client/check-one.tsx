"use client";
import Link from "next/link";
import { useState } from "react";
import { useAct } from "./act";
import { Painted } from "./photo";
import { date, inch } from "./say";

type Seen = { file_id: string; x: number; y: number; w: number; h: number; pw: number; ph: number };
export type ToCheck = { id: string; number: number; road: string | null; found_on: string; times: number; width_m: number | null; score: number | null; seen: Seen[]; maybe: { id: string; number: number; state: string; metres: number; seen: Seen | null } | null; back: { number: number; patched_on: string | null } | null };

/** One hole at a time. A person says what it is. */
export function CheckOne({ h, left }: { h: ToCheck; left: number }) {
  const { act, busy, error } = useAct(), [inches, setInches] = useState(h.width_m === null ? "" : String(inch(h.width_m))), [k, setK] = useState(0);
  const changed = inches !== (h.width_m === null ? "" : String(inch(h.width_m)));
  const say = (x: Record<string, unknown>) => void act(`/api/holes/${h.id}`, x, "PATCH");
  const s = h.seen[Math.min(k, h.seen.length - 1)];
  return (
    <div className="two">
      <div className="stack">
        {s ? <Painted s={s} alt={`Photo ${k + 1} of what may be a pothole on ${h.road ?? "a road without a name"}`} lazy={false} /> : <div className="no-photo">The photo was deleted</div>}
        {h.seen.length > 1 && <div className="row" role="group" aria-label="Photos of this hole">{h.seen.map((x, i) => <button key={x.file_id + x.x} type="button" aria-pressed={i === k} onClick={() => setK(i)}>{`Photo ${i + 1}`}</button>)}</div>}
      </div>
      <div className="panel stack">
        <h2>Is this a pothole?</h2>
        <p>{h.road ?? "Road not set"}, {date(h.found_on)}. Seen in {h.seen.length || h.times} {(h.seen.length || h.times) === 1 ? "photo" : "photos"}. {left > 1 ? `${left} left to check.` : "This is the last one."}</p>
        {h.back && <p><b>Hole {h.back.number} was patched right here{h.back.patched_on ? ` on ${date(h.back.patched_on, true)}` : ""}.</b> If you keep this one, it counts as a patch that came back.</p>}
        {h.maybe && <div className="stack"><p><b>This may be hole {h.maybe.number}</b>, about {Math.max(1, Math.round(h.maybe.metres * 3.281))} feet away.</p>{h.maybe.seen && <Painted s={h.maybe.seen} alt={`Hole ${h.maybe.number}, for comparison`} />}<div className="row"><button type="button" disabled={busy} onClick={() => say({ same_as: h.maybe!.id })}>{`Same as hole ${h.maybe.number}`}</button><button type="button" disabled={busy} onClick={() => say({ not_same: true })}>A different hole</button></div></div>}
        <p data-part="field"><label htmlFor="wi">Inches across</label><input id="wi" type="number" min={1} max={240} step={1} inputMode="numeric" value={inches} onChange={(e) => setInches(e.target.value)} /><small>Worked out from the photo, so it is rough. Change it if you know better.</small></p>
        <div className="row"><button type="button" className="go" disabled={busy} onClick={() => say({ state: "open", ...(changed ? { width_in: inches === "" ? null : Number(inches) } : {}) })}>Yes, put it on the list</button><button type="button" disabled={busy} onClick={() => say({ state: "no" })}>No, not a hole</button></div>
        <p><small>We remember what you throw out, so the next drive won&apos;t ask about the same spot again.</small></p>
        <p role="alert">{error}</p>
        <Link href={`/app/holes/${h.id}`}>Open its page</Link>
      </div>
    </div>
  );
}
