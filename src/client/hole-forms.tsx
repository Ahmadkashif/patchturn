"use client";
import { useState } from "react";
import type { Place } from "@/engine/geo";
import { useAct } from "./act";
import { Field, Form } from "./form";
import type { MapRoad, Mark } from "./map";
import { PlaceField } from "./place-field";
import { send } from "./send";

const num = (s: string | undefined) => (s === undefined || s.trim() === "" ? null : Number(s));

export function AddHole({ roads, yard, marks }: { roads: MapRoad[]; yard: Place | null; marks: Mark[] }) {
  const [place, setPlace] = useState<Place | null>(null);
  return (
    <Form button="Put it on the list" className="stack" action={async (v) => {
      if (!place) throw new Error("Choose where the hole is.");
      const { hole } = await send<{ hole: { id: string } }>("/api/holes", { ...place, source: v.source, width_in: num(v.width_in), depth_in: num(v.depth_in), note: v.note });
      window.location.assign(`/app/holes/${hole.id}`);
    }}>
      <fieldset style={{ border: 0, padding: 0, margin: 0 }}><legend style={{ fontWeight: 700 }}>Where did it come from?</legend><label className="tick"><input type="radio" name="source" value="call" defaultChecked />A resident called</label><label className="tick"><input type="radio" name="source" value="staff" />Someone on the crew saw it</label></fieldset>
      <PlaceField roads={roads} yard={yard} marks={marks} value={place} change={setPlace} what="where the hole is" />
      <div className="row" style={{ alignItems: "start" }}><div style={{ flex: "1 1 8rem" }}><Field label="Inches across" name="width_in" type="number" min={1} max={240} step={1} required={false} hint="Leave empty if nobody measured." /></div><div style={{ flex: "1 1 8rem" }}><Field label="Inches deep" name="depth_in" type="number" min={0.1} max={24} step={0.1} required={false} hint="Only if someone measured it." /></div></div>
      <Field label="Note" name="note" maxLength={500} required={false} hint="Don't write the caller's name or number here unless you need it." />
    </Form>
  );
}

export function PatchHole({ id, foundOn, today }: { id: string; foundOn: string; today: string }) {
  return (
    <Form button="Mark it patched" action={async (v) => { await send(`/api/holes/${id}/patch`, { on: v.on, minutes: num(v.minutes), bags: num(v.bags), depth_in: num(v.depth_in), note: v.note || undefined }); window.location.reload(); }}>
      <Field label="Day" name="on" type="date" defaultValue={today} min={foundOn < today ? foundOn : today} max={today} />
      <div className="three"><Field label="Minutes" name="minutes" type="number" min={1} max={1440} required={false} /><Field label="Bags" name="bags" type="number" min={0} max={500} step={0.5} required={false} /><Field label="Inches deep" name="depth_in" type="number" min={0.1} max={24} step={0.1} required={false} /></div>
      <Field label="Note" name="note" maxLength={300} required={false} hint="Minutes or bags left empty are counted at your town's usual numbers." />
    </Form>
  );
}

export function EditHole({ id, width_in, depth_in, note, road_id, roads }: { id: string; width_in: number | null; depth_in: number | null; note: string; road_id: string | null; roads: { id: string; name: string }[] }) {
  return (
    <Form button="Save" action={async (v) => {
      const w = num(v.width_in), d = num(v.depth_in), r = v.road_id || null;
      await send(`/api/holes/${id}`, { ...(w === width_in ? {} : { width_in: w }), ...(d === depth_in ? {} : { depth_in: d }), ...(v.note === note ? {} : { note: v.note }), ...(r === road_id || v.road_id === undefined ? {} : { road_id: r }) }, "PATCH");
      window.location.reload();
    }}>
      <div className="row" style={{ alignItems: "start" }}><div style={{ flex: "1 1 8rem" }}><Field label="Inches across" name="width_in" type="number" min={1} max={240} step={1} required={false} defaultValue={width_in ?? ""} /></div><div style={{ flex: "1 1 8rem" }}><Field label="Inches deep, measured" name="depth_in" type="number" min={0.1} max={24} step={0.1} required={false} defaultValue={depth_in ?? ""} /></div></div>
      {roads.length > 0 && <p data-part="field"><label htmlFor="er">Road</label><select id="er" name="road_id" defaultValue={road_id ?? ""}><option value="">Not set</option>{roads.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></p>}
      <Field label="Note" name="note" maxLength={500} required={false} defaultValue={note} />
    </Form>
  );
}

export function MoveHole({ id, at, roads }: { id: string; at: Place; roads: MapRoad[] }) {
  const [p, setP] = useState<Place>(at), { act, busy, error } = useAct();
  return <div className="stack"><PlaceField roads={roads} marks={[{ ...at, id, label: "", say: "Where it is now" }]} value={p} change={setP} what="where the hole really is" /><button type="button" disabled={busy || (p.lat === at.lat && p.lon === at.lon)} onClick={() => void act(`/api/holes/${id}`, { lat: p.lat, lon: p.lon }, "PATCH")}>Move the hole here</button><p role="alert">{error}</p></div>;
}

export function PinHole({ id, pinned, of }: { id: string; pinned: number | null; of: number }) {
  return (
    <Form button="Move it" action={async (v) => { await send(`/api/holes/${id}`, { pinned: num(v.pinned) }, "PATCH"); window.location.reload(); }}>
      <Field label="Place on the list" name="pinned" type="number" min={1} max={Math.max(of, 1)} step={1} required={false} defaultValue={pinned ?? ""} hint="Leave empty to let the points decide." />
    </Form>
  );
}

export function JoinHole({ id, near }: { id: string; near: { id: string; say: string }[] }) {
  return (
    <Form button="Join them" action={async (v) => {
      const { hole } = await send<{ hole: { id: string } }>(`/api/holes/${id}`, { same_as: v.same_as }, "PATCH");
      window.location.assign(`/app/holes/${hole.id}`);
    }}>
      <p data-part="field"><label htmlFor="jh">The other entry</label><select id="jh" name="same_as">{near.map((n) => <option key={n.id} value={n.id}>{n.say}</option>)}</select></p>
      <p><small>The older entry stays. It takes over the photos and calls of the other one.</small></p>
    </Form>
  );
}
