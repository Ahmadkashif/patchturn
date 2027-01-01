"use client";
import { useState } from "react";
import type { Place } from "@/engine/geo";
import type { Camera } from "@/engine/ground";
import type { Points } from "@/engine/order";
import { Do } from "./account-forms";
import { Field, Form } from "./form";
import type { MapRoad } from "./map";
import { PlaceField } from "./place-field";
import { CLASS } from "./say";
import { send } from "./send";

const save = (x: unknown) => send("/api/town", x, "PATCH");
type S3 = { small: number; medium: number; large: number };
export const Rates = ({ t }: { t: { people: number; hourly: number; bag_cost: number; minutes: S3; bags: S3 } }) => (
  <Form button="Save rates" action={async (v) => { const three = (k: string) => ({ small: +v[`${k}-small`], medium: +v[`${k}-medium`], large: +v[`${k}-large`] }); await save({ people: +v.people, hourly: +v.hourly, bag_cost: +v.bag_cost, minutes: three("minutes"), bags: three("bags") }); return "Saved. New patches use these rates."; }}>
    <div className="three"><Field label="People on the crew" name="people" type="number" min={1} max={50} defaultValue={t.people} /><Field label="Pay per hour, $" name="hourly" type="number" min={0} max={1000} step="0.01" defaultValue={t.hourly} /><Field label="Cost of a bag, $" name="bag_cost" type="number" min={0} max={1000} step="0.01" defaultValue={t.bag_cost} /></div>
    <div className="scroll" tabIndex={0} role="region" aria-label="What a patch takes"><table><caption style={{ textAlign: "left" }}>What a patch usually takes. Used when the crew doesn&apos;t write it down.</caption><thead><tr><th scope="col">Hole</th><th scope="col">Minutes</th><th scope="col">Bags</th></tr></thead><tbody>{([["small", "Small, under 12 in"], ["medium", "Medium, 12 to 24 in"], ["large", "Large, 24 in or more"]] as const).map(([k, l]) => <tr key={k}><th scope="row" style={{ fontWeight: 400 }}>{l}</th><td><input name={`minutes-${k}`} aria-label={`Minutes, ${k} hole`} type="number" required min={0} max={1440} defaultValue={t.minutes[k]} /></td><td><input name={`bags-${k}`} aria-label={`Bags, ${k} hole`} type="number" required min={0} max={500} step={0.5} defaultValue={t.bags[k]} /></td></tr>)}</tbody></table></div>
  </Form>
);
export function Yard({ yard, roads }: { yard: Place | null; roads: MapRoad[] }) {
  const [p, setP] = useState(yard);
  return <Form button="Save the yard" action={async () => { if (!p) throw new Error("Choose a place first."); await save({ yard: p }); return "Saved."; }}><PlaceField roads={roads} yard={yard} value={p} change={setP} what="where the yard is" /></Form>;
}
export const CameraForm = ({ camera }: { camera: Camera }) => (
  <Form button="Save camera" action={async (v) => { await save({ camera: { heightM: Math.min(3.5, Math.max(0.6, +v.height * 0.0254)), horizon: camera.horizon, view: +v.view } }); return "Saved. New drives use it."; }}>
    <Field label="Height of the phone above the road, inches" name="height" type="number" min={24} max={137} defaultValue={Math.round(camera.heightM / 0.0254)} hint="Measure from the road up to the phone in its mount. Sizes depend on it." />
    <Field label="Angle of view along the long side, degrees" name="view" type="number" min={30} max={125} defaultValue={camera.view} hint="65 suits the main camera of most phones. Many dash cameras are 90 to 120. It is in the camera's manual." />
  </Form>
);
export function PointsTable({ p, usual }: { p: Points; usual: boolean }) {
  const cell = (path: string, label: string, v: number) => <tr key={path}><th scope="row" style={{ fontWeight: 400 }}>{label}</th><td className="n"><input name={path} aria-label={`Points: ${label}`} type="number" min={0} max={100} required defaultValue={v} style={{ maxWidth: "6rem" }} /></td></tr>;
  return (
    <>
      <Form button="Save points" action={async (v) => {
        const n = (k: string) => Number(v[k]);
        await save({ points: { road: { main: n("main"), bus: n("bus"), local: n("local"), quiet: n("quiet") }, size: { small: n("small"), medium: n("medium"), large: n("large") }, depth: { low: n("low"), moderate: n("moderate"), high: n("high") }, call: n("call"), mostCalls: p.mostCalls, perWeek: n("perWeek"), mostWeeks: p.mostWeeks } });
        return "Saved. The list has the new order.";
      }}>
        <table><thead><tr><th scope="col">For</th><th scope="col" className="n">Points</th></tr></thead><tbody>
          {(["main", "bus", "local", "quiet"] as const).map((k) => cell(k, CLASS[k], p.road[k]))}
          {cell("large", "Large hole, 24 in across or more", p.size.large)}{cell("medium", "Medium hole", p.size.medium)}{cell("small", "Small hole, under 12 in", p.size.small)}
          {cell("high", "Measured over 2 in (50 mm) deep", p.depth.high)}{cell("moderate", "Measured 1 to 2 in deep", p.depth.moderate)}{cell("low", "Measured under 1 in (25 mm) deep", p.depth.low)}
          {cell("call", `Each call, up to ${p.mostCalls}`, p.call)}{cell("perWeek", `Each week open, up to ${p.mostWeeks}`, p.perWeek)}
        </tbody></table>
      </Form>
      {!usual && <div style={{ marginTop: "1rem" }}><Do path="/api/town" method="PATCH" body={{ points: null }}>Go back to the usual points</Do></div>}
    </>
  );
}
