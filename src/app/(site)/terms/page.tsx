import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
export const metadata: Metadata = { title: "Terms", description: "The terms for using Patchturn.", alternates: { canonical: "/terms" } };
export default function Page() {
  return (
    <article className="wrap prose">
      <h1>Terms</h1><p>Last changed on 31 December 2026.</p>
      <h2>What you get</h2><p>Patchturn keeps a list of the potholes in photos of your roads and suggests an order to patch them in. It is a tool to help you plan work. It is not an engineer&apos;s inspection.</p>
      <h2>It can be wrong</h2><p>Holes get missed, by a program and by people. Sizes from a photo are rough. <Link href="/method">We publish how our tests went.</Link> A road with no holes on the map may still have some. You decide what to patch, close or sign, and you follow the law on road safety where you are.</p>
      <h2>On the road</h2><p>Put the phone in a mount and set it up before you move. Don&apos;t touch it while you drive. Follow your state&apos;s rules on phones and mounts, and your town&apos;s own.</p>
      <h2>Your account</h2><p>Keep your password to yourself. Owners are responsible for who they invite and who gets a crew link. Only send photos you have the right to use.</p>
      <h2>Your data</h2><p>It stays yours. You let us store and process it to run the service for you. You can download it and delete it at any time. See <Link href="/privacy">privacy</Link>.</p>
      <h2>Paying</h2><p>The trial is free for {product.trialDays} days. Plans are billed monthly in advance and go on until you stop them. You can stop at the end of any month. If we change a price, we tell you at least 30 days before it applies to you.</p>
      <h2>Fair use</h2><p>Don&apos;t use it to watch people. Don&apos;t try to get into other people&apos;s data, break the service or resell it without asking.</p>
      <h2>If something goes wrong</h2><p>We work to keep the service running and your data safe, but we can&apos;t promise it is never down or never wrong. As far as the law allows, we are not responsible for damage or claims that come from a hole that was missed, wrongly sized or patched late, and what we owe you in total is limited to what you paid us in the last 12 months. Nothing here takes away rights the law gives you.</p>
      <h2>Ending</h2><p>You can delete your town at any time. We may close an account that breaks these terms. If we ever stop the service, we give you at least 60 days to download your data.</p>
    </article>
  );
}
