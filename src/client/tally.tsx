/** A hundred potholes, the found ones filled in. */
export function Tally({ share, say }: { share: number; say: string }) {
  const n = Math.round(share * 100);
  return <div className="tally" role="img" aria-label={say}>{Array.from({ length: 100 }, (_, i) => <i key={i} className={i < n ? "y" : undefined} />)}</div>;
}
