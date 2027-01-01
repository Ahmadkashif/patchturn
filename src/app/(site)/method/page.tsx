import type { Metadata } from "next";
import Link from "next/link";
import { Tally } from "@/client/tally";
import { BARS, FINDER } from "@/product/finder";
import { PHOTOS_A_MILE, RESULTS, WORST } from "@/product/results";

export const metadata: Metadata = { title: "How well it works", description: "How many potholes our finder found in three countries, the worst one first, what it may do because of that, how well the patch order works and how often the blur misses. Tested on a country it had never seen.", alternates: { canonical: "/method" } };
const num = (n: number) => n.toLocaleString("en-US"), pct = (n: number) => Math.round(n * 100);
const { order, joining, blur } = RESULTS;
const RIVAL: [keyof typeof order.usual.against, string][] = [["largest box in the photo first", "Largest box in the photo first"], ["widest hole first", "Widest hole first"], ["oldest report first", "Oldest report first"], ["most calls first", "Most calls first"], ["main roads first, then oldest", "Main roads first, then oldest"]];
function Duel({ of }: { of: "usual" | "flat" | "wrong" }) {
  return <ul className="duel">{RIVAL.map(([k, t]) => { const v = order[of].against[k].harmWithOursPercent; return <li key={k}><span>{t}</span><b>{v < 100 ? `ours does ${Math.round(100 - v)}% less harm` : `ours does ${Math.round(v - 100)}% more harm`}</b><span className="bar" aria-hidden="true"><i className={v >= 100 ? "lost" : undefined} style={{ width: `${(v / 125) * 100}%` }} /><b style={{ left: "80%" }} /></span></li>; })}</ul>;
}
export default function Page() {
  const g2 = joining.gps2m, g5 = joining.gps5m;
  return (
    <article className="meth wrap">
      <h1>How many potholes the finder finds, and how often it is wrong</h1>
      <p className="lead">We trained a program on roads in Brazil and Iraq, and tested it once in three countries. Here they are, the worst one first.{FINDER === "off" && " It missed too many, so it is switched off in Patchturn. A person marks the holes."}</p>

      {WORST.map(({ set, name, about, ours, simple }) => <section key={set} className="abroad" aria-labelledby={set}>
        <h2 id={set} className="full">{name}: {num(ours.photos)} photos, {num(ours.holes)} potholes</h2>
        <p className="full">{about}</p>
        <div><h3>Our finder found {pct(ours.found_share)} of 100</h3><Tally share={ours.found_share} say={`${pct(ours.found_share)} of 100 potholes found`} /><p>{num(ours.false_alarms)} false alarms, or {ours.false_alarms_per_100_photos} in 100 photos.</p></div>
        <div><h3>A simple search found {pct(simple.found_share)} of 100</h3><Tally share={simple.found_share} say={`${pct(simple.found_share)} of 100 potholes found`} /><p>{num(simple.false_alarms)} false alarms, or {simple.false_alarms_per_100_photos} in 100 photos.</p></div>
      </section>)}

      <section className="side"><h2>What the finder may do</h2><div>
        <p>{{ marks: "It finds the holes, and a person says yes or no to each one.", suggests: "It only draws hints. A person looks at every photo and marks the holes.", off: "Nothing. It is switched off, and a person looks at the photos and marks the holes." }[FINDER]}</p>
        <p>We wrote the rule before the training had ended and before we had opened a photo from Italy. To work alone, it had to find at least {pct(BARS.marks.found)} of 100 potholes in each of the three countries, with at most {BARS.marks.alarms} false alarms in 100 photos. To give hints, it had to find at least {pct(BARS.suggests.found)} of 100 in Italy, with at most {BARS.suggests.alarms} false alarms. Below that it stays off.</p>
        <p>The map, the patch order, the crew&apos;s sheet and the year page work the same in every case.</p></div></section>

      <section className="side"><h2>How we counted</h2><div>
        <p>A pothole counts as found when the box the program draws and the box a person drew share at least a tenth of the area they cover together. Photos in which the camera saw the same road as in the training were left out.</p>
        <p>The simple search looks for dark, rough spots in the road. We set it on our practice photos to give as many false alarms as our finder does. On the test photos it gave fewer. Compared again at an equal number of false alarms, the simple search finds 3 of 100 in Italy, 9 in Iraq and 18 in Brazil. A phone takes about {PHOTOS_A_MILE} photos a mile.</p></div></section>

      <section className="side"><h2>What we could not test</h2><div>
        <p>None of these photos are from the United States. The one large set we know of is partly made from Google Street View, which doesn&apos;t allow this use, so we left it out. Your roads, light and phone will differ. </p>
        <p>Holes that are small, far away, full of water or in shade are missed more often, by the program and by people. A road with no marks on it may still have holes.</p>
        <p>A photo can&apos;t show depth, so we never state one. Widths from a photo assume a flat road and a level phone. They are good enough to sort by, not to order asphalt by.</p></div></section>

      <section className="side"><h2>The patch order</h2><div>
        <p>Which hole first? We made up {order.towns} towns with roads, traffic, holes and calls, patched {order.patchedAWeek} holes a week for {order.weeks} weeks, and added up the harm: cars over open holes, with larger and deeper holes doing more. The line marks a draw.</p>
        <h3>When main roads carry ten times the traffic of a side street</h3><Duel of="usual" />
        <h3>When traffic differs much less from road to road</h3><Duel of="flat" />
        <h3>When the kind of road says nothing about traffic</h3><Duel of="wrong" />
        <p><b>In that last town a simpler order wins.</b> Taking the widest hole first beats ours there. So if your roads all carry about the same traffic, open Town settings and give every kind of road the same points.</p>
        <p>These towns are made up. They show how the rules behave, not what you will save.</p></div></section>

      <section className="side"><h2>One hole, one entry</h2><div>
        <p>A hole shows in several photos, and again next week. No open photo set has both marked holes and locations, so we tested this on made-up drives, with a third of the holes only 4 to 13 feet from another.</p>
        <p>In one drive, with GPS off by about 7 feet, {Math.round(g2.oneDrive.ours.listedTwicePer100)} of 100 holes were listed twice and {Math.round(g2.oneDrive.ours.swallowedPer100)} were lost in the entry of a neighbor. Joining everything within 7 feet gave {Math.round(g2.oneDrive["within 2 m"].listedTwicePer100)} and {Math.round(g2.oneDrive["within 2 m"].swallowedPer100)}.</p>
        <p>On a second drive it matched {Math.round(g2.secondDrive.rightPer100)} of 100 holes by itself, asked you about {Math.round(g2.secondDrive.askedPer100)}, listed {Math.round(g2.secondDrive.listedAgainPer100)} again and picked the wrong hole for {Math.round(g2.secondDrive.wrongHolePer100)}. With poor GPS, off by about 16 feet, it asked about {Math.round(g5.secondDrive.askedPer100)} and listed {Math.round(g5.secondDrive.listedAgainPer100)} again. You can join two entries by hand.</p></div></section>

      <section className="side"><h2>The blur</h2><div>
        <p>In {blur.photos} street photos from Iraq we counted about {blur.people} people and {blur.vehicles} vehicles by eye. The blur missed {blur.peopleMissed} person and {blur.vehiclesMissed} vehicles, most of them behind trees or in glare. We could not read a face or plate in what it missed. That was {blur.photos} photos, not a promise. Look at a photo before you share it, and delete it if you are in doubt.</p>
        <p>Posters with faces on them are not blurred. <Link href="/privacy">What we keep, and for how long</Link></p></div></section>

      <section className="side"><h2>Whose photos</h2><div>
        <p>Brazil: ANTT and the Federal University of Mato Grosso, <a href="https://zenodo.org/records/24990106">zenodo.org/records/24990106</a>. Iraq: IRDD, <a href="https://zenodo.org/records/21167531">zenodo.org/records/21167531</a>. Italy: <a href="https://zenodo.org/records/18528034">zenodo.org/records/18528034</a>. All three are under <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>. The few road photos on this site come from the Brazilian set. We cut and marked them.</p>
        <p>We looked for signs that these photos were copied from somewhere else, such as Street View marks, file names from other sets and the same picture in two sets. We found none, which is not proof.</p></div></section>
    </article>
  );
}
