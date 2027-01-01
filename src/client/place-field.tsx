"use client";
import { useId, useState } from "react";
import type { Place } from "@/engine/geo";
import { type MapRoad, type Mark, RoadMap } from "./map";

/** Choose a place by tapping the map, by standing on it, or by typing it. */
export function PlaceField({ roads, marks, yard, value, change, what }: { roads: MapRoad[]; marks?: Mark[]; yard?: Place | null; value: Place | null; change: (p: Place) => void; what: string }) {
  const id = useId(), [say, setSay] = useState(""), [text, setText] = useState(value ? `${value.lat.toFixed(6)}, ${value.lon.toFixed(6)}` : "");
  const set = (p: Place) => { setText(`${p.lat.toFixed(6)}, ${p.lon.toFixed(6)}`); setSay(""); change(p); };
  function here() {
    setSay("Finding where you are...");
    if (!navigator.geolocation) { setSay("This device can't tell where it is. Type the place instead."); return; }
    navigator.geolocation.getCurrentPosition((g) => { set({ lat: g.coords.latitude, lon: g.coords.longitude }); setSay(`Found, to about ${Math.round(g.coords.accuracy * 3.281)} feet.`); }, () => setSay("We could not get your place. Allow location for this site, or type it."), { enableHighAccuracy: true, timeout: 15000 });
  }
  function typed(s: string) {
    setText(s);
    const m = /^\s*(-?\d+(?:\.\d+)?)\s*[, ]\s*(-?\d+(?:\.\d+)?)\s*$/.exec(s), p = m && { lat: +m[1], lon: +m[2] };
    if (p && Math.abs(p.lat) <= 85 && Math.abs(p.lon) <= 180) { setSay(""); change(p); } else if (s.trim()) setSay("Type latitude, then longitude, like 42.10532, -75.91180.");
  }
  return (
    <div className="stack">
      {(roads.length > 0 || yard) && <RoadMap roads={roads} marks={marks} yard={yard} height={320} label={`Map to choose ${what}. You can also type the place below.`} pick={set} picked={value} />}
      <div className="row"><button type="button" onClick={here}>Use where I am now</button></div>
      <p data-part="field"><label htmlFor={id}>Latitude and longitude</label><input id={id} value={text} onChange={(e) => typed(e.target.value)} inputMode="text" autoComplete="off" /><small>{roads.length > 0 ? "Tap the map, or type it here." : "In a maps app, press and hold a spot to see these two numbers."}</small></p>
      <p role="status">{say}</p>
    </div>
  );
}
