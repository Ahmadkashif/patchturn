import type { Metadata } from "next";
import Link from "next/link";
import { FINDER } from "@/product/finder";
export const metadata: Metadata = { title: "Privacy", description: "What Patchturn keeps, what it deletes, who can see it and how to remove it.", alternates: { canonical: "/privacy" } };
export default function Page() {
  return (
    <article className="wrap prose">
      <h1>Privacy</h1><p>Last changed on 31 December 2026.</p>
      <h2>Photos of the street</h2>
      <p>A camera on a public road sees people, homes and license plates. So we keep as little as we can.</p>
      <ul>
        <li>{FINDER === "marks" ? "A photo with no hole in it is deleted as soon as it is read." : "Photos of a drive are kept until someone in your town has gone through them. Then every photo without a hole is deleted."}</li>
        <li>From a photo, we keep only the road part. For a wide photo that is the lower two thirds. The original is deleted.</li>
        <li>People and vehicles in the part we keep are blurred before it is saved. <b>The blur can miss some.</b> <Link href="/method">We measured how often.</Link> Look at a photo before you share it.</li>
        <li>The part we keep carries no camera or location data inside the file. The place is stored with the hole.</li>
        <li>Anyone in your town's account can delete a photo or a whole drive. Once the hole in it was marked patched, it is part of your records, and only an owner of the account can delete it.</li>
      </ul>
      <p>If you work for a town, your state may have its own rules on public records and on street photos. Ask your clerk how they apply.</p>
      <h2>Someone in a photo</h2>
      <p>If you think you or your plate can be seen in a town&apos;s photo, ask that town. It can find the place on its map and delete the photo. You can also <Link href="/contact">write to us</Link> and we will pass it on.</p>
      <h2>What else we keep</h2>
      <ul>
        <li><b>Your account</b>: name, email, and a scrambled form of your password that we can&apos;t read back.</li>
        <li><b>Your town</b>: roads, holes, runs, costs, notes, the route of each drive, and a history of who changed what.</li>
        <li><b>Crew links</b>: the name a crew member types when they mark a hole patched.</li>
        <li><b>Sign-ins</b>: the network address and browser of each sign-in, to keep accounts safe.</li>
        <li><b>Messages</b> you send us from the contact page.</li>
      </ul>
      <h2>What we use it for</h2>
      <p>To run the service for you, to answer you and to keep it safe. We don&apos;t sell it. We don&apos;t use your photos to train our finder. If we ever want to, we will ask you first.</p>
      <h2>Who can see it</h2>
      <p>The people in your town&apos;s workspace. Anyone you give a crew link to can see that one run and its photos, until you switch the link off. The companies that host the service, send its email and take payments handle data for us.</p>
      <h2>Cookies and your phone</h2>
      <p>One cookie keeps you signed in. We have no advertising and no visitor tracking. Photos from a drive wait in your phone&apos;s browser until they have gone up, and are then removed from it.</p>
      <h2>How long</h2>
      <p>Until you delete it. An owner can delete a town and any person can delete their own account, and the data goes at once. Backups may hold it for a while longer. Sample towns go after 24 hours.</p>
      <h2>Your rights</h2>
      <p>You can download what we hold about you under Account, and correct or delete it. For anything else, <Link href="/contact">write to us</Link>.</p>
    </article>
  );
}
