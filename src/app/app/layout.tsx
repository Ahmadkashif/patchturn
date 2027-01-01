import Link from "next/link";
import type { ReactNode } from "react";
import { AppLinks } from "@/client/app-links";
import { Mark } from "@/client/logo";
import { Menu } from "@/client/menu";
import { SignOut } from "@/client/sign-out";
import { db } from "@/server/db";
import { pageWorkspace } from "@/server/page";
import { standing } from "@/server/plans";
import { dayOf } from "@/server/zone";

export default async function AppLayout({ children }: { children: ReactNode }) {
  const ws = await pageWorkspace(), { state, trialEndsAt, billing } = standing(ws.id), { n } = db().prepare("select (select count(*) from hole where workspace_id = @ws and state = 'check') + (select count(*) from drive where workspace_id = @ws and state = 'look') n").get({ ws: ws.id }) as { n: number };
  return (
    <>
      <a href="#main">Skip to content</a>
      <header className="bar app-bar">
        <Link className="logo" href="/app" aria-label="Patchturn, patch list"><Mark /></Link><p className="town">{ws.name}</p>
        <Menu><AppLinks check={n} sample={ws.sample} />{!ws.sample && <SignOut workspace={ws.id} />}</Menu>
      </header>
      {state === "sample" && <p role="note">This is a made-up town with sample data. It is deleted after 24 hours. <Link href="/sign-up">Create an account for your own town</Link></p>}
      {state === "trial" && billing && <p role="note">Free trial until {dayOf(ws, trialEndsAt)}. <Link href="/app/settings#plan">See plans</Link></p>}
      {state === "ended" && <p role="note">Your free trial has ended. You can read and export everything. <Link href="/app/settings#plan">Choose a plan to make changes</Link></p>}
      <main id="main" className="app">{children}</main>
    </>
  );
}
