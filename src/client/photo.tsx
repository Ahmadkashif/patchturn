import { closeUp } from "@/engine/crop";
type Seen = { file_id: string; x: number; y: number; w: number; h: number; pw: number; ph: number };
/** The road photo with the hole marked the way a crew marks it. `src` is where the picture is read from. */
export function Painted({ s, alt, src = `/api/files/${s.file_id}?view`, lazy = true, close = false }: { s: Seen; alt: string; src?: string; lazy?: boolean; /** Only the part around the hole, for a small picture. */ close?: boolean }) {
  const W = 1000, H = (W * s.ph) / s.pw, p = 10, x0 = Math.max(6, s.x * W - p), y0 = Math.max(6, s.y * H - p), x1 = Math.min(W - 6, (s.x + s.w) * W + p), y1 = Math.min(H - 6, (s.y + s.h) * H + p);
  // The part shown, in shares of the photo. Not closed in, it is all of it.
  const shape = 1.9, v = close ? closeUp(s, s.pw, s.ph, shape) : { x: 0, y: 0, w: 1, h: 1 };
  return (
    <div className="paint" style={{ aspectRatio: close ? shape : `${s.pw} / ${s.ph}` }}>
      <div className="all" style={{ width: `${100 / v.w}%`, transform: `translate(${(-v.x * 100).toFixed(2)}%, ${(-v.y * 100).toFixed(2)}%)` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={alt} width={s.pw} height={s.ph} loading={lazy ? "lazy" : undefined} />
      <svg viewBox={`0 0 ${W} ${H}`} aria-hidden="true"><path d={`M${x1 - (x1 - x0) * 0.18} ${y0}L${x0} ${y0 + 2}L${x0 - 1} ${y1}L${x1} ${y1 - 2}L${x1 + 1} ${y0 + (y1 - y0) * 0.2}`} fill="none" stroke="#f5247f" strokeWidth={close ? 7 * Math.max(0.55, v.w) : 7} strokeLinecap="round" strokeLinejoin="round" /></svg>
      </div>
    </div>
  );
}
