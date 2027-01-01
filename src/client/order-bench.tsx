"use client";
import { useMemo, useState } from "react";
import { type ForOrder, patchOrder, POINTS } from "@/engine/order";

/** Six made-up holes, put in order by the same rules the product uses. */
const DAY = "2027-03-02";
const SIX: (ForOrder & { road: "main" | "bus" | "local" | "quiet"; name: string; say: string })[] = [
  { id: "1", name: "Mill Road", say: "15 in across, 3 calls, open 4 weeks", road: "bus", widthM: 0.38, depthMm: null, calls: 3, found: "2027-02-01" },
  { id: "2", name: "Birch Court", say: "38 in across, open 5 weeks", road: "quiet", widthM: 0.97, depthMm: null, calls: 0, found: "2027-01-25" },
  { id: "3", name: "Main Street", say: "26 in across, found today", road: "main", widthM: 0.66, depthMm: null, calls: 0, found: DAY },
  { id: "4", name: "Depot Street", say: "9 in across, measured 3 in deep", road: "local", widthM: 0.23, depthMm: 76, calls: 1, found: "2027-02-22" },
  { id: "5", name: "Orchard Road", say: "28 in across, open 1 week", road: "local", widthM: 0.71, depthMm: null, calls: 0, found: "2027-02-20" },
  { id: "6", name: "Main Street", say: "8 in across, open 2 weeks", road: "main", widthM: 0.2, depthMm: null, calls: 0, found: "2027-02-15" },
];
const PART = (t: string) => (/road|route|Dead/i.test(t) ? "r" : /hole|Size/.test(t) ? "s" : /deep/.test(t) ? "d" : /call/.test(t) ? "c" : "w");
const KEY = [["r", "Road"], ["s", "Size"], ["d", "Measured depth"], ["c", "Calls"], ["w", "Weeks open"]] as const;
export function OrderBench() {
  const [main, setMain] = useState(POINTS.road.main), [size, setSize] = useState(POINTS.size.large), [call, setCall] = useState(POINTS.call);
  const p = useMemo(() => ({ ...POINTS, road: { ...POINTS.road, main, bus: Math.round(main * 0.83), local: Math.round(main / 3) }, size: { large: size, medium: Math.round(size / 2), small: Math.round(size / 6) }, call }), [main, size, call]);
  const order = patchOrder(SIX, DAY, p), most = 110;
  return (
    <div className="bench">
      <ol aria-live="polite">{order.map((r, i) => { const h = SIX.find((x) => x.id === r.id)!; return (
        <li key={r.id}><span className="rank">{i + 1}</span><div><b>{h.name}</b> <span className="d">{h.say}</span>
          <div className="bars" aria-hidden="true">{r.why.filter((w) => w.points > 0).map((w) => <i key={w.text} className={PART(w.text)} style={{ width: `${(w.points / most) * 100}%` }} />)}</div>
        </div><span className="pts">{r.points}<span className="vh"> points</span></span></li>); })}</ol>
      <div className="knobs">
        <p className="key">{KEY.map(([k, t]) => <span key={k}><i className={k} />{t}</span>)}</p>
        {([["A main road", main, setMain, 60], ["A large hole", size, setSize, 60], ["Each call", call, setCall, 25]] as const).map(([t, v, set, max]) => <label key={t}>{t}<output>{v}</output><input type="range" min={0} max={max} value={v} onChange={(e) => set(Number(e.target.value))} /></label>)}
        <button type="button" onClick={() => { setMain(POINTS.road.main); setSize(POINTS.size.large); setCall(POINTS.call); }}>Back to our points</button>
      </div>
    </div>
  );
}
