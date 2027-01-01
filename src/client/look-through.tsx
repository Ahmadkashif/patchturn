"use client";
import { useRouter } from "next/navigation";
import { type KeyboardEvent, type PointerEvent, useRef, useState } from "react";
import { type Box, boxAt, type Camera, onRoad } from "@/engine/ground";
import { plural } from "./say";
import { send } from "./send";

export type LookPhoto = { id: string; file_id: string; w: number; h: number; top: number; looked: boolean; marks: Box[]; hints: Box[] };
const PAGE = 4, INCH = 0.0254, FIRST = 18 * INCH;
const same = (a: Box, b: Box) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.w - b.w) + Math.abs(a.h - b.h) < 0.002;
const full = (p: LookPhoto) => (p.w / p.h) * (1 - p.top);
const widthOf = (b: Box, p: LookPhoto, cam: Camera) => onRoad({ x: b.x, w: b.w, y: p.top + b.y * (1 - p.top), h: b.h * (1 - p.top) }, cam, full(p))?.widthM ?? FIRST;
/** A mark of this width with its middle here, kept inside the photo. */
function put(x: number, y: number, widthM: number, p: LookPhoto, cam: Camera): Box {
  const b = boxAt(x, p.top + y * (1 - p.top), widthM, cam, full(p)), w = Math.min(0.9, Math.max(0.012, b?.w ?? 0.03)), h = Math.min(0.9, Math.max(0.02, b ? b.h / (1 - p.top) : 0.03));
  return { x: Math.min(1 - w, Math.max(0, x - w / 2)), y: Math.min(1 - h, Math.max(0, y - h / 2)), w, h };
}

/** A person goes through the photos of a drive, four at a time, and marks the holes. */
export function LookThrough({ drive, photos, camera, hints }: { drive: string; photos: LookPhoto[]; camera: Camera; hints: boolean }) {
  const first = photos.findIndex((p) => !p.looked), pages = Math.ceil(photos.length / PAGE), top = useRef<HTMLHeadingElement>(null), router = useRouter();
  const [page, setPage] = useState(first < 0 ? pages - 1 : Math.floor(first / PAGE)), [marks, setMarks] = useState(() => new Map(photos.map((p) => [p.id, p.marks]))), [gone, setGone] = useState<string[]>([]), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const here = photos.slice(page * PAGE, page * PAGE + PAGE), last = page === pages - 1, found = [...marks.entries()].reduce((n, [id, m]) => n + (gone.includes(id) ? 0 : m.length), 0);
  const work = async (f: () => Promise<void>) => { setBusy(true); setError(""); try { await f(); } catch (e) { setError((e as Error).message); } finally { setBusy(false); } };
  // What was marked is saved with the page, so a closed laptop loses one page at most.
  const save = async (done = false) => {
    for (const p of here) if (!gone.includes(p.id)) await send(`/api/photos/${p.id}/marks`, { marks: marks.get(p.id) }, "PUT");
    await send(`/api/drives/${drive}/look`, { photos: here.map((p) => p.id), done });
  };
  const go = (to: number) => work(async () => { await save(); setPage(to); top.current?.focus(); top.current?.scrollIntoView({ block: "start" }); });
  return (
    <div className="look">
      <h2 ref={top} tabIndex={-1}>{`Photos ${page * PAGE + 1} to ${page * PAGE + here.length} of ${photos.length}`}</h2>
      <progress max={photos.length} value={page * PAGE} aria-label="Photos gone through" />
      <div className="sheet">{here.map((p, i) => <One key={p.id} p={p} n={page * PAGE + i + 1} camera={camera} hints={hints} marks={marks.get(p.id)!} set={(m) => setMarks((x) => new Map(x).set(p.id, m))} gone={gone.includes(p.id)} drop={() => work(async () => { await send(`/api/photos/${p.id}`, undefined, "DELETE"); setGone((x) => [...x, p.id]); })} />)}</div>
      <div className="feet">
        <p role="status">{plural(found, "mark")} so far</p><p role="alert">{error}</p>
        <div className="row">
          {page > 0 && <button type="button" disabled={busy} onClick={() => go(page - 1)}>Back</button>}
          {!last && <button type="button" className="go" disabled={busy} onClick={() => go(page + 1)}>{`Next ${Math.min(PAGE, photos.length - (page + 1) * PAGE)}`}</button>}
          {last && <button type="button" className="go" disabled={busy} onClick={() => work(async () => { await save(true); router.push(`/app/drives/${drive}`); router.refresh(); })}>{found ? "Done, put them on the list" : "Done, no holes on this drive"}</button>}
        </div>
      </div>
    </div>
  );
}

function One({ p, n, camera, hints, marks, set, gone, drop }: { p: LookPhoto; n: number; camera: Camera; hints: boolean; marks: Box[]; set: (m: Box[]) => void; gone: boolean; drop: () => void }) {
  const [on, setOn] = useState<number | null>(null), [asking, setAsking] = useState(false), box = useRef<HTMLDivElement>(null), drag = useRef<number | null>(null);
  const at = (e: { clientX: number; clientY: number }) => { const r = box.current!.getBoundingClientRect(); return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height }; };
  const change = (i: number, b: Box) => set(marks.map((m, j) => (j === i ? b : m)));
  const add = (x: number, y: number) => { set([...marks, put(x, y, FIRST, p, camera)]); setOn(marks.length); };
  const shift = (i: number, dx: number, dy: number) => { const m = marks[i]; change(i, put(m.x + m.w / 2 + dx, m.y + m.h / 2 + dy, widthOf(m, p, camera), p, camera)); };
  const size = (i: number, k: number) => { const m = marks[i]; change(i, put(m.x + m.w / 2, m.y + m.h / 2, Math.min(3, Math.max(4 * INCH, widthOf(m, p, camera) * k)), p, camera)); };
  const keys = (e: KeyboardEvent, i: number) => { const d = { ArrowLeft: [-0.01, 0], ArrowRight: [0.01, 0], ArrowUp: [0, -0.015], ArrowDown: [0, 0.015] }[e.key]; if (d) { e.preventDefault(); shift(i, d[0], d[1]); } if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); set(marks.filter((_, j) => j !== i)); setOn(null); } };
  const move = (e: PointerEvent) => { if (drag.current === null) return; const q = at(e); change(drag.current, put(q.x, q.y, widthOf(marks[drag.current], p, camera), p, camera)); };
  const style = (b: Box) => ({ left: `${b.x * 100}%`, top: `${b.y * 100}%`, width: `${b.w * 100}%`, height: `${b.h * 100}%` });
  if (gone) return <figure><div className="no-photo">Photo deleted</div><figcaption>{`Photo ${n}`}</figcaption></figure>;
  const inches = (b: Box) => Math.max(1, Math.round(widthOf(b, p, camera) / INCH));
  return (
    <figure>
      <div className="snap" ref={box} style={{ aspectRatio: `${p.w} / ${p.h}` }} onPointerMove={move} onPointerUp={() => { drag.current = null; }}
        onClick={(e) => { if ((e.target as HTMLElement).tagName === "IMG") { const q = at(e); add(q.x, q.y); } }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`/api/files/${p.file_id}?view`} alt={`Road photo ${n}`} width={p.w} height={p.h} draggable={false} />
        {hints && p.hints.filter((h) => !marks.some((m) => same(m, h))).map((h, i) => <button key={`h${i}`} type="button" className="hint" style={style(h)} aria-label={`Hint ${i + 1} in photo ${n}: maybe a hole. Press to mark it`} onClick={() => { set([...marks, h]); setOn(marks.length); }} />)}
        {marks.map((m, i) => <button key={i} type="button" className="mark" aria-pressed={on === i} style={style(m)} aria-label={`Mark ${i + 1} in photo ${n}, about ${inches(m)} inches across. Arrow keys move it`} onClick={() => setOn(i)} onKeyDown={(e) => keys(e, i)}
          onPointerDown={(e) => { drag.current = i; setOn(i); e.currentTarget.parentElement!.setPointerCapture?.(e.pointerId); }} />)}
      </div>
      <figcaption>
        <span>{`Photo ${n}`}{marks.length > 0 && `, ${plural(marks.length, "mark")}`}</span>
        {on !== null && marks[on] ? <span className="row"><b>{`About ${inches(marks[on])} in across`}</b><button type="button" onClick={() => size(on, 1 / 1.2)}>Smaller</button><button type="button" onClick={() => size(on, 1.2)}>Larger</button><button type="button" onClick={() => { set(marks.filter((_, j) => j !== on)); setOn(null); }}>Take away</button></span>
          : asking ? <span className="row" role="group" aria-label={`Delete photo ${n}?`}>Delete it for good? <button type="button" onClick={drop}>Yes, delete</button><button type="button" autoFocus onClick={() => setAsking(false)}>Keep it</button></span>
          : <span className="row"><button type="button" onClick={() => add(0.5, 0.6)}>Add a mark</button><button type="button" className="quiet" onClick={() => setAsking(true)}>Delete photo</button></span>}
      </figcaption>
    </figure>
  );
}
