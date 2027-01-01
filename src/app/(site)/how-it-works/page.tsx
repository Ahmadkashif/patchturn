import type { Metadata } from "next";
import Link from "next/link";
import { Do } from "@/client/account-forms";
import { MountDrawing } from "@/client/mount-drawing";
import { FINDER } from "@/product/finder";
export const metadata: Metadata = { title: "How it works", description: "From a phone on the dashboard to a patched road: mounting the phone, driving, marking the holes, the patch list, the crew's sheet and the year page.", alternates: { canonical: "/how-it-works" } };
export default function Page() {
  return (
    <article className="walk">
      <header className="wrap"><h1>From the dashboard to a patched road</h1><p className="lead">One person can set it up in a morning. Here is each step, in the order you would do it.</p></header>
      <section className="mount"><div className="wrap"><MountDrawing />
        <div><h2>Mount the phone</h2><p>Any phone with a camera and GPS, in a dash or windshield mount, lying on its side. Measure its height above the road once. Before you drive, move a line on the screen to the horizon. Those two things let us work out how wide a hole is.</p><p>Got a dash camera already? Add its video with the GPS track, or add photos that carry a location.</p></div></div></section>
      <div className="wrap legs">
        <section><h2>Drive your normal route</h2><p>Press Start and leave the screen on. The phone takes a photo about every 25 feet. It works with no signal: photos wait on the phone and go up when it is back online. If someone rides along, they can tap the screen at each hole instead, and only those photos are kept. Drive in daylight, on a dry road. Holes full of water and holes in deep shade are easy to miss.</p></section>
        {FINDER !== "marks" && <section><h2>Mark the holes</h2><p>Back at your desk, go through the photos four at a time and tap the holes. The width comes from the photo, and you can correct it. If two photos show the same hole, they become one entry. A drive with photos all the way has about 100 of them for each mile.{FINDER === "suggests" && " The finder draws hints on some of them."}</p><p>{FINDER === "suggests" ? "The hints miss too many holes to rely on." : "We tested a program that finds the holes by itself. It missed too many, so we switched it off."} <Link href="/method">Here is what we measured.</Link> You can also add holes by hand, and log the calls you get.</p></section>}
        {FINDER === "marks" && <section><h2>Check what it found</h2><p>Each hole comes up with its photo. Press yes or no, and correct the size if you know better. If two photos show the same hole, they become one entry. If you throw something out, the next drive won&apos;t ask about that spot again.</p><p>It misses holes. <Link href="/method">Here is how many.</Link> Add any you know about by hand, and log the calls you get.</p></section>}
        <section><h2>Work down the list</h2><p>The list is in patch order, with the reason for each place. Main roads and school bus routes go ahead of dead ends, large holes ahead of small ones. You set the points. You can also move any hole by hand.</p></section>
        <section><h2>Send out the crew</h2><p>Pick the holes for the day. You get a sheet to print, or a link that opens on the crew&apos;s phone without an account. The crew measures the depth, fills the hole, and notes bags and minutes. Those numbers and your own rates give the cost.</p><p>We never state a depth from a photo. A photo can&apos;t show it.</p></section>
        <section><h2>Drive again</h2><p>Go round every few weeks, or after a freeze and thaw. New holes join the list. If a hole opens up where you had patched one, it is marked as come back, so you can see which roads need more than another patch.</p></section>
        <section><h2>Show the board</h2><p>One page for the year: found, patched, days open, dollars, and each road by name. As a PDF for the meeting and a spreadsheet for the clerk. It counts potholes. It does not replace an engineer&apos;s pavement rating.</p></section>
      </div>
      <div className="wrap end"><h2>See it with a town already in it</h2><Do path="/api/sample" then="/app">Open the sample town</Do></div>
    </article>
  );
}
