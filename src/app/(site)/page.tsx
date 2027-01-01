import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
import { Do } from "@/client/account-forms";
import { DriveScene } from "@/client/drive-scene";
import { OrderBench } from "@/client/order-bench";
import { Proof } from "@/client/proof";
import { FINDER } from "@/product/finder";

export const metadata: Metadata = { alternates: { canonical: "/" } };
/** Marks on the road photo, in shares of it: left, top, width, height. */
const MARKS = [[0.4849, 0.4372, 0.106, 0.2128], [0.4566, 0.3203, 0.0406, 0.0454], [0.4688, 0.1168, 0.0508, 0.0822]];

export default function Home() {
  const [town] = product.plans;
  return (
    <>
      <DriveScene>
        <h1 id="hl">Patch the right pothole first</h1>
        <p className="lead">Put a phone on the dash of a town truck and drive your normal route. {FINDER === "marks" ? "Patchturn turns the photos into a map of your potholes" : "Tap the potholes in the photos. Patchturn puts them on a map"}, and says which to patch first and why.</p>
        <div className="row"><Link className="btn go" href="/sign-up">Try it free for 30 days</Link><Do path="/api/sample" then="/app">See a sample town</Do></div>
      </DriveScene>

      <section className="found" aria-labelledby="fo">
        <figure>
          <div className="shot">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/site/road.webp" width={1280} height={465} loading="lazy" alt="A cracked road seen from a vehicle, with three potholes marked in pink paint lines" />
            <svg viewBox="0 0 1280 465" aria-hidden="true">{MARKS.map(([x, y, w, h]) => { const a = x * 1280 - 9, b = y * 465 - 9, c = (x + w) * 1280 + 9, d = (y + h) * 465 + 9; return <path key={x} d={`M${c - 14} ${b}L${a} ${b + 1}L${a - 1} ${d}L${c} ${d - 1}V${b + (d - b) * 0.25}`} fill="none" stroke="#f5247f" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />; })}</svg>
          </div>
          <figcaption>A real road photo from Brazil. Photo: ANTT and UFMT, CC BY 4.0. The marks are {FINDER === "marks" ? "ours" : "drawn by a person"}.</figcaption>
        </figure>
        <div className="wrap">
          <h2 id="fo">You drive. It keeps the list.</h2>
          <ol className="steps">
            <li><h3>Drive</h3><p>Start the camera on the dash and forget it. No signal is needed. Photos wait on the phone and go up when you are back.</p></li>
            <li>{FINDER === "marks" ? <><h3>Check</h3><p>Look at each hole it found and press yes or no. Nothing goes to the crew until you have kept it.</p></> : <><h3>Mark</h3><p>Go through the photos at your desk and tap the holes. Each one gets its place, its road and a rough width. Or have a passenger tap the phone at each hole, and there is little left to go through.</p></>}</li>
            <li><h3>Patch</h3><p>Print the day&apos;s run or send it to a phone. The crew notes the depth, the bags and the minutes.</p></li>
          </ol>
        </div>
      </section>

      <section className="why-first" aria-labelledby="wf"><div className="wrap">
        <div className="head"><h2 id="wf">Every place on the list has a reason you can argue with</h2><p>Points for the road, the size, the calls and the weeks it has been open. A measured depth counts too. Move the sliders and the list changes, just as it will in your town.</p></div>
        <OrderBench />
      </div></section>

      <Proof />

      <section className="paper" aria-labelledby="pa"><div className="wrap">
        <div><h2 id="pa">Something to hand over</h2>
          <p>The crew gets a sheet with a map, a photo and a place for each stop. Or a link that opens on a phone with no account.</p>
          <p>The board gets one page for the year: holes found and patched, days open, dollars spent, and the roads where patches keep failing.</p>
          <p>You get a spreadsheet of every hole, whenever you want it.</p></div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/site/run-sheet.webp" width={1020} height={1320} loading="lazy" alt="A printed run sheet for a sample town: a small map with numbered stops, then each hole with its photo, size and boxes for depth, bags and minutes" />
      </div></section>

      <section className="keep" aria-labelledby="ke"><div className="wrap">
        <div className="frame" role="img" aria-label="A photo frame. The top third is cut off. The road part below is kept, with a parked car blurred.">
          <div className="cut">Cut off before anything is saved</div>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/site/kept.webp" width={900} height={327} loading="lazy" alt="" />
        </div>
        <div><h2 id="ke">It looks at the road, not at people</h2>
          <p>We keep only the road part of a photo, and blur people and vehicles in it. {FINDER === "marks" ? "A photo with no hole in it is deleted as soon as it is read." : "Once you have gone through a drive, every photo without a hole is deleted."} The blur can miss some, so street photos may still show a person or a plate. You can delete any photo in two taps. Once its hole was patched, only an owner of your account can.</p>
          <p><Link href="/privacy">What we keep, and for how long</Link></p></div>
      </div></section>

      <section className="cost" aria-labelledby="co"><div className="wrap">
        <h2 id="co"><span>${town.monthly}</span> a month for up to {town.limits.miles} miles of road</h2>
        <div><p>No setup fee, no contract, no equipment to buy. Stop at the end of any month and take your records with you. The first 30 days are free, and we don&apos;t ask for a card.</p>
          <div className="row"><Link className="btn go" href="/sign-up">Try it free for 30 days</Link><Link className="btn" href="/pricing">See both plans</Link></div></div>
      </div></section>
    </>
  );
}
