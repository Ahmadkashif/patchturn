import Link from "next/link";
import { FINDER } from "@/product/finder";
import { WORST } from "@/product/results";
import { Tally } from "./tally";

const SAY = {
  marks: { h: "It doesn't find them all. Here is the count.", p: "Every find waits for your yes or no, and you can add what it missed." },
  suggests: { h: "It gives hints. You mark the holes.", p: "That is too many missed to trust it alone. So it only draws hints on the photos, and a person looks at every one." },
  off: { h: "We tested a finder. It missed too many, so you mark the holes.", p: "A tool that calls a road clear when it isn't is worse than none. So it is switched off, and a person looks at every photo. The map, the list, the crew's sheet and the year page don't need it." },
}[FINDER];
/** The worst of the countries we tested, never the best. */
export function Proof() {
  const { name, about, ours, simple } = WORST[0], n = Math.round(ours.found_share * 100), s = Math.round(simple.found_share * 100);
  return (
    <section className="proof on-dark" aria-labelledby="pf"><div className="wrap">
      <div><h2 id="pf">{SAY.h}</h2>
        <p>We trained a program to find potholes, and tested it on roads it had never seen in three countries. This is the worst result: {name}, {ours.photos.toLocaleString("en-US")} photos with {ours.holes.toLocaleString("en-US")} potholes that people had marked. {about}</p>
        <Tally share={ours.found_share} say={`Of 100 potholes, ${n} found`} /></div>
      <div><p className="sum">{n} of every 100 potholes found, with {Math.round(ours.false_alarms_per_100_photos)} false alarms in 100 photos</p>
        <p>{SAY.p}</p>
        <p>A simple search for dark, rough spots found {s} of 100 in the same photos. None of our test photos are from the United States, because we found no open set we were allowed to use.</p>
        <p><Link href="/method">All three countries, worst one first</Link></p></div>
    </div></section>
  );
}
