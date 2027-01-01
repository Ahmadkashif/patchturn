import type { Metadata } from "next";
import Link from "next/link";
import { FINDER } from "@/product/finder";
export const metadata: Metadata = { title: "Help", description: "Answers on mounting the phone, GPS, missed holes, sizes, road files, photos and the crew link.", alternates: { canonical: "/help" } };
const Q: [string, [string, React.ReactNode][]][] = [
  ["Driving", [
    ["The camera won't open", "Your browser may be blocking it. Open the site settings in the browser, allow the camera and the location, and load the page again. Close other apps that use the camera."],
    ["It says it is waiting for GPS", "Give the phone a minute with a clear view of the sky. Photos start by themselves when the place is good to about 160 feet or better."],
    ["Can I use the phone for calls while it records?", "Leave the page open and on top. If you switch to another app the camera stops. Start again when you are back. What you have so far is safe."],
    ["What if there is no signal?", "Keep driving. Photos stay on the phone. Open the Drives page when you are online and they go up."],
    ["Can I add a dash camera video?", "Yes, on the Start a drive page. You need the video and the GPS track of the same drive as a GPX file. The video stays on your computer. Only single pictures go up."],
  ]],
  ["Holes", [
    ...(FINDER === "marks" ? [] : [["Do I have to look at every photo?", "Yes, once. Photos show about 50 feet of road each, and four are on the screen at a time. To have fewer, let a passenger tap the phone at each hole. Then only those photos are kept."], ["Why doesn't it find the holes by itself?", <>We built a finder and tested it on roads it had never seen. <Link href="/method">It missed too many</Link> to be trusted alone.{FINDER === "suggests" && " So it only draws hints."}</>]] as [string, React.ReactNode][]),
    ["It missed a hole", <>Press Add a hole and tap the map. Small ones, wet ones and ones in shade are the easiest to miss.</>],
    ["Something on the list isn't a hole", "Open it and throw it out, or press No on the check page. Manhole covers, patches and shadows are the usual mix-ups."],
    ["The size looks wrong", "Sizes come from the height of the phone and the horizon line, so check both under Town settings. A steep hill or a bump also throws them off. Type in the right size and yours is kept."],
    ["One hole is on the list twice", "Open one of them and choose Join with another hole. It offers the entries within 200 feet."],
    ["Why is there no depth?", "A photo can't show how deep a hole is. The crew measures it with a ruler and types it in, and the list uses it from then on."],
  ]],
  ["Roads and settings", [
    ["Where do I get a road file?", "Your county's GIS office often has one. The US Census Bureau's TIGER/Line road files work too, zipped as they come. You can also start without one and pick the road for each hole."],
    ["How do I change the patch order?", "Change the points under Town settings, or press Put first on any hole."],
    ["The crew can't open the link", "Links can be switched off or replaced by the office. Open the run and make a new one."],
  ]],
];
export default function Page() {
  return (
    <article className="wrap prose helps">
      <h1>Help</h1>
      {Q.map(([t, qs]) => <section key={t}><h2>{t}</h2><dl>{qs.map(([q, a]) => <div key={q}><dt>{q}</dt><dd>{a}</dd></div>)}</dl></section>)}
      <p>Not here? <Link href="/contact">Write to us.</Link></p>
    </article>
  );
}
