import type { Metadata } from "next";
import Link from "next/link";
import { product } from "@config";
import { Do, InviteForm, RenameForm } from "@/client/account-forms";
import { db } from "@/server/db";
import { env } from "@/server/env";
import { pageWorkspace } from "@/server/page";
import { standing, usage } from "@/server/plans";
import { dayOf } from "@/server/zone";
import { Zone } from "./zone";
import { workspacesOf } from "@/server/workspace";

export const metadata: Metadata = { title: "Workspace" };

const LIMIT: Record<string, string> = { storageMb: "Photos, MB", members: "People", miles: "Miles of road" };
type Person = { id: string; userId: string; name: string; email: string; role: string };
type Invitation = { id: string; email: string; role: string };

export default async function Page() {
  const ws = await pageWorkspace();
  const owner = ws.role === "owner";
  const people = db().prepare("select m.id, m.userId, u.name, u.email, m.role from member m join user u on u.id = m.userId where m.organizationId = ? order by m.createdAt").all(ws.id) as Person[];
  const waiting = db().prepare("select id, email, role from invitation where organizationId = ? and status = 'pending' and expiresAt > ? order by createdAt").all(ws.id, new Date().toISOString()) as Invitation[];
  const s = standing(ws.id);
  const others = workspacesOf(ws.userId).filter((w) => w.id !== ws.id);
  if (ws.sample) return <><h1>Workspace</h1><section className="panel stack" aria-label="Sample"><p>This is where you invite people, see your plan, and download or delete everything. A made-up town has none of that.</p><p><Link className="btn go" href="/sign-up">Create an account for your own town</Link></p></section><Zone ws={ws} /></>;
  return (
    <>
      <h1>Workspace</h1>
      {owner && <section className="panel" aria-label="Name"><RenameForm id={ws.id} name={ws.name} /></section>}
      {others.length > 0 && <section className="panel" aria-labelledby="sw"><h2 id="sw">Your other workspaces</h2><ul className="lines">{others.map((w) => <li key={w.id}>{w.name} <Do path="/api/auth/organization/set-active" body={{ organizationId: w.id }} then="/app">Open</Do></li>)}</ul></section>}

      <section className="panel" aria-labelledby="people">
        <h2 id="people">People</h2>
        <ul className="lines">{people.map((p) => (
          <li key={p.id}>
            <span><b>{p.name}</b>, {p.role}<br /><small>{p.email}</small></span>
            {owner && p.userId !== ws.userId && <>
              <Do path="/api/auth/organization/update-member-role" body={{ memberId: p.id, role: p.role === "owner" ? "member" : "owner", organizationId: ws.id }}>{p.role === "owner" ? "Make member" : "Make owner"}</Do>
              <Do path="/api/auth/organization/remove-member" body={{ memberIdOrEmail: p.id, organizationId: ws.id }} confirm={`Remove ${p.name}?`}>Remove</Do>
            </>}
          </li>
        ))}</ul>
        {owner && waiting.length > 0 && <><h3>Invited</h3><ul className="lines">{waiting.map((i) => (
          <li key={i.id}>{i.email}, {i.role}. Link to send them: <code>{env.appUrl}/invite/{i.id}</code> <Do path="/api/auth/organization/cancel-invitation" body={{ invitationId: i.id }}>Cancel</Do></li>
        ))}</ul></>}
        {owner && <><h3>Invite someone</h3><p>Members drive, check holes and make runs. Owners also change people and the plan. A crew that only patches needs no account: send them a run link.</p><InviteForm /></>}
      </section>

      <Zone ws={ws} />

      <section className="panel" aria-labelledby="plan">
        <h2 id="plan">Plan</h2>
        <p>{s.plan.name}{s.state === "trial" && s.billing && ` until ${dayOf(ws, s.trialEndsAt)}`}{s.state === "ended" && ", ended"}</p>
        <ul className="lines">{usage(ws.id).map((u) => <li key={u.name}>{LIMIT[u.name] ?? u.name}: {Math.ceil(u.used)} of {u.max}</li>)}</ul>
        {!s.billing && <p>You are on the free trial. It has no end date here, and nothing is charged.</p>}
        {owner && s.billing && (s.state === "paid"
          ? <Do path="/api/billing/portal" then="url">Change plan or card</Do>
          : <ul className="lines">{product.plans.map((p) => <li key={p.id}><b>{p.name}</b>, ${p.monthly} a month, up to {p.limits.miles} miles and {p.limits.members} people <Do path="/api/billing/checkout" body={{ plan: p.id }} then="url">{`Choose ${p.name}`}</Do></li>)}</ul>)}
      </section>

      {owner && <section className="panel" aria-labelledby="data">
        <h2 id="data">Data</h2>
        <p><a href="/api/workspace/export" download>Download everything in this workspace</a></p>
        <Do path="/api/auth/organization/delete" body={{ organizationId: ws.id }} confirm={`Delete ${ws.name} and all its data for everyone? This can't be undone.`} then="/app">Delete workspace</Do>
      </section>}
      {!owner && <Do path="/api/auth/organization/leave" body={{ organizationId: ws.id }} confirm={`Leave ${ws.name}?`} then="/app">Leave workspace</Do>}
    </>
  );
}
