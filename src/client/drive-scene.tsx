"use client";
import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { type Box, onRoad } from "@/engine/ground";
import { patchOrder, type RoadClass } from "@/engine/order";
import { CLASS, inch } from "./say";

/** A made-up road, seen from the truck. The width of each hole and the order of the list come from the engine the product runs on. */
const W = 1280, H = 640, CAM = { heightM: 1.4, horizon: 0.6, view: 72 }, FOCAL = W / 2 / Math.tan((CAM.view * Math.PI) / 360), END = 400, SEEN = 13;
const px = (n: number) => Math.round(n * 10) / 10;
const at = (x: number, d: number) => ({ x: px(W / 2 + (x * FOCAL) / d), y: px(H * CAM.horizon + (CAM.heightM * FOCAL) / d) });
const STREETS: { from: number; name: string; cls: RoadClass }[] = [{ from: 0, name: "Main Street", cls: "main" }, { from: 140, name: "School Street", cls: "bus" }, { from: 275, name: "Birch Court", cls: "quiet" }];
const HOLES = [
  { id: "a", z: 40, x: 0.7, w: 0.36, l: 0.5, calls: 0 }, { id: "b", z: 76, x: -2.7, w: 0.88, l: 0.8, calls: 0 }, { id: "c", z: 118, x: -0.6, w: 0.24, l: 0.4, calls: 0 },
  { id: "d", z: 172, x: 0.8, w: 0.55, l: 0.7, calls: 3 }, { id: "e", z: 212, x: -1, w: 0.78, l: 0.9, calls: 0 }, { id: "f", z: 258, x: -3.4, w: 0.28, l: 0.4, calls: 0 },
  { id: "g", z: 316, x: 0.2, w: 0.98, l: 0.9, calls: 0 }, { id: "h", z: 362, x: -2.3, w: 0.42, l: 0.6, calls: 1 },
];
const streetAt = (z: number) => STREETS.findLast((s) => s.from <= z)!;
/** What the photo at this distance would show, as a box in shares of the photo. */
const boxOf = (h: (typeof HOLES)[number], d: number): Box => { const a = at(h.x - h.w / 2, d), b = at(h.x + h.w / 2, d), y0 = at(0, d + h.l / 2).y, y1 = at(0, d - h.l / 2).y; return { x: a.x / W, y: y0 / H, w: (b.x - a.x) / W, h: (y1 - y0) / H }; };
const TODAY = "2027-03-02";
const FOUND = HOLES.map((h) => { const s = streetAt(h.z); return { ...h, street: s.name, cls: s.cls, widthM: onRoad(boxOf(h, SEEN - 3), CAM, W / H)!.widthM }; });
type Thing = { z: number; kind: "tree" | "pole" | "house" | "mail" | "fence" | "sign" | "snow"; x: number; say?: string; k?: number };
const THINGS: Thing[] = [
  ...Array.from({ length: 19 }, (_, i): Thing => ({ z: 8 + i * 32, kind: "pole", x: 7.2 })),
  ...[22, 51, 95, 133, 166, 199, 236, 281, 300, 333, 371, 402, 446, 480].map((z, i): Thing => ({ z, kind: "tree", x: 11 + (i % 3) * 3.5, k: 0.8 + (i % 4) * 0.16 })),
  ...[60, 118, 176, 244, 305, 380, 455, 520].map((z, i): Thing => ({ z, kind: "house", x: i % 2 ? 24 : 31, k: 1 + (i % 3) * 0.12 })),
  ...[44, 104, 158, 226, 290, 350].map((z): Thing => ({ z, kind: "mail", x: -7 })),
  ...Array.from({ length: 46 }, (_, i): Thing => ({ z: 6 + i * 11, kind: "fence", x: -13 })),
  ...[30, 70, 90, 140, 208, 262, 322, 392].map((z, i): Thing => ({ z, kind: "snow", x: i % 2 ? 5 : -8.5, k: 1 + (i % 3) * 0.5 })),
  ...STREETS.map((s): Thing => ({ z: s.from + 26, kind: "sign", x: 3.6, say: s.name })),
].sort((a, b) => b.z - a.z);

function Drawn({ t, d }: { t: Thing; d: number }) {
  const p = at(t.x, d), k = px((FOCAL / d) * (t.k ?? 1) * 10) / 10;
  const g = (c: ReactNode) => <g transform={`translate(${p.x} ${p.y}) scale(${k})`}>{c}</g>;
  if (t.kind === "pole") return g(<path d="M-.11 0h.22V-8.200h-.22ZM-.95-7.600h1.900v-.16h-1.900Z" fill="#6d6458" />);
  if (t.kind === "tree") return g(<path d="M0 0V-2.300M0-1.500-1.200-3.300M0-2 1.100-3.600M0-2.300-.4-4.600M-.75-2.650-1.900-3.300M.7-3-.1-5M1.100-3.600 1.900-4.200M-1.200-3.300-1.500-4.500" stroke="#6b5f55" strokeWidth=".17" strokeLinecap="round" fill="none" />);
  if (t.kind === "house") return g(<><path d="M-4 0V-3.200L0-5.600 4-3.200V0Z" fill={t.x > 25 ? "#f4f1ea" : "#c98f6a"} /><path d="M-4.500-2.950 0-5.700 4.500-2.950" fill="none" stroke="#4d575b" strokeWidth=".4" /><path d="M-.5 0v-2h1.100v2ZM-3-1.200v-1.100h1.300v1.100ZM1.800-1.200v-1.100h1.300v1.100Z" fill="#3b4347" /></>);
  if (t.kind === "mail") return g(<><path d="M-.05 0h.1v-1.100h-.1Z" fill="#6d6458" /><path d="M-.25-1.050h.5v-.25a.25.200 0 0 0-.5 0Z" fill="#33547a" /></>);
  if (t.kind === "fence") return g(<path d="M-.06 0h.12v-1.100h-.12Z" fill="#8a7f6e" />);
  if (t.kind === "snow") return g(<ellipse rx="1.500" ry={px(1.4 / Math.max(6, d) * 40) / 40} fill="#f3f7f8" />);
  if (t.kind === "sign") return g(<><path d="M-.04 0h.08v-2.500h-.08Z" fill="#555e62" /><rect x="-.95" y="-2.900" width="1.900" height=".44" rx=".04" fill="#17603a" /><text y="-2.570" textAnchor="middle" fontSize=".3" fontWeight="700" fill="#fff">{t.say}</text></>);
  return null;
}

export function DriveScene({ children }: { children: ReactNode }) {
  const [z, setZ] = useState(66), mine = useRef(false);
  // One drive when the page opens, unless the visitor asked for less motion or has taken the wheel.
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let f = 0, from = 0;
    const go = (t: number) => { from ||= t; const s = Math.min(1, (t - from) / 10000); if (mine.current) return; setZ(66 + 138 * (s < 0.5 ? 2 * s * s : 1 - (2 - 2 * s) ** 2 / 2)); if (s < 1) f = requestAnimationFrame(go); };
    const wait = setTimeout(() => { f = requestAnimationFrame(go); }, 900);
    return () => { clearTimeout(wait); cancelAnimationFrame(f); };
  }, []);
  const seen = FOUND.filter((h) => h.z - z <= SEEN), n = seen.length;
  const order = useMemo(() => patchOrder(FOUND.slice(0, n).map((h) => ({ id: h.id, road: h.cls, widthM: h.widthM, depthMm: null, calls: h.calls, found: TODAY })), TODAY), [n]);
  const near = (d: number) => Math.max(d, 4.6), quad = (x0: number, x1: number, d0: number, d1: number) => { const a = at(x0, d0), b = at(x0, d1), c = at(x1, d1), e = at(x1, d0); return `M${a.x} ${a.y}L${b.x} ${b.y}L${c.x} ${c.y}L${e.x} ${e.y}Z`; };
  const stripes = Array.from({ length: 13 }, (_, i) => { const d = i * 12 - (z % 12); return d + 3 > 4.6 ? quad(-1.94, -1.8, near(d), d + 3) : ""; }).join("");
  return (
    <section className="drive" aria-labelledby="hl">
      <svg className="scene" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" aria-hidden="true">
        <path d={`M0 ${H * 0.6}V${H * 0.55}Q200 ${H * 0.5} 420 ${H * 0.56}T860 ${H * 0.545}T1280 ${H * 0.53}V${H * 0.6}Z`} fill="#a9bcc0" />
        <rect y={H * 0.6 - 0.5} width={W} height={H * 0.4 + 1} fill="#b4b98f" />
        <path d={quad(-6.2, 2.6, 4.6, 900)} fill="#a39a86" /><path d={quad(-5.5, 1.9, 4.6, 900)} fill="#596267" />
        <path d={quad(-5.36, -5.24, 4.6, 400) + quad(1.64, 1.76, 4.6, 400)} fill="#e8edee" /><path d={stripes} fill="#f3c316" />
        {FOUND.map((h) => {
          const d = h.z - z; if (d < 4.9 || d > 110) return null;
          const c = at(h.x, d), e = at(h.x + h.w / 2, d), y0 = at(0, d + h.l / 2).y, y1 = at(0, d - h.l / 2).y, rx = e.x - c.x, ry = (y1 - y0) / 2, m = 0.2, on = d <= SEEN;
          const p = [at(h.x + h.w / 2 + m, d + h.l / 2 + m), at(h.x - h.w / 2 - m, d + h.l / 2 + m), at(h.x - h.w / 2 - m, d - h.l / 2 - m), at(h.x + h.w / 2 + m, d - h.l / 2 - m)];
          return <g key={h.id}><ellipse cx={c.x} cy={c.y} rx={rx} ry={px(ry)} fill="#23292c" /><ellipse cx={c.x} cy={px(c.y + ry * 0.22)} rx={px(rx * 0.72)} ry={px(ry * 0.6)} fill="#3a4245" />{on && <><path d={`M${px(p[0].x - (p[0].x - p[1].x) * 0.12)} ${p[0].y}L${p[1].x} ${p[1].y}L${p[2].x} ${p[2].y}L${p[3].x} ${p[3].y}L${px(p[3].x + (p[0].x - p[3].x) * 0.75)} ${px(p[3].y + (p[0].y - p[3].y) * 0.75)}`} fill="none" stroke="#f5247f" strokeWidth={px(70 / d)} strokeLinecap="round" strokeLinejoin="round" /><text x={px(p[3].x + 10)} y={p[3].y} fontSize="26" fontWeight="900" fill="#fff" stroke="#3b4347" strokeWidth="6" paintOrder="stroke">{inch(h.widthM)} in</text></>}</g>;
        })}
        {THINGS.map((t) => { const d = t.z - z; return d > 5 && d < 260 ? <Drawn key={`${t.kind}${t.z}`} t={t} d={d} /> : null; })}
      </svg>
      <div className="say">{children}</div>
      <div className="dash"><div className="in">
        <div className="wheel"><label htmlFor="go">Drive the road</label><input id="go" type="range" min={0} max={END} step={0.5} value={z} aria-valuetext={`${streetAt(z).name}, ${n === 1 ? "1 hole" : `${n} holes`} on the list`} onChange={(e) => { mine.current = true; setZ(Number(e.target.value)); }} onPointerDown={() => { mine.current = true; }} /><p><b>{n === 0 ? "No holes yet" : n === 1 ? "1 hole" : `${n} holes`}</b> on this made-up road</p></div>
        <ol aria-label="Patch these first">{order.slice(0, 5).map((r, i) => { const h = FOUND.find((x) => x.id === r.id)!; return <li key={r.id}><span className="rank">{i + 1}</span><span><b>{h.street}</b><span>{CLASS[h.cls].replace("Dead end or little used", "Dead end")}, {inch(h.widthM)} in across{h.calls ? `, ${h.calls === 1 ? "1 call" : `${h.calls} calls`}` : ""}</span></span></li>; })}{n === 0 && <li className="none">Drive on. The first hole is just ahead.</li>}</ol>
      </div></div>
    </section>
  );
}
