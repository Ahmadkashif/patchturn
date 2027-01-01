/** How well sightings become holes, on made-up drives, because no open photo set has both labelled holes and positions.
 *  node training/joining.ts  → docs/joining-result.json
 *  Run twice. After the first run, where 42 of 100 holes were listed again on a second drive with weak GPS, the app was made
 *  to ask a person out to 16 metres (ASK in src/engine/join.ts). Joining within one drive was not changed. */
import { writeFileSync } from "node:fs";
import { joinDrive, matchKnown, type Seen } from "../src/engine/join.ts";
import { metres, offset, type Place } from "../src/engine/geo.ts";

let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
const START: Place = { lat: 42.61, lon: -99.35 }, KM = 3, HEAD = 20;
type Real = { along: number; right: number; width: number };
/** Three kilometres with 60 holes. A third of them come as a close neighbour of another, 1.2 to 4 metres away. */
function road(): Real[] {
  const out: Real[] = [];
  while (out.length < 40) out.push({ along: 30 + rnd() * (KM * 1000 - 60), right: rnd() * 5 - 1.5, width: 0.2 + rnd() * 0.8 });
  for (const h of out.slice(0, 20)) { const a = rnd() * 2 * Math.PI, d = 1.2 + rnd() * 2.8; out.push({ along: h.along + Math.cos(a) * d, right: h.right + Math.sin(a) * d * 0.6, width: 0.2 + rnd() * 0.8 }); }
  return out;
}
/** A photo every 7.6 metres (25 feet). The GPS error wanders slowly, as it does in a phone, and the camera nods. */
function drive(holes: Real[], gps: number, day: number): { seen: Seen[]; truth: Map<string, number> } {
  const seen: Seen[] = [], truth = new Map<string, number>(); let ex = gauss() * gps, ey = gauss() * gps, id = 0;
  for (let s = 0, n = 0; s < KM * 1000; s += 7.6, n++) {
    ex = 0.97 * ex + gauss() * gps * 0.24; ey = 0.97 * ey + gauss() * gps * 0.24;
    const nod = 1 + gauss() * 0.08, turn = gauss() * 1.5, from = offset(START, HEAD, s + ex, ey);
    holes.forEach((h, k) => {
      const ahead = h.along - s; if (ahead < 3 || ahead > 25 || rnd() < 0.25 + ahead / 60) return;
      const key = `${day}-${id++}`, d = ahead * nod * (1 + gauss() * 0.04); truth.set(key, k);
      seen.push({ id: key, kind: "pothole", photo: `${day}-${n}`, t: n * 600, from, heading: HEAD + turn, ahead: d, right: (h.right + gauss() * 0.02 * ahead) * nod, widthM: h.width * nod, score: 0.7 });
    });
  }
  return { seen, truth };
}
/** The simple way: a sighting joins the first hole within so many metres. */
function simple(seen: Seen[], reach: number): string[][] {
  const at = (s: Seen) => offset(s.from, s.heading, s.ahead, s.right), out: { p: Place; ids: string[] }[] = [];
  for (const s of seen) { const p = at(s), o = out.find((x) => metres(x.p, p) <= reach); if (o) o.ids.push(s.id); else out.push({ p, ids: [s.id] }); }
  return out.map((o) => o.ids);
}
/** Extra entries for one real hole, and real holes swallowed by another's entry, for 100 holes that were seen. */
function judge(groups: string[][], truth: Map<string, number>) {
  const holes = new Set(truth.values()), entries = new Map<number, number>(); let swallowed = 0; const alone = new Set<number>();
  for (const g of groups) { const by = new Map<number, number>(); for (const i of g) by.set(truth.get(i)!, (by.get(truth.get(i)!) ?? 0) + 1); const main = [...by].sort((a, b) => b[1] - a[1])[0][0]; entries.set(main, (entries.get(main) ?? 0) + 1); alone.add(main); }
  for (const h of holes) if (!alone.has(h)) swallowed++;
  return { holes: holes.size, twice: [...entries.values()].reduce((n, x) => n + x - 1, 0), swallowed };
}
const result: Record<string, unknown> = { about: "Made-up drives: 3 km, 60 holes, a third of them 1.2 to 4 m from another. A photo every 7.6 m. Numbers are for 100 holes seen, over 200 drives. No open photo set has both labelled holes and positions, so this is not a test on real roads.", drives: 200 };
for (const gps of [2, 5]) {
  const sum: Record<string, { holes: number; twice: number; swallowed: number }> = {}, add = (k: string, j: ReturnType<typeof judge>) => { const s = (sum[k] ??= { holes: 0, twice: 0, swallowed: 0 }); s.holes += j.holes; s.twice += j.twice; s.swallowed += j.swallowed; };
  let again = 0, right = 0, wrong = 0, asked = 0, fresh = 0;
  for (let i = 0; i < 200; i++) {
    const real = road(), a = drive(real, gps, 1), ours = joinDrive(a.seen);
    add("ours", judge(ours.map((h) => h.seen.map((s) => s.id)), a.truth));
    for (const r of [1, 2, 3]) add(`within ${r} m`, judge(simple(a.seen, r), a.truth));
    // The next week: the same road, another GPS error. Does each hole find its own entry?
    const b = drive(real, gps, 2), known = ours.map((h, k) => ({ id: String(k), kind: h.kind, place: h.place, heading: h.heading, widthM: h.widthM })), who = (h: { seen: Seen[] }, t: Map<string, number>) => t.get(h.seen[0].id)!;
    for (const m of matchKnown(joinDrive(b.seen), known)) { again++; const k = m.known === null ? null : who(ours[+m.known], a.truth), me = who(m.hole, b.truth); if (k === null) { if (ours.some((o) => who(o, a.truth) === me)) fresh++; else right++; } else if (!m.sure) asked++; else if (k === me) right++; else wrong++; }
  }
  const per = (n: number, d: number) => Math.round((1000 * n) / d) / 10;
  result[`gps${gps}m`] = { oneDrive: Object.fromEntries(Object.entries(sum).map(([k, s]) => [k, { listedTwicePer100: per(s.twice, s.holes), swallowedPer100: per(s.swallowed, s.holes) }])), secondDrive: { rightPer100: per(right, again), askedPer100: per(asked, again), wrongHolePer100: per(wrong, again), listedAgainPer100: per(fresh, again) } };
}
writeFileSync("docs/joining-result.json", `${JSON.stringify(result, null, 1)}\n`);
console.log(JSON.stringify(result, null, 1));
