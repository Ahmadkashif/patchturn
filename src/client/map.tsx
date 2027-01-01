"use client";
import { useRouter } from "next/navigation";
import { type CSSProperties, type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import type { Line, Place } from "@/engine/geo";
import { fit, pathOf } from "@/engine/sheet";

export type MapRoad = { id: string; name: string; class: string; lines: Line[] };
export type Mark = Place & { id: string; label: string; say: string; href?: string; state?: "open" | "check" | "patched" };
type Props = { roads: MapRoad[]; marks?: Mark[]; track?: Line; way?: Place[]; yard?: Place | null; height?: number; label: string;
  /** With this the map is for choosing a place. */
  pick?: (p: Place) => void; picked?: Place | null };
const W = 800;
/** Node and the browser can differ in the last digit, and React compares the text. */
const tidy = (n: number) => Math.round(n * 100) / 100;

/** Roads the town gave us, drawn here. No map is fetched from anyone else. */
export function RoadMap({ roads, marks = [], track, way, yard, height = 420, label, pick, picked }: Props) {
  const [H, setH] = useState(Math.round((W * height) / 640)), router = useRouter(), svg = useRef<SVGSVGElement>(null), drag = useRef<{ x: number; y: number; vx: number; vy: number; moved: boolean } | null>(null);
  const [view, setView] = useState({ x: 0, y: 0, k: 1 }), [u, setU] = useState(1.25);
  // Marks and names keep one size on the screen, however wide the map is.
  useEffect(() => { const el = svg.current!, o = new ResizeObserver(() => { const b = el.getBoundingClientRect(); if (b.width) { setU(tidy(W / b.width)); setH(Math.round((W * b.height) / b.width)); } }); o.observe(el); return () => o.disconnect(); }, []);
  const sheet = useMemo(() => {
    const near = [...marks, ...(track ?? []), ...(yard ? [yard] : [])], all = near.length > 1 ? near : [...near, ...roads.flatMap((r) => r.lines.flat())];
    return fit(all, W, H, { least: 400, pad: 20 * u, right: 54 * u });
    // The strip on the right is for the zoom buttons. Only when the content changes in number. Choosing a place must not move the map under the finger.
  }, [marks.length, roads.length, track?.length, !!yard, H, u]);
  const lines = useMemo(() => roads.map((r) => ({ id: r.id, name: r.name, main: r.class === "main" || r.class === "bus", d: r.lines.map((l) => pathOf(l, sheet)).join("") })), [roads, sheet]);
  const zoom = (f: number, cx = W / 2, cy = H / 2) => setView((v) => { const k = Math.min(40, Math.max(0.3, v.k * f)), g = k / v.k; return { k, x: cx - (cx - v.x) * g, y: cy - (cy - v.y) * g }; });
  const spot = (e: { clientX: number; clientY: number }) => { const b = svg.current!.getBoundingClientRect(), s = Math.max(b.width / W, b.height / H), ox = (b.width - W * s) / 2, oy = (b.height - H * s) / 2; return { x: (e.clientX - b.left - ox) / s, y: (e.clientY - b.top - oy) / s }; };
  useEffect(() => { const el = svg.current!, wheel = (e: WheelEvent) => { if (!e.ctrlKey && !e.metaKey) return; e.preventDefault(); const p = spot(e); zoom(e.deltaY < 0 ? 1.25 : 0.8, p.x, p.y); }; el.addEventListener("wheel", wheel, { passive: false }); return () => el.removeEventListener("wheel", wheel); }, []);
  const down = (e: PointerEvent) => { const p = spot(e); drag.current = { ...p, vx: view.x, vy: view.y, moved: false }; };
  const move = (e: PointerEvent) => { const d = drag.current; if (!d) return; const p = spot(e); if (!d.moved && Math.hypot(p.x - d.x, p.y - d.y) < 6) return; if (!d.moved) { d.moved = true; svg.current!.setPointerCapture(e.pointerId); } setView((v) => ({ ...v, x: d.vx + p.x - d.x, y: d.vy + p.y - d.y })); };
  const up = (e: PointerEvent) => { const d = drag.current; drag.current = null; if (!d || d.moved || !pick) return; const p = spot(e); pick(sheet.back((p.x - view.x) / view.k, (p.y - view.y) / view.k)); };
  const on = (p: Place) => { const q = sheet.at(p); return { x: tidy(q.x * view.k + view.x), y: tidy(q.y * view.k + view.y) }; };
  const names = view.k * sheet.perMetre > 0.35;
  return (
    <div className={`map${pick ? " pick" : ""}`} style={{ "--h": `${height}px`, touchAction: pick || view.k !== 1 ? "none" : "pan-y" } as CSSProperties}>
      <svg ref={svg} viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" role="group" aria-label={label} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { drag.current = null; }}>
        <rect width={W} height={H} fill="#dbe1e1" />
        <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`} fill="none" strokeLinecap="round" strokeLinejoin="round">
          {lines.map((l) => <path key={l.id} id={`r-${l.id}`} d={l.d} stroke="#fff" strokeWidth={l.main ? 9 : 5} vectorEffect="non-scaling-stroke"><title>{l.name}</title></path>)}
          {track && track.length > 1 && <path d={pathOf(track, sheet)} stroke="#3b4347" strokeWidth="2.5" vectorEffect="non-scaling-stroke" />}
          {way && way.length > 1 && <path d={pathOf(way, sheet)} stroke="#1b2225" strokeWidth="2" strokeDasharray="6 6" vectorEffect="non-scaling-stroke" />}
        </g>
        {names && roads.slice(0, 400).map((r) => { const l = r.lines.reduce((a, b) => (b.length > a.length ? b : a)), a = l[Math.max(0, (l.length >> 1) - 1)], b = l[l.length >> 1] ?? a, p = on({ lat: (a.lat + b.lat) / 2, lon: (a.lon + b.lon) / 2 }); return p.x > 0 && p.x < W && p.y > 0 && p.y < H ? <text key={r.id} x={p.x} y={p.y - 8 * u} textAnchor="middle" fontSize={15 * u} fill="#4d575b" stroke="#dbe1e1" strokeWidth="4" paintOrder="stroke" aria-hidden="true">{r.name}</text> : null; })}
        {yard && (() => { const p = on(yard); return <g transform={`translate(${p.x} ${p.y}) scale(${u})`}><rect x="-9" y="-9" width="18" height="18" fill="#1b2225" stroke="#fff" strokeWidth="2" /><text y="28" textAnchor="middle" fontSize="16" fontWeight="700" fill="#1b2225" stroke="#dbe1e1" strokeWidth="4" paintOrder="stroke">Yard</text></g>; })()}
        {[...marks].reverse().map((m) => {
          const p = on(m), dot = <><title>{m.say}</title><circle r="22" fill="transparent" /><circle r="14" fill={m.state === "patched" ? "#17603a" : m.state === "check" ? "#fff" : "#c4055b"} stroke={m.state === "check" ? "#c4055b" : "#fff"} strokeWidth="3" /><text textAnchor="middle" y="6" fontSize={m.label.length > 2 ? 12 : 15} fontWeight="700" fill={m.state === "check" ? "#c4055b" : "#fff"}>{m.label}</text></>;
          return m.href && !pick ? <g key={m.id} transform={`translate(${p.x} ${p.y}) scale(${u})`}><a href={m.href} aria-label={m.say} onClick={(e) => { e.preventDefault(); router.push(m.href!); }}>{dot}</a></g> : <g key={m.id} transform={`translate(${p.x} ${p.y}) scale(${u})`}>{dot}</g>;
        })}
        {picked && (() => { const p = on(picked); return <g transform={`translate(${p.x} ${p.y}) scale(${u})`} fill="none" stroke="#c4055b" strokeWidth="4" strokeLinecap="round"><path d="M10 -14H-14V14H14V-8" /><path d="M0 -4V4M-4 0H4" strokeWidth="3" /></g>; })()}
      </svg>
      <div className="zoom"><button type="button" aria-label="Zoom in" onClick={() => zoom(1.6)}>+</button><button type="button" aria-label="Zoom out" onClick={() => zoom(0.625)}>&minus;</button></div>
    </div>
  );
}
