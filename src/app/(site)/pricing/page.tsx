import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
export const metadata: Metadata = { title: "Pricing", description: "Two plans by miles of road. No setup fee, no contract, 30 days free.", alternates: { canonical: "/pricing" } };
export default function Page() {
  const [town, large] = product.plans, t = product.trial.limits;
  return (
    <div className="wrap price">
      <h1>Priced by the miles you look after</h1>
      <p className="lead">Every plan has everything. No setup fee, no contract, no sales call.</p>
      <div className="scroll" tabIndex={0} role="region" aria-label="Plans"><table>
        <caption className="vh">The two plans side by side</caption>
        <thead><tr><td />{[town, large].map((p) => <th key={p.id} scope="col"><span className="pn">{p.name}</span><span className="amt">${p.monthly}</span> a month</th>)}</tr></thead>
        <tbody>
          <tr><th scope="row">Miles of road</th><td>Up to {town.limits.miles}</td><td>Up to {large.limits.miles.toLocaleString("en-US")}</td></tr>
          <tr><th scope="row">People with an account</th><td>{town.limits.members}</td><td>{large.limits.members}</td></tr>
          <tr><th scope="row">Room for photos</th><td>{town.limits.storageMb / 1000} GB</td><td>{large.limits.storageMb / 1000} GB</td></tr>
          <tr><th scope="row">Crew members using a link</th><td>No limit</td><td>No limit</td></tr>
          <tr><th scope="row">Drives</th><td>As many as you like</td><td>As many as you like</td></tr>
          <tr><th scope="row">Cost over a year</th><td>${(town.monthly * 12).toLocaleString("en-US")}</td><td>${(large.monthly * 12).toLocaleString("en-US")}</td></tr>
        </tbody></table></div>
      <p className="row"><Link className="btn go" href="/sign-up">Try it free for {product.trialDays} days</Link></p>
      <div className="qa">
        <section><h2>What is in the free trial?</h2><p>Everything, for up to {t.miles} miles of road and {t.members} people, for {product.trialDays} days. We don&apos;t ask for a card.</p></section>
        <section><h2>What happens when it ends?</h2><p>You can still read, print and download all you have. You need a plan to add new drives and holes.</p></section>
        <section><h2>How do I count miles?</h2><p>Add your road file and we add them up. A road counts once, whichever way you drive it.</p></section>
        <section><h2>Can we stop?</h2><p>Yes, at the end of any month. Download your holes and your year pages first, then delete the town if you want to.</p></section>
        <section><h2>More than {large.limits.miles.toLocaleString("en-US")} miles?</h2><p><Link href="/contact">Write to us</Link> and say how many. We will answer with a price in writing.</p></section>
      </div>
    </div>
  );
}
